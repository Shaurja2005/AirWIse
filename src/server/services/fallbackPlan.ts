/** Deterministic fallback plan builder — no I/O, no LLM. */

import {
  levelFromUsAqi,
  naqiFromPm,
  severityLabel,
  usAqiFromPm25,
  whoRatio as computeWhoRatio,
} from '../domain/aqi.js';
import { ACTION_LIBRARY, buildFallbackActionIds, filterActions } from '../domain/knowledge/actionLibrary.js';
import { t } from '../domain/knowledge/translations.js';
import { assessRisk } from '../domain/risk.js';
import { simulateExposure } from '../domain/exposure.js';
import { findWindows } from '../domain/windows.js';
import type {
  AirSnapshot,
  AqiStandard,
  Audience,
  Language,
  PlanItem,
  PlanRequest,
  PlanResponse,
  PlanResponseSnapshot,
  SeverityLevel,
  SensitiveGroup,
  Trend,
  Windows,
} from '../../shared/types.js';
import { TREND_CHANGE_RATIO } from '../../shared/constants.js';

interface FallbackInput {
  snapshot: AirSnapshot;
  profile: PlanRequest['profile'];
  audience: Audience;
  language: Language;
  standard: AqiStandard;
  now: Date;
}

/** Builds the list of PlanItems from selected action IDs. */
function buildPlanItems(selectedIds: string[]): PlanItem[] {
  return selectedIds.map((id) => {
    const def = ACTION_LIBRARY.find((a) => a.id === id);
    if (!def) return null;
    const item: PlanItem = {
      actionId: def.id,
      title: def.titleEn,
      how: def.impact.basis,
      why: def.impact.qualitative ?? def.impact.basis,
      timing: def.when[0] ?? 'anytime',
      effort: def.effort,
      budgetTier: def.budgetTier,
      impact: {
        kind: def.impact.kind,
        reduces: def.impact.reduces,
        rangePct: def.impact.rangePct,
        qualitative: def.impact.qualitative,
        confidence: def.impact.confidence,
        basis: def.impact.basis,
      },
      sourceIds: def.sourceIds,
    };
    return item;
  }).filter((item): item is PlanItem => item !== null);
}

/** Groups plan items into routine time slots and by category. */
function groupItems(items: PlanItem[]) {
  return {
    morning: items.filter((i) => i.timing === 'morning'),
    daytime: items.filter((i) => i.timing === 'daytime'),
    evening: items.filter((i) => i.timing === 'evening'),
    anytime: items.filter((i) => i.timing === 'anytime'),
    indoor: items.filter((i) => ACTION_LIBRARY.find((a) => a.id === i.actionId)?.category === 'indoor'),
    sustainable: items.filter((i) => {
      const cat = ACTION_LIBRARY.find((a) => a.id === i.actionId)?.category;
      return cat === 'transport' || cat === 'energy';
    }),
  };
}

interface ComputedPlan {
  snapshotOut: PlanResponseSnapshot;
  windowsResult: Windows;
  risk: ReturnType<typeof assessRisk>;
  exposure: ReturnType<typeof simulateExposure>;
  grouped: ReturnType<typeof groupItems>;
  label: string;
  whoRatioVal: number;
  pm25: number;
}

/** Assembles the final PlanResponse from pre-computed parts. */
function assemblePlanResponse(input: FallbackInput, plan: ComputedPlan): PlanResponse {
  const { language, profile } = input;
  const { snapshotOut, windowsResult, risk, exposure, grouped, label, whoRatioVal, pm25 } = plan;
  return {
    source: 'rules-fallback',
    generatedAt: input.now.toISOString(),
    language,
    snapshot: snapshotOut,
    windows: windowsResult,
    risk,
    headline: `Air quality is ${label} — here is what you can do today.`,
    situationSummary: `Current PM2.5 is ${pm25.toFixed(0)} µg/m³ (${whoRatioVal.toFixed(1)}× WHO 24-h guideline). ${t('disclaimer.general', language)}`,
    routine: {
      morning: [...grouped.morning, ...grouped.anytime.slice(0, 2)],
      daytime: grouped.daytime,
      evening: grouped.evening,
    },
    indoor: grouped.indoor,
    sustainable: grouped.sustainable,
    familyNotes: buildFamilyNotes(profile, snapshotOut.level),
    exposure: {
      baselineLabel: 'Estimated exposure without plan',
      withPlanLabel: 'Estimated exposure with plan',
      reductionPct: exposure.reductionPct,
      assumptions: exposure.assumptions,
    },
    disclaimers: [t('disclaimer.general', language), t('disclaimer.redFlag', language)],
    sources: ['who-aqg-2021', 'cpcb-naqi', 'epa-aqi-2026', 'airwise-exposure-model'],
  };
}

