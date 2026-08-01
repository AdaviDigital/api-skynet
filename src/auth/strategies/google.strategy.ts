import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { Strategy, VerifyCallback } from "passport-google-oauth20";

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, "google") {
  constructor() {
    super({
      clientID: process.env.GOOGLE_CLIENT_ID || "not-configured",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "not-configured",
      callbackURL: process.env.GOOGLE_CALLBACK_URL || "http://localhost:4000/v1/auth/google/callback",
      scope: ["email", "profile"],
    });
  }

  validate(_accessToken: string, _refreshToken: string, profile: any, done: VerifyCallback) {
    const { name, emails, id } = profile;
    const user = {
      googleId: id,
      email: emails?.[0]?.value,
      fullName: `${name?.givenName ?? ""} ${name?.familyName ?? ""}`.trim(),
    };
    done(null, user);
  }
}
