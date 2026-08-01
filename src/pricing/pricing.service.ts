import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class PricingService {
  constructor(private readonly prisma: PrismaService) {}

  async list(serviceSlug?: string) {
    return this.prisma.servicePricing.findMany({
      where: { isActive: true, ...(serviceSlug ? { serviceSlug } : {}) },
      orderBy: [{ serviceSlug: "asc" }, { providerName: "asc" }],
    });
  }
}
