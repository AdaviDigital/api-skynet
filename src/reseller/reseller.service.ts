import { BadRequestException, Injectable } from "@nestjs/common";
import { randomBytes } from "crypto";
import { Role, TransactionType } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";

@Injectable()
export class ResellerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  async apply(userId: string, businessName: string) {
    const existing = await this.prisma.resellerProfile.findUnique({ where: { userId } });
    if (existing) throw new BadRequestException("You have already applied for reseller access.");

    const profile = await this.prisma.resellerProfile.create({
      data: { userId, businessName },
    });

    this.audit.log({ userId, action: "reseller.apply", entityType: "ResellerProfile", entityId: profile.id });

    return {
      message: "Application received. Approval is reviewed by the SkyNet team, typically within 24 hours.",
      profile,
    };
  }

  async approve(userId: string) {
    const apiKey = `sk_reseller_${randomBytes(16).toString("hex")}`;
    const profile = await this.prisma.resellerProfile.update({
      where: { userId },
      data: { approved: true, apiKey, wholesaleDiscount: 2.5 },
    });
    await this.prisma.user.update({ where: { id: userId }, data: { role: Role.RESELLER } });
    this.audit.log({ userId, action: "reseller.approved", entityType: "ResellerProfile", entityId: profile.id });
    return profile;
  }

  async dashboard(userId: string) {
    const profile = await this.prisma.resellerProfile.findUnique({ where: { userId } });
    if (!profile) throw new BadRequestException("No reseller profile found. Apply first.");

    const purchaseTypes: TransactionType[] = [
      TransactionType.AIRTIME,
      TransactionType.DATA,
      TransactionType.ELECTRICITY,
      TransactionType.CABLE_TV,
    ];

    const [totalVolume, txnCount] = await this.prisma.$transaction([
      this.prisma.transaction.aggregate({
        where: { userId, type: { in: purchaseTypes }, status: "SUCCESSFUL" },
        _sum: { amount: true },
      }),
      this.prisma.transaction.count({
        where: { userId, type: { in: purchaseTypes }, status: "SUCCESSFUL" },
      }),
    ]);

    return {
      profile,
      totalVolume: totalVolume._sum.amount ?? 0,
      transactionCount: txnCount,
    };
  }
}
