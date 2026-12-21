import { Router } from 'express';
import {
  analyzeRequirementsHandler,
  generateQuestionsHandler,
} from '../controllers/analysisController.js';

const router = Router();

router.post('/requirements', analyzeRequirementsHandler);
router.post('/questions', generateQuestionsHandler);

export default router;
