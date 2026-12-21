import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';

const costSchema = z.object({
  minCost: z.number().int().positive(),
  maxCost: z.number().int().positive(),
  breakdown: z.array(z.object({
    feature: z.string().min(2).max(120),
    minCost: z.number().int().nonnegative(),
    maxCost: z.number().int().nonnegative(),
    rationale: z.string().min(3).max(500),
  })).min(1).max(15),
  assumptions: z.array(z.string().min(3).max(300)).max(12),
});
const timeSchema = z.object({
  minDays: z.number().int().positive(),
  maxDays: z.number().int().positive(),
  phases: z.array(z.object({
    phase: z.string().min(2).max(100),
    minDays: z.number().int().positive(),
    maxDays: z.number().int().positive(),
    tasks: z.array(z.string().min(2).max(180)).min(1).max(8),
  })).min(1).max(12),
  assumptions: z.array(z.string().min(3).max(300)).max(12),
});

function projectScope(project) {
  const requirements = (project.requirements || []).map((r) => ({
    text: r.text,
    category: r.category,
    resolved: r.isResolved,
  }));
  const responses = (project.questions || []).flatMap((q) =>
    (q.responses || []).map((r) => r.responseText)
  );
  return {
    title: project.title,
    description: project.description || '',
    clientNotes: project.rawNotes || '',
    requirements,
    clientResponses: responses,
  };
}

function fallbackCost(scope) {
  const confirmed = scope.requirements.filter((r) => r.category === 'CONFIRMED');
  const unclear = scope.requirements.filter((r) => r.category !== 'CONFIRMED');
  const features = confirmed.length ? confirmed : scope.requirements;
  const base = Math.max(1, features.length);
  const breakdown = (features.length ? features : [{ text: 'Project discovery and core implementation' }])
    .slice(0, 10).map((r, i) => {
      const minCost = 5000 + (i * 1500);
      return {
        feature: r.text.slice(0, 120),
        minCost,
        maxCost: Math.round(minCost * 1.65),
        rationale: 'Indicative allowance based on the described feature scope; refine after technical discovery.',
      };
    });
  const minCost = breakdown.reduce((sum, item) => sum + item.minCost, 0);
  const maxCost = breakdown.reduce((sum, item) => sum + item.maxCost, 0) + (unclear.length * 5000);
  return {
    minCost,
    maxCost: Math.max(minCost + 1, maxCost),
    breakdown,
    assumptions: [
      'Heuristic estimate because a configured AI provider was unavailable.',
      'Includes typical design, development, testing, and integration effort.',
      'Hosting, paid third-party subscriptions, taxes, and post-launch support are excluded.',
      `${unclear.length} unclear or unresolved requirement(s) may change the estimate.`,
    ],
  };
}

function fallbackTime(scope) {
  const count = Math.max(1, scope.requirements.length);
  const factor = Math.max(1, Math.ceil(count / 3));
  const phases = [
    { phase: 'Discovery & planning', minDays: 2, maxDays: 4, tasks: ['Review project brief and confirmed requirements', 'Clarify open questions and agree priorities'] },
    { phase: 'UX/UI design', minDays: 3 * factor, maxDays: 5 * factor, tasks: ['Map key user journeys', 'Prepare and review interface designs'] },
    { phase: 'Development', minDays: 5 * factor, maxDays: 9 * factor, tasks: ['Build core features and integrations', 'Connect frontend and backend'] },
    { phase: 'Testing & launch', minDays: 3 * factor, maxDays: 5 * factor, tasks: ['Test workflows and fix defects', 'Prepare deployment and handover'] },
  ];
  return {
    minDays: phases.reduce((n, p) => n + p.minDays, 0),
    maxDays: phases.reduce((n, p) => n + p.maxDays, 0),
    phases,
    assumptions: [
      'Heuristic estimate because a configured AI provider was unavailable.',
      'Assumes one small delivery team and timely client feedback.',
      'Calendar duration may increase when reviews, approvals, or dependencies are delayed.',
    ],
  };
}

