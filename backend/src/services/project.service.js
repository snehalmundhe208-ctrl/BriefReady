import { prisma } from '../config/prisma.js';

/**
 * Minimal read foundation for the Project model.
 * Extend this service as brief workflows and business features are introduced.
 */
export async function listProjects() {
  return prisma.project.findMany({
    orderBy: { createdAt: 'desc' },
  });
}

export async function getProjectById(id) {
  return prisma.project.findUnique({
    where: { id },
  });
}
