/** Shared plan-item impact formatting helpers (code owns all numbers). */

import {
  computeCommuteSwap,
  computeIdlingAvoided,
  type EmissionMode,
} from '../domain/emissions.js';
import type { ActionDef } from '../domain/knowledge/actionLibrary.js';
import type { PlanItemImpact, Profile, Windows } from '../../shared/types.js';
import { DEFAULT_SEASON_WEEKS } from '../../shared/constants.js';

/**
 * Formats an action's code-owned impact definition, computing `computedText`
 * where applicable (e.g. commute CO2e savings, idling CO2e avoided, clean window diff).
 * @param def - Curated action definition.
 * @param profile - Household and lifestyle profile.
 * @param windows - Forecast windows (when available).
 */
export function buildItemImpact(
  def: ActionDef,
  profile: Profile,
  windows?: Windows,
): PlanItemImpact {
  const computedText = formatComputedText(def, profile, windows);
  return {
    kind: def.impact.kind,
    reduces: def.impact.reduces,
    rangePct: def.impact.rangePct,
    qualitative: def.impact.qualitative,
    computedText,
    confidence: def.impact.confidence,
    basis: def.impact.basis,
  };
}

function formatComputedText(
  def: ActionDef,
  profile: Profile,
  windows?: Windows,
): string | undefined {
  const mode = def.impact.computed;
  if (!mode) return undefined;
  if (mode === 'commute-swap') return formatSwap(profile, 'metro');
  if (mode === 'carpool') return formatCarpool(profile);
  if (mode === 'idling') {
    const r = computeIdlingAvoided();
    return `Avoids ~${r.low.toFixed(2)}–${r.high.toFixed(2)} kg CO₂e per 10 min of idling avoided.`;
  }
  if (mode === 'wfh') return formatSwap(profile, 'walk');
  if (mode === 'ev') return formatEv(profile);
  if (mode === 'exercise-shift' && windows?.exerciseBest) {
    return `Cleanest exercise window averages ${windows.exerciseBest.meanPm25.toFixed(0)} µg/m³ PM2.5.`;
  }
  return undefined;
}

function formatSwap(profile: Profile, to: EmissionMode): string | undefined {
  if (profile.commuteMode === 'wfh' || profile.commuteKmOneWay <= 0) return undefined;
  const from = profile.commuteMode as EmissionMode;
  const res = computeCommuteSwap({
    distanceKmOneWay: profile.commuteKmOneWay,
    daysPerWeek: profile.commuteDaysPerWeek,
    from,
    to,
  });
  return `Saves ~${res.perWeekKg.low.toFixed(1)}–${res.perWeekKg.high.toFixed(1)} kg CO₂e/week (${res.seasonKg.low.toFixed(0)}–${res.seasonKg.high.toFixed(0)} kg over ${DEFAULT_SEASON_WEEKS} weeks).`;
}

function formatCarpool(profile: Profile): string | undefined {
  if (profile.commuteMode !== 'car' || profile.commuteKmOneWay <= 0) return undefined;
  const res = computeCommuteSwap({
    distanceKmOneWay: profile.commuteKmOneWay,
    daysPerWeek: profile.commuteDaysPerWeek,
    from: 'car',
    to: 'car',
    occupancyFrom: 1,
    occupancyTo: 3,
  });
  return `Sharing 3 per car saves ~${res.perWeekKg.low.toFixed(1)}–${res.perWeekKg.high.toFixed(1)} kg CO₂e/week.`;
}

function formatEv(profile: Profile): string | undefined {
  if (profile.commuteMode !== 'car' || profile.commuteKmOneWay <= 0) return undefined;
  const res = computeCommuteSwap({
    distanceKmOneWay: profile.commuteKmOneWay,
    daysPerWeek: profile.commuteDaysPerWeek,
    from: 'car',
    to: 'electric-car',
  });
  return `EV swap saves ~${res.perWeekKg.low.toFixed(1)}–${res.perWeekKg.high.toFixed(1)} kg CO₂e/week (grid-dependent).`;
}
