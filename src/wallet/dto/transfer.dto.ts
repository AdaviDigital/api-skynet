import { IsNumber, IsString, Min } from "class-validator";

export class TransferDto {
  @IsString()
  recipientIdentifier: string; // recipient email or phone

  @IsNumber()
  @Min(100)
  amount: number;

  @IsString()
  transactionPin: string;
}
