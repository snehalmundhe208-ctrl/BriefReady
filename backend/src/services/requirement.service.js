import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { syncBriefIfExists } from './brief.service.js';

export async function createRequirement(projectId, data) {
  return prisma.$transaction(async (tx) => {
    const project = await tx.project.findUnique({ where: { id: projectId } });
    if (!project) {
      throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
    }

    const last = await tx.requirement.findFirst({
      where: { projectId },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });

    const requirement = await tx.requirement.create({
      data: {
        projectId,
        text: data.text,
        originalText: data.text,
        originalQuote: data.originalQuote || null,
        category: data.category,
        originalCategory: data.category,
        source: 'MANUAL',
        isEdited: false,
        isResolved: data.category === 'CONFIRMED',
        sortOrder: (last?.sortOrder ?? -1) + 1,
      },
    });

    await syncBriefIfExists(tx, projectId);
    return requirement;
  }, { timeout: 15000, maxWait: 10000 });
}

export async function updateRequirement(id, data) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.requirement.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Requirement not found', 404, 'REQUIREMENT_NOT_FOUND');
    }

    const nextCategory = data.category ?? existing.category;
    const nextText = data.text ?? existing.text;

    const updated = await tx.requirement.update({
      where: { id },
      data: {
        text: nextText,
        category: nextCategory,
        // Always preserve original AI/initial text and category on first edit
        originalText: existing.originalText ?? existing.text,
        originalCategory: existing.originalCategory ?? existing.category,
        isEdited: true,
        isResolved: nextCategory === 'CONFIRMED',
      },
    });

    if (nextCategory === 'CONFIRMED') {
      await tx.clientQuestion.updateMany({
        where: { requirementId: id },
        data: { isResolved: true },
      });
    } else if (existing.category === 'CONFIRMED' && nextCategory !== 'CONFIRMED') {
      await tx.clientQuestion.updateMany({
        where: { requirementId: id },
        data: { isResolved: false },
      });
    }

    await syncBriefIfExists(tx, existing.projectId);
    return updated;
  }, { timeout: 20000, maxWait: 10000 });
}

export async function deleteRequirement(id) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.requirement.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Requirement not found', 404, 'REQUIREMENT_NOT_FOUND');
    }

    await tx.requirement.delete({ where: { id } });
    await syncBriefIfExists(tx, existing.projectId);
    return { id, projectId: existing.projectId };
  }, { timeout: 20000, maxWait: 10000 });
}
