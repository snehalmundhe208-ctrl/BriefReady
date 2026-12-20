import { env } from '../config/env.js';
import { checkDatabaseConnection } from '../config/prisma.js';
import { getAiConfigSummary } from './aiAnalysis.service.js';

export async function getHealthStatus() {
  const database = await checkDatabaseConnection();
  const isHealthy = database.connected;

  return {
    status: isHealthy ? 'ok' : 'degraded',
    service: 'BriefReady API',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      provider: 'postgresql',
      status: database.connected ? 'connected' : 'disconnected',
      message: database.message,
      ...(database.error ? { detail: database.error } : {}),
    },
    ai: getAiConfigSummary(),
  };
}
