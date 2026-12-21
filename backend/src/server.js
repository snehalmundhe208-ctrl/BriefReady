import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env, isProduction } from './config/env.js';
import { corsOptions } from './config/cors.js';
import { disconnectDatabase } from './config/prisma.js';
import apiRoutes from './routes/index.js';
import analysisRoutes from './routes/analysis.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const app = express();

// Security & middleware
app.use(helmet());
app.use(cors(corsOptions));
app.use(morgan(isProduction ? 'combined' : 'dev'));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Root endpoint
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'BriefReady API is running',
    health: '/api/health',
  });
});

// REST API routes
app.use('/api', analysisRoutes);
app.use('/api', apiRoutes);

// 404 & centralized error handling
app.use(notFoundHandler);
app.use(errorHandler);

const server = app.listen(env.port, () => {
  console.log(
    `[BriefReady API] Listening on http://localhost:${env.port} (${env.nodeEnv})`
  );
});

const shutdown = async (signal) => {
  console.log(`\n[BriefReady API] Received ${signal}. Closing server...`);
  server.close(async () => {
    await disconnectDatabase();
    console.log('[BriefReady API] Clean shutdown complete.');
    process.exit(0);
  });

  // Force exit if connections hang
  setTimeout(() => process.exit(1), 10000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

export default app;
