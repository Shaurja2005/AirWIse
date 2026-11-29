/** Deterministic fallback plan builder — no I/O, no LLM. */

import { summarise } from '../domain/aqi.js';
import {
  ACTION_LIBRARY,
  buildFallbackActionIds,
  filterActions,
} from '../domain/knowledge/actionLibrary.js';
import { t } from '../domain/knowledge/translations.js';
import { assessRisk } from '../domain/risk.js';
import { simulateExposure } from '../domain/exposure.js';
import { findWindows } from '../domain/windows.js';
import { buildItemImpact } from './planImpact.js';
import type {
  AirSnapshot,
  AqiStandard,
  Audience,
  Language,
  PlanItem,
  PlanRequest,
  PlanResponse,
  PlanResponseSnapshot,
  Profile,
  SensitiveGroup,
  SeverityLevel,
  SeveritySummary,
  Windows,
} from '../../shared/types.js';

interface FallbackInput {
  snapshot: AirSnapshot;
  profile: PlanRequest['profile'];
  audience: Audience;
  language: Language;
  standard: AqiStandard;
  now: Date;
}

function buildPlanItems(selectedIds: string[], profile: Profile, windows: Windows): PlanItem[] {
  return selectedIds
    .map((id) => {
      const def = ACTION_LIBRARY.find((a) => a.id === id);
      if (!def) return null;
      return {
        actionId: def.id,
        title: def.titleEn,
        how: def.impact.basis,
        why: def.impact.qualitative ?? def.impact.basis,
        timing: def.when[0] ?? 'anytime',
        effort: def.effort,
        budgetTier: def.budgetTier,
        impact: buildItemImpact(def, profile, windows),
        sourceIds: def.sourceIds,
      };
    })
    .filter((item): item is PlanItem => item !== null);
}

function groupItems(items: PlanItem[]) {
  const catOf = (id: string) => ACTION_LIBRARY.find((a) => a.id === id)?.category;
  return {
    morning: items.filter((i) => i.timing === 'morning'),
    daytime: items.filter((i) => i.timing === 'daytime'),
    evening: items.filter((i) => i.timing === 'evening'),
    anytime: items.filter((i) => i.timing === 'anytime'),
    indoor: items.filter((i) => catOf(i.actionId) === 'indoor'),
    sustainable: items.filter((i) => {
      const c = catOf(i.actionId);
      return c === 'transport' || c === 'energy';
    }),
  };
}

function toSnapshotOut(
  summary: SeveritySummary,
  snapshot: AirSnapshot,
  standard: AqiStandard,
): PlanResponseSnapshot {
  return {
    level: summary.level,
    label: summary.label,
    index: summary.index,
    standard,
    whoRatio: summary.whoRatio,
    trend: summary.trend,
    current: snapshot.current,
    stale: false,
  };
}

/**
 * Builds a complete PlanResponse using only deterministic domain logic.
 * No LLM call is made. Used as fallback when AI is unavailable or returns invalid output.
 * @param input - Snapshot, profile, audience, language, standard, and injected clock instant.
 */
export function buildFallbackPlan(input: FallbackInput): PlanResponse {
  const { snapshot, profile, audience, standard, now } = input;
  const summary = summarise(snapshot, standard, now);
  const windowsResult: Windows = findWindows(snapshot.hourly, now) ?? {};
  const candidates = filterActions({
    severity: summary.level,
    profile,
    budget: profile.budget,
    audience,
  });
  const selectedIds = buildFallbackActionIds(candidates, summary.level);
  const effects = candidates.filter((a) => selectedIds.includes(a.id)).flatMap((a) => a.effects);
  const exposure = simulateExposure({
    profile,
    pm25: snapshot.current.pm25,
    severity: summary.level,
    exerciseWindowPm25: windowsResult.exerciseBest?.meanPm25,
    effects,
  });
  return assemblePlanResponse(
    input,
    toSnapshotOut(summary, snapshot, standard),
    windowsResult,
    assessRisk(summary.level, profile, standard),
    exposure,
    buildPlanItems(selectedIds, profile, windowsResult),
  );
}

function buildFallbackExposure(exposure: ReturnType<typeof simulateExposure>) {
  return {
    baselineLabel: 'Estimated exposure without plan',
    withPlanLabel: 'Estimated exposure with plan',
    reductionPct: exposure.reductionPct,
    assumptions: exposure.assumptions,
  };
}

function assemblePlanResponse(
  input: FallbackInput,
  snapshotOut: PlanResponseSnapshot,
  windowsResult: Windows,
  risk: ReturnType<typeof assessRisk>,
  exposure: ReturnType<typeof simulateExposure>,
  selectedActions: PlanItem[],
): PlanResponse {
  const { language, profile, audience, snapshot, now } = input;
  const grouped = groupItems(selectedActions);
  const banner = t('fallback.banner', language);
  const sit = t('fallback.situation', language, {
    pm25: snapshot.current.pm25.toFixed(0),
    ratio: snapshotOut.whoRatio.toFixed(1),
    banner,
  });
  return {
    source: 'rules-fallback',
    generatedAt: now.toISOString(),
    language,
    snapshot: snapshotOut,
    windows: windowsResult,
    risk,
    headline: t('fallback.headline', language, { label: snapshotOut.label }),
    situationSummary: sit,
    routine: {
      morning: [...grouped.morning, ...grouped.anytime.slice(0, 2)],
      daytime: grouped.daytime,
      evening: grouped.evening,
    },
    indoor: grouped.indoor,
    sustainable: grouped.sustainable,
    familyNotes: buildFamilyNotes(profile, snapshotOut.level, language),
    communityNote: audience === 'community' ? banner : undefined,
    exposure: buildFallbackExposure(exposure),
    disclaimers: [t('disclaimer.general', language), t('disclaimer.redFlag', language)],
    sources: ['who-aqg-2021', 'cpcb-naqi', 'epa-aqi-2026', 'airwise-exposure-model'],
  };
}

function buildFamilyNotes(
  profile: PlanRequest['profile'],
  level: SeverityLevel,
  language: Language,
): Array<{ group: SensitiveGroup; note: string }> {
  const notes: Array<{ group: SensitiveGroup; note: string }> = [];
  if (level < 2) return notes;
  if (profile.children0to12 > 0)
    notes.push({ group: 'children', note: t('family.children', language) });
  if (profile.olderAdults > 0)
    notes.push({ group: 'older_adults', note: t('family.older_adults', language) });
  if (profile.pregnancy) notes.push({ group: 'pregnancy', note: t('family.pregnancy', language) });
  if (profile.respiratoryOrCardiac)
    notes.push({ group: 'respiratory_cardiac', note: t('family.respiratory_cardiac', language) });
  return notes;
}
