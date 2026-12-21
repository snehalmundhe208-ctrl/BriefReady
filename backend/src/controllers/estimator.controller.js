import * as estimatorService from '../services/estimator.service.js';

export async function generateCostEstimate(req, res, next) {
  try {
    const estimate = await estimatorService.generateCostEstimate(req.params.id);
    res.status(201).json({ success: true, data: estimate });
  } catch (error) { next(error); }
}

export async function generateTimeEstimate(req, res, next) {
  try {
    const estimate = await estimatorService.generateTimeEstimate(req.params.id);
    res.status(201).json({ success: true, data: estimate });
  } catch (error) { next(error); }
}

export async function getEstimates(req, res, next) {
  try {
    const estimates = await estimatorService.listEstimates(req.params.id);
    res.status(200).json({ success: true, data: estimates });
  } catch (error) { next(error); }
}
