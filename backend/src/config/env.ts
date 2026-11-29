import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(5000),
  JWT_SECRET: z.string().default('trusthire-secure-jwt-secret-key-promptwars-2026'),
  JWT_EXPIRES_IN: z.string().default('24h'),
  JWT_REFRESH_SECRET: z.string().default('trusthire-refresh-secret-key-promptwars-2026'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  DATABASE_URL: z.string().optional(),
  DIRECT_URL: z.string().optional(),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_STORAGE_BUCKET_OFFERS: z.string().default('offer-letters'),
  SUPABASE_STORAGE_BUCKET_EVIDENCE: z.string().default('fraud-evidence'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(15 * 60 * 1000), // 15 mins
  RATE_LIMIT_MAX: z.coerce.number().default(200), // max requests per window
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_SECURE: z.coerce.boolean().default(false),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default('TrustHire Security <no-reply@trusthire.io>'),
  RESEND_API_KEY: z.string().optional(),
});

const parsedEnv = EnvSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.warn('⚠️ Environment validation warnings:', parsedEnv.error.format());
}

export const ENV = parsedEnv.success
  ? parsedEnv.data
  : {
      NODE_ENV: (process.env.NODE_ENV as 'development' | 'production' | 'test') || 'development',
      PORT: parseInt(process.env.PORT || '5000', 10),
      JWT_SECRET: process.env.JWT_SECRET || 'trusthire-secure-jwt-secret-key-promptwars-2026',
      JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',
      JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'trusthire-refresh-secret-key-promptwars-2026',
      JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
      DATABASE_URL: process.env.DATABASE_URL,
      DIRECT_URL: process.env.DIRECT_URL,
      SUPABASE_URL: process.env.SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
      SUPABASE_STORAGE_BUCKET_OFFERS: process.env.SUPABASE_STORAGE_BUCKET_OFFERS || 'offer-letters',
      SUPABASE_STORAGE_BUCKET_EVIDENCE: process.env.SUPABASE_STORAGE_BUCKET_EVIDENCE || 'fraud-evidence',
      CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:3000',
      RATE_LIMIT_WINDOW_MS: 15 * 60 * 1000,
      RATE_LIMIT_MAX: 200,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
      SMTP_SECURE: process.env.SMTP_SECURE === 'true',
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASS: process.env.SMTP_PASS,
      EMAIL_FROM: process.env.EMAIL_FROM || 'TrustHire Security <no-reply@trusthire.io>',
      RESEND_API_KEY: process.env.RESEND_API_KEY,
    };
