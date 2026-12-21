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

export async function createProject(req, res, next) {
  try {
    const project = await projectService.createProject(req.validatedBody);
    res.status(201).json({
      success: true,
      data: project,
    });
  } catch (error) {
    next(error);
  }
}

export async function createProjectFromAnalysis(req, res, next) {
  try {
    const project = await projectService.createProjectFromAnalysis(req.validatedBody);
    res.status(201).json({
      success: true,
      data: project,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateProject(req, res, next) {
  try {
    const project = await projectService.updateProject(req.params.id, req.validatedBody);
    res.status(200).json({
      success: true,
      data: project,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteProject(req, res, next) {
  try {
    const result = await projectService.deleteProject(req.params.id);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function analyzeProject(req, res, next) {
  try {
    const result = await projectService.analyzeProjectRequirements(
      req.params.id,
      req.validatedBody
    );
    const updatedProject = await projectService.getProjectById(req.params.id);

    res.status(200).json({
      success: true,
      data: {
        analysis: result,
        project: updatedProject,
      },
    });
  } catch (error) {
    next(error);
  }
}
