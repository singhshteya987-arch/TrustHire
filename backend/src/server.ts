import app from './app';
import { ENV } from './config/env';
import { checkDatabaseHealth } from './config/db';
import { DbUserService } from './services/db-user.service';

const server = app.listen(ENV.PORT, async () => {
  console.log(`=================================================`);
  console.log(`🛡️  TrustHire Backend Service running on port ${ENV.PORT}`);
  console.log(`🚀 Environment: ${ENV.NODE_ENV}`);
  console.log(`🩺 Health endpoint: http://localhost:${ENV.PORT}/health`);
  console.log(`📦 REST API v1:    http://localhost:${ENV.PORT}/api/v1`);
  console.log(`=================================================`);

  // Check database connectivity
  const dbHealth = await checkDatabaseHealth();
  if (dbHealth.connected) {
    console.log(`✅ Connected to PostgreSQL database (Latency: ${dbHealth.latencyMs}ms)`);
    try {
      const { execSync } = await import('child_process');
      execSync('npx prisma migrate deploy', { stdio: 'inherit' });
      console.log('✅ Prisma database migrations applied safely.');
    } catch (migErr) {
      console.warn('⚠️ Prisma migration warning:', migErr instanceof Error ? migErr.message : String(migErr));
    }
    await DbUserService.seedInitialUsersIfEmpty();
  } else {
    console.log(`ℹ️ Running with active MemoryStore (Database status: ${dbHealth.error || 'Standalone'})`);
  }
});

// Graceful shutdown
const handleShutdown = (signal: string) => {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  server.close(() => {
    console.log('HTTP server closed.');
    process.exit(0);
  });
};

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));

export default server;
