import { z } from 'zod';
import { SYSTEM_PROMPT } from './system.js';

export interface CandidateForPrompt {
  id: string;
  category: string;
  titleEn: string;
  basis: string;
}

export interface PlanPromptFacts {
  language: string;
  audience: string;
  label: string;
  severityLabel: string;
  level: number;
  trend: string;
  cleanest: string;
  worst: string;
  exerciseBest: string;
  household: string;
  lifestyle: string;
  candidates: CandidateForPrompt[];
}

/**
 * Pure function that builds the plan prompt from facts. No network or I/O.
 * @param facts - All context facts needed for the prompt.
 */
export function buildPlanPrompt(facts: PlanPromptFacts): { system: string; user: string } {
  const candidateLines = facts.candidates
    .map((c) => `- id: ${c.id} | category: ${c.category} | title: ${c.titleEn} | mechanism: ${c.basis}`)
    .join('\n');

  const target = facts.audience === 'family' ? '8–12' : '6–10';

  const user = `LANGUAGE: ${facts.language}
AUDIENCE: ${facts.audience}
CONTEXT:
- location_label: ${facts.label}
- severity_label: ${facts.severityLabel}
- severity_level_0_to_5: ${facts.level}
- trend: ${facts.trend}
- cleanest_window_local: ${facts.cleanest}
- worst_window_local: ${facts.worst}
- exercise_window_local: ${facts.exerciseBest}
- household: ${facts.household}
- lifestyle: ${facts.lifestyle}
CANDIDATE_ACTIONS (choose from these by id):
${candidateLines}

TASK
Return JSON only, matching the response schema. Select the ${target} most useful actions for THIS household today. Put the 3 most important ids in priorityActionIds.
For each selected action write personalisedWhy and howTo tailored to the household and the timing shown in CONTEXT (mention the clean window when relevant). Add one short familyNote per sensitive group present (children, older_adults, pregnancy, respiratory_cardiac). Add communityNote only if AUDIENCE is community.`;

  return { system: SYSTEM_PROMPT, user };
}

/** Zod schema validating the LLM plan response before allow-listing action ids. */
export const llmPlanResponseSchema = z.object({
  headline: z.string().max(120),
  situationSummary: z.string().max(400),
  priorityActionIds: z.array(z.string()).max(3),
  items: z
    .array(
      z.object({
        actionId: z.string(),
        personalisedWhy: z.string().max(300),
        howTo: z.string().max(300),
        timing: z.enum(['morning', 'daytime', 'evening', 'anytime']),
      }),
    )
    .min(1)
    .max(14),
  familyNotes: z
    .array(
      z.object({
        group: z.enum(['children', 'older_adults', 'pregnancy', 'respiratory_cardiac']),
        note: z.string().max(200),
      }),
    )
    .optional()
    .default([]),
  communityNote: z.string().max(300).optional(),
});

export type LlmPlanResponse = z.infer<typeof llmPlanResponseSchema>;

/** JSON schema passed as responseSchema to the Gemini API. */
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
      maxItems: 14,
      items: {
        type: 'object',
        required: ['actionId', 'personalisedWhy', 'howTo', 'timing'],
        properties: {
          actionId: { type: 'string' },
          personalisedWhy: { type: 'string', maxLength: 300 },
          howTo: { type: 'string', maxLength: 300 },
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
    communityNote: { type: 'string', maxLength: 300 },
  },
};
