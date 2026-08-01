import { Injectable, NotFoundException } from "@nestjs/common";
import { Role, TransactionStatus, TransactionType } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { ResellerService } from "../reseller/reseller.service";
import {
  UpsertPricingDto,
  SuspendUserDto,
  ChangeUserRoleDto,
  UpdateTicketStatusDto,
} from "./dto/admin.dto";

const PURCHASE_TYPES: TransactionType[] = [
  TransactionType.AIRTIME,
  TransactionType.DATA,
  TransactionType.ELECTRICITY,
  TransactionType.CABLE_TV,
  TransactionType.EDUCATION,
  TransactionType.INTERNET,
  TransactionType.BETTING,
  TransactionType.GOVERNMENT,
  TransactionType.GIFT_CARD,
  TransactionType.BULK_SMS,
  TransactionType.RECHARGE_CARD_PRINT,
];

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly resellerService: ResellerService
  ) {}

  /**
   * Single aggregation call for the admin dashboard overview — one round
   * trip instead of the dashboard firing five separate list/count
   * requests on load.
   */
  async overview() {
    const [
      totalUsers,
      totalResellers,
      totalAffiliates,
      walletBalanceAgg,
      purchaseVolumeAgg,
      purchaseCount,
      openTickets,
      last24hTxnCount,
    ] = await this.prisma.$transaction([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { role: Role.RESELLER } }),
      this.prisma.user.count({ where: { role: Role.AFFILIATE } }),
      this.prisma.wallet.aggregate({ _sum: { balance: true } }),
      this.prisma.transaction.aggregate({
        where: { type: { in: PURCHASE_TYPES }, status: TransactionStatus.SUCCESSFUL },
        _sum: { amount: true },
      }),
      this.prisma.transaction.count({
        where: { type: { in: PURCHASE_TYPES }, status: TransactionStatus.SUCCESSFUL },
      }),
      this.prisma.supportTicket.count({ where: { status: "OPEN" } }),
      this.prisma.transaction.count({
        where: { createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
      }),
    ]);

    return {
      totalUsers,
      totalResellers,
      totalAffiliates,
      totalWalletBalance: walletBalanceAgg._sum.balance ?? 0,
      totalPurchaseVolume: purchaseVolumeAgg._sum.amount ?? 0,
      totalPurchaseCount: purchaseCount,
      openSupportTickets: openTickets,
      transactionsLast24h: last24hTxnCount,
    };
  }

  async listUsers(query?: string, page = 1, pageSize = 25) {
    const where = query
      ? {
          OR: [
            { fullName: { contains: query, mode: "insensitive" as const } },
            { email: { contains: query, mode: "insensitive" as const } },
            { phone: { contains: query } },
          ],
        }
      : {};

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          kycTier: true,
          isSuspended: true,
          createdAt: true,
          wallet: { select: { balance: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  async suspendUser(adminId: string, userId: string, dto: SuspendUserDto) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { isSuspended: dto.isSuspended },
    });
    this.audit.log({
      userId: adminId,
      action: dto.isSuspended ? "admin.user.suspend" : "admin.user.unsuspend",
      entityType: "User",
      entityId: userId,
    });
    return user;
  }

  async changeUserRole(adminId: string, userId: string, dto: ChangeUserRoleDto) {
    const user = await this.prisma.user.update({ where: { id: userId }, data: { role: dto.role } });
    this.audit.log({
      userId: adminId,
      action: "admin.user.role_change",
      entityType: "User",
      entityId: userId,
      metadata: { newRole: dto.role },
    });
    return user;
  }

  async listPricing() {
    return this.prisma.servicePricing.findMany({ orderBy: [{ serviceSlug: "asc" }, { providerName: "asc" }] });
  }

  async upsertPricing(adminId: string, dto: UpsertPricingDto) {
    const record = await this.prisma.servicePricing.upsert({
      where: { serviceSlug_providerName: { serviceSlug: dto.serviceSlug, providerName: dto.providerName } },
      update: { retailPrice: dto.retailPrice, resellerPrice: dto.resellerPrice },
      create: dto,
    });
    this.audit.log({
      userId: adminId,
      action: "admin.pricing.upsert",
      entityType: "ServicePricing",
      entityId: record.id,
      metadata: { ...dto },
    });
    return record;
  }

  async listResellers() {
    return this.prisma.resellerProfile.findMany({
      include: { user: { select: { fullName: true, email: true, phone: true } } },
      orderBy: { createdAt: "desc" },
    });
  }

  async approveReseller(adminId: string, userId: string) {
    return this.resellerService.approve(userId).then((profile) => {
      this.audit.log({
        userId: adminId,
        action: "admin.reseller.approve",
        entityType: "ResellerProfile",
        entityId: profile.id,
      });
      return profile;
    });
  }

  async listAffiliates() {
    return this.prisma.affiliateProfile.findMany({
      include: { user: { select: { fullName: true, email: true, referralCode: true } } },
      orderBy: { createdAt: "desc" },
    });
  }

  async listSupportTickets(status?: string) {
    return this.prisma.supportTicket.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: "desc" },
    });
  }

  async updateTicketStatus(adminId: string, ticketId: string, dto: UpdateTicketStatusDto) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new NotFoundException("Ticket not found.");

    const updated = await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: { status: dto.status },
    });
    this.audit.log({
      userId: adminId,
      action: "admin.support.status_update",
      entityType: "SupportTicket",
      entityId: ticketId,
      metadata: { status: dto.status },
    });
    return updated;
  }

  /**
   * Audit log is ADMIN-only — STAFF accounts get a clear restricted
   * message rather than a silent empty list or a generic 403.
   */
  async listAuditLogs(requesterRole: Role, page = 1, pageSize = 50) {
    if (requesterRole !== Role.ADMIN) {
      return {
        restricted: true,
        message: "Audit logs are visible to ADMIN accounts only.",
      };
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        include: { user: { select: { fullName: true, email: true } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.auditLog.count(),
    ]);
    return { restricted: false, items, total, page, pageSize };
  }
}
