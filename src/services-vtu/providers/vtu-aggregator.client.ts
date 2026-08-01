import { Injectable, Logger } from "@nestjs/common";

export type FulfillmentResult = {
  success: boolean;
  providerReference: string;
  token?: string; // e.g. electricity token, PIN code
  message: string;
};

/**
 * SkyNet doesn't manufacture airtime, data or electricity tokens itself —
 * every real VTU platform sits in front of an aggregator (VTpass,
 * ClubKonnect, Reloadly, or a direct telco/DisCo integration) that
 * actually fulfills the purchase.
 *
 * No aggregator credentials were provided for this build, so this class
 * is an integration point, not a working connection: `isConfigured()`
 * returns false until VTU_AGGREGATOR_BASE_URL and VTU_AGGREGATOR_API_KEY
 * are set, and `fulfill()` throws rather than pretending to succeed.
 * Swap the body of `fulfill()` for a real HTTP call to your chosen
 * aggregator's purchase endpoint once you have credentials.
 */
@Injectable()
export class VtuAggregatorClient {
  private readonly logger = new Logger("VtuAggregatorClient");
  private readonly baseUrl = process.env.VTU_AGGREGATOR_BASE_URL;
  private readonly apiKey = process.env.VTU_AGGREGATOR_API_KEY;

  isConfigured() {
    return Boolean(this.baseUrl && this.apiKey);
  }

  async fulfill(params: {
    category: string;
    providerName: string;
    recipient: string;
    amount: number;
    planCode?: string;
  }): Promise<FulfillmentResult> {
    if (!this.isConfigured()) {
      throw new Error(
        "No VTU aggregator is configured (VTU_AGGREGATOR_BASE_URL / VTU_AGGREGATOR_API_KEY). " +
          "Wallet debits and transaction records still work correctly for testing the rest of " +
          "the platform, but real airtime/data/bill fulfillment requires wiring this client up " +
          "to a real aggregator such as VTpass, ClubKonnect or Reloadly."
      );
    }

    // Example shape for a real integration:
    // const res = await fetch(`${this.baseUrl}/purchase`, {
    //   method: "POST",
    //   headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
    //   body: JSON.stringify(params),
    // });
    // return res.json();

    throw new Error("VtuAggregatorClient.fulfill() is not implemented for a live aggregator yet.");
  }
}
