import { Module } from "@nestjs/common";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";
import { ResellerModule } from "../reseller/reseller.module";

@Module({
  imports: [ResellerModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
