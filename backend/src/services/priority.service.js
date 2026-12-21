import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { classifyRequirementPriorities } from './aiAnalysis.service.js';

export function computePriorityCounts(requirements = []) {
  const counts = { high: 0, medium: 0, low: 0, unclassified: 0, total: 0 };
  for (const r of requirements) {
    counts.total += 1;
    if (r.priority === 'HIGH') counts.high += 1;
    else if (r.priority === 'MEDIUM') counts.medium += 1;
    else if (r.priority === 'LOW') counts.low += 1;
    else counts.unclassified += 1;
  }
  return counts;
}

/**
 * Classifies actual extracted requirements of a project into HIGH, MEDIUM, or LOW priority.
 * Preserves original requirement text, Confirmed/Unclear/Missing category, and any conflict records.
 * When preserveManual is true, requirements with prioritySource === 'MANUAL' are left unchanged.
 */
export async function classifyProjectPriorities(projectId, { preserveManual = true } = {}) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      requirements: {
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          text: true,
          category: true,
          priority: true,
          prioritySource: true,
        },
      },
    },
  });

  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  const targetRequirements = preserveManual
    ? project.requirements.filter((r) => r.prioritySource !== 'MANUAL')
    : project.requirements;

  if (targetRequirements.length === 0) {
    const allRequirements = await prisma.requirement.findMany({
      where: { projectId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return {
      meta: {
        analysisSource: 'heuristic',
        requestedProvider: null,
        model: null,
        fallbackUsed: false,
        providerError: null,
        evaluatedRequirements: 0,
        updatedCount: 0,
        preservedManualCount: project.requirements.length - targetRequirements.length,
      },
      counts: computePriorityCounts(allRequirements),
      requirements: allRequirements,
    };
  }

  const classification = await classifyRequirementPriorities({
    requirements: targetRequirements,
    projectTitle: project.title,
  });

  const updatedRequirements = await prisma.$transaction(
    async (tx) => {
      for (const item of classification.priorities) {
        await tx.requirement.update({
          where: { id: item.requirementId },
          data: {
            priority: item.priority,
            priorityReason: item.reason,
            prioritySource: item.prioritySource,
          },
        });
      }

      return tx.requirement.findMany({
        where: { projectId },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      });
    },
    { timeout: 20000, maxWait: 10000 }
  );

  return {
    meta: {
      analysisSource: classification.analysisSource,
      requestedProvider: classification.requestedProvider,
      model: classification.model,
      fallbackUsed: classification.fallbackUsed,
      providerError: classification.providerError,
      evaluatedRequirements: classification.evaluatedCount,
      updatedCount: classification.priorities.length,
      preservedManualCount: project.requirements.length - targetRequirements.length,
    },
    counts: computePriorityCounts(updatedRequirements),
    requirements: updatedRequirements,
  };
}

/**
 * Manually updates a requirement's priority without altering its text,
 * Confirmed/Unclear/Missing category, isEdited flag, or any linked conflict records.
 */
export async function updateRequirementPriority(
  requirementId,
  { priority, priorityReason }
) {
  const existing = await prisma.requirement.findUnique({
    where: { id: requirementId },
  });

  if (!existing) {
    throw new AppError('Requirement not found', 404, 'REQUIREMENT_NOT_FOUND');
  }

  const nextReason =
    priorityReason && priorityReason.trim()
      ? priorityReason.trim()
      : existing.priorityReason || 'Priority updated manually during project review.';

  return prisma.requirement.update({
    where: { id: requirementId },
    data: {
      priority,
      priorityReason: nextReason,
      prioritySource: 'MANUAL',
    },
  });
}
