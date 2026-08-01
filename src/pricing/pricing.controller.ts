import { Controller, Get, Query } from "@nestjs/common";
import { PricingService } from "./pricing.service";
import { Public } from "../common/decorators/public.decorator";

@Controller("pricing")
export class PricingController {
  constructor(private readonly pricingService: PricingService) {}

  @Public()
  @Get()
  list(@Query("service") service?: string) {
    return this.pricingService.list(service);
  }
}
