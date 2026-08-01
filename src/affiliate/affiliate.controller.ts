import { Controller, Get, Post } from "@nestjs/common";
import { AffiliateService } from "./affiliate.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";

@Controller("affiliate")
export class AffiliateController {
  constructor(private readonly affiliateService: AffiliateService) {}

  @Post("join")
  join(@CurrentUser("id") userId: string) {
    return this.affiliateService.join(userId);
  }

  @Get("dashboard")
  dashboard(@CurrentUser("id") userId: string) {
    return this.affiliateService.dashboard(userId);
  }

  @Post("withdraw")
  withdraw(@CurrentUser("id") userId: string) {
    return this.affiliateService.requestWithdrawal(userId);
  }
}
