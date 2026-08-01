import { Injectable, Logger } from "@nestjs/common";
import { createHmac, timingSafeEqual } from "crypto";

@Injectable()
export class PaystackProvider {
  private readonly logger = new Logger("PaystackProvider");
  private readonly secretKey = process.env.PAYSTACK_SECRET_KEY;
  private readonly baseUrl = "https://api.paystack.co";

  isConfigured() {
    return Boolean(this.secretKey);
  }

  async initializeTransaction(params: { email: string; amountKobo: number; reference: string; callbackUrl?: string }) {
    if (!this.isConfigured()) {
      throw new Error("PAYSTACK_SECRET_KEY is not configured.");
    }
    const res = await fetch(`${this.baseUrl}/transaction/initialize`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: params.email,
        amount: params.amountKobo,
        reference: params.reference,
        callback_url: params.callbackUrl,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      this.logger.error(`Paystack init failed: ${res.status} ${body}`);
      throw new Error("Could not initialize Paystack transaction.");
    }
    return res.json();
  }

  /**
   * Paystack signs webhook payloads with HMAC-SHA512 of the raw request
   * body using your secret key, sent in the `x-paystack-signature` header.
   * Verify against the exact raw bytes — never the re-serialized JSON.
   */
  verifyWebhookSignature(rawBody: Buffer, signatureHeader: string | undefined): boolean {
    if (!this.secretKey || !signatureHeader) return false;
    const expected = createHmac("sha512", this.secretKey).update(rawBody).digest("hex");
    try {
      return timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader));
    } catch {
      return false;
    }
  }
}
