import { Router } from 'express';
import { createResponse } from '../controllers/response.controller.js';
import { validateBody } from '../middleware/validate.js';
import { responseTextSchema } from '../validators/schemas.js';

const router = Router();

router.post('/:questionId/responses', validateBody(responseTextSchema), createResponse);

export default router;
