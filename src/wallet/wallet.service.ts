import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, TransactionStatus, TransactionType } from "@prisma/client";
import { randomUUID } from "crypto";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { AuthService } from "../auth/auth.service";
import { TransferDto } from "./dto/transfer.dto";

@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly authService: AuthService
  ) {}

  async getBalance(userId: string) {
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet) throw new NotFoundException("Wallet not found.");
    return wallet;
  }

  /**
   * Credits a wallet (e.g. successful wallet funding, refund, commission
   * payout). Always paired with a Transaction record for auditability.
   */
  async credit(params: {
    userId: string;
    amount: number;
    type: TransactionType;
    description: string;
    provider?: any;
    providerRef?: string;
    reference?: string;
    metadata?: Record<string, unknown>;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUnique({ where: { userId: params.userId } });
      if (!wallet) throw new NotFoundException("Wallet not found.");

      const balanceBefore = wallet.balance;
      const updated = await tx.wallet.update({
        where: { userId: params.userId },
        data: { balance: { increment: params.amount } },
      });

      const transaction = await tx.transaction.create({
        data: {
          reference: params.reference || `SKY-${randomUUID()}`,
          userId: params.userId,
          type: params.type,
          status: TransactionStatus.SUCCESSFUL,
          amount: params.amount,
          balanceBefore,
          balanceAfter: updated.balance,
          provider: params.provider,
          providerRef: params.providerRef,
          description: params.description,
          metadata: params.metadata as any,
        },
      });

      this.audit.log({
        userId: params.userId,
        action: "wallet.credit",
        entityType: "Transaction",
        entityId: transaction.id,
        metadata: { amount: params.amount, type: params.type },
      });

      return transaction;
    });
  }

  /**
   * Debits a wallet for a purchase (airtime, data, bills, transfer, etc).
   * Uses a conditional update (balance >= amount) inside the transaction
   * so two concurrent debits can never overdraw the wallet — if the
   * conditional update affects zero rows, we know the balance was
   * insufficient at the moment of the write and roll back.
   */
  async debit(params: {
    userId: string;
    amount: number;
    fee?: number;
    type: TransactionType;
    description: string;
    metadata?: Record<string, unknown>;
  }) {
    const total = new Prisma.Decimal(params.amount).plus(params.fee ?? 0);

    return this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUnique({ where: { userId: params.userId } });
      if (!wallet) throw new NotFoundException("Wallet not found.");

      if (wallet.balance.lessThan(total)) {
        throw new BadRequestException("Insufficient wallet balance.");
      }

      const updateResult = await tx.wallet.updateMany({
        where: { userId: params.userId, balance: { gte: total } },
        data: { balance: { decrement: total } },
      });

      if (updateResult.count === 0) {
        // Another concurrent debit consumed the balance first.
        throw new BadRequestException("Insufficient wallet balance.");
      }

      const updated = await tx.wallet.findUniqueOrThrow({ where: { userId: params.userId } });

      const transaction = await tx.transaction.create({
        data: {
          reference: `SKY-${randomUUID()}`,
          userId: params.userId,
          type: params.type,
          status: TransactionStatus.SUCCESSFUL,
          amount: params.amount,
          fee: params.fee ?? 0,
          balanceBefore: wallet.balance,
          balanceAfter: updated.balance,
          description: params.description,
          metadata: params.metadata as any,
        },
      });

      this.audit.log({
        userId: params.userId,
        action: "wallet.debit",
        entityType: "Transaction",
        entityId: transaction.id,
        metadata: { amount: params.amount, type: params.type },
      });

      return transaction;
    });
  }

  async transfer(userId: string, dto: TransferDto, ipAddress?: string) {
    await this.authService.verifyTransactionPin(userId, dto.transactionPin);

    const recipient = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.recipientIdentifier }, { phone: dto.recipientIdentifier }] },
    });
    if (!recipient) throw new NotFoundException("Recipient not found.");
    if (recipient.id === userId) throw new BadRequestException("You cannot transfer to yourself.");

    const debitTxn = await this.debit({
      userId,
      amount: dto.amount,
      type: TransactionType.WALLET_TRANSFER,
      description: `Transfer to ${recipient.fullName}`,
    });

    await this.credit({
      userId: recipient.id,
      amount: dto.amount,
      type: TransactionType.WALLET_TRANSFER,
      description: `Transfer from wallet`,
      reference: `${debitTxn.reference}-IN`,
    });

    this.audit.log({ userId, action: "wallet.transfer", ipAddress, metadata: { to: recipient.id, amount: dto.amount } });

    return { message: "Transfer successful.", reference: debitTxn.reference };
  }

  async listTransactions(userId: string, page = 1, pageSize = 20) {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.transaction.count({ where: { userId } }),
    ]);
    return { items, total, page, pageSize };
  }
}
