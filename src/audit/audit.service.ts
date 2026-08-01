import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class AuditService {
  private readonly logger = new Logger("AuditService");

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Fire-and-forget: audit writes must never block or fail the calling
   * request. Errors are logged, not thrown.
   */
  log(params: {
    userId?: string | null;
    action: string;
    entityType?: string;
    entityId?: string;
    ipAddress?: string;
    metadata?: Record<string, unknown>;
  }) {
    this.prisma.auditLog
      .create({
        data: {
          userId: params.userId ?? undefined,
          action: params.action,
          entityType: params.entityType,
          entityId: params.entityId,
          ipAddress: params.ipAddress,
          metadata: params.metadata as any,
        },
      })
      .catch((err) => {
        this.logger.error(`Failed to write audit log for action=${params.action}`, err);
      });
  }
}
