import { Router } from 'express';
import {
  suggestUpdate,
  updateResponse,
} from '../controllers/response.controller.js';
import { validateBody } from '../middleware/validate.js';
import { responseTextSchema } from '../validators/schemas.js';

const router = Router();

router.patch('/:id', validateBody(responseTextSchema), updateResponse);
router.post('/:id/suggest-update', suggestUpdate);

export default router;
