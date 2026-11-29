import type { ActionCategory, Audience, BudgetTier, Effort, Profile, SeverityLevel, TimeOfDay } from '../../../shared/types.js';
import { METRO_MIN_KM, SHORT_TRIP_MAX_KM } from '../../../shared/constants.js';
import type { SimEffect } from '../exposure.js';

export interface RawActionConfig {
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
  effects: SimEffect[];
  audience: Audience[];
}

export const RAW_ACTIONS: RawActionConfig[] = [
  // Exposure
  {
    id: 'ex-check-forecast', category: 'exposure', titleKey: 'action.ex-check-forecast',
    titleEn: "Check today's hourly forecast", when: ['morning'], minPersonalLevel: 0,
    budgetTier: 'free', effort: 'easy', effects: [], audience: ['family', 'community'],
  },
  {
    id: 'ex-shift-exercise-window', category: 'exposure', titleKey: 'action.ex-shift-exercise-window',
    titleEn: 'Exercise in the cleanest window', when: ['morning', 'daytime'], minPersonalLevel: 1,
    maxPersonalLevel: 3, requires: (p) => p.outdoorExerciseMinutes > 0,
    budgetTier: 'free', effort: 'easy', effects: ['shift-exercise-window'], audience: ['family'],
  },
  {
    id: 'ex-indoor-exercise', category: 'exposure', titleKey: 'action.ex-indoor-exercise',
    titleEn: 'Move exercise indoors today', when: ['morning', 'daytime', 'evening'], minPersonalLevel: 3,
    requires: (p) => p.outdoorExerciseMinutes > 0, budgetTier: 'free', effort: 'moderate',
    effects: ['skip-outdoor-exercise'], audience: ['family'],
  },
  {
    id: 'ex-n95-outdoors', category: 'exposure', titleKey: 'action.ex-n95-outdoors',
    titleEn: 'Wear an N95/FFP2 respirator outdoors', when: ['morning', 'daytime', 'evening'], minPersonalLevel: 3,
    budgetTier: 'low', effort: 'moderate', effects: ['n95-commute', 'n95-exercise'], audience: ['family'],
  },
  {
    id: 'ex-kids-outdoor-limits', category: 'exposure', titleKey: 'action.ex-kids-outdoor-limits',
    titleEn: "Limit children's outdoor play", when: ['morning', 'daytime', 'evening'], minPersonalLevel: 3,
    requires: (p) => p.children0to12 > 0, budgetTier: 'free', effort: 'easy', effects: [], audience: ['family'],
  },
  {
    id: 'ex-avoid-roadside', category: 'exposure', titleKey: 'action.ex-avoid-roadside',
    titleEn: 'Avoid roadside walking', when: ['anytime'], minPersonalLevel: 2,
    budgetTier: 'free', effort: 'easy', effects: [], audience: ['family'],
  },
  // Indoor
  {
    id: 'in-window-timing', category: 'indoor', titleKey: 'action.in-window-timing',
    titleEn: 'Open windows in cleanest window only', when: ['morning', 'daytime', 'evening'], minPersonalLevel: 2,
    budgetTier: 'free', effort: 'easy', effects: ['windows-closed-peak'], audience: ['family', 'community'],
  },
  {
    id: 'in-hepa-purifier', category: 'indoor', titleKey: 'action.in-hepa-purifier',
    titleEn: 'Run your HEPA air purifier continuously', when: ['anytime'], minPersonalLevel: 2,
    requires: (p) => p.hasPurifier || p.budget === 'medium' || p.budget === 'high',
    budgetTier: 'medium', effort: 'easy', effects: ['purifier'], audience: ['family'],
  },
  {
    id: 'in-diy-box-fan-filter', category: 'indoor', titleKey: 'action.in-diy-box-fan-filter',
    titleEn: 'Build a DIY Corsi–Rosenthal box fan filter', when: ['anytime'], minPersonalLevel: 2,
    requires: (p) => !p.hasPurifier, budgetTier: 'low', effort: 'moderate', effects: ['purifier'], audience: ['family'],
  },
  {
    id: 'in-purifier-sizing-care', category: 'indoor', titleKey: 'action.in-purifier-sizing-care',
    titleEn: 'Maintain your purifier — right size, clean filter', when: ['anytime'], minPersonalLevel: 2,
    requires: (p) => p.hasPurifier, budgetTier: 'free', effort: 'easy', effects: ['purifier'], audience: ['family'],
  },
  {
    id: 'in-seal-gaps', category: 'indoor', titleKey: 'action.in-seal-gaps',
    titleEn: 'Seal window and door gaps', when: ['anytime'], minPersonalLevel: 3,
    budgetTier: 'low', effort: 'moderate', effects: [], audience: ['family'],
  },
  {
    id: 'in-wet-clean', category: 'indoor', titleKey: 'action.in-wet-clean',
    titleEn: 'Damp-mop instead of dry-sweep', when: ['morning', 'daytime'], minPersonalLevel: 1,
    budgetTier: 'free', effort: 'easy', effects: [], audience: ['family'],
  },
  {
    id: 'in-no-indoor-smoke', category: 'indoor', titleKey: 'action.in-no-indoor-smoke',
    titleEn: 'No incense, coils, candles, or smoking indoors', when: ['anytime'], minPersonalLevel: 0,
    budgetTier: 'free', effort: 'easy', effects: [], audience: ['family', 'community'],
  },
  {
    id: 'in-cooking-ventilation', category: 'indoor', titleKey: 'action.in-cooking-ventilation',
    titleEn: 'Ventilate when cooking', when: ['morning', 'evening'], minPersonalLevel: 1,
    budgetTier: 'free', effort: 'easy', effects: [], audience: ['family'],
  },
  {
    id: 'in-clean-cooking-switch', category: 'indoor', titleKey: 'action.in-clean-cooking-switch',
    titleEn: 'Switch from biomass to clean cooking fuel', when: ['anytime'], minPersonalLevel: 0,
    requires: (p) => p.cookingFuel === 'biomass', budgetTier: 'medium', effort: 'hard', effects: [], audience: ['family'],
  },
  // Transport
  {
    id: 'tr-metro-bus', category: 'transport', titleKey: 'action.tr-metro-bus',
    titleEn: 'Switch commute to metro or bus', when: ['morning', 'evening'], minPersonalLevel: 0,
    requires: (p) => (p.commuteMode === 'car' || p.commuteMode === 'two-wheeler') && p.commuteKmOneWay >= METRO_MIN_KM,
    budgetTier: 'free', effort: 'moderate', effects: ['commute-mode:metro'], audience: ['family'],
  },
  {
    id: 'tr-carpool', category: 'transport', titleKey: 'action.tr-carpool',
    titleEn: 'Carpool with colleagues', when: ['morning', 'evening'], minPersonalLevel: 0,
    requires: (p) => p.commuteMode === 'car' && p.commuteKmOneWay >= METRO_MIN_KM,
    budgetTier: 'free', effort: 'moderate', effects: [], audience: ['family'],
  },
  {
    id: 'tr-walk-cycle-short', category: 'transport', titleKey: 'action.tr-walk-cycle-short',
    titleEn: 'Walk or cycle for short trips', when: ['anytime'], minPersonalLevel: 0, maxPersonalLevel: 2,
    requires: (p) => p.commuteKmOneWay <= SHORT_TRIP_MAX_KM && p.commuteKmOneWay > 0,
    budgetTier: 'free', effort: 'easy', effects: ['commute-mode:walk'], audience: ['family'],
  },
  {
    id: 'tr-no-idling', category: 'transport', titleKey: 'action.tr-no-idling',
    titleEn: 'Turn off engine instead of idling', when: ['anytime'], minPersonalLevel: 0,
    requires: (p) => p.commuteMode === 'car' || p.commuteMode === 'two-wheeler',
    budgetTier: 'free', effort: 'easy', effects: [], audience: ['family', 'community'],
  },
  {
    id: 'tr-maintain-vehicle', category: 'transport', titleKey: 'action.tr-maintain-vehicle',
    titleEn: 'Keep vehicle serviced and emissions-tested', when: ['anytime'], minPersonalLevel: 0,
    requires: (p) => p.commuteMode === 'car' || p.commuteMode === 'two-wheeler',
    budgetTier: 'low', effort: 'easy', effects: [], audience: ['family'],
  },
  {
    id: 'tr-recirculate-in-traffic', category: 'transport', titleKey: 'action.tr-recirculate-in-traffic',
    titleEn: 'Use cabin recirculation in heavy traffic', when: ['morning', 'evening'], minPersonalLevel: 3,
    requires: (p) => p.commuteMode === 'car', budgetTier: 'free', effort: 'easy', effects: [], audience: ['family'],
  },
  {
    id: 'tr-wfh-or-stagger', category: 'transport', titleKey: 'action.tr-wfh-or-stagger',
    titleEn: 'Work from home on severe smog days', when: ['morning', 'daytime'], minPersonalLevel: 4,
    requires: (p) => p.commuteMode !== 'wfh', budgetTier: 'free', effort: 'easy', effects: ['wfh-day'], audience: ['family'],
  },
  {
    id: 'tr-ev-long-term', category: 'transport', titleKey: 'action.tr-ev-long-term',
    titleEn: 'Plan an EV transition for your next vehicle', when: ['anytime'], minPersonalLevel: 0,
    requires: (p) => p.budget === 'high', budgetTier: 'high', effort: 'hard', effects: [], audience: ['family'],
  },
  // Energy
  {
    id: 'he-no-biomass-heating', category: 'energy', titleKey: 'action.he-no-biomass-heating',
    titleEn: 'Switch from coal or biomass to electric heat', when: ['morning', 'evening'], minPersonalLevel: 0,
    requires: (p) => p.heating === 'biomass-or-coal', budgetTier: 'medium', effort: 'moderate', effects: [], audience: ['family', 'community'],
  },
  {
    id: 'he-warmth-without-burning', category: 'energy', titleKey: 'action.he-warmth-without-burning',
    titleEn: 'Layer clothing and use electric heating for warmth', when: ['morning', 'evening'], minPersonalLevel: 0,
    budgetTier: 'low', effort: 'easy', effects: [], audience: ['family', 'community'],
  },
  {
    id: 'he-no-open-burning', category: 'energy', titleKey: 'action.he-no-open-burning',
    titleEn: 'Never burn leaves, plastic, or waste', when: ['anytime'], minPersonalLevel: 0,
    budgetTier: 'free', effort: 'easy', effects: [], audience: ['family', 'community'],
  },
  // Community
  {
    id: 'co-check-vulnerable', category: 'community', titleKey: 'action.co-check-vulnerable',
    titleEn: 'Check on elderly neighbours and families with children', when: ['morning', 'daytime'], minPersonalLevel: 2,
    budgetTier: 'free', effort: 'easy', effects: [], audience: ['community'],
  },
  {
    id: 'co-school-protocol', category: 'community', titleKey: 'action.co-school-protocol',
    titleEn: 'Move school outdoor activities indoors during smog', when: ['morning', 'daytime'], minPersonalLevel: 4,
    budgetTier: 'free', effort: 'moderate', effects: [], audience: ['community'],
  },
  {
    id: 'co-guards-warmth', category: 'community', titleKey: 'action.co-guards-warmth',
    titleEn: 'Provide warm shelter and electric heaters for guards', when: ['anytime'], minPersonalLevel: 0,
    budgetTier: 'low', effort: 'easy', effects: [], audience: ['community'],
  },
  {
    id: 'co-dust-control', category: 'community', titleKey: 'action.co-dust-control',
    titleEn: 'Water-sprinkle roads and cover construction material', when: ['morning', 'daytime'], minPersonalLevel: 2,
    budgetTier: 'low', effort: 'moderate', effects: [], audience: ['community'],
  },
  {
    id: 'co-report-burning', category: 'community', titleKey: 'action.co-report-burning',
    titleEn: 'Report open burning to municipal authorities', when: ['anytime'], minPersonalLevel: 0,
    budgetTier: 'free', effort: 'easy', effects: [], audience: ['community'],
  },
  {
    id: 'co-carpool-board', category: 'community', titleKey: 'action.co-carpool-board',
    titleEn: 'Set up a community carpool board', when: ['anytime'], minPersonalLevel: 0,
    budgetTier: 'free', effort: 'moderate', effects: [], audience: ['community'],
  },
];
