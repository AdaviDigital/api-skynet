import { Injectable, Logger } from "@nestjs/common";
import { Resend } from "resend";

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  private readonly resend = new Resend(process.env.RESEND_API_KEY);

  async sendVerificationEmail(
    email: string,
    fullName: string,
    token: string,
  ) {
    const verifyUrl = `${process.env.APP_URL}/verify-email?token=${token}`;

    try {
      const { data, error } = await this.resend.emails.send({
        from: process.env.FROM_EMAIL!,
        to: email,
        subject: "Verify your SkyNet account",
        html: `
          <div style="font-family:Arial,sans-serif;padding:30px;max-width:600px;margin:auto">
            <h2 style="color:#0F172A">Welcome to SkyNet</h2>

            <p>Hello <strong>${fullName}</strong>,</p>

            <p>
              Thank you for creating your SkyNet account.
            </p>

            <p>
              Click the button below to verify your email address.
            </p>

            <div style="margin:35px 0">
              <a
                href="${verifyUrl}"
                style="
                  background:#2563EB;
                  color:#ffffff;
                  padding:14px 28px;
                  border-radius:8px;
                  text-decoration:none;
                  font-weight:bold;
                "
              >
                Verify Email
              </a>
            </div>

            <p>
              Or copy and paste this link into your browser:
            </p>

            <p>
              <a href="${verifyUrl}">
                ${verifyUrl}
              </a>
            </p>

            <hr />

            <p style="font-size:13px;color:#666">
              This verification link expires in 24 hours.
            </p>

            <p style="font-size:13px;color:#666">
              If you didn't create this account, you can safely ignore this email.
            </p>

            <br />

            <p>
              Regards,<br>
              <strong>SkyNet Team</strong>
            </p>
          </div>
        `,
      });

      if (error) {
        this.logger.error(error);
        throw new Error(error.message);
      }

      this.logger.log(`Verification email sent to ${email}`);

      return data;
    } catch (err) {
      this.logger.error("Failed to send verification email", err);

      throw err;
    }
  }
}