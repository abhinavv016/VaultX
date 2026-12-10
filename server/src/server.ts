import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { isTigrisConfigured } from './config/tigris.js';

const app = createApp();

const startServer = async (): Promise<void> => {
  try {
    await connectDatabase();
    console.log('[VaultX Server] PostgreSQL connection verified.');
  } catch (error) {
    console.error('[VaultX Server] Failed to connect to PostgreSQL:', error);
    process.exit(1);
  }

  if (!env.clerkSecretKey && !env.clerkJwtKey) {
    console.warn(
      '[VaultX Server] Warning: CLERK_SECRET_KEY is not configured in server/.env. Protected auth routes will return 503 until set.',
    );
  }

  if (!isTigrisConfigured()) {
    console.warn(
      '[VaultX Server] Warning: Tigris credentials are placeholders in server/.env. File storage endpoints will return 503 until configured.',
    );
  }

  const server = app.listen(env.port, () => {
    console.log(`[VaultX Server] Running on http://localhost:${env.port} (${env.nodeEnv})`);
    console.log(
      `[VaultX Server] Health check: http://localhost:${env.port}${env.apiPrefix}/health`,
    );
  });

  const shutdown = (signal: string): void => {
    console.log(`[VaultX Server] Received ${signal}. Shutting down gracefully...`);
    server.close(() => {
      void disconnectDatabase()
        .then(() => {
          console.log('[VaultX Server] Database disconnected and HTTP server closed.');
          process.exit(0);
        })
        .catch((err) => {
          console.error('[VaultX Server] Error disconnecting database:', err);
          process.exit(1);
        });
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

void startServer();
