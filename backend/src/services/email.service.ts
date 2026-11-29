import nodemailer, { Transporter } from 'nodemailer';
import { ENV } from '../config/env';

export interface EmailDispatchResult {
  success: boolean;
  messageId?: string;
  provider: 'SMTP' | 'RESEND' | 'TEST_STREAM';
  error?: string;
}

export class EmailService {
  private static transporter: Transporter | null = null;
  private static testTransporter: Transporter | null = null;

  /**
   * Helper to mask email for security logging (e.g., j***e@example.com)
   * Never prints raw OTPs or unmasked sensitive PII in production.
   */
  public static maskEmail(email: string): string {
    const parts = email.trim().toLowerCase().split('@');
    if (parts.length !== 2) return '***';
    const name = parts[0];
    const domain = parts[1];
    if (name.length <= 2) {
      return `${name[0]}***@${domain}`;
    }
    return `${name[0]}***${name[name.length - 1]}@${domain}`;
  }

  /**
   * Returns a configured nodemailer Transporter based on environment variables
   */
  public static getTransporter(): Transporter {
    if (this.testTransporter) {
      return this.testTransporter;
    }

    if (this.transporter) {
      return this.transporter;
    }

    // 1. Check if standard SMTP is configured
    if (ENV.SMTP_HOST && ENV.SMTP_USER && ENV.SMTP_PASS) {
      this.transporter = nodemailer.createTransport({
        host: ENV.SMTP_HOST,
        port: ENV.SMTP_PORT,
        secure: ENV.SMTP_SECURE,
        auth: {
          user: ENV.SMTP_USER,
          pass: ENV.SMTP_PASS,
        },
        tls: {
          rejectUnauthorized: ENV.NODE_ENV === 'production',
        },
      });
      return this.transporter;
    }

    // 2. Check if Resend API Key is provided for Resend SMTP relay
    if (ENV.RESEND_API_KEY) {
      this.transporter = nodemailer.createTransport({
        host: 'smtp.resend.com',
        port: 465,
        secure: true,
        auth: {
          user: 'resend',
          pass: ENV.RESEND_API_KEY,
        },
      });
      return this.transporter;
    }

    // 3. In automated test environment without external SMTP creds, provide stream/json transporter
    if (process.env.NODE_ENV === 'test' || ENV.NODE_ENV === 'test') {
      this.transporter = nodemailer.createTransport({
        jsonTransport: true,
      });
      return this.transporter;
    }

    throw new Error(
      'Email delivery provider not configured. Please configure SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS (or RESEND_API_KEY) in backend/.env.'
    );
  }

  /**
   * Overrides transporter for testing failure scenarios or custom assertions
   */
  public static setTransporterForTesting(customTransporter: Transporter | null): void {
    this.testTransporter = customTransporter;
  }

  /**
   * Checks if an email delivery provider is configured
   */
  public static isConfigured(): boolean {
    if (this.testTransporter) return true;
    if (ENV.SMTP_HOST && ENV.SMTP_USER && ENV.SMTP_PASS) return true;
    if (ENV.RESEND_API_KEY) return true;
    if (ENV.NODE_ENV === 'test') return true;
    return false;
  }

  /**
   * Dispatches a 6-digit OTP verification email to the user
   */
  public static async sendOtpEmail(to: string, otp: string): Promise<EmailDispatchResult> {
    const masked = this.maskEmail(to);

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(to.trim())) {
      throw new Error(`Invalid recipient email address: ${masked}`);
    }

    let transporter: Transporter;
    try {
      transporter = this.getTransporter();
    } catch (configErr: unknown) {
      const msg = configErr instanceof Error ? configErr.message : 'Email provider configuration error.';
      console.error(`[TrustHire Email] Configuration Error for recipient ${masked}: ${msg}`);
      throw new Error(msg);
    }

    const fromAddress = ENV.EMAIL_FROM || 'TrustHire Security <no-reply@trusthire.io>';
    const subject = 'Your TrustHire Verification Code';

    const textContent = [
      'TrustHire Recruitment Offer Verification',
      '----------------------------------------',
      `Your verification code is: ${otp}`,
      '',
      'This code will expire in 10 minutes.',
      'If you did not request this verification, please ignore this email.',
      '',
      'Security Note: TrustHire staff will never ask you for this verification code.',
    ].join('\n');

    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>TrustHire Verification Code</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #0f172a; margin: 0; padding: 24px; }
    .container { max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
    .header { background: #0f172a; color: #ffffff; padding: 24px; text-align: center; }
    .header h1 { margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.025em; }
    .content { padding: 32px 24px; text-align: center; }
    .code-box { display: inline-block; background: #f1f5f9; border: 2px dashed #0284c7; border-radius: 8px; padding: 14px 28px; margin: 24px 0; font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #0f172a; }
    .instructions { font-size: 14px; color: #475569; line-height: 1.6; margin: 0 0 16px; }
    .warning { font-size: 12px; color: #64748b; background: #f8fafc; border-radius: 6px; padding: 12px; margin-top: 24px; text-align: left; }
    .footer { padding: 16px 24px; background: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>TrustHire Security Verification</h1>
    </div>
    <div class="content">
      <p class="instructions">Enter the following 6-digit verification code to authenticate your email address for offer letter upload:</p>
      <div class="code-box">${otp}</div>
      <p class="instructions">This code is valid for <strong>10 minutes</strong>. Do not share this code with anyone.</p>
      <div class="warning">
        <strong>Security Notice:</strong> If you did not initiate this request on the TrustHire platform, no further action is required.
      </div>
    </div>
    <div class="footer">
      &copy; ${new Date().getFullYear()} TrustHire Platform. Automated verification dispatch.
    </div>
  </div>
</body>
</html>
    `.trim();

    try {
      const info = await transporter.sendMail({
        from: fromAddress,
        to: to.trim().toLowerCase(),
        subject,
        text: textContent,
        html: htmlContent,
      });

      console.log(`[TrustHire Email] Verification email dispatched successfully to ${masked}. (MessageId: ${info.messageId || 'sent'})`);

      return {
        success: true,
        messageId: info.messageId,
        provider: ENV.RESEND_API_KEY ? 'RESEND' : (ENV.SMTP_HOST ? 'SMTP' : 'TEST_STREAM'),
      };
    } catch (sendErr: unknown) {
      const errMsg = sendErr instanceof Error ? sendErr.message : String(sendErr);
      console.error(`[TrustHire Email] Delivery failure for ${masked}: ${errMsg}`);
      throw new Error(`Email delivery failed: ${errMsg}`);
    }
  }
}