/**
 * Builds a complete PlanResponse using only deterministic domain logic.
 * No LLM call is made. Used as fallback when AI is unavailable or returns invalid output.
 */
export function buildFallbackPlan(input: FallbackInput): PlanResponse {
  const { snapshot, profile, audience, standard, now } = input;
  const pm25 = snapshot.current.pm25;
  const pm10 = snapshot.current.pm10;

  const { index, level } = standard === 'IN_NAQI'
    ? naqiFromPm(pm25, pm10)
    : { index: snapshot.current.usAqi ?? usAqiFromPm25(pm25), level: levelFromUsAqi(snapshot.current.usAqi ?? usAqiFromPm25(pm25)) };

  const label = severityLabel(level, standard);
  const whoRatioVal = computeWhoRatio(pm25);
  const windowsResult: Windows = findWindows(snapshot.hourly, now) ?? {};
  const risk = assessRisk(level, profile, standard);
  const candidateActions = filterActions({ severity: level, profile, budget: profile.budget, audience });
  const selectedIds = buildFallbackActionIds(candidateActions, level);
  const selectedEffects = candidateActions.filter((a) => selectedIds.includes(a.id)).flatMap((a) => a.effects);
  const exposure = simulateExposure({ profile, pm25, severity: level, effects: selectedEffects });
  const snapshotOut: PlanResponseSnapshot = {
    level, label, index, standard, whoRatio: whoRatioVal,
    trend: computeTrend(snapshot), current: snapshot.current, stale: false,
  };
  return assemblePlanResponse(input, {
    snapshotOut, windowsResult, risk, exposure,
    grouped: groupItems(buildPlanItems(selectedIds)),
    label, whoRatioVal, pm25,
  });
}

function buildFamilyNotes(
  profile: PlanRequest['profile'],
  level: SeverityLevel,
): Array<{ group: SensitiveGroup; note: string }> {
  const notes: Array<{ group: SensitiveGroup; note: string }> = [];
  if (level < 2) return notes;
  if (profile.children0to12 > 0) {
    notes.push({ group: 'children', note: `Children breathe more air per body weight. Limit outdoor play above level ${level}.` });
  }
  if (profile.olderAdults > 0) {
    notes.push({ group: 'older_adults', note: 'Adults 65+ are at higher risk. Reduce outdoor exposure today.' });
  }
  if (profile.pregnancy) {
    notes.push({ group: 'pregnancy', note: 'Pregnancy increases sensitivity. Stay indoors during peak hours.' });
  }
  if (profile.respiratoryOrCardiac) {
    notes.push({ group: 'respiratory_cardiac', note: 'Respiratory and cardiac conditions are aggravated by PM2.5. Follow your doctor\'s advice.' });
  }
  return notes;
}

function computeTrend(snapshot: AirSnapshot): Trend {
  const hourly = snapshot.hourly;
  if (hourly.length < 6) return 'steady';
  const recent = hourly.slice(0, 3).map((h) => h.pm25);
  const future = hourly.slice(3, 9).map((h) => h.pm25);
  const avg = (arr: number[]) => arr.reduce((s, v) => s + v, 0) / arr.length;
  const recentAvg = avg(recent);
  if (recentAvg === 0) return 'steady';
  const diff = (avg(future) - recentAvg) / recentAvg;
  if (diff > TREND_CHANGE_RATIO) return 'worsening';
  if (diff < -TREND_CHANGE_RATIO) return 'improving';
  return 'steady';
}
