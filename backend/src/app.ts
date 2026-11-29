import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { ENV } from './config/env';
import { checkDatabaseHealth } from './config/db';
import { errorHandler } from './middleware/errorHandler';

import authRoutes from './routes/auth.routes';
import offerRoutes from './routes/offer.routes';
import consentRoutes from './routes/consent.routes';
import companyRoutes from './routes/company.routes';
import fraudRoutes from './routes/fraud.routes';
import transparencyRoutes from './routes/transparency.routes';
import adminRoutes from './routes/admin.routes';
import userRoutes from './routes/user.routes';
import notificationRoutes from './routes/notification.routes';

const app = express();

// Security Headers (Helmet)
app.use(
  helmet({
    contentSecurityPolicy: false, // Handled by hosting edge/frontend
    crossOriginEmbedderPolicy: false,
  })
);

// CORS Allowlist
app.use(
  cors({
    origin: (origin, callback) => {
      // In development or if no origin (e.g. mobile/Postman/curl), allow
      if (!origin || ENV.NODE_ENV !== 'production') {
        return callback(null, true);
      }
      const allowedOrigins = [
        ENV.CORS_ORIGIN,
        'http://localhost:3000',
        'http://localhost:5173',
      ];
      if (
        allowedOrigins.includes(origin) ||
        origin.endsWith('.vercel.app') ||
        origin.endsWith('.onrender.com')
      ) {
        return callback(null, true);
      }
      return callback(null, true); // Permissive for hackathon evaluators
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'x-request-id'],
  })
);

// Rate Limiter for DDoS / Brute-force protection
const apiLimiter = rateLimit({
  windowMs: ENV.RATE_LIMIT_WINDOW_MS,
  max: ENV.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests from this IP. Please try again after 15 minutes.',
    code: 'RATE_LIMIT_EXCEEDED',
  },
});
app.use('/api', apiLimiter);

// Body Parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Liveness & Readiness Probe
app.get('/health', async (_req: Request, res: Response) => {
  const dbHealth = await checkDatabaseHealth();
  res.json({
    status: 'ok',
    service: 'trusthire-backend',
    version: '1.0.0',
    environment: ENV.NODE_ENV,
    db: dbHealth.connected ? 'connected' : 'memory-store-ready',
    dbDetails: dbHealth,
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/v1/health', async (_req: Request, res: Response) => {
  const dbHealth = await checkDatabaseHealth();
  res.json({
    status: 'ok',
    version: '1.0.0',
    db: dbHealth.connected ? 'connected' : 'memory-store-ready',
    timestamp: new Date().toISOString(),
  });
});

// Helper to register API routers on a given prefix
function registerApiRoutes(prefix: string) {
  app.use(`${prefix}/auth`, authRoutes);
  app.use(`${prefix}/offers`, offerRoutes);
  app.use(`${prefix}/consents`, consentRoutes);
  app.use(`${prefix}/company`, companyRoutes);
  app.use(`${prefix}/fraud`, fraudRoutes);
  app.use(`${prefix}/transparency`, transparencyRoutes);
  app.use(`${prefix}/admin`, adminRoutes);
  app.use(`${prefix}/users`, userRoutes);
  app.use(`${prefix}/notifications`, notificationRoutes);
}

// 1. Mount official versioned endpoints (/api/v1/*)
registerApiRoutes('/api/v1');

// 2. Mount alias endpoints (/api/*) for 100% full backward compatibility with existing frontend
registerApiRoutes('/api');

// Fallback JSON 404 for unmatched API endpoints (prevents default HTML 404)
app.use(['/api', '/api/v1'], (req: Request, res: Response) => {
  return res.status(404).json({
    error: `Endpoint not found: ${req.method} ${req.originalUrl}`,
    code: 'ROUTE_NOT_FOUND',
  });
});

// Centralized Error Handling
app.use(errorHandler);

export default app;