async function generateWithGemini(kind, scope) {
  if (!env.geminiApiKey || !['gemini', 'auto'].includes(env.aiProvider)) return null;
  const isCost = kind === 'cost';
  const schema = isCost ? costSchema : timeSchema;
  const responseSchema = isCost ? {
    type: Type.OBJECT,
    properties: {
      minCost: { type: Type.INTEGER }, maxCost: { type: Type.INTEGER },
      breakdown: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: {
        feature: { type: Type.STRING }, minCost: { type: Type.INTEGER }, maxCost: { type: Type.INTEGER }, rationale: { type: Type.STRING },
      }, required: ['feature', 'minCost', 'maxCost', 'rationale'] } },
      assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: ['minCost', 'maxCost', 'breakdown', 'assumptions'],
  } : {
    type: Type.OBJECT,
    properties: {
      minDays: { type: Type.INTEGER }, maxDays: { type: Type.INTEGER },
      phases: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: {
        phase: { type: Type.STRING }, minDays: { type: Type.INTEGER }, maxDays: { type: Type.INTEGER },
        tasks: { type: Type.ARRAY, items: { type: Type.STRING } },
      }, required: ['phase', 'minDays', 'maxDays', 'tasks'] } },
      assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: ['minDays', 'maxDays', 'phases', 'assumptions'],
  };
  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey, httpOptions: { timeout: env.aiTimeoutMs, retryOptions: { attempts: 1 } } });
  const response = await ai.models.generateContent({
    model: env.geminiModel,
    contents: `Estimate this software project. Return JSON only. ${isCost
      ? 'Give realistic Indian rupee min/max cost estimates as whole INR amounts, feature-wise breakdown, and assumptions. Do not claim certainty.'
      : 'Give realistic schedule estimates in calendar days, phase-wise min/max duration and actionable tasks. Avoid double-counting phases.'}
Project scope:\n${JSON.stringify(scope)}`,
    config: { temperature: 0.2, responseMimeType: 'application/json', responseSchema },
  });
  const parsed = JSON.parse(response.text || '{}');
  const result = schema.parse(parsed);
  if (isCost) {
    if (result.maxCost < result.minCost) throw new Error('Invalid cost range');
    const totalMin = result.breakdown.reduce((n, x) => n + x.minCost, 0);
    const totalMax = result.breakdown.reduce((n, x) => n + x.maxCost, 0);
    if (result.minCost > totalMin * 1.5 || result.maxCost < totalMax * 0.5) {
      result.assumptions.push('Overall range is an AI-generated project-level estimate; line items are indicative.');
    }
  } else if (result.maxDays < result.minDays) throw new Error('Invalid time range');
  return result;
}

async function getScope(projectId) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      requirements: { orderBy: { sortOrder: 'asc' } },
      questions: { include: { responses: true } },
    },
  });
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  return projectScope(project);
}

async function createEstimate(projectId, kind) {
  const scope = await getScope(projectId);
  let estimate;
  let source = 'gemini';
  try {
    estimate = await generateWithGemini(kind, scope);
    if (!estimate) throw new Error('Gemini is not configured; using transparent heuristic estimate.');
  } catch (error) {
    estimate = kind === 'cost' ? fallbackCost(scope) : fallbackTime(scope);
    source = 'heuristic';
    estimate.assumptions.unshift(`AI generation unavailable: ${error.message}`);
  }

  if (kind === 'cost') {
    if (estimate.maxCost < estimate.minCost) throw new AppError('Generated cost range is invalid.', 502, 'INVALID_ESTIMATE');
    const saved = await prisma.costEstimate.create({
      data: { projectId, currency: 'INR', minCost: estimate.minCost, maxCost: estimate.maxCost, breakdown: estimate.breakdown, assumptions: estimate.assumptions },
    });
    return { ...saved, source, isIndicative: true };
  }
  if (estimate.maxDays < estimate.minDays) throw new AppError('Generated time range is invalid.', 502, 'INVALID_ESTIMATE');
  const saved = await prisma.timeEstimate.create({
    data: { projectId, minDays: estimate.minDays, maxDays: estimate.maxDays, phases: estimate.phases, assumptions: estimate.assumptions },
  });
  return { ...saved, source, isIndicative: true };
}

export async function generateCostEstimate(projectId) {
  return createEstimate(projectId, 'cost');
}
export async function generateTimeEstimate(projectId) {
  return createEstimate(projectId, 'time');
}
export async function listEstimates(projectId) {
  const project = await prisma.project.findUnique({ where: { id: projectId }, select: { id: true } });
  if (!project) throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  const [cost, time] = await Promise.all([
    prisma.costEstimate.findMany({ where: { projectId }, orderBy: { createdAt: 'desc' }, take: 10 }),
    prisma.timeEstimate.findMany({ where: { projectId }, orderBy: { createdAt: 'desc' }, take: 10 }),
  ]);
  return { cost, time };
}
