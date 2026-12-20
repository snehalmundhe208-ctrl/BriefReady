import * as requirementService from '../services/requirement.service.js';

export async function createRequirement(req, res, next) {
  try {
    const requirement = await requirementService.createRequirement(
      req.params.projectId,
      req.validatedBody
    );
    res.status(201).json({
      success: true,
      data: requirement,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateRequirement(req, res, next) {
  try {
    const requirement = await requirementService.updateRequirement(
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

export async function deleteRequirement(req, res, next) {
  try {
    const result = await requirementService.deleteRequirement(req.params.id);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
