import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { detectRequirementConflicts } from './aiAnalysis.service.js';

export const CONFLICT_INCLUDE = {
  firstRequirement: {
    select: {
      id: true,
      text: true,
      originalText: true,
      originalQuote: true,
      category: true,
      source: true,
    },
  },
  secondRequirement: {
    select: {
      id: true,
      text: true,
      originalText: true,
      originalQuote: true,
      category: true,
      source: true,
    },
  },
};

export async function listProjectConflicts(projectId) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true },
  });
  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  return prisma.requirementConflict.findMany({
    where: { projectId },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    include: CONFLICT_INCLUDE,
  });
}

/**
 * Runs conflict detection on the actual extracted requirements of a project,
 * upserting detected conflicts while preserving any existing review status
 * (NEEDS_REVIEW / RESOLVED) and removing conflicts that no longer apply.
 * Never modifies, rewrites, or deletes any Requirement record.
 */
export async function detectAndSyncProjectConflicts(projectId) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      requirements: {
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          text: true,
          category: true,
        },
      },
    },
  });

  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  const detection = await detectRequirementConflicts({
    requirements: project.requirements,
    projectTitle: project.title,
  });

  const savedConflicts = await prisma.$transaction(
    async (tx) => {
      const detectedPairKeys = new Set();

      for (const item of detection.conflicts) {
        const pairKey = `${item.firstRequirementId}::${item.secondRequirementId}`;
        detectedPairKeys.add(pairKey);

        await tx.requirementConflict.upsert({
          where: {
            projectId_firstRequirementId_secondRequirementId: {
              projectId,
              firstRequirementId: item.firstRequirementId,
              secondRequirementId: item.secondRequirementId,
            },
          },
          create: {
            projectId,
            firstRequirementId: item.firstRequirementId,
            secondRequirementId: item.secondRequirementId,
            explanation: item.explanation,
            clarificationQuestion: item.clarificationQuestion,
            analysisSource: detection.analysisSource,
            status: 'NEEDS_REVIEW',
          },
          update: {
            explanation: item.explanation,
            clarificationQuestion: item.clarificationQuestion,
            analysisSource: detection.analysisSource,
          },
        });
      }

      // Remove conflicts that were no longer detected (e.g., wording edited to resolve contradiction)
      const existingConflicts = await tx.requirementConflict.findMany({
        where: { projectId },
        select: {
          id: true,
          firstRequirementId: true,
          secondRequirementId: true,
        },
      });

      const obsoleteIds = existingConflicts
        .filter(
          (c) =>
            !detectedPairKeys.has(`${c.firstRequirementId}::${c.secondRequirementId}`)
        )
        .map((c) => c.id);

      if (obsoleteIds.length > 0) {
        await tx.requirementConflict.deleteMany({
          where: { id: { in: obsoleteIds } },
        });
      }

      return tx.requirementConflict.findMany({
        where: { projectId },
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        include: CONFLICT_INCLUDE,
      });
    },
    { timeout: 20000, maxWait: 10000 }
  );

  const needsReviewCount = savedConflicts.filter(
    (c) => c.status === 'NEEDS_REVIEW'
  ).length;

  return {
    meta: {
      analysisSource: detection.analysisSource,
      requestedProvider: detection.requestedProvider,
      model: detection.model,
      fallbackUsed: detection.fallbackUsed,
      providerError: detection.providerError,
      evaluatedRequirements: detection.evaluatedCount,
      conflictsDetected: savedConflicts.length,
      needsReviewCount,
    },
    conflicts: savedConflicts,
  };
}

export async function updateConflictStatus(conflictId, status) {
  const existing = await prisma.requirementConflict.findUnique({
    where: { id: conflictId },
  });

  if (!existing) {
    throw new AppError('Requirement conflict not found', 404, 'CONFLICT_NOT_FOUND');
  }

  return prisma.requirementConflict.update({
    where: { id: conflictId },
    data: {
      status,
      resolvedAt: status === 'RESOLVED' ? new Date() : null,
    },
    include: CONFLICT_INCLUDE,
  });
}
