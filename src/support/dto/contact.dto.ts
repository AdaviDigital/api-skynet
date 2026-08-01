import { IsEmail, IsOptional, IsString, MinLength } from "class-validator";

export class ContactDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsEmail()
  email: string;

  @IsOptional()
  @IsString()
  subject?: string;

  @IsString()
  @MinLength(5)
  message: string;
}
