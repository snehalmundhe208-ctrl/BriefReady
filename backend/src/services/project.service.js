import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { analyzeRequirements } from './aiAnalysis.service.js';
import { syncBriefIfExists } from './brief.service.js';

export async function listProjects() {
  const projects = await prisma.project.findMany({
    orderBy: { updatedAt: 'desc' },
    include: {
      requirements: {
        select: { category: true },
      },
      brief: {
        select: { id: true, version: true, updatedAt: true },
      },
      _count: {
        select: { requirements: true, questions: true },
      },
    },
  });

  return projects.map((project) => {
    const counts = { confirmed: 0, unclear: 0, missing: 0 };
    for (const r of project.requirements) {
      if (r.category === 'CONFIRMED') counts.confirmed += 1;
      else if (r.category === 'UNCLEAR') counts.unclear += 1;
      else if (r.category === 'MISSING') counts.missing += 1;
    }

    const { requirements: _reqs, ...rest } = project;
    return {
      ...rest,
      requirementCounts: counts,
    };
  });
}

export async function getProjectById(id) {
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      requirements: {
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        include: {
          suggestions: {
            where: { status: 'PENDING' },
            orderBy: { createdAt: 'desc' },
            include: {
              response: {
                select: { id: true, responseText: true, questionId: true },
              },
            },
          },
        },
      },
      questions: {
        orderBy: { createdAt: 'asc' },
        include: {
          requirement: {
            select: { id: true, text: true, category: true },
          },
          responses: {
            orderBy: { createdAt: 'desc' },
            include: {
              suggestions: {
                orderBy: { createdAt: 'desc' },
              },
            },
          },
        },
      },
      brief: true,
      costEstimates: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
      timeEstimates: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
  });

  return project;
}

export async function createProject(data) {
  return prisma.project.create({
    data: {
      title: data.title,
      clientName: data.clientName || null,
      description: data.description || null,
      rawNotes: data.rawNotes || null,
      status: data.status || 'DRAFT',
    },
  });
}

export async function createProjectFromAnalysis(data) {
  return prisma.$transaction(
    async (tx) => {
      const project = await tx.project.create({
        data: {
          title: data.title,
          clientName: data.clientName || null,
          description:
            data.description ||
            `${data.projectType || 'Project'} brief saved from the BriefReady analyzer.`,
          rawNotes: data.rawNotes,
          status: 'ACTIVE',
        },
      });

      if (data.requirements?.length > 0) {
        const reqRows = data.requirements.map((item, idx) => ({
          projectId: project.id,
          text: item.text,
          originalText: item.originalText || item.text,
          originalQuote: item.originalQuote || null,
          category: item.category,
          originalCategory: item.category,
          source: item.source || 'HEURISTIC',
          isEdited: Boolean(item.originalText && item.originalText !== item.text),
          isResolved: item.category === 'CONFIRMED',
          sortOrder: idx,
        }));
        await tx.requirement.createMany({ data: reqRows });
      }

      if (data.questions?.length > 0) {
        const questionRows = data.questions.map((q) => ({
          projectId: project.id,
          requirementId: null,
          questionText: q.questionText,
          context: q.context || 'Imported from homepage analysis',
          isResolved: false,
        }));
        await tx.clientQuestion.createMany({ data: questionRows });
      }

      // Create initial brief snapshot immediately so /dashboard has a ready brief & PDF
      const createdReqs = await tx.requirement.findMany({
        where: { projectId: project.id },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      });
      const createdQuestions = await tx.clientQuestion.findMany({
        where: { projectId: project.id },
        orderBy: { createdAt: 'asc' },
      });

      const confirmed = createdReqs.filter((r) => r.category === 'CONFIRMED');
      const unresolved = createdReqs.filter((r) => r.category !== 'CONFIRMED');

      const deliverables = (data.deliverables || []).map((d) => ({
        title: d.status === 'TBC' ? `${d.title} (To be confirmed)` : d.title,
      }));

      await tx.projectBrief.create({
        data: {
          projectId: project.id,
          version: 1,
          title: project.title,
          description:
            project.description ||
            `Project brief generated from client notes for ${project.title}.`,
          confirmedRequirements: confirmed.map((r) => ({
            id: r.id,
            text: r.text,
            originalText: r.originalText,
            originalQuote: r.originalQuote,
            category: r.category,
            source: r.source,
            isEdited: r.isEdited,
            updatedAt: r.updatedAt,
          })),
          deliverables,
          unresolvedRequirements: unresolved.map((r) => ({
            id: r.id,
            text: r.text,
            originalText: r.originalText,
            originalQuote: r.originalQuote,
            category: r.category,
            source: r.source,
            isEdited: r.isEdited,
            updatedAt: r.updatedAt,
          })),
          clientQuestions: createdQuestions.map((q) => ({
            id: q.id,
            requirementId: q.requirementId,
            requirementText: null,
            questionText: q.questionText,
            isResolved: q.isResolved,
            response: null,
          })),
          generatedFromSnapshotAt: new Date(),
        },
      });

      return project;
    },
    { timeout: 20000, maxWait: 10000 }
  );
}

