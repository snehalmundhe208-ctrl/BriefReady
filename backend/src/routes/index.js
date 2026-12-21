import { Router } from 'express';
import analyzeRoutes from './analyze.routes.js';
import healthRoutes from './health.routes.js';
import projectRoutes from './project.routes.js';
import requirementRoutes from './requirement.routes.js';
import questionRoutes from './question.routes.js';
import responseRoutes from './response.routes.js';
import suggestionRoutes from './suggestion.routes.js';
import conflictRoutes from './conflict.routes.js';

const router = Router();

router.use('/analyze', analyzeRoutes);
router.use('/health', healthRoutes);
router.use('/projects', projectRoutes);
router.use('/requirements', requirementRoutes);
router.use('/questions', questionRoutes);
router.use('/responses', responseRoutes);
router.use('/suggestions', suggestionRoutes);
router.use('/conflicts', conflictRoutes);

export default router;
