import { Body, Controller, Get, Post, Query, Req } from "@nestjs/common";
import { Request } from "express";
import { WalletService } from "./wallet.service";
import { TransferDto } from "./dto/transfer.dto";
import { CurrentUser } from "../common/decorators/current-user.decorator";

@Controller("wallet")
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get("balance")
  balance(@CurrentUser("id") userId: string) {
    return this.walletService.getBalance(userId);
  }

  @Get("transactions")
  transactions(
    @CurrentUser("id") userId: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string
  ) {
    return this.walletService.listTransactions(userId, Number(page) || 1, Number(pageSize) || 20);
  }

  @Post("transfer")
  transfer(@CurrentUser("id") userId: string, @Body() dto: TransferDto, @Req() req: Request) {
    return this.walletService.transfer(userId, dto, req.ip);
  }
}
