import { getHealthStatus } from '../services/health.service.js';

export async function getHealth(req, res, next) {
  try {
    const health = await getHealthStatus();
    const httpStatus = health.status === 'ok' ? 200 : 503;

    res.status(httpStatus).json({
      success: health.status === 'ok',
      data: health,
    });
  } catch (error) {
    next(error);
  }
}
