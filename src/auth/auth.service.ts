import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcrypt";
import { randomBytes } from "crypto";

import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { EmailService } from "../email/email.service";

import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { SetTransactionPinDto } from "./dto/set-pin.dto";

const SALT_ROUNDS = 12;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    private readonly emailService: EmailService,
  ) {}

  private generateReferralCode(fullName: string) {
    const base =
      fullName.split(" ")[0]?.toUpperCase().slice(0, 5) || "SKY";

    return `${base}${randomBytes(3)
      .toString("hex")
      .toUpperCase()}`;
  }

  private issueToken(user: {
    id: string;
    email: string;
    role: string;
  }) {
    return this.jwt.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
  }

  async register(dto: RegisterDto, ipAddress?: string) {
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: dto.email },
          { phone: dto.phone },
        ],
      },
    });

    if (existing) {
      this.audit.log({
        action: "auth.register.failed",
        ipAddress,
        metadata: {
          reason: "email_or_phone_taken",
          email: dto.email,
        },
      });

      throw new ConflictException(
        "An account with this email or phone number already exists."
      );
    }

    let referredById: string | undefined;

    if (dto.referralCode) {
      const referrer =
        await this.prisma.user.findUnique({
          where: {
            referralCode: dto.referralCode,
          },
        });

      if (referrer) {
        referredById = referrer.id;
      }
    }

    const passwordHash = await bcrypt.hash(
      dto.password,
      SALT_ROUNDS,
    );

    const user = await this.prisma.user.create({
      data: {
        fullName: dto.fullName,
        email: dto.email,
        phone: dto.phone,
        passwordHash,
        referralCode: this.generateReferralCode(
          dto.fullName,
        ),
        referredById,
        wallet: {
          create: {
            balance: 0,
          },
        },
      },
    });

    const verificationToken =
      randomBytes(32).toString("hex");

    await this.prisma.emailVerificationToken.create({
      data: {
        token: verificationToken,
        userId: user.id,
        expiresAt: new Date(
          Date.now() + 1000 * 60 * 60 * 24,
        ),
      },
    });

    await this.emailService.sendVerificationEmail(
      user.email,
      user.fullName,
      verificationToken,
    );

    if (referredById) {
      await this.prisma.affiliateProfile
        .update({
          where: {
            userId: referredById,
          },
          data: {
            totalReferrals: {
              increment: 1,
            },
          },
        })
        .catch(() => {});
    }

    this.audit.log({
      userId: user.id,
      action: "auth.register.success",
      entityType: "User",
      entityId: user.id,
      ipAddress,
    });

    return {
      id: user.id,
      email: user.email,
      message:
        "Account created. Please verify your email.",
    };
  }

  async login(dto: LoginDto, ipAddress?: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: dto.identifier },
          { phone: dto.identifier },
        ],
      },
    });

    if (
      !user ||
      !(await bcrypt.compare(
        dto.password,
        user.passwordHash,
      ))
    ) {
      this.audit.log({
        userId: user?.id,
        action: "auth.login.failed",
        ipAddress,
        metadata: {
          identifier: dto.identifier,
        },
      });

      throw new UnauthorizedException(
        "Incorrect email/phone or password."
      );
    }

    if (user.isSuspended) {
      this.audit.log({
        userId: user.id,
        action: "auth.login.blocked_suspended",
        ipAddress,
      });

      throw new UnauthorizedException(
        "This account has been suspended. Contact support."
      );
    }

    if (!user.emailVerifiedAt) {
      throw new UnauthorizedException(
        "Please verify your email address before signing in."
      );
    }

    this.audit.log({
      userId: user.id,
      action: "auth.login.success",
      ipAddress,
    });

    return {
      accessToken: this.issueToken(user),
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        kycTier: user.kycTier,
      },
    };
  }

  async verifyEmail(token: string) {
    if (!token) {
      throw new BadRequestException(
        "Verification token is required."
      );
    }

    const verification =
      await this.prisma.emailVerificationToken.findUnique({
        where: {
          token,
        },
        include: {
          user: true,
        },
      });

    if (!verification) {
      throw new BadRequestException(
        "Invalid verification link."
      );
    }

    if (verification.expiresAt < new Date()) {
      await this.prisma.emailVerificationToken.delete({
        where: {
          id: verification.id,
        },
      });

      throw new BadRequestException(
        "Verification link has expired."
      );
    }

    await this.prisma.user.update({
      where: {
        id: verification.userId,
      },
      data: {
        emailVerifiedAt: new Date(),
      },
    });

    await this.prisma.emailVerificationToken.delete({
      where: {
        id: verification.id,
      },
    });

    this.audit.log({
      userId: verification.userId,
      action: "auth.email.verified",
      entityType: "User",
      entityId: verification.userId,
    });

    return {
      success: true,
      message:
        "Email verified successfully. You can now sign in.",
    };
  }

  async setTransactionPin(
    userId: string,
    dto: SetTransactionPinDto,
    ipAddress?: string,
  ) {
    const pinHash = await bcrypt.hash(
      dto.pin,
      SALT_ROUNDS,
    );

    await this.prisma.user.update({
      where: {
        id: userId,
      },
      data: {
        transactionPinHash: pinHash,
      },
    });

    this.audit.log({
      userId,
      action: "auth.pin.set",
      ipAddress,
    });

    return {
      message:
        "Transaction PIN set successfully.",
    };
  }

  async verifyTransactionPin(
    userId: string,
    pin: string,
  ) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
    });

    if (!user?.transactionPinHash) {
      throw new BadRequestException(
        "Set a transaction PIN before making payments."
      );
    }

    const valid = await bcrypt.compare(
      pin,
      user.transactionPinHash,
    );

    if (!valid) {
      this.audit.log({
        userId,
        action: "auth.pin.verify_failed",
      });

      throw new UnauthorizedException(
        "Incorrect transaction PIN."
      );
    }

    return true;
  }

  async loginWithGoogle(profile: {
    googleId: string;
    email: string;
    fullName: string;
  }) {
    let user =
      await this.prisma.user.findUnique({
        where: {
          googleId: profile.googleId,
        },
      });

    if (!user) {
      user =
        await this.prisma.user.findUnique({
          where: {
            email: profile.email,
          },
        });

      if (user) {
        user =
          await this.prisma.user.update({
            where: {
              id: user.id,
            },
            data: {
              googleId: profile.googleId,
            },
          });
      } else {
        user =
          await this.prisma.user.create({
            data: {
              fullName:
                profile.fullName ||
                "SkyNet User",
              email: profile.email,
              phone: `pending-${randomBytes(4).toString(
                "hex",
              )}`,
              passwordHash: await bcrypt.hash(
                randomBytes(16).toString("hex"),
                SALT_ROUNDS,
              ),
              googleId: profile.googleId,
              emailVerifiedAt: new Date(),
              referralCode:
                this.generateReferralCode(
                  profile.fullName || "SKY",
                ),
              wallet: {
                create: {
                  balance: 0,
                },
              },
            },
          });
      }
    }

    this.audit.log({
      userId: user.id,
      action: "auth.login.google",
    });

    return {
      accessToken: this.issueToken(user),
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    };
  }
}