import { Router } from 'express';
import {
  analyzeProject,
  createProject,
  deleteProject,
  getProject,
  getProjects,
  updateProject,
} from '../controllers/project.controller.js';
import { createRequirement } from '../controllers/requirement.controller.js';
import { createQuestion } from '../controllers/response.controller.js';
import {
  exportBriefPdf,
  generateBrief,
  getBrief,
  updateBriefFields,
} from '../controllers/brief.controller.js';
import { generateTestCases } from '../controllers/testCase.controller.js';
import { validateBody } from '../middleware/validate.js';
import {
  analyzeRequirementsSchema,
  createProjectSchema,
  createQuestionSchema,
  createRequirementSchema,
  updateBriefFieldsSchema,
  updateProjectSchema,
} from '../validators/schemas.js';

const router = Router();

router.get('/', getProjects);
router.post('/', validateBody(createProjectSchema), createProject);
router.get('/:id', getProject);
router.patch('/:id', validateBody(updateProjectSchema), updateProject);
router.delete('/:id', deleteProject);

// Requirement analysis
router.post('/:id/analyze', validateBody(analyzeRequirementsSchema), analyzeProject);

// Scoped requirements & questions
router.post(
  '/:projectId/requirements',
  validateBody(createRequirementSchema),
  createRequirement
);
router.post(
  '/:projectId/questions',
  validateBody(createQuestionSchema),
  createQuestion
);

// Final brief & PDF export
router.get('/:id/brief', getBrief);
router.post('/:id/brief/generate', generateBrief);
router.patch('/:id/brief/fields', validateBody(updateBriefFieldsSchema), updateBriefFields);
router.get('/:id/brief/export-pdf', exportBriefPdf);

// Draft test cases
router.post('/:id/test-cases', generateTestCases);

export default router;
