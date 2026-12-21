import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { suggestRequirementUpdate } from './aiAnalysis.service.js';
import { syncBriefIfExists } from './brief.service.js';

export async function createQuestion(projectId, data) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }

  if (data.requirementId) {
    const req = await prisma.requirement.findFirst({
      where: { id: data.requirementId, projectId },
    });
    if (!req) {
      throw new AppError('Linked requirement not found in this project', 404, 'REQUIREMENT_NOT_FOUND');
    }
  }

  return prisma.clientQuestion.create({
    data: {
      projectId,
      requirementId: data.requirementId || null,
      questionText: data.questionText,
      context: data.context || null,
    },
  });
}

export async function saveClientResponse(questionId, data) {
  const question = await prisma.clientQuestion.findUnique({
    where: { id: questionId },
  });
  if (!question) {
    throw new AppError('Client question not found', 404, 'QUESTION_NOT_FOUND');
  }

  const response = await prisma.clientResponse.create({
    data: {
      questionId: question.id,
      requirementId: question.requirementId,
      responseText: data.responseText,
      originalResponseText: data.responseText,
    },
  });

  await syncBriefIfExists(prisma, question.projectId);
  return response;
}

export async function updateClientResponse(responseId, data) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.clientResponse.findUnique({
      where: { id: responseId },
      include: { question: { select: { projectId: true } } },
    });
    if (!existing) {
      throw new AppError('Client response not found', 404, 'RESPONSE_NOT_FOUND');
    }

    const updated = await tx.clientResponse.update({
      where: { id: responseId },
      data: {
        responseText: data.responseText,
        originalResponseText: existing.originalResponseText ?? existing.responseText,
      },
    });

    // Invalidate any pending suggestions generated from the previous response text
    await tx.requirementUpdateSuggestion.updateMany({
      where: {
        responseId,
        status: 'PENDING',
      },
      data: {
        status: 'REJECTED',
        reviewedAt: new Date(),
      },
    });

    await syncBriefIfExists(tx, existing.question.projectId);
    return updated;
  });
}

export async function createUpdateSuggestionForResponse(responseId) {
  const response = await prisma.clientResponse.findUnique({
    where: { id: responseId },
    include: {
      question: true,
      requirement: true,
    },
  });

  if (!response) {
    throw new AppError('Client response not found', 404, 'RESPONSE_NOT_FOUND');
  }

  if (!response.requirementId || !response.requirement) {
    throw new AppError(
      'This question is not linked to a requirement, so no requirement update can be suggested.',
      400,
      'NO_LINKED_REQUIREMENT'
    );
  }

  const suggestionData = await suggestRequirementUpdate({
    requirementText: response.requirement.text,
    originalQuote: response.requirement.originalQuote,
    currentCategory: response.requirement.category,
    questionText: response.question.questionText,
    responseText: response.responseText,
  });

  return prisma.$transaction(async (tx) => {
    // Mark any previous pending suggestions for this same response as rejected/superseded
    await tx.requirementUpdateSuggestion.updateMany({
      where: {
        responseId: response.id,
        status: 'PENDING',
      },
      data: {
        status: 'REJECTED',
        reviewedAt: new Date(),
      },
    });

    const suggestion = await tx.requirementUpdateSuggestion.create({
      data: {
        requirementId: response.requirementId,
        responseId: response.id,
        suggestedText: suggestionData.suggestedText,
        suggestedCategory: suggestionData.suggestedCategory,
        rationale: suggestionData.rationale,
        analysisSource: suggestionData.analysisSource,
        status: 'PENDING',
      },
    });

    return {
      ...suggestion,
      meta: {
        analysisSource: suggestionData.analysisSource,
        requestedProvider: suggestionData.requestedProvider,
        model: suggestionData.model,
        fallbackUsed: suggestionData.fallbackUsed,
        providerError: suggestionData.providerError,
      },
    };
  }, { timeout: 15000, maxWait: 10000 });
}

export async function approveSuggestion(suggestionId, overrideData = {}) {
  const result = await prisma.$transaction(async (tx) => {
    const suggestion = await tx.requirementUpdateSuggestion.findUnique({
      where: { id: suggestionId },
      include: {
        requirement: true,
        response: true,
      },
    });

    if (!suggestion) {
      throw new AppError('Update suggestion not found', 404, 'SUGGESTION_NOT_FOUND');
    }

    if (suggestion.status !== 'PENDING') {
      throw new AppError(
        `This suggestion has already been ${suggestion.status.toLowerCase()}.`,
        409,
        'SUGGESTION_ALREADY_REVIEWED'
      );
    }

    const appliedText = overrideData.suggestedText ?? suggestion.suggestedText;
    const appliedCategory = overrideData.suggestedCategory ?? suggestion.suggestedCategory;

    // Update the requirement while preserving original text, quote, and category
    const updatedRequirement = await tx.requirement.update({
      where: { id: suggestion.requirementId },
      data: {
        text: appliedText,
        category: appliedCategory,
        originalText: suggestion.requirement.originalText ?? suggestion.requirement.text,
        originalCategory:
          suggestion.requirement.originalCategory ?? suggestion.requirement.category,
        isEdited: true,
        isResolved: appliedCategory === 'CONFIRMED',
      },
    });

    // Mark the associated question resolved if requirement moved to Confirmed
    if (appliedCategory === 'CONFIRMED') {
      await tx.clientQuestion.update({
        where: { id: suggestion.response.questionId },
        data: { isResolved: true },
      });
    }

    const updatedSuggestion = await tx.requirementUpdateSuggestion.update({
      where: { id: suggestionId },
      data: {
        suggestedText: appliedText,
        suggestedCategory: appliedCategory,
        status: 'APPROVED',
        reviewedAt: new Date(),
      },
    });

    return {
      projectId: suggestion.requirement.projectId,
      suggestion: updatedSuggestion,
      requirement: updatedRequirement,
    };
  }, { timeout: 20000, maxWait: 10000 });

  // Keep any existing final brief (and PDF export) in sync outside the transaction
  await syncBriefIfExists(prisma, result.projectId);

  return {
    suggestion: result.suggestion,
    requirement: result.requirement,
  };
}

export async function rejectSuggestion(suggestionId) {
  const suggestion = await prisma.requirementUpdateSuggestion.findUnique({
    where: { id: suggestionId },
  });

  if (!suggestion) {
    throw new AppError('Update suggestion not found', 404, 'SUGGESTION_NOT_FOUND');
  }

  if (suggestion.status !== 'PENDING') {
    throw new AppError(
      `This suggestion has already been ${suggestion.status.toLowerCase()}.`,
      409,
      'SUGGESTION_ALREADY_REVIEWED'
    );
  }

  return prisma.requirementUpdateSuggestion.update({
    where: { id: suggestionId },
    data: {
      status: 'REJECTED',
      reviewedAt: new Date(),
    },
  });
}
