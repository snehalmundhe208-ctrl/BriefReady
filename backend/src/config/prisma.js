import { PrismaClient } from '@prisma/client';
import { isProduction } from './env.js';

const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.briefReadyPrisma ||
  new PrismaClient({
    log: isProduction ? ['error'] : ['warn', 'error'],
  });

if (!isProduction) {
  globalForPrisma.briefReadyPrisma = prisma;
}

export async function checkDatabaseConnection() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      connected: true,
      message: 'PostgreSQL connection is healthy',
    };
  } catch (error) {
    return {
      connected: false,
      message: 'Unable to reach PostgreSQL database',
      error: isProduction ? undefined : error.message,
    };
  }
}

export async function disconnectDatabase() {
  await prisma.$disconnect();
}
