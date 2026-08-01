import { BadRequestException, Body, Controller, Headers, Post, Req } from "@nestjs/common";
import { Request } from "express";
import { PaymentProvider } from "@prisma/client";
import { PaymentsService } from "./payments.service";
import { PaystackProvider } from "./providers/paystack.provider";
import { FlutterwaveProvider } from "./providers/flutterwave.provider";
import { MonnifyProvider } from "./providers/monnify.provider";
import { InitiateFundingDto } from "./dto/initiate-funding.dto";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Public } from "../common/decorators/public.decorator";

type RequestWithRawBody = Request & { rawBody?: Buffer };

@Controller("payments")
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly paystack: PaystackProvider,
    private readonly flutterwave: FlutterwaveProvider,
    private readonly monnify: MonnifyProvider
  ) {}

  @Post("initiate")
  initiate(
    @CurrentUser("id") userId: string,
    @CurrentUser("email") email: string,
    @Body() dto: InitiateFundingDto
  ) {
    return this.paymentsService.initiateFunding(userId, email, dto);
  }

  @Public()
  @Post("webhook/paystack")
  async paystackWebhook(
    @Req() req: RequestWithRawBody,
    @Headers("x-paystack-signature") signature: string
  ) {
    const rawBody = req.rawBody;
    if (!rawBody || !this.paystack.verifyWebhookSignature(rawBody, signature)) {
      throw new BadRequestException("Invalid Paystack webhook signature.");
    }
    const payload = req.body;
    if (payload.event !== "charge.success") return { message: "Ignored." };

    return this.paymentsService.handleVerifiedWebhook({
      provider: PaymentProvider.PAYSTACK,
      reference: payload.data.reference,
      userEmail: payload.data.customer.email,
      amount: payload.data.amount / 100,
      rawPayload: payload,
    });
  }

  @Public()
  @Post("webhook/flutterwave")
  async flutterwaveWebhook(@Req() req: RequestWithRawBody, @Headers("verif-hash") signature: string) {
    if (!this.flutterwave.verifyWebhookSignature(signature)) {
      throw new BadRequestException("Invalid Flutterwave webhook signature.");
    }
    const payload = req.body;
    if (payload.event !== "charge.completed" || payload.data?.status !== "successful") {
      return { message: "Ignored." };
    }

    return this.paymentsService.handleVerifiedWebhook({
      provider: PaymentProvider.FLUTTERWAVE,
      reference: payload.data.tx_ref,
      userEmail: payload.data.customer.email,
      amount: payload.data.amount,
      rawPayload: payload,
    });
  }

  @Public()
  @Post("webhook/monnify")
  async monnifyWebhook(
    @Req() req: RequestWithRawBody,
    @Headers("monnify-signature") signature: string
  ) {
    const rawBody = req.rawBody;
    if (!rawBody || !this.monnify.verifyWebhookSignature(rawBody, signature)) {
      throw new BadRequestException("Invalid Monnify webhook signature.");
    }
    const payload = req.body;
    if (payload.eventType !== "SUCCESSFUL_TRANSACTION") return { message: "Ignored." };

    return this.paymentsService.handleVerifiedWebhook({
      provider: PaymentProvider.MONNIFY,
      reference: payload.eventData.paymentReference,
      userEmail: payload.eventData.customer.email,
      amount: payload.eventData.amountPaid,
      rawPayload: payload,
    });
  }
}
