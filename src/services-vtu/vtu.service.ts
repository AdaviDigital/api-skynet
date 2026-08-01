import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { TransactionStatus, TransactionType } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { WalletService } from "../wallet/wallet.service";
import { AuthService } from "../auth/auth.service";
import { AuditService } from "../audit/audit.service";
import { VtuAggregatorClient } from "./providers/vtu-aggregator.client";
import { PurchaseDto } from "./dto/purchase.dto";

const CASHBACK_RATE = 0.005; // 0.5% cashback on successful VTU purchases

@Injectable()
export class VtuService {
  private readonly logger = new Logger("VtuService");

  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
    private readonly authService: AuthService,
    private readonly audit: AuditService,
    private readonly aggregator: VtuAggregatorClient
  ) {}

  async purchase(userId: string, category: TransactionType, dto: PurchaseDto) {
    await this.authService.verifyTransactionPin(userId, dto.transactionPin);

    // Debit first — this is the money-safe order: never fulfill before the
    // funds are confirmed and reserved out of the wallet.
    const debitTxn = await this.wallet.debit({
      userId,
      amount: dto.amount,
      type: category,
      description: `${category.replace(/_/g, " ")} — ${dto.providerName} (${dto.recipient})`,
      metadata: { providerName: dto.providerName, recipient: dto.recipient, planCode: dto.planCode },
    });

    try {
      const result = await this.aggregator.fulfill({
        category,
        providerName: dto.providerName,
        recipient: dto.recipient,
        amount: dto.amount,
        planCode: dto.planCode,
      });

      await this.prisma.transaction.update({
        where: { id: debitTxn.id },
        data: {
          providerRef: result.providerReference,
          metadata: { ...(debitTxn.metadata as object), token: result.token, providerMessage: result.message },
        },
      });

      const cashback = Math.round(dto.amount * CASHBACK_RATE * 100) / 100;
      if (cashback > 0) {
        await this.wallet.credit({
          userId,
          amount: cashback,
          type: TransactionType.REFUND,
          description: `Cashback — ${debitTxn.reference}`,
          metadata: { cashbackFor: debitTxn.reference },
        });
      }

      this.audit.log({
        userId,
        action: "vtu.purchase.success",
        entityType: "Transaction",
        entityId: debitTxn.id,
        metadata: { category, providerName: dto.providerName },
      });

      return {
        message: "Purchase successful.",
        reference: debitTxn.reference,
        token: result.token,
        cashback,
      };
    } catch (err) {
      // Fulfillment failed (or no aggregator configured yet) — reverse the
      // debit with a compensating credit rather than silently losing funds
      // or pretending the purchase went through.
      await this.wallet.credit({
        userId,
        amount: dto.amount,
        type: TransactionType.REFUND,
        description: `Reversal — ${debitTxn.reference} (fulfillment failed)`,
        reference: `${debitTxn.reference}-REV`,
      });
      await this.prisma.transaction.update({
        where: { id: debitTxn.id },
        data: { status: TransactionStatus.REVERSED },
      });

      this.audit.log({
        userId,
        action: "vtu.purchase.failed_reversed",
        entityType: "Transaction",
        entityId: debitTxn.id,
        metadata: { category, providerName: dto.providerName, error: err instanceof Error ? err.message : String(err) },
      });

      const message = err instanceof Error ? err.message : "Purchase could not be completed.";
      throw new BadRequestException(`${message} Your wallet has been refunded.`);
    }
  }
}
