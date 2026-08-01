import { Injectable, Logger } from "@nestjs/common";
import { timingSafeEqual } from "crypto";

@Injectable()
export class FlutterwaveProvider {
  private readonly logger = new Logger("FlutterwaveProvider");
  private readonly secretKey = process.env.FLUTTERWAVE_SECRET_KEY;
  private readonly webhookHash = process.env.FLUTTERWAVE_WEBHOOK_HASH;
  private readonly baseUrl = "https://api.flutterwave.com/v3";

  isConfigured() {
    return Boolean(this.secretKey);
  }

  async initializePayment(params: { email: string; amount: number; reference: string; redirectUrl?: string }) {
    if (!this.isConfigured()) {
      throw new Error("FLUTTERWAVE_SECRET_KEY is not configured.");
    }
    const res = await fetch(`${this.baseUrl}/payments`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tx_ref: params.reference,
        amount: params.amount,
        currency: "NGN",
        redirect_url: params.redirectUrl,
        customer: { email: params.email },
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      this.logger.error(`Flutterwave init failed: ${res.status} ${body}`);
      throw new Error("Could not initialize Flutterwave payment.");
    }
    return res.json();
  }

  /**
   * Flutterwave webhooks send a static verification hash you configure in
   * the dashboard, echoed back in the `verif-hash` header — compare it in
   * constant time against your configured secret, not the request body.
   */
  verifyWebhookSignature(signatureHeader: string | undefined): boolean {
    if (!this.webhookHash || !signatureHeader) return false;
    try {
      return timingSafeEqual(Buffer.from(this.webhookHash), Buffer.from(signatureHeader));
    } catch {
      return false;
    }
  }
}
