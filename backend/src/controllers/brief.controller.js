import { AppError } from '../middleware/errorHandler.js';
import * as briefService from '../services/brief.service.js';
import {
  generateBriefPdfBuffer,
  sanitizePdfFilename,
} from '../services/pdfExport.service.js';

export async function generateBrief(req, res, next) {
  try {
    const brief = await briefService.generateProjectBrief(req.params.id);
    res.status(200).json({
      success: true,
      data: brief,
    });
  } catch (error) {
    next(error);
  }
}

export async function getBrief(req, res, next) {
  try {
    const brief = await briefService.getProjectBrief(req.params.id);
    if (!brief) {
      throw new AppError(
        'No project brief has been generated yet for this project.',
        404,
        'BRIEF_NOT_FOUND'
      );
    }

    res.status(200).json({
      success: true,
      data: brief,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateBriefFields(req, res, next) {
  try {
    const payload = req.validatedBody || {};
    const updates =
      payload.fieldOverrides && typeof payload.fieldOverrides === 'object'
        ? payload.fieldOverrides
        : payload;

    const brief = await briefService.updateBriefFieldOverrides(req.params.id, updates);
    res.status(200).json({
      success: true,
      data: brief,
    });
  } catch (error) {
    next(error);
  }
}

export async function exportBriefPdf(req, res, next) {
  try {
    const briefWithProject = await briefService.getProjectBrief(req.params.id);
    if (!briefWithProject) {
      throw new AppError(
        'Cannot export PDF because no project brief exists yet. Generate the final brief first.',
        404,
        'BRIEF_NOT_FOUND'
      );
    }

    const filename = sanitizePdfFilename(briefWithProject.title);
    const pdfBuffer = await generateBriefPdfBuffer({
      project: briefWithProject.project,
      brief: briefWithProject,
      estimates: briefWithProject.estimates || { cost: null, time: null },
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.status(200).send(pdfBuffer);
  } catch (error) {
    next(error);
  }
}
