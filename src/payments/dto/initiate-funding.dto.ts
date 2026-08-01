import { IsIn, IsNumber, Min } from "class-validator";

export class InitiateFundingDto {
  @IsNumber()
  @Min(100)
  amount: number;

  @IsIn(["paystack", "flutterwave", "monnify"])
  provider: "paystack" | "flutterwave" | "monnify";
}
