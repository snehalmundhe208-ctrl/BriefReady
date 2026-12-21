import * as conflictService from '../services/conflict.service.js';

export async function getProjectConflicts(req, res, next) {
  try {
    const conflicts = await conflictService.listProjectConflicts(
      req.params.projectId
    );
    res.status(200).json({
      success: true,
      data: conflicts,
    });
  } catch (error) {
    next(error);
  }
}

export async function detectProjectConflicts(req, res, next) {
  try {
    const result = await conflictService.detectAndSyncProjectConflicts(
      req.params.projectId
    );
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateConflictStatus(req, res, next) {
  try {
    const conflict = await conflictService.updateConflictStatus(
      req.params.id,
      req.validatedBody.status
    );
    res.status(200).json({
      success: true,
      data: conflict,
    });
  } catch (error) {
    next(error);
  }
}
