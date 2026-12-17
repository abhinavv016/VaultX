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
  const code =
    (error as { errorCode?: string; code?: string }).errorCode ?? (error as { code?: string }).code;
  return (
    code === 'P1001' ||
    code === 'P1017' ||
    message.includes('closed') ||
    message.includes('p1001') ||
    message.includes('p1017') ||
    message.includes("can't reach database server") ||
    message.includes('server has closed the connection') ||
    message.includes('connection terminated unexpectedly')
  );
};

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export const withDbRetry = async <T>(
  operation: () => Promise<T>,
  retries = 1,
  delayMs = 1000,
): Promise<T> => {
  try {
    return await operation();
  } catch (error) {
    if (!isTransientConnectionError(error) || retries <= 0) {
      throw error;
    }
    await sleep(delayMs);
    await prisma.$connect().catch(() => undefined);
    return withDbRetry(operation, retries - 1, delayMs);
  }
};

export const connectDatabase = async (): Promise<void> => {
  await withDbRetry(
    async () => {
      await prisma.$connect();
      await prisma.$queryRaw`SELECT 1`;
    },
    2,
    1500,
  );
};

export const disconnectDatabase = async (): Promise<void> => {
  await prisma.$disconnect();
};
