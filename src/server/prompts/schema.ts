import { z } from 'zod';

/** JSON Schema passed as `responseJsonSchema` to the Gemini API. */
export const LLM_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  required: ['headline', 'situationSummary', 'priorityActionIds', 'items'],
  properties: {
    headline: { type: 'string', maxLength: 120 },
    situationSummary: { type: 'string', maxLength: 400 },
    priorityActionIds: { type: 'array', maxItems: 3, items: { type: 'string' } },
    items: {
      type: 'array',
      minItems: 1,
      maxItems: 12,
      items: {
        type: 'object',
        required: ['actionId', 'personalisedWhy', 'howTo', 'timing'],
        properties: {
          actionId: { type: 'string' },
          personalisedWhy: { type: 'string', maxLength: 240 },
          howTo: { type: 'string', maxLength: 240 },
          timing: { type: 'string', enum: ['morning', 'daytime', 'evening', 'anytime'] },
        },
      },
    },
    familyNotes: {
      type: 'array',
      maxItems: 4,
      items: {
        type: 'object',
        required: ['group', 'note'],
        properties: {
          group: {
            type: 'string',
            enum: ['children', 'older_adults', 'pregnancy', 'respiratory_cardiac'],
          },
          note: { type: 'string', maxLength: 200 },
        },
      },
    },
    communityNote: { type: ['string', 'null'], maxLength: 300 },
  },
};

export const llmPlanItemSchema = z.object({
  actionId: z.string().min(1).max(50),
  personalisedWhy: z.string().min(1).max(240),
  howTo: z.string().min(1).max(240),
  timing: z.enum(['morning', 'daytime', 'evening', 'anytime']),
});

export const llmFamilyNoteSchema = z.object({
  group: z.enum(['children', 'older_adults', 'pregnancy', 'respiratory_cardiac']),
  note: z.string().min(1).max(200),
});

export const llmPlanResponseSchema = z.object({
  headline: z.string().min(1).max(120),
  situationSummary: z.string().min(1).max(400),
  priorityActionIds: z.array(z.string().min(1).max(50)).max(3),
  items: z.array(llmPlanItemSchema).min(1).max(12),
  familyNotes: z.array(llmFamilyNoteSchema).max(4).optional(),
  communityNote: z.string().max(300).nullish(),
});

export type LlmPlanOutput = z.infer<typeof llmPlanResponseSchema>;
