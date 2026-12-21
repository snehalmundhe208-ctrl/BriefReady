import { analyzeStatelessRequest } from '../services/aiAnalysis.service.js';

export async function analyzeText(req, res, next) {
  try {
    const result = await analyzeStatelessRequest(req.validatedBody);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
