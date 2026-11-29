/** Local-storage profile persistence. Never throws — all errors are caught silently. */
import type { Profile } from '../shared/types.js';

const STORAGE_KEY = 'airwise-profile-v1';

const REQUIRED_KEYS: readonly (keyof Profile)[] = [
  'children0to12',
  'teens13to17',
  'olderAdults',
  'pregnancy',
  'respiratoryOrCardiac',
  'commuteMode',
  'commuteKmOneWay',
  'commuteDaysPerWeek',
  'outdoorExerciseMinutes',
  'cookingFuel',
  'heating',
  'homeType',
  'hasPurifier',
  'budget',
];

/**
 * Loads a saved profile from localStorage. Returns null if absent or invalid.
 */
export function loadProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as Record<string, unknown>;
    for (const key of REQUIRED_KEYS) {
      if (!(key in obj)) return null;
    }
    return obj as unknown as Profile;
  } catch {
    return null;
  }
}

/**
 * Saves a profile to localStorage.
 * @param profile - The profile to persist.
 */
export function saveProfile(profile: Profile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Storage full or unavailable — silent failure.
  }
}

/**
 * Removes the saved profile from localStorage.
 */
export function clearStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Silent failure.
  }
}
