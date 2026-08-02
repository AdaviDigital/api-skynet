import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { Request } from "express";
import { AuthService } from "./auth.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { SetTransactionPinDto } from "./dto/set-pin.dto";
import { Public } from "../common/decorators/public.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post("register")
  register(@Body() dto: RegisterDto, @Req() req: Request) {
    return this.authService.register(dto, req.ip);
  }

  @Public()
  @Post("login")
  login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.authService.login(dto, req.ip);
  }

  /**
   * Verify email address
   * Example:
   * GET /v1/auth/verify-email?token=xxxxxxxxxxxxxxxx
   */
  @Public()
  @Get("verify-email")
  verifyEmail(@Query("token") token: string) {
    return this.authService.verifyEmail(token);
  }

  @Post("pin")
  setPin(
    @CurrentUser("id") userId: string,
    @Body() dto: SetTransactionPinDto,
    @Req() req: Request,
  ) {
    return this.authService.setTransactionPin(userId, dto, req.ip);
  }

  // Google OAuth: requires GOOGLE_CLIENT_ID/SECRET configured
  @Public()
  @Get("google")
  @UseGuards(AuthGuard("google"))
  googleAuth() {
    // Passport redirects to Google's consent screen.
  }

  @Public()
  @Get("google/callback")
  @UseGuards(AuthGuard("google"))
  async googleCallback(@Req() req: Request) {
    return this.authService.loginWithGoogle(req.user as any);
  }
}