import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

/**
 * Ensures Neon URLs include a connect_timeout so cold starts from idle do not fail prematurely.
 */
const buildDatabaseUrl = (rawUrl: string): string => {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.searchParams.has('connect_timeout')) {
      parsed.searchParams.set('connect_timeout', '15');
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
};

const createPrismaClient = (): PrismaClient => {
  return new PrismaClient({
    datasources: {
      db: {
        url: buildDatabaseUrl(env.databaseUrl),
      },
    },
    log: env.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
  });
};

export const prisma: PrismaClient = globalForPrisma.prisma ?? createPrismaClient();

if (env.nodeEnv !== 'production') {
  globalForPrisma.prisma = prisma;
}

const isTransientConnectionError = (error: unknown): boolean => {
  if (!(error instanceof Error)) return false;
  const message = error.message.toLowerCase();
  return (
    message.includes('closed') ||
    message.includes('p1017') ||
    message.includes('server has closed the connection') ||
    message.includes('connection terminated unexpectedly')
  );
};

export const withDbRetry = async <T>(operation: () => Promise<T>): Promise<T> => {
  try {
    return await operation();
  } catch (error) {
    if (!isTransientConnectionError(error)) {
      throw error;
    }
    await prisma.$connect();
    return operation();
  }
};

export const connectDatabase = async (): Promise<void> => {
  await withDbRetry(async () => {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
  });
};

export const disconnectDatabase = async (): Promise<void> => {
  await prisma.$disconnect();
};
