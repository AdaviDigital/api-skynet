import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { ContactDto } from "./dto/contact.dto";

@Injectable()
export class SupportService {
  constructor(private readonly prisma: PrismaService) {}

  async submitContact(dto: ContactDto, userId?: string) {
    const ticket = await this.prisma.supportTicket.create({
      data: {
        userId,
        name: dto.name,
        email: dto.email,
        subject: dto.subject || "General enquiry",
        message: dto.message,
      },
    });
    // In production: notify support via email/Slack here.
    return { message: "Message received. We'll get back to you shortly.", ticketId: ticket.id };
  }
}
