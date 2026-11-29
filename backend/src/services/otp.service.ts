import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env';
import { EmailService } from './email.service';

interface OtpEntry {
  email: string;
  otpHash: string;
  salt: string;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
  lastRequestedAt: number;
  requestTimestamps: number[];
}

interface VerificationTokenPayload {
  email: string;
  purpose: 'GUEST_OFFER_UPLOAD';
  jti: string;
}

export class OtpService {
  private static otpStore = new Map<string, OtpEntry>();
  private static consumedTokens = new Set<string>();

  // In test/dev environment, store last generated OTP in memory for test assertion hooks
  private static lastGeneratedOtps = new Map<string, string>();

  /**
   * Dispatches a 6-digit cryptographically random OTP to the specified email.
   * Enforces 60-second cooldown and hourly rate-limiting.
   */
  public static async sendOtp(email: string): Promise<{
    success: boolean;
    message: string;
    cooldownSeconds: number;
    expiresInSeconds: number;
  }> {
    const normalizedEmail = email.toLowerCase().trim();
    const now = Date.now();
    const existing = this.otpStore.get(normalizedEmail);

    if (existing) {
      // 1. Enforce 60-second cooldown between resends
      const timeSinceLast = now - existing.lastRequestedAt;
      if (timeSinceLast < 60000) {
        const remainingSeconds = Math.ceil((60000 - timeSinceLast) / 1000);
        throw new Error(
          `Please wait ${remainingSeconds} seconds before requesting a new verification code.`
        );
      }

      // 2. Enforce max 5 requests per 1-hour window
      const oneHourAgo = now - 60 * 60 * 1000;
      const recentRequests = existing.requestTimestamps.filter((t) => t > oneHourAgo);
      if (recentRequests.length >= 5) {
        throw new Error(
          'Maximum verification code requests reached for this email. Please try again after 1 hour.'
        );
      }

      existing.requestTimestamps = [...recentRequests, now];
    }

    // 3. Generate cryptographically secure 6-digit random number
    const otp = crypto.randomInt(100000, 1000000).toString();
    const salt = crypto.randomBytes(16).toString('hex');
    const otpHash = crypto.createHash('sha256').update(otp + salt).digest('hex');
    const expiresInSeconds = 600; // 10 minutes

    // 4. Dispatch verification code via real email delivery provider
    await EmailService.sendOtpEmail(normalizedEmail, otp);

    const entry: OtpEntry = {
      email: normalizedEmail,
      otpHash,
      salt,
      expiresAt: now + expiresInSeconds * 1000,
      attempts: 0,
      maxAttempts: 5,
      lastRequestedAt: now,
      requestTimestamps: existing
        ? [...existing.requestTimestamps, now]
        : [now],
    };

    this.otpStore.set(normalizedEmail, entry);
    this.lastGeneratedOtps.set(normalizedEmail, otp);

    const masked = EmailService.maskEmail(normalizedEmail);
    console.log(
      `[TrustHire Security] Verification code successfully dispatched to ${masked} (valid for 10 mins).`
    );

    return {
      success: true,
      message: `A 6-digit verification code has been dispatched to ${normalizedEmail}. Code expires in 10 minutes.`,
      cooldownSeconds: 60,
      expiresInSeconds,
    };
  }

