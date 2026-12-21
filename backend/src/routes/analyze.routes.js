import { Router } from 'express';
import { analyzeText } from '../controllers/analyze.controller.js';
import { validateBody } from '../middleware/validate.js';
import { analyzeStatelessSchema } from '../validators/schemas.js';

const router = Router();

router.post('/', validateBody(analyzeStatelessSchema), analyzeText);

export default router;
