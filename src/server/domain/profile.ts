import { createHash } from 'node:crypto';

import { PROFILE_HASH_HEX_CHARS } from '../../shared/constants.js';
import type { Profile } from '../../shared/types.js';

/**
 * Stable 16-hex-char SHA-256 of a profile. Key order does not change the hash.
 * @param profile - Already validated household profile.
 */
export function profileHash(profile: Profile): string {
  const keys = Object.keys(profile).sort();
  const stable: Record<string, unknown> = {};
  for (const key of keys) stable[key] = profile[key as keyof Profile];
  return createHash('sha256')
    .update(JSON.stringify(stable))
    .digest('hex')
    .slice(0, PROFILE_HASH_HEX_CHARS);
}

/**
 * True when the household includes a group that gets the +1 risk shift.
 * @param profile - Validated profile.
 */
export function hasSensitiveGroup(profile: Profile): boolean {
  return (
    profile.children0to12 > 0 ||
    profile.olderAdults > 0 ||
    profile.pregnancy ||
    profile.respiratoryOrCardiac
  );
}
