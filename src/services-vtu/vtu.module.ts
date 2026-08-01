import { Module } from "@nestjs/common";
import { VtuController } from "./vtu.controller";
import { VtuService } from "./vtu.service";
import { VtuAggregatorClient } from "./providers/vtu-aggregator.client";
import { WalletModule } from "../wallet/wallet.module";
import { AuthModule } from "../auth/auth.module";

@Module({
  imports: [WalletModule, AuthModule],
  controllers: [VtuController],
  providers: [VtuService, VtuAggregatorClient],
})
export class VtuModule {}
