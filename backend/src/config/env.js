import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = (value) => {
  if (!value) {
    return ['http://localhost:5173'];
  }
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number.parseInt(process.env.PORT, 10) || 5000,
  clientUrls: parseOrigins(process.env.CLIENT_URL),
  databaseUrl: process.env.DATABASE_URL || '',
};

export const isProduction = env.nodeEnv === 'production';
