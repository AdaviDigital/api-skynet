import { Body, Controller, Post } from "@nestjs/common";
import { TransactionType } from "@prisma/client";
import { VtuService } from "./vtu.service";
import { PurchaseDto } from "./dto/purchase.dto";
import { CurrentUser } from "../common/decorators/current-user.decorator";

@Controller("services")
export class VtuController {
  constructor(private readonly vtuService: VtuService) {}

  @Post("airtime/purchase")
  airtime(@CurrentUser("id") userId: string, @Body() dto: PurchaseDto) {
    return this.vtuService.purchase(userId, TransactionType.AIRTIME, dto);
  }

  @Post("data/purchase")
  data(@CurrentUser("id") userId: string, @Body() dto: PurchaseDto) {
    return this.vtuService.purchase(userId, TransactionType.DATA, dto);
  }

  @Post("electricity/purchase")
  electricity(@CurrentUser("id") userId: string, @Body() dto: PurchaseDto) {
    return this.vtuService.purchase(userId, TransactionType.ELECTRICITY, dto);
  }

  @Post("cable-tv/purchase")
  cableTv(@CurrentUser("id") userId: string, @Body() dto: PurchaseDto) {
    return this.vtuService.purchase(userId, TransactionType.CABLE_TV, dto);
  }

  @Post("education/purchase")
  education(@CurrentUser("id") userId: string, @Body() dto: PurchaseDto) {
    return this.vtuService.purchase(userId, TransactionType.EDUCATION, dto);
  }

  @Post("internet/purchase")
  internet(@CurrentUser("id") userId: string, @Body() dto: PurchaseDto) {
    return this.vtuService.purchase(userId, TransactionType.INTERNET, dto);
  }

  @Post("betting/purchase")
  betting(@CurrentUser("id") userId: string, @Body() dto: PurchaseDto) {
    return this.vtuService.purchase(userId, TransactionType.BETTING, dto);
  }

  @Post("government/purchase")
  government(@CurrentUser("id") userId: string, @Body() dto: PurchaseDto) {
    return this.vtuService.purchase(userId, TransactionType.GOVERNMENT, dto);
  }

  @Post("gift-cards/purchase")
  giftCards(@CurrentUser("id") userId: string, @Body() dto: PurchaseDto) {
    return this.vtuService.purchase(userId, TransactionType.GIFT_CARD, dto);
  }

  @Post("bulk-sms/purchase")
  bulkSms(@CurrentUser("id") userId: string, @Body() dto: PurchaseDto) {
    return this.vtuService.purchase(userId, TransactionType.BULK_SMS, dto);
  }

  @Post("recharge-card-printing/purchase")
  rechargeCardPrinting(@CurrentUser("id") userId: string, @Body() dto: PurchaseDto) {
    return this.vtuService.purchase(userId, TransactionType.RECHARGE_CARD_PRINT, dto);
  }
}
