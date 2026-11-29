/** Helper builders for PlanService — keeps PlanService concise and focused on orchestration. */

import type {
  AirSnapshot,
  AqiStandard,
  PlanItem,
  PlanRequest,
  PlanResponse,
  SeveritySummary,
  Windows,
} from '../../shared/types.js';
import { profileHash } from '../domain/profile.js';
import type { assessRisk } from '../domain/risk.js';
import type { simulateExposure } from '../domain/exposure.js';
import { ACTION_LIBRARY, type filterActions } from '../domain/knowledge/actionLibrary.js';
import { t } from '../domain/knowledge/translations.js';
import { sanitize, containsUngroundedNumbers } from '../prompts/sanitize.js';
import type { LlmPlanOutput } from '../prompts/schema.js';
import { buildItemImpact } from './planImpact.js';

/** Builds structured prompt facts from domain outputs without free-text user strings. */
export function buildPromptFacts(
  req: PlanRequest,
  summary: SeveritySummary,
  windows: Windows,
  candidates: ReturnType<typeof filterActions>,
) {
  const fmt = (w: Windows['cleanest']) =>
    w
      ? `${new Date(w.start).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', hour12: false })}–${new Date(w.end).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', hour12: false })}`
      : 'not available';
  const p = req.profile;
  return {
    language: req.language,
    audience: req.audience,
    label: req.location.label,
    severityLabel: summary.label,
    level: summary.level,
    trend: summary.trend,
    cleanest: fmt(windows.cleanest),
    worst: fmt(windows.worst),
    exerciseBest: fmt(windows.exerciseBest),
    household: `children_0_12=${p.children0to12}, teens=${p.teens13to17}, older_adults=${p.olderAdults}, pregnancy=${p.pregnancy}, respiratory_or_cardiac=${p.respiratoryOrCardiac}`,
    lifestyle: `commute_mode=${p.commuteMode}, commute_km=${p.commuteKmOneWay}, commute_days=${p.commuteDaysPerWeek}, exercise_min=${p.outdoorExerciseMinutes}, cooking_fuel=${p.cookingFuel}, heating=${p.heating}, home_type=${p.homeType}, has_purifier=${p.hasPurifier}, budget=${p.budget}`,
    community: req.community ? `${req.community.type} (${req.community.size})` : undefined,
    candidates: candidates.map((a) => ({
      id: a.id,
      category: a.category,
      titleEn: a.titleEn,
      basis: a.impact.basis,
    })),
  };
}

/** Maps an allow-listed LLM plan item to a full PlanItem with code-owned impact data. */
export function toLlmPlanItem(
  i: LlmPlanOutput['items'][number],
  profile: PlanRequest['profile'],
  windows: Windows,
  allowedNums: Set<string>,
): PlanItem | null {
  const def = ACTION_LIBRARY.find((a) => a.id === i.actionId);
  if (!def) return null;
  const safeWhy = containsUngroundedNumbers(i.personalisedWhy, allowedNums)
    ? (def.impact.qualitative ?? def.impact.basis)
    : sanitize(i.personalisedWhy);
  return {
    actionId: def.id,
    title: def.titleEn,
    how: sanitize(i.howTo),
    why: safeWhy,
    timing: i.timing,
    effort: def.effort,
    budgetTier: def.budgetTier,
    impact: buildItemImpact(def, profile, windows),
    sourceIds: def.sourceIds,
  };
}

function buildAiSnapshot(summary: SeveritySummary, snapshot: AirSnapshot) {
  return {
    level: summary.level,
    label: summary.label,
    index: summary.index,
    standard: summary.standard,
    whoRatio: summary.whoRatio,
    trend: summary.trend,
    current: snapshot.current,
    stale: false,
  };
}

function groupAiItems(items: PlanItem[]) {
  const catOf = (id: string) => ACTION_LIBRARY.find((x) => x.id === id)?.category;
  return {
    routine: {
      morning: items.filter((i) => i.timing === 'morning'),
      daytime: items.filter((i) => i.timing === 'daytime'),
      evening: items.filter((i) => i.timing === 'evening' || i.timing === 'anytime'),
    },
    indoor: items.filter((i) => catOf(i.actionId) === 'indoor'),
    sustainable: items.filter(
      (i) => catOf(i.actionId) === 'transport' || catOf(i.actionId) === 'energy',
    ),
  };
}

export interface AiPlanOpts {
  llmOut: LlmPlanOutput;
  request: PlanRequest;
  snapshot: AirSnapshot;
  summary: SeveritySummary;
  windows: Windows;
  now: Date;
  risk: ReturnType<typeof assessRisk>;
  exposure: ReturnType<typeof simulateExposure>;
  items: PlanItem[];
}

/** Assembles the final AI PlanResponse object from validated LLM wording + domain metrics. */
export function buildAiPlanResponse(opts: AiPlanOpts): PlanResponse {
  const { llmOut, request, snapshot, summary, windows, now, risk, exposure, items } = opts;
  const { routine, indoor, sustainable } = groupAiItems(items);
  return {
    source: 'ai',
    generatedAt: now.toISOString(),
    language: request.language,
    snapshot: buildAiSnapshot(summary, snapshot),
    windows,
    risk,
    headline: sanitize(llmOut.headline),
    situationSummary: sanitize(llmOut.situationSummary),
    routine,
    indoor,
    sustainable,
    familyNotes: (llmOut.familyNotes ?? []).map((n) => ({
      group: n.group,
      note: sanitize(n.note),
    })),
    communityNote: llmOut.communityNote ? sanitize(llmOut.communityNote) : undefined,
    exposure: {
      baselineLabel: 'Your usual routine',
      withPlanLabel: 'With this plan',
      reductionPct: exposure.reductionPct,
      assumptions: exposure.assumptions,
    },
    disclaimers: [
      t('disclaimer.general', request.language),
      t('disclaimer.redFlag', request.language),
    ],
    sources: ['who-aqg-2021', 'cpcb-naqi', 'epa-aqi-2026', 'airwise-exposure-model'],
  };
}

/** Builds a deterministic cache key incorporating severity, standard, profileHash, language, audience, and time bucket. */
export function buildPlanCacheKey(
  level: number,
  standard: AqiStandard,
  req: PlanRequest,
  snap: AirSnapshot,
  now: Date,
): string {
  const hourBucket = Math.floor(now.getHours() / 2);
  const manualTag = snap.source === 'manual' ? `:m${Math.round(snap.current.pm25)}` : '';
  return `plan:${level}:${standard}:${profileHash(req.profile)}:${req.language}:${req.audience}:${hourBucket}${manualTag}`;
}