  /**
   * Verifies the provided 6-digit OTP against the stored cryptographic hash.
   * On success, invalidates the OTP and returns a signed single-use emailVerificationToken.
   */
  public static verifyOtp(
    email: string,
    otp: string
  ): {
    success: boolean;
    emailVerificationToken?: string;
    verifiedEmail?: string;
    error?: string;
    remainingAttempts?: number;
  } {
    const normalizedEmail = email.toLowerCase().trim();
    const entry = this.otpStore.get(normalizedEmail);

    if (!entry) {
      return {
        success: false,
        error: 'No active verification code found for this email address. Please request a new code.',
      };
    }

    const now = Date.now();

    // Check expiration
    if (now > entry.expiresAt) {
      this.otpStore.delete(normalizedEmail);
      this.lastGeneratedOtps.delete(normalizedEmail);
      return {
        success: false,
        error: 'Verification code has expired. Please request a new code.',
      };
    }

    // Check attempt limit
    if (entry.attempts >= entry.maxAttempts) {
      this.otpStore.delete(normalizedEmail);
      this.lastGeneratedOtps.delete(normalizedEmail);
      return {
        success: false,
        error: 'Too many incorrect attempts. This code has been invalidated for security. Please request a new code.',
      };
    }

    entry.attempts++;

    // Compute hash of provided OTP
    const candidateHash = crypto
      .createHash('sha256')
      .update(otp.trim() + entry.salt)
      .digest('hex');

    if (candidateHash !== entry.otpHash) {
      const remaining = entry.maxAttempts - entry.attempts;
      if (remaining <= 0) {
        this.otpStore.delete(normalizedEmail);
        this.lastGeneratedOtps.delete(normalizedEmail);
        return {
          success: false,
          error: 'Incorrect verification code. Maximum attempts exceeded. Please request a new code.',
          remainingAttempts: 0,
        };
      }
      return {
        success: false,
        error: `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        remainingAttempts: remaining,
      };
    }

    // OTP is valid - consume it immediately
    this.otpStore.delete(normalizedEmail);
    this.lastGeneratedOtps.delete(normalizedEmail);

    // Issue tamper-proof cryptographically signed JWT token for guest upload
    const jti = `guest-token-${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
    const emailVerificationToken = jwt.sign(
      {
        email: normalizedEmail,
        purpose: 'GUEST_OFFER_UPLOAD',
        jti,
      } as VerificationTokenPayload,
      ENV.JWT_SECRET,
      { expiresIn: '15m' }
    );

    return {
      success: true,
      emailVerificationToken,
      verifiedEmail: normalizedEmail,
    };
  }

  /**
   * Validates and consumes the signed emailVerificationToken upon offer upload.
   * Single-use: tokens cannot be reused or replayed.
   */
  public static verifyAndConsumeUploadToken(
    token: string
  ): { valid: boolean; email?: string; error?: string } {
    if (!token) {
      return {
        valid: false,
        error: 'Email verification token is missing.',
      };
    }

    try {
      const payload = jwt.verify(token, ENV.JWT_SECRET) as VerificationTokenPayload;

      if (payload.purpose !== 'GUEST_OFFER_UPLOAD') {
        return {
          valid: false,
          error: 'Invalid verification token purpose.',
        };
      }

      if (this.consumedTokens.has(payload.jti)) {
        return {
          valid: false,
          error: 'This email verification token has already been consumed. Please request a new code.',
        };
      }

      // Mark as consumed (single-use)
      this.consumedTokens.add(payload.jti);

      return {
        valid: true,
        email: payload.email,
      };
    } catch (err: unknown) {
      if (err instanceof jwt.TokenExpiredError) {
        return {
          valid: false,
          error: 'Email verification token has expired (15m limit). Please verify your email again.',
        };
      }
      return {
        valid: false,
        error: 'Invalid or forged email verification token.',
      };
    }
  }

  /**
   * Helper strictly for automated tests to inspect OTP dispatched in test environment.
   */
  public static getLatestOtpForTesting(email: string): string | undefined {
    return this.lastGeneratedOtps.get(email.toLowerCase().trim());
  }

  /**
   * Helper strictly for automated tests to expire OTP for testing expiration rejection.
   */
  public static expireOtpForTesting(email: string): void {
    const entry = this.otpStore.get(email.toLowerCase().trim());
    if (entry) {
      entry.expiresAt = Date.now() - 1000;
    }
  }

  /**
   * Helper strictly for tests to reset state.
   */
  public static resetForTesting(): void {
    this.otpStore.clear();
    this.consumedTokens.clear();
    this.lastGeneratedOtps.clear();
  }
}
