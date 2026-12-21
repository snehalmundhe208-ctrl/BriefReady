import { Router } from 'express';
import {
  deleteRequirement,
  updateRequirement,
} from '../controllers/requirement.controller.js';
import { updateRequirementPriority } from '../controllers/priority.controller.js';
import { validateBody } from '../middleware/validate.js';
import {
  updateRequirementPrioritySchema,
  updateRequirementSchema,
} from '../validators/schemas.js';

const router = Router();

router.patch('/:id', validateBody(updateRequirementSchema), updateRequirement);
router.patch(
  '/:id/priority',
  validateBody(updateRequirementPrioritySchema),
  updateRequirementPriority
);
router.delete('/:id', deleteRequirement);

export default router;
