import * as priorityService from '../services/priority.service.js';

export async function classifyProjectPriorities(req, res, next) {
  try {
    const result = await priorityService.classifyProjectPriorities(
      req.params.projectId,
      req.validatedBody || { preserveManual: true }
    );
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateRequirementPriority(req, res, next) {
  try {
    const requirement = await priorityService.updateRequirementPriority(
      req.params.id,
      req.validatedBody
    );
    res.status(200).json({
      success: true,
      data: requirement,
    });
  } catch (error) {
    next(error);
  }
}
