import { Injectable, Logger } from "@nestjs/common";
import { createHmac, timingSafeEqual } from "crypto";

@Injectable()
export class MonnifyProvider {
  private readonly logger = new Logger("MonnifyProvider");
  private readonly apiKey = process.env.MONNIFY_API_KEY;
  private readonly secretKey = process.env.MONNIFY_SECRET_KEY;
  private readonly contractCode = process.env.MONNIFY_CONTRACT_CODE;
  private readonly baseUrl = process.env.MONNIFY_BASE_URL || "https://sandbox.monnify.com";

  isConfigured() {
    return Boolean(this.apiKey && this.secretKey && this.contractCode);
  }

  private async getAccessToken(): Promise<string> {
    const credentials = Buffer.from(`${this.apiKey}:${this.secretKey}`).toString("base64");
    const res = await fetch(`${this.baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { Authorization: `Basic ${credentials}` },
    });
    if (!res.ok) throw new Error("Could not authenticate with Monnify.");
    const data = await res.json();
    return data.responseBody.accessToken;
  }

  async initializeTransaction(params: { email: string; amount: number; reference: string; redirectUrl?: string }) {
    if (!this.isConfigured()) {
      throw new Error("Monnify credentials are not configured.");
    }
    const token = await this.getAccessToken();
    const res = await fetch(`${this.baseUrl}/api/v1/merchant/transactions/init-transaction`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: params.amount,
        customerEmail: params.email,
        paymentReference: params.reference,
        paymentDescription: "SkyNet wallet funding",
        currencyCode: "NGN",
        contractCode: this.contractCode,
        redirectUrl: params.redirectUrl,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      this.logger.error(`Monnify init failed: ${res.status} ${body}`);
      throw new Error("Could not initialize Monnify transaction.");
    }
    return res.json();
  }

  /**
   * Monnify signs webhook payloads with HMAC-SHA512 of the raw request
   * body using your client secret, sent in the `monnify-signature` header.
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
