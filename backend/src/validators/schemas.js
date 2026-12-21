import { z } from 'zod';
import { BRIEF_FIELD_KEYS } from '../services/briefFields.js';

const requirementCategoryEnum = z.enum(['CONFIRMED', 'UNCLEAR', 'MISSING']);
const projectStatusEnum = z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']);
const briefFieldKeyEnum = z.enum(BRIEF_FIELD_KEYS);
const conflictStatusEnum = z.enum(['NEEDS_REVIEW', 'RESOLVED']);
const requirementPriorityEnum = z.enum(['HIGH', 'MEDIUM', 'LOW']);

export const projectTypeEnum = z.enum([
  'Website',
  'Mobile App',
  'Branding',
  'General Software',
]);

export const createProjectSchema = z.object({
  title: z.string().trim().min(2, 'Project title must be at least 2 characters').max(140),
  clientName: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  rawNotes: z.string().trim().max(15000).optional().nullable(),
  status: projectStatusEnum.optional(),
});

export const createProjectFromAnalysisSchema = z.object({
  title: z.string().trim().min(2, 'Project title must be at least 2 characters').max(140),
  clientName: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  projectType: projectTypeEnum.default('General Software'),
  rawNotes: z.string().trim().min(1).max(15000),
  requirements: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(1500),
        originalText: z.string().trim().max(1500).optional().nullable(),
        originalQuote: z.string().trim().max(1500).optional().nullable(),
        category: requirementCategoryEnum,
        source: z.enum(['AI', 'HEURISTIC', 'MANUAL']).default('HEURISTIC'),
      })
    )
    .max(60)
    .default([]),
  questions: z
    .array(
      z.object({
        questionText: z.string().trim().min(1).max(1000),
        context: z.string().trim().max(500).optional().nullable(),
      })
    )
    .max(60)
    .default([]),
  deliverables: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(300),
        status: z.enum(['CONFIRMED', 'TBC']).default('CONFIRMED'),
      })
    )
    .max(60)
    .default([]),
});

export const updateProjectSchema = z
  .object({
    title: z.string().trim().min(2, 'Project title must be at least 2 characters').max(140).optional(),
    clientName: z.string().trim().max(120).optional().nullable(),
    description: z.string().trim().max(2000).optional().nullable(),
    rawNotes: z.string().trim().max(15000).optional().nullable(),
    status: projectStatusEnum.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const analyzeStatelessSchema = z.object({
  text: z
    .string({ required_error: "Please paste the client's message before analyzing." })
    .trim()
    .min(5, 'Please enter at least 5 characters of the client message.')
    .max(6000, 'Client message must be 6,000 characters or fewer.'),
  projectType: projectTypeEnum.default('General Software'),
});

export const exportStatelessPdfSchema = z.object({
  title: z.string().trim().min(2).max(160).default('Draft Project Brief'),
  projectType: projectTypeEnum.default('General Software'),
  sections: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(80),
        value: z.string().max(4000),
      })
    )
    .max(20)
    .default([]),
  deliverables: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(300),
        status: z.enum(['CONFIRMED', 'TBC']).default('TBC'),
      })
    )
    .max(60)
    .default([]),
  unclearItems: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(1500),
        originalQuote: z.string().max(1500).nullable().optional(),
      })
    )
    .max(60)
    .default([]),
  missingItems: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        reason: z.string().max(1500).optional(),
      })
    )
    .max(40)
    .default([]),
  questions: z
    .array(
      z.object({
        question: z.string().trim().min(1).max(1000),
        priority: z.enum(['HIGH', 'MEDIUM', 'LOW']).optional(),
        originalQuote: z.string().max(1500).nullable().optional(),
      })
    )
    .max(60)
    .default([]),
});

export const analyzeRequirementsSchema = z.object({
  rawNotes: z.string().trim().min(10, 'Please enter at least 10 characters of client notes').max(15000).optional(),
  replaceExisting: z.boolean().optional(),
});

export const createRequirementSchema = z.object({
  text: z.string().trim().min(3, 'Requirement text must be at least 3 characters').max(1500),
  category: requirementCategoryEnum.default('UNCLEAR'),
  originalQuote: z.string().trim().max(1500).optional().nullable(),
});

export const updateRequirementSchema = z
  .object({
    text: z.string().trim().min(3, 'Requirement text must be at least 3 characters').max(1500).optional(),
    category: requirementCategoryEnum.optional(),
  })
  .refine((data) => data.text !== undefined || data.category !== undefined, {
    message: 'Provide requirement text or category to update',
  });

export const createQuestionSchema = z.object({
  questionText: z.string().trim().min(5, 'Question must be at least 5 characters').max(1000),
  requirementId: z.string().trim().min(1).optional().nullable(),
  context: z.string().trim().max(500).optional().nullable(),
});

export const responseTextSchema = z.object({
  responseText: z.string().trim().min(2, 'Client response cannot be empty').max(3000),
});

export const approveSuggestionSchema = z
  .object({
    suggestedText: z.string().trim().min(3, 'Updated requirement text must be at least 3 characters').max(1500).optional(),
    suggestedCategory: requirementCategoryEnum.optional(),
  })
  .optional()
  .default({});

const briefFieldOverridesMapSchema = z
  .partialRecord(
    briefFieldKeyEnum,
    z.string().max(2000, 'Field value must be 2000 characters or fewer').nullable()
  )
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one brief field override to update',
  });

export const updateBriefFieldsSchema = z.union([
  z.object({ fieldOverrides: briefFieldOverridesMapSchema }).strict(),
  briefFieldOverridesMapSchema,
]);

export const updateConflictStatusSchema = z.object({
  status: conflictStatusEnum,
});

export const classifyPrioritiesSchema = z
  .object({
    preserveManual: z.boolean().optional().default(true),
  })
  .optional()
  .default({ preserveManual: true });

export const updateRequirementPrioritySchema = z.object({
  priority: requirementPriorityEnum,
  priorityReason: z.string().trim().max(800).optional().nullable(),
});
