import { IsIn, IsNumber, IsOptional, IsString, Min } from "class-validator";

export const VTU_CATEGORIES = [
  "AIRTIME",
  "DATA",
  "ELECTRICITY",
  "CABLE_TV",
  "EDUCATION",
  "INTERNET",
  "BETTING",
  "GOVERNMENT",
  "GIFT_CARD",
  "BULK_SMS",
  "RECHARGE_CARD_PRINT",
] as const;

export class PurchaseDto {
  @IsString()
  providerName: string; // e.g. "MTN", "IKEDC", "DStv", "Bet9ja"

  @IsString()
  recipient: string; // phone number, meter number, smart card number, betting account ID, etc.

  @IsNumber()
  @Min(50)
  amount: number;

  @IsString()
  transactionPin: string;

  @IsOptional()
  @IsString()
  planCode?: string; // for data bundles / cable TV packages

  @IsOptional()
  @IsIn(["prepaid", "postpaid"])
  meterType?: "prepaid" | "postpaid";
}
