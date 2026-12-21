import { Router } from 'express';
import { updateConflictStatus } from '../controllers/conflict.controller.js';
import { validateBody } from '../middleware/validate.js';
import { updateConflictStatusSchema } from '../validators/schemas.js';

const router = Router();

router.patch('/:id/status', validateBody(updateConflictStatusSchema), updateConflictStatus);

export default router;
