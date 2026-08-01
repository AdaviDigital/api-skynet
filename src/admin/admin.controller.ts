import { Body, Controller, Get, Param, Patch, Post, Put, Query } from "@nestjs/common";
import { Role } from "@prisma/client";
import { AdminService } from "./admin.service";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import {
  UpsertPricingDto,
  SuspendUserDto,
  ChangeUserRoleDto,
  UpdateTicketStatusDto,
} from "./dto/admin.dto";

@Roles(Role.ADMIN, Role.STAFF)
@Controller("admin")
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get("analytics/overview")
  overview() {
    return this.adminService.overview();
  }

  @Get("users")
  listUsers(@Query("query") query?: string, @Query("page") page?: string) {
    return this.adminService.listUsers(query, Number(page) || 1);
  }

  @Patch("users/:id/suspend")
  suspendUser(
    @CurrentUser("id") adminId: string,
    @Param("id") userId: string,
    @Body() dto: SuspendUserDto
  ) {
    return this.adminService.suspendUser(adminId, userId, dto);
  }

  @Roles(Role.ADMIN)
  @Patch("users/:id/role")
  changeRole(
    @CurrentUser("id") adminId: string,
    @Param("id") userId: string,
    @Body() dto: ChangeUserRoleDto
  ) {
    return this.adminService.changeUserRole(adminId, userId, dto);
  }

  @Get("pricing")
  listPricing() {
    return this.adminService.listPricing();
  }

  @Put("pricing")
  upsertPricing(@CurrentUser("id") adminId: string, @Body() dto: UpsertPricingDto) {
    return this.adminService.upsertPricing(adminId, dto);
  }

  @Get("reseller")
  listResellers() {
    return this.adminService.listResellers();
  }

  @Post("reseller/:userId/approve")
  approveReseller(@CurrentUser("id") adminId: string, @Param("userId") userId: string) {
    return this.adminService.approveReseller(adminId, userId);
  }

  @Get("affiliate")
  listAffiliates() {
    return this.adminService.listAffiliates();
  }

  @Get("support")
  listSupportTickets(@Query("status") status?: string) {
    return this.adminService.listSupportTickets(status);
  }

  @Patch("support/:id")
  updateTicket(
    @CurrentUser("id") adminId: string,
    @Param("id") ticketId: string,
    @Body() dto: UpdateTicketStatusDto
  ) {
    return this.adminService.updateTicketStatus(adminId, ticketId, dto);
  }

  @Get("audit-logs")
  auditLogs(@CurrentUser("role") role: Role, @Query("page") page?: string) {
    return this.adminService.listAuditLogs(role, Number(page) || 1);
  }
}
