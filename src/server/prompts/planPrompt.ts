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
  community?: string;
  candidates: CandidateForPrompt[];
}

/**
 * Pure function that builds the plan prompt from facts. No network or I/O.
 * @param facts - All context facts needed for the prompt.
 */
export function buildPlanPrompt(facts: PlanPromptFacts): { system: string; user: string } {
  const candidateLines = facts.candidates
    .map(
      (c) =>
        `- id: ${c.id} | category: ${c.category} | title: ${c.titleEn} | mechanism: ${c.basis}`,
    )
    .join('\n');

  const target = facts.audience === 'family' ? '8–12' : '6–10';
  const communityLine = facts.community ? `\n- community_group: ${facts.community}` : '';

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
- lifestyle: ${facts.lifestyle}${communityLine}
CANDIDATE_ACTIONS (choose from these by id):
${candidateLines}

TASK
Return JSON only, matching the response schema. Select the ${target} most useful actions for THIS household today. Put the 3 most important ids in priorityActionIds.
For each selected action write personalisedWhy and howTo tailored to the household and the timing shown in CONTEXT (mention the clean window when relevant). Add one short familyNote per sensitive group present (children, older_adults, pregnancy, respiratory_cardiac). Add communityNote only if AUDIENCE is community.`;

  return { system: SYSTEM_PROMPT, user };
}
