/** Impact definitions for every action in the library. Code-owned; LLM never touches these. */

import { IMPACT_FACTORS_EXTRA, type ImpactDef, type RangePct } from './impactFactorsExtra.js';

export type { ImpactDef, RangePct };

const CORE_IMPACT_FACTORS: Record<string, ImpactDef> = {
  'ex-check-forecast': {
    kind: 'qualitative',
    reduces: 'unnecessary outdoor exposure',
    qualitative: 'Knowing the hourly forecast lets you schedule outdoor time in cleaner windows.',
    confidence: 'low',
    basis:
      'Timing outdoor trips to cleaner hours reduces the peak PM2.5 concentration you breathe.',
    sourceIds: ['airwise-window-spec'],
  },
  'ex-shift-exercise-window': {
    kind: 'exposure',
    reduces: 'PM2.5 inhaled during exercise',
    computed: 'exercise-shift',
    confidence: 'medium',
    basis:
      'Exercising during the forecast cleanest window rather than the daily mean reduces your inhaled dose during high-breathing-rate activity.',
    sourceIds: ['airwise-exposure-model', 'airwise-window-spec'],
  },
  'ex-indoor-exercise': {
    kind: 'exposure',
    reduces: 'PM2.5 inhaled during outdoor exercise',
    computed: 'exercise-indoors',
    confidence: 'medium',
    basis:
      'Moving exercise indoors eliminates the outdoor concentration term and replaces it with the filtered indoor concentration.',
    sourceIds: ['airwise-exposure-model'],
  },
  'ex-n95-outdoors': {
    kind: 'exposure',
    reduces: 'PM2.5 inhaled during outdoor trips',
    rangePct: { low: 50, high: 90 },
    confidence: 'medium',
    basis:
      'A well-fitted N95 or FFP2 respirator filters ≥95% of particles at the test bench; real-world protection is 50–90% depending on fit and wear discipline.',
    sourceIds: ['n95-filtration'],
  },
  'ex-kids-outdoor-limits': {
    kind: 'qualitative',
    reduces: 'PM2.5 dose in children',
    qualitative:
      'Shortening outdoor time for children reduces total dose during high-smog periods.',
    confidence: 'low',
    basis:
      'Children have higher breathing rates per body weight; reducing outdoor exposure time proportionally reduces inhaled dose.',
    sourceIds: ['airwise-risk-matrix', 'who-aqg-2021'],
  },
  'ex-avoid-roadside': {
    kind: 'qualitative',
    reduces: 'PM2.5 exposure near traffic',
    qualitative:
      'Roadside PM2.5 concentrations are typically 20–100% higher than background; avoiding kerb-side walking helps.',
    confidence: 'low',
    basis:
      'Traffic proximity elevates PM2.5 and ultrafine particles; choosing routes set back from traffic helps.',
    sourceIds: ['airwise-exposure-model'],
  },
  'in-window-timing': {
    kind: 'exposure',
    reduces: 'indoor PM2.5',
    rangePct: { low: 20, high: 50 },
    confidence: 'low',
    basis:
      'Opening windows during the daily PM2.5 minimum and closing them at peak reduces the fraction of outdoor PM that infiltrates your home.',
    sourceIds: ['airwise-exposure-model'],
  },
  'in-hepa-purifier': {
    kind: 'exposure',
    reduces: 'indoor PM2.5 (closed room)',
    rangePct: { low: 40, high: 80 },
    confidence: 'medium',
    basis:
      'A correctly sized HEPA air purifier running continuously in a closed room removes 40–80% of PM2.5.',
    sourceIds: ['hepa-effectiveness'],
  },
  'in-diy-box-fan-filter': {
    kind: 'exposure',
    reduces: 'indoor PM2.5 (single room)',
    rangePct: { low: 30, high: 70 },
    confidence: 'low',
    basis:
      'A DIY Corsi–Rosenthal box fan fitted with HEPA-rated filters can remove 30–70% of room PM2.5; confidence is lower than commercial units.',
    sourceIds: ['diy-box-fan'],
  },
  'in-purifier-sizing-care': {
    kind: 'qualitative',
    reduces: 'indoor PM2.5 (maintains purifier effectiveness)',
    qualitative:
      'Replacing filters on schedule and running the purifier at the right fan speed for the room size keeps its PM2.5 removal rate from degrading.',
    confidence: 'medium',
    basis:
      'Clogged filters and undersized fan settings reduce CADR, progressively worsening indoor air quality.',
    sourceIds: ['hepa-effectiveness'],
  },
  'in-seal-gaps': {
    kind: 'qualitative',
    reduces: 'outdoor PM2.5 infiltration',
    qualitative:
      'Sealing obvious gaps around windows and door frames slows particle infiltration during peak pollution.',
    confidence: 'low',
    basis:
      'Air infiltration through building envelope gaps is a significant source of indoor PM2.5; sealing reduces the indoor/outdoor ratio.',
    sourceIds: ['airwise-exposure-model'],
  },
  'in-wet-clean': {
    kind: 'qualitative',
    reduces: 'resuspended indoor PM2.5',
    qualitative:
      'Damp-mopping instead of dry sweeping prevents settled dust from becoming airborne again.',
    confidence: 'medium',
    basis:
      'Dry sweeping resuspends deposited PM2.5 and PM10; damp methods keep it bound to surfaces.',
    sourceIds: ['airwise-action-library'],
  },
  'in-no-indoor-smoke': {
    kind: 'qualitative',
    reduces: 'self-generated indoor PM2.5',
    qualitative:
      'Incense, mosquito coils, candles, and tobacco smoke generate indoor PM2.5 concentrations that can exceed outdoor levels.',
    confidence: 'high',
    basis:
      'Combustion-based indoor sources are measured at 100–10,000 µg/m³ at the source; eliminating them is the highest-impact free action.',
    sourceIds: ['who-household-air'],
  },
  'in-cooking-ventilation': {
    kind: 'qualitative',
    reduces: 'cooking-generated indoor PM2.5',
    qualitative:
      'Using a range hood, keeping lids on pots, and ventilating during the cleanest outdoor window dramatically cuts cooking PM2.5.',
    confidence: 'medium',
    basis:
      'Gas and biomass cooking produces spikes of PM2.5; mechanical extraction and reduced pan temperatures lower the indoor dose.',
    sourceIds: ['who-household-air'],
  },
  'in-clean-cooking-switch': {
    kind: 'qualitative',
    reduces: 'household PM2.5 from biomass cooking (large reduction)',
    qualitative:
      'Switching from biomass to LPG or induction eliminates the largest single indoor PM2.5 source.',
    confidence: 'high',
    basis:
      'WHO estimates clean fuel switching can reduce household PM2.5 by >90% and is the single most impactful change for biomass-cooking households.',
    sourceIds: ['who-household-air'],
  },
};

/** Impact definitions keyed by action id. */
export const IMPACT_FACTORS: Record<string, ImpactDef> = {
  ...CORE_IMPACT_FACTORS,
  ...IMPACT_FACTORS_EXTRA,
};
