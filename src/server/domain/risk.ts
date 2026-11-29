import { RISK_LEVEL_MAX, RISK_SHIFT_SENSITIVE } from '../../shared/constants.js';
import type { GroupRisk, Profile, SeverityLevel } from '../../shared/types.js';
import { severityLabel } from './aqi.js';
import type { AqiStandard } from '../../shared/types.js';

/**
 * Personal level for one group. Sensitive groups shift by +1, capped at 5.
 * Shifts do not stack: callers pass the max shift, which is 0 or 1.
 * @param severity - Household air severity, 0–5.
 * @param shift - 0 for general adults and teens, 1 for a sensitive group.
 */
export function personalLevel(severity: SeverityLevel, shift: number): SeverityLevel {
  const next = severity + (shift > 0 ? RISK_SHIFT_SENSITIVE : 0);
  return Math.min(RISK_LEVEL_MAX, next) as SeverityLevel;
}

/**
 * Risk rows for groups that are actually in the household.
 * Headline is the max of those rows. A person with two sensitive traits
 * is still only +1, because each group is scored separately.
 * @param severity - Air severity, 0–5.
 * @param profile - Household counts and flags.
 * @param standard - Used only to pick the display label.
 */
export function assessRisk(
  severity: SeverityLevel,
  profile: Profile,
  standard: AqiStandard,
): { household: SeverityLevel; groups: GroupRisk[] } {
  const groups: GroupRisk[] = [row('general_adult', severity, 0, standard)];
  if (profile.children0to12 > 0) groups.push(row('child_0_12', severity, 1, standard));
  if (profile.teens13to17 > 0) groups.push(row('teen_13_17', severity, 0, standard));
  if (profile.olderAdults > 0) groups.push(row('adult_65_plus', severity, 1, standard));
  if (profile.pregnancy) groups.push(row('pregnancy', severity, 1, standard));
  if (profile.respiratoryOrCardiac) {
    groups.push(row('respiratory_cardiac', severity, 1, standard));
  }
  const household = groups.reduce(
    (max, group) => Math.max(max, group.level) as SeverityLevel,
    0 as SeverityLevel,
  );
  return { household, groups };
}

function row(
  group: GroupRisk['group'],
  severity: SeverityLevel,
  shift: number,
  standard: AqiStandard,
): GroupRisk {
  const level = personalLevel(severity, shift);
  return { group, level, label: severityLabel(level, standard) };
}
