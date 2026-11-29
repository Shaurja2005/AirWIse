/** Test fixtures: profile presets. */
import type { Profile } from '../../src/shared/types.js';

const BASE: Profile = {
  children0to12: 0,
  teens13to17: 0,
  olderAdults: 0,
  pregnancy: false,
  respiratoryOrCardiac: false,
  commuteMode: 'car',
  commuteKmOneWay: 10,
  commuteDaysPerWeek: 5,
  outdoorExerciseMinutes: 30,
  cookingFuel: 'lpg',
  heating: 'none',
  homeType: 'apartment',
  hasPurifier: false,
  budget: 'medium',
};

export const PROFILE_SOLO_COMMUTER: Profile = { ...BASE };
export const PROFILE_FAMILY_WITH_CHILDREN: Profile = {
  ...BASE,
  children0to12: 2,
  olderAdults: 1,
  pregnancy: true,
};
export const PROFILE_CYCLIST: Profile = {
  ...BASE,
  commuteMode: 'cycle',
  commuteKmOneWay: 5,
  hasPurifier: true,
};
export const PROFILE_WFH: Profile = { ...BASE, commuteMode: 'wfh', commuteKmOneWay: 0 };
export const PROFILE_RESPIRATORY: Profile = { ...BASE, respiratoryOrCardiac: true };
export const PROFILE_HIGH_BUDGET: Profile = { ...BASE, budget: 'high' };
export const PROFILE_LOW_BUDGET: Profile = { ...BASE, budget: 'low' };
export const PROFILE_BIOMASS_COOK: Profile = { ...BASE, cookingFuel: 'biomass' };
export const PROFILE_COAL_HEATING: Profile = { ...BASE, heating: 'biomass-or-coal' };
export const PROFILE_NO_EXERCISE: Profile = { ...BASE, outdoorExerciseMinutes: 0 };
export const PROFILE_MAX_EXERCISE: Profile = {
  ...BASE,
  outdoorExerciseMinutes: 120,
  commuteMode: 'cycle',
};
export const PROFILE_METRO: Profile = { ...BASE, commuteMode: 'metro', commuteKmOneWay: 20 };
