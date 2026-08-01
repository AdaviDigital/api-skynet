import { IsEmail, IsOptional, IsString, MinLength, Matches } from "class-validator";

export class RegisterDto {
  @IsString()
  @MinLength(2)
  fullName: string;

  @IsEmail()
  email: string;

  @Matches(/^(\+?234|0)[789][01]\d{8}$/, {
    message: "Enter a valid Nigerian phone number",
  })
  phone: string;

  @IsString()
  @MinLength(8, { message: "Password must be at least 8 characters" })
  password: string;

  @IsOptional()
  @IsString()
  referralCode?: string;
}
