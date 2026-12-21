import { Router } from 'express';
import {
  analyzeText,
  exportStatelessBriefPdf,
} from '../controllers/analyze.controller.js';
import { validateBody } from '../middleware/validate.js';
import {
  analyzeStatelessSchema,
  exportStatelessPdfSchema,
} from '../validators/schemas.js';

const router = Router();

router.post('/', validateBody(analyzeStatelessSchema), analyzeText);
router.post(
  '/export-pdf',
  validateBody(exportStatelessPdfSchema),
  exportStatelessBriefPdf
);

export default router;
