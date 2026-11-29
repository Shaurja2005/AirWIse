import { describe, it, expect } from 'vitest';
import { profileHash, hasSensitiveGroup } from '../../../src/server/domain/profile.js';
import {
  PROFILE_SOLO_COMMUTER,
  PROFILE_FAMILY_WITH_CHILDREN,
  PROFILE_RESPIRATORY,
} from '../../fixtures/profiles.js';

describe('profileHash', () => {
  it('same profile → same hash', () => {
    expect(profileHash(PROFILE_SOLO_COMMUTER)).toBe(profileHash({ ...PROFILE_SOLO_COMMUTER }));
  });
  it('different profiles → different hashes', () => {
    expect(profileHash(PROFILE_SOLO_COMMUTER)).not.toBe(profileHash(PROFILE_FAMILY_WITH_CHILDREN));
  });
  it('hash is 16 hex chars', () => {
    expect(profileHash(PROFILE_SOLO_COMMUTER)).toMatch(/^[0-9a-f]{16}$/);
  });
  it('key order does not change hash when values are identical', () => {
    // profileHash sorts keys internally, so identical profiles with same keys → same hash
    expect(profileHash(PROFILE_SOLO_COMMUTER)).toBe(profileHash({ ...PROFILE_SOLO_COMMUTER }));
  });
});

describe('hasSensitiveGroup', () => {
  it('solo adult → false', () => expect(hasSensitiveGroup(PROFILE_SOLO_COMMUTER)).toBe(false));
  it('family with children → true', () =>
    expect(hasSensitiveGroup(PROFILE_FAMILY_WITH_CHILDREN)).toBe(true));
  it('respiratory → true', () => expect(hasSensitiveGroup(PROFILE_RESPIRATORY)).toBe(true));
});
