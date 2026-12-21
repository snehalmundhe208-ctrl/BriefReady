import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  applyFieldOverrideUpdates,
  areFieldOverridesEqual,
  buildStructuredFields,
  mergeFieldOverrides,
  normalizeFieldOverrides,
} from './briefFields.js';

export function deriveDeliverables(confirmedRequirements = []) {
  const confirmed = Array.isArray(confirmedRequirements)
    ? confirmedRequirements.map((r) => ({
        ...r,
        category: r.category || 'CONFIRMED',
      }))
    : [];
  const structured = buildStructuredFields(confirmed);

  return structured.deliverablesChecklist.map((item) => ({
    title: item.text,
    text: item.text,
    quote: item.quote,
    originalQuote: item.quote,
    sourceRequirementId: item.requirementId,
  }));
}

export function enrichBriefWithStructuredFields(brief) {
  if (!brief) return null;

  const confirmed = Array.isArray(brief.confirmedRequirements)
    ? brief.confirmedRequirements
    : [];
  const unresolved = Array.isArray(brief.unresolvedRequirements)
    ? brief.unresolvedRequirements
    : [];

  const baseStructured = buildStructuredFields([...confirmed, ...unresolved]);
  const structuredFields = mergeFieldOverrides(baseStructured, brief.fieldOverrides);

  return {
    ...brief,
    fieldOverrides: structuredFields.fieldOverrides,
    structuredFields,
  };
}

export function buildBriefSnapshot(project) {
  const requirements = project.requirements || [];
  const questions = project.questions || [];

  const confirmed = requirements.filter((r) => r.category === 'CONFIRMED');
  const unresolved = requirements.filter(
    (r) => r.category === 'UNCLEAR' || r.category === 'MISSING'
  );

  const confirmedRequirements = confirmed.map((r) => ({
    id: r.id,
    text: r.text,
    originalText: r.originalText,
    originalQuote: r.originalQuote,
    category: r.category,
    source: r.source,
    isEdited: r.isEdited,
    updatedAt: r.updatedAt,
  }));

  const unresolvedRequirements = unresolved.map((r) => ({
    id: r.id,
    text: r.text,
    originalText: r.originalText,
    originalQuote: r.originalQuote,
    category: r.category,
    source: r.source,
    isEdited: r.isEdited,
    updatedAt: r.updatedAt,
  }));

  const structuredFields = buildStructuredFields(requirements);

  // Deliverables come strictly from CONFIRMED requirements in Deliverable and Features,
  // preserving the client's own wording and supporting originalQuote.
  const deliverables = structuredFields.deliverablesChecklist.map((item) => ({
    requirementId: item.requirementId,
    text: item.text,
    quote: item.quote,
    originalQuote: item.quote,
    fieldKey: item.fieldKey,
    fieldLabel: item.fieldLabel,
  }));

  const clientQuestions = questions.map((q) => {
    const latestResponse =
      q.responses && q.responses.length > 0 ? q.responses[0] : null;
    return {
      id: q.id,
      requirementId: q.requirementId,
      requirementText: q.requirement ? q.requirement.text : null,
      questionText: q.questionText,
      isResolved: q.isResolved,
      response: latestResponse
        ? {
            id: latestResponse.id,
            responseText: latestResponse.responseText,
            originalResponseText: latestResponse.originalResponseText,
            updatedAt: latestResponse.updatedAt,
          }
        : null,
    };
  });

  const description =
    (project.description && project.description.trim()) ||
    (project.rawNotes && project.rawNotes.trim()
      ? `Project brief generated from client requirements for ${project.title}.`
      : `Structured project brief for ${project.title}.`);

  return {
    title: project.title,
    description,
    confirmedRequirements,
    deliverables,
    unresolvedRequirements,
    clientQuestions,
    structuredFields,
    generatedFromSnapshotAt: new Date(),
  };
}

export async function loadProjectForBrief(tx, projectId) {
  return tx.project.findUnique({
    where: { id: projectId },
    include: {
      requirements: {
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      },
      questions: {
        orderBy: { createdAt: 'asc' },
        include: {
          requirement: true,
          responses: {
            orderBy: { createdAt: 'desc' },
          },
        },
      },
      brief: true,
    },
  });
}

export async function generateProjectBrief(projectId) {
  return prisma.$transaction(async (tx) => {
    const project = await loadProjectForBrief(tx, projectId);
    if (!project) {
      throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
    }

    const { structuredFields: _structured, ...dbSnapshot } = buildBriefSnapshot(project);
    const nextVersion = project.brief ? project.brief.version + 1 : 1;
    const preservedOverrides = normalizeFieldOverrides(project.brief?.fieldOverrides);

    const saved = await tx.projectBrief.upsert({
      where: { projectId },
      create: {
        projectId,
        version: nextVersion,
        ...dbSnapshot,
        fieldOverrides: preservedOverrides,
      },
      update: {
        version: nextVersion,
        ...dbSnapshot,
        fieldOverrides: preservedOverrides,
      },
    });

    return enrichBriefWithStructuredFields(saved);
  }, { timeout: 15000, maxWait: 10000 });
}

/**
 * Refreshes an existing brief snapshot after edits or approved client updates
 * so both the Final Brief view and PDF export always reflect the latest saved data,
 * while preserving any manual fieldOverrides.
 */
export async function syncBriefIfExists(tx, projectId) {
  const existing = await tx.projectBrief.findUnique({
    where: { projectId },
    select: { id: true, version: true, fieldOverrides: true },
  });

  if (!existing) {
    return null;
  }

  const project = await loadProjectForBrief(tx, projectId);
  if (!project) {
    return null;
  }

  const { structuredFields: _structured, ...dbSnapshot } = buildBriefSnapshot(project);
  const preservedOverrides = normalizeFieldOverrides(existing.fieldOverrides);

  const updated = await tx.projectBrief.update({
    where: { projectId },
    data: {
      version: existing.version + 1,
      ...dbSnapshot,
      fieldOverrides: preservedOverrides,
    },
  });

  return enrichBriefWithStructuredFields(updated);
}

export async function updateBriefFieldOverrides(projectId, updates) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.projectBrief.findUnique({
      where: { projectId },
    });

    if (!existing) {
      throw new AppError(
        'No project brief has been generated yet for this project.',
        404,
        'BRIEF_NOT_FOUND'
      );
    }

    const nextOverrides = applyFieldOverrideUpdates(existing.fieldOverrides, updates);
    const changed = !areFieldOverridesEqual(existing.fieldOverrides, nextOverrides);

    if (!changed) {
      return enrichBriefWithStructuredFields(existing);
    }

    const updated = await tx.projectBrief.update({
      where: { projectId },
      data: {
        fieldOverrides: nextOverrides,
        version: existing.version + 1,
      },
    });

    return enrichBriefWithStructuredFields(updated);
  }, { timeout: 15000, maxWait: 10000 });
}

export async function getProjectBrief(projectId) {
  const [brief, latestCost, latestTime] = await Promise.all([
    prisma.projectBrief.findUnique({
      where: { projectId },
      include: {
        project: {
          select: {
            id: true,
            title: true,
            clientName: true,
            description: true,
            status: true,
            updatedAt: true,
          },
        },
      },
    }),
    prisma.costEstimate.findFirst({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.timeEstimate.findFirst({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  if (!brief) return null;

  return {
    ...enrichBriefWithStructuredFields(brief),
    estimates: {
      cost: latestCost || null,
      time: latestTime || null,
    },
  };
}