export async function updateProject(id, data) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.project.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
    }

    const updated = await tx.project.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.clientName !== undefined ? { clientName: data.clientName || null } : {}),
        ...(data.description !== undefined ? { description: data.description || null } : {}),
        ...(data.rawNotes !== undefined ? { rawNotes: data.rawNotes || null } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
      },
    });

    await syncBriefIfExists(tx, id);
    return updated;
  });
}

export async function deleteProject(id) {
  const existing = await prisma.project.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }
  await prisma.project.delete({ where: { id } });
  return { id };
}

export async function analyzeProjectRequirements(projectId, { rawNotes, replaceExisting = false }) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  const notesToAnalyze = (rawNotes ?? project.rawNotes ?? '').trim();
  if (!notesToAnalyze) {
    throw new AppError(
      'Please provide client notes before running requirement analysis.',
      400,
      'MISSING_NOTES'
    );
  }

  const analysis = await analyzeRequirements({
    rawNotes: notesToAnalyze,
    projectTitle: project.title,
  });

  return prisma.$transaction(
    async (tx) => {
      await tx.project.update({
        where: { id: projectId },
        data: { rawNotes: notesToAnalyze },
      });

      if (replaceExisting) {
        await tx.clientQuestion.deleteMany({ where: { projectId } });
        await tx.requirement.deleteMany({ where: { projectId } });
      }

      const lastReq = await tx.requirement.findFirst({
        where: { projectId },
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });
      let nextOrder = (lastReq?.sortOrder ?? -1) + 1;

      const requirementRows = analysis.requirements.map((item) => ({
        projectId,
        text: item.text,
        originalText: item.text,
        originalQuote: item.originalQuote || null,
        category: item.category,
        originalCategory: item.category,
        source: item.source,
        isEdited: false,
        isResolved: item.category === 'CONFIRMED',
        sortOrder: nextOrder++,
      }));

      // Single batched round-trip instead of N sequential inserts
      const createdRequirements = await tx.requirement.createManyAndReturn({
        data: requirementRows,
        select: { id: true, sortOrder: true, category: true },
      });

      createdRequirements.sort((a, b) => a.sortOrder - b.sortOrder);

      const questionRows = [];
      analysis.requirements.forEach((item, index) => {
        if (item.question && createdRequirements[index]) {
          questionRows.push({
            projectId,
            requirementId: createdRequirements[index].id,
            questionText: item.question,
            context:
              item.category === 'MISSING'
                ? 'Missing information identified during analysis'
                : 'Clarification needed for unclear requirement',
          });
        }
      });

      if (questionRows.length > 0) {
        await tx.clientQuestion.createMany({ data: questionRows });
      }

      await syncBriefIfExists(tx, projectId);

      return {
        analysisSource: analysis.analysisSource,
        requestedProvider: analysis.requestedProvider,
        model: analysis.model,
        fallbackUsed: analysis.fallbackUsed,
        providerError: analysis.providerError,
        requirementsCreated: createdRequirements.length,
        questionsCreated: questionRows.length,
      };
    },
    { timeout: 20000, maxWait: 10000 }
  );
}
