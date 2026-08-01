import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { PaymentProvider, TransactionType } from "@prisma/client";
import { randomUUID } from "crypto";
import { PrismaService } from "../prisma/prisma.service";
import { WalletService } from "../wallet/wallet.service";
import { PaystackProvider } from "./providers/paystack.provider";
import { FlutterwaveProvider } from "./providers/flutterwave.provider";
import { MonnifyProvider } from "./providers/monnify.provider";
import { InitiateFundingDto } from "./dto/initiate-funding.dto";

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger("PaymentsService");

  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
    private readonly paystack: PaystackProvider,
    private readonly flutterwave: FlutterwaveProvider,
    private readonly monnify: MonnifyProvider
  ) {}

  async initiateFunding(userId: string, email: string, dto: InitiateFundingDto) {
    const reference = `SKY-FUND-${randomUUID()}`;
    const callbackUrl = process.env.PAYMENT_CALLBACK_URL || "https://skynetng.com/dashboard";

    switch (dto.provider) {
      case "paystack": {
        const result = await this.paystack.initializeTransaction({
          email,
          amountKobo: Math.round(dto.amount * 100),
          reference,
          callbackUrl,
        });
        return { reference, provider: "paystack", authorizationUrl: result.data?.authorization_url };
      }
      case "flutterwave": {
        const result = await this.flutterwave.initializePayment({
          email,
          amount: dto.amount,
          reference,
          redirectUrl: callbackUrl,
        });
        return { reference, provider: "flutterwave", authorizationUrl: result.data?.link };
      }
      case "monnify": {
        const result = await this.monnify.initializeTransaction({
          email,
          amount: dto.amount,
          reference,
          redirectUrl: callbackUrl,
        });
        return { reference, provider: "monnify", authorizationUrl: result.responseBody?.checkoutUrl };
      }
      default:
        throw new BadRequestException("Unsupported payment provider.");
    }
  }

  /**
   * Handles a verified webhook event. Idempotent: if a transaction with
   * this reference already exists (i.e. we've already credited the
   * wallet for it), we skip crediting again and just acknowledge.
   */
  async handleVerifiedWebhook(params: {
    provider: PaymentProvider;
    reference: string;
    userEmail: string;
    amount: number;
    rawPayload: unknown;
  }) {
    await this.prisma.webhookEvent.create({
      data: {
        provider: params.provider,
        eventType: "charge.success",
        reference: params.reference,
        rawPayload: params.rawPayload as any,
        verified: true,
        processedAt: new Date(),
      },
    });

    const alreadyProcessed = await this.prisma.transaction.findUnique({
      where: { reference: params.reference },
    });
    if (alreadyProcessed) {
      this.logger.log(`Webhook for ${params.reference} already processed — skipping.`);
      return { message: "Already processed." };
    }

    const user = await this.prisma.user.findUnique({ where: { email: params.userEmail } });
    if (!user) {
      this.logger.warn(`Webhook for unknown user email=${params.userEmail}, reference=${params.reference}`);
      return { message: "User not found for this payment." };
    }

    await this.wallet.credit({
      userId: user.id,
      amount: params.amount,
      type: TransactionType.WALLET_FUNDING,
      description: `Wallet funding via ${params.provider}`,
      provider: params.provider,
      reference: params.reference,
    });

    return { message: "Wallet credited." };
  }
}
