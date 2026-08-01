import { Body, Controller, Get, Post } from "@nestjs/common";
import { IsString, MinLength } from "class-validator";
import { ResellerService } from "./reseller.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";

class ApplyResellerDto {
  @IsString()
  @MinLength(2)
  businessName: string;
}

@Controller("reseller")
export class ResellerController {
  constructor(private readonly resellerService: ResellerService) {}

  @Post("apply")
  apply(@CurrentUser("id") userId: string, @Body() dto: ApplyResellerDto) {
    return this.resellerService.apply(userId, dto.businessName);
  }

  @Get("dashboard")
  dashboard(@CurrentUser("id") userId: string) {
    return this.resellerService.dashboard(userId);
  }
}
