/** Action library — the curated set of AirWise recommendations. */

import {
  BUDGET_RANK,
  EFFORT_RANK,
  MAX_COMMUNITY_ACTIONS,
  MAX_FAMILY_ACTIONS,
  MUST_INCLUDE_LEVEL,
  USER_BUDGET_RANK,
} from '../../../shared/constants.js';
import type {
  ActionCategory,
  Audience,
  Budget,
  BudgetTier,
  Effort,
  Profile,
  SeverityLevel,
  TimeOfDay,
} from '../../../shared/types.js';
import { IMPACT_FACTORS, type ImpactDef } from './impactFactors.js';
import type { SimEffect } from '../exposure.js';
import { RAW_ACTIONS, type RawActionConfig } from './actionData.js';

export interface ActionDef {
  id: string;
  category: ActionCategory;
  titleKey: string;
  titleEn: string;
  when: TimeOfDay[];
  minPersonalLevel: SeverityLevel;
  maxPersonalLevel?: SeverityLevel;
  requires?: (p: Profile) => boolean;
  budgetTier: BudgetTier;
  effort: Effort;
  impact: ImpactDef;
  effects: SimEffect[];
  audience: Audience[];
  sourceIds: string[];
}

function buildAction(raw: RawActionConfig): ActionDef {
  const imp = IMPACT_FACTORS[raw.id];
  if (!imp) throw new Error(`No impact factor for action id: ${raw.id}`);
  return { ...raw, impact: imp, sourceIds: imp.sourceIds };
}

/** All actions in the AirWise library. */
export const ACTION_LIBRARY: ActionDef[] = RAW_ACTIONS.map(buildAction);

export interface FilterInput {
  severity: SeverityLevel;
  profile: Profile;
  budget: Budget;
  audience: Audience;
}

/**
 * Returns the filtered and ranked candidate actions for a request.
 * @param input - Severity, profile, budget, and audience.
 */
export function filterActions(input: FilterInput): ActionDef[] {
  const { severity, profile, budget, audience } = input;
  const userRank = USER_BUDGET_RANK[budget];
  const max = audience === 'family' ? MAX_FAMILY_ACTIONS : MAX_COMMUNITY_ACTIONS;

  const eligible = ACTION_LIBRARY.filter((a) => {
    if (!a.audience.includes(audience)) return false;
    if (a.minPersonalLevel > severity) return false;
    if (a.maxPersonalLevel !== undefined && a.maxPersonalLevel < severity) return false;
    if (BUDGET_RANK[a.budgetTier] > userRank) return false;
    if (a.requires && !a.requires(profile)) return false;
    return true;
  });

  const sorted = [...eligible].sort((a, b) => {
    const diffA = Math.abs(severity - a.minPersonalLevel);
    const diffB = Math.abs(severity - b.minPersonalLevel);
    if (diffA !== diffB) return diffA - diffB;
    return EFFORT_RANK[a.effort] - EFFORT_RANK[b.effort];
  });

  const candidates = sorted.slice(0, max);
  if (severity >= MUST_INCLUDE_LEVEL && audience === 'family') {
    ensureMustHaves(candidates, eligible, budget, max);
  }
  return candidates;
}

/**
 * Returns 8–12 action ids for the deterministic fallback plan.
 * @param candidates - Filtered action definitions.
 * @param severity - Current severity level.
 */
export function buildFallbackActionIds(candidates: ActionDef[], severity: SeverityLevel): string[] {
  const target = severity >= 3 ? 12 : severity >= 1 ? 10 : 8;
  return candidates.slice(0, target).map((a) => a.id);
}

function ensureMustHaves(
  candidates: ActionDef[],
  eligible: ActionDef[],
  budget: Budget,
  max: number,
): void {
  const userRank = USER_BUDGET_RANK[budget];
  const seen = new Set(candidates.map((a) => a.id));

  if (!candidates.some((a) => a.id === 'ex-n95-outdoors')) {
    injectIfBudget('ex-n95-outdoors', candidates, eligible, seen, userRank, max);
  }
  if (!candidates.some((a) => a.id === 'in-window-timing')) {
    injectIfBudget('in-window-timing', candidates, eligible, seen, userRank, max);
  }
  const hasPurifier = candidates.some(
    (a) => a.id === 'in-hepa-purifier' || a.id === 'in-diy-box-fan-filter',
  );
  if (!hasPurifier) {
    if (!injectIfBudget('in-hepa-purifier', candidates, eligible, seen, userRank, max)) {
      injectIfBudget('in-diy-box-fan-filter', candidates, eligible, seen, userRank, max);
    }
  }
}

function injectIfBudget(
  id: string,
  candidates: ActionDef[],
  eligible: ActionDef[],
  seen: Set<string>,
  userRank: number,
  max: number,
): boolean {
  if (seen.has(id) || candidates.length >= max) return false;
  const def = eligible.find((a) => a.id === id) ?? ACTION_LIBRARY.find((a) => a.id === id);
  if (!def || BUDGET_RANK[def.budgetTier] > userRank) return false;
  candidates.push(def);
  seen.add(id);
  return true;
}
