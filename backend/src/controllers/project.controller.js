import { AppError } from '../middleware/errorHandler.js';
import * as projectService from '../services/project.service.js';

export async function getProjects(req, res, next) {
  try {
    const projects = await projectService.listProjects();
    res.status(200).json({
      success: true,
      data: projects,
    });
  } catch (error) {
    next(error);
  }
}

export async function getProject(req, res, next) {
  try {
    const project = await projectService.getProjectById(req.params.id);

    if (!project) {
      throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
    }

    res.status(200).json({
      success: true,
      data: project,
    });
  } catch (error) {
    next(error);
  }
}
