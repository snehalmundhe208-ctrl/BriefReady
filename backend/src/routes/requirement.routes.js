import { Router } from 'express';
import {
  deleteRequirement,
  updateRequirement,
} from '../controllers/requirement.controller.js';
import { validateBody } from '../middleware/validate.js';
import { updateRequirementSchema } from '../validators/schemas.js';

const router = Router();

router.patch('/:id', validateBody(updateRequirementSchema), updateRequirement);
router.delete('/:id', deleteRequirement);

export default router;
