import { Router } from 'express';
import {
  approveSuggestion,
  rejectSuggestion,
} from '../controllers/response.controller.js';
import { validateBody } from '../middleware/validate.js';
import { approveSuggestionSchema } from '../validators/schemas.js';

const router = Router();

router.post('/:id/approve', validateBody(approveSuggestionSchema), approveSuggestion);
router.post('/:id/reject', rejectSuggestion);

export default router;
