import { BadRequestException, Injectable } from "@nestjs/common";
import { Role, TransactionType } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { WalletService } from "../wallet/wallet.service";
import { AuditService } from "../audit/audit.service";

const MIN_PAYOUT = 5000;

@Injectable()
export class AffiliateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
    private readonly audit: AuditService
  ) {}

  async join(userId: string) {
    const existing = await this.prisma.affiliateProfile.findUnique({ where: { userId } });
    if (existing) throw new BadRequestException("You are already in the affiliate program.");

    const profile = await this.prisma.affiliateProfile.create({ data: { userId } });
    await this.prisma.user.update({ where: { id: userId }, data: { role: Role.AFFILIATE } });

    this.audit.log({ userId, action: "affiliate.join", entityType: "AffiliateProfile", entityId: profile.id });
    return profile;
  }

  async dashboard(userId: string) {
    const [profile, user] = await Promise.all([
      this.prisma.affiliateProfile.findUnique({ where: { userId } }),
      this.prisma.user.findUnique({ where: { id: userId }, select: { referralCode: true } }),
    ]);
    if (!profile) throw new BadRequestException("No affiliate profile found. Join the program first.");

    const referrals = await this.prisma.user.findMany({
      where: { referredById: userId },
      select: { id: true, fullName: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    return {
      profile,
      referralCode: user?.referralCode,
      referralLink: `https://skynetng.com/register?ref=${user?.referralCode}`,
      recentReferrals: referrals,
    };
  }

  async requestWithdrawal(userId: string) {
    const profile = await this.prisma.affiliateProfile.findUnique({ where: { userId } });
    if (!profile) throw new BadRequestException("No affiliate profile found.");
    if (Number(profile.pendingPayout) < MIN_PAYOUT) {
      throw new BadRequestException(`Minimum payout is ₦${MIN_PAYOUT.toLocaleString()}.`);
    }

    const amount = Number(profile.pendingPayout);

    await this.wallet.credit({
      userId,
      amount,
      type: TransactionType.COMMISSION_PAYOUT,
      description: "Affiliate commission payout",
    });

    await this.prisma.affiliateProfile.update({
      where: { userId },
      data: { pendingPayout: 0 },
    });

    this.audit.log({ userId, action: "affiliate.withdrawal", metadata: { amount } });

    return { message: "Commission credited to your wallet.", amount };
  }
}
