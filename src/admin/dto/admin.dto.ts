import { IsBoolean, IsIn, IsNumber, IsString, Min } from "class-validator";
import { Role } from "@prisma/client";

export class UpsertPricingDto {
  @IsString()
  serviceSlug: string;

  @IsString()
  providerName: string;

  @IsNumber()
  @Min(0)
  retailPrice: number;

  @IsNumber()
  @Min(0)
  resellerPrice: number;
}

export class SuspendUserDto {
  @IsBoolean()
  isSuspended: boolean;
}

export class ChangeUserRoleDto {
  @IsIn([Role.USER, Role.RESELLER, Role.AFFILIATE, Role.ADMIN, Role.STAFF])
  role: Role;
}

export class UpdateTicketStatusDto {
  @IsIn(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"])
  status: string;
}
