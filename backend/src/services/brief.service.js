import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';

const DELIVERABLE_KEYWORDS = [
  { match: /\b(dashboard|portal|web app|website|site|app|platform|storefront|webpage)\b/i, label: 'Responsive web application / website interface' },
  { match: /\b(shop|store|e-?commerce|cart|checkout|catalog|catalogue|product|products|bakery|menu|order|orders)\b/i, label: 'Product catalog / menu and ordering flow' },
  { match: /\b(mobile|ios|android|app|phone)\b/i, label: 'Mobile-friendly experience / responsive layouts' },
  { match: /\b(auth|login|signup|role|roles|permission|permissions|admin)\b/i, label: 'User roles and access control specification' },
  { match: /\b(api|apis|integrat\w*|webhook|crm|payment|payments|stripe|razorpay|upi|whatsapp|slack|inventory)\b/i, label: 'API and third-party integration specification' },
  { match: /\b(logo|brand|branding|palette|color|colors|font|fonts|typography|identity|packaging)\b/i, label: 'Brand identity kit (logo, colors, typography, guidelines)' },
  { match: /\b(design|wireframe|wireframes|ui|ux|theme|layout|look)\b/i, label: 'UI/UX wireframes and design system' },
  { match: /\b(report|reports|export|pdf|csv|analytics|metric|metrics)\b/i, label: 'Reporting and document export capabilities' },
  { match: /\b(seo|google|map|maps|contact|booking|bookings|form|forms)\b/i, label: 'Contact / inquiry flow and local search setup' },
  { match: /\b(timeline|milestone|milestones|launch|phase|phases)\b/i, label: 'Phased delivery roadmap and launch checklist' },
];

const DEFAULT_DELIVERABLES_BY_TYPE = {
  Website: [
    'Responsive website design & sitemap',
    'Core page implementation and launch checklist',
  ],
  'Mobile App': [
    'Core user flows and mobile screen wireframes',
    'App build plan and release checklist',
  ],
  Branding: [
    'Primary logo concepts and visual direction',
    'Brand guidelines (palette, typography, usage rules)',
  ],
  'General Software': [
    'Structured project scope and functional specification',
    'Implementation plan based on confirmed requirements',
  ],
};

export function deriveDeliverables(confirmedRequirements, projectType = '') {
  const deliverables = [];
  const seen = new Set();

  for (const req of confirmedRequirements) {
    for (const rule of DELIVERABLE_KEYWORDS) {
      if (rule.match.test(req.text) && !seen.has(rule.label)) {
        seen.add(rule.label);
        deliverables.push({
          title: rule.label,
          sourceRequirementId: req.id,
        });
      }
    }
  }

  if (deliverables.length === 0 && confirmedRequirements.length > 0) {
    const fallbackLabels =
      DEFAULT_DELIVERABLES_BY_TYPE[projectType] ||
      DEFAULT_DELIVERABLES_BY_TYPE['General Software'];
    fallbackLabels.forEach((label) => {
      deliverables.push({
        title: label,
        sourceRequirementId: confirmedRequirements[0].id,
      });
    });
  }

  return deliverables;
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

  const deliverables = deriveDeliverables(confirmedRequirements);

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

    const snapshot = buildBriefSnapshot(project);
    const nextVersion = project.brief ? project.brief.version + 1 : 1;

    return tx.projectBrief.upsert({
      where: { projectId },
      create: {
        projectId,
        version: nextVersion,
        ...snapshot,
      },
      update: {
        version: nextVersion,
        ...snapshot,
      },
    });
  }, { timeout: 15000, maxWait: 10000 });
}

/**
 * Refreshes an existing brief snapshot after edits or approved client updates
 * so both the Final Brief view and PDF export always reflect the latest saved data.
 */
export async function syncBriefIfExists(tx, projectId) {
  const existing = await tx.projectBrief.findUnique({
    where: { projectId },
    select: { id: true, version: true },
  });

  if (!existing) {
    return null;
  }

  const project = await loadProjectForBrief(tx, projectId);
  if (!project) {
    return null;
  }

  const snapshot = buildBriefSnapshot(project);
  return tx.projectBrief.update({
    where: { projectId },
    data: {
      version: existing.version + 1,
      ...snapshot,
    },
  });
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
    ...brief,
    estimates: {
      cost: latestCost || null,
      time: latestTime || null,
    },
  };
}
