/** Impact definitions for every action in the library. Code-owned; LLM never touches these. */

import type { Confidence, ImpactKind } from '../../../shared/types.js';

export interface RangePct {
  low: number;
  high: number;
}

export interface ImpactDef {
  kind: ImpactKind;
  reduces: string;
  rangePct?: RangePct;
  computed?: 'exercise-shift' | 'commute-swap' | 'idling' | 'wfh' | 'carpool' | 'ev' | 'exercise-indoors';
  qualitative?: string;
  confidence: Confidence;
  basis: string;
  sourceIds: string[];
}

/** Impact definitions keyed by action id. */
export const IMPACT_FACTORS: Record<string, ImpactDef> = {
  'ex-check-forecast': {
    kind: 'qualitative',
    reduces: 'unnecessary outdoor exposure',
    qualitative: 'Knowing the hourly forecast lets you schedule outdoor time in cleaner windows.',
    confidence: 'low',
    basis: 'Timing outdoor trips to cleaner hours reduces the peak PM2.5 concentration you breathe.',
    sourceIds: ['airwise-window-spec'],
  },
  'ex-shift-exercise-window': {
    kind: 'exposure',
    reduces: 'PM2.5 inhaled during exercise',
    computed: 'exercise-shift',
    confidence: 'medium',
    basis: 'Exercising during the forecast cleanest window rather than the daily mean reduces your inhaled dose during high-breathing-rate activity.',
    sourceIds: ['airwise-exposure-model', 'airwise-window-spec'],
  },
  'ex-indoor-exercise': {
    kind: 'exposure',
    reduces: 'PM2.5 inhaled during outdoor exercise',
    computed: 'exercise-indoors',
    confidence: 'medium',
    basis: 'Moving exercise indoors eliminates the outdoor concentration term and replaces it with the filtered indoor concentration.',
    sourceIds: ['airwise-exposure-model'],
  },
  'ex-n95-outdoors': {
    kind: 'exposure',
    reduces: 'PM2.5 inhaled during outdoor trips',
    rangePct: { low: 50, high: 90 },
    confidence: 'medium',
    basis: 'A well-fitted N95 or FFP2 respirator filters ≥95% of particles at the test bench; real-world protection is 50–90% depending on fit and wear discipline.',
    sourceIds: ['n95-filtration'],
  },
  'ex-kids-outdoor-limits': {
    kind: 'qualitative',
    reduces: 'PM2.5 dose in children',
    qualitative: 'Shortening outdoor time for children reduces total dose during high-smog periods.',
    confidence: 'low',
    basis: 'Children have higher breathing rates per body weight; reducing outdoor exposure time proportionally reduces inhaled dose.',
    sourceIds: ['airwise-risk-matrix', 'who-aqg-2021'],
  },
  'ex-avoid-roadside': {
    kind: 'qualitative',
    reduces: 'PM2.5 exposure near traffic',
    qualitative: 'Roadside PM2.5 concentrations are typically 20–100% higher than background; avoiding kerb-side walking helps.',
    confidence: 'low',
    basis: 'Traffic proximity elevates PM2.5 and ultrafine particles; choosing routes set back from traffic helps.',
    sourceIds: ['airwise-exposure-model'],
  },
  'in-window-timing': {
    kind: 'exposure',
    reduces: 'indoor PM2.5',
    rangePct: { low: 20, high: 50 },
    confidence: 'low',
    basis: 'Opening windows during the daily PM2.5 minimum and closing them at peak reduces the fraction of outdoor PM that infiltrates your home.',
    sourceIds: ['airwise-exposure-model'],
  },
  'in-hepa-purifier': {
    kind: 'exposure',
    reduces: 'indoor PM2.5 (closed room)',
    rangePct: { low: 40, high: 80 },
    confidence: 'medium',
    basis: 'A correctly sized HEPA air purifier running continuously in a closed room removes 40–80% of PM2.5.',
    sourceIds: ['hepa-effectiveness'],
  },
  'in-diy-box-fan-filter': {
    kind: 'exposure',
    reduces: 'indoor PM2.5 (single room)',
    rangePct: { low: 30, high: 70 },
    confidence: 'low',
    basis: 'A DIY Corsi–Rosenthal box fan fitted with HEPA-rated filters can remove 30–70% of room PM2.5; confidence is lower than commercial units.',
    sourceIds: ['diy-box-fan'],
  },
  'in-purifier-sizing-care': {
    kind: 'qualitative',
    reduces: 'indoor PM2.5 (maintains purifier effectiveness)',
    qualitative: 'Replacing filters on schedule and running the purifier at the right fan speed for the room size keeps its PM2.5 removal rate from degrading.',
    confidence: 'medium',
    basis: 'Clogged filters and undersized fan settings reduce CADR, progressively worsening indoor air quality.',
    sourceIds: ['hepa-effectiveness'],
  },
  'in-seal-gaps': {
    kind: 'qualitative',
    reduces: 'outdoor PM2.5 infiltration',
    qualitative: 'Sealing obvious gaps around windows and door frames slows particle infiltration during peak pollution.',
    confidence: 'low',
    basis: 'Air infiltration through building envelope gaps is a significant source of indoor PM2.5; sealing reduces the indoor/outdoor ratio.',
    sourceIds: ['airwise-exposure-model'],
  },
  'in-wet-clean': {
    kind: 'qualitative',
    reduces: 'resuspended indoor PM2.5',
    qualitative: 'Damp-mopping instead of dry sweeping prevents settled dust from becoming airborne again.',
    confidence: 'medium',
    basis: 'Dry sweeping resuspends deposited PM2.5 and PM10; damp methods keep it bound to surfaces.',
    sourceIds: ['airwise-action-library'],
  },
  'in-no-indoor-smoke': {
    kind: 'qualitative',
    reduces: 'self-generated indoor PM2.5',
    qualitative: 'Incense, mosquito coils, candles, and tobacco smoke generate indoor PM2.5 concentrations that can exceed outdoor levels.',
    confidence: 'high',
    basis: 'Combustion-based indoor sources are measured at 100–10,000 µg/m³ at the source; eliminating them is the highest-impact free action.',
    sourceIds: ['who-household-air'],
  },
  'in-cooking-ventilation': {
    kind: 'qualitative',
    reduces: 'cooking-generated indoor PM2.5',
    qualitative: 'Using a range hood, keeping lids on pots, and ventilating during the cleanest outdoor window dramatically cuts cooking PM2.5.',
    confidence: 'medium',
    basis: 'Gas and biomass cooking produces spikes of PM2.5; mechanical extraction and reduced pan temperatures lower the indoor dose.',
    sourceIds: ['who-household-air'],
  },
  'in-clean-cooking-switch': {
    kind: 'qualitative',
    reduces: 'household PM2.5 from biomass cooking (large reduction)',
    qualitative: 'Switching from biomass to LPG or induction eliminates the largest single indoor PM2.5 source.',
    confidence: 'high',
    basis: 'WHO estimates clean fuel switching can reduce household PM2.5 by >90% and is the single most impactful change for biomass-cooking households.',
    sourceIds: ['who-household-air'],
  },
  'tr-metro-bus': {
    kind: 'emissions',
    reduces: 'CO2e from commuting',
    computed: 'commute-swap',
    confidence: 'medium',
    basis: 'Metro and bus share the per-passenger CO2e cost across many riders; a typical car-to-metro switch saves 60–90% of commute emissions.',
    sourceIds: ['transport-factors-range'],
  },
  'tr-carpool': {
    kind: 'emissions',
    reduces: 'CO2e per person from car commuting',
    computed: 'carpool',
    confidence: 'medium',
    basis: 'Sharing a car with one other commuter halves each person\'s per-km emissions.',
    sourceIds: ['transport-factors-range'],
  },
  'tr-walk-cycle-short': {
    kind: 'emissions',
    reduces: 'CO2e for short trips',
    computed: 'commute-swap',
    confidence: 'medium',
    basis: 'Walking or cycling produces zero tailpipe emissions and also reduces traffic congestion.',
    sourceIds: ['transport-factors-range'],
  },
  'tr-no-idling': {
    kind: 'emissions',
    reduces: 'CO2e from engine idling',
    computed: 'idling',
    confidence: 'medium',
    basis: 'A petrol engine burns 0.6–1.2 L/h at idle; turning off the engine avoids this waste entirely.',
    sourceIds: ['idle-fuel-range', 'epa-ghg-gasoline'],
  },
  'tr-maintain-vehicle': {
    kind: 'qualitative',
    reduces: 'vehicle tailpipe PM and CO2e',
    qualitative: 'A tuned engine and clean air filter reduce PM2.5 and NOx from the tailpipe; emissions checks catch gross polluters.',
    confidence: 'low',
    basis: 'Poorly maintained vehicles emit disproportionately more PM2.5 and CO than compliant vehicles.',
    sourceIds: ['transport-factors-range'],
  },
  'tr-recirculate-in-traffic': {
    kind: 'qualitative',
    reduces: 'in-cabin PM2.5 during commute',
    qualitative: 'Switching to cabin-air recirculation and closing windows in heavy traffic cuts the in-cabin PM2.5 close to vehicle interior levels.',
    confidence: 'low',
    basis: 'Vehicle cabin filters on recirculation mode can reduce in-cabin PM2.5 by 30–60% compared with fresh-air mode in traffic.',
    sourceIds: ['airwise-exposure-model'],
  },
  'tr-wfh-or-stagger': {
    kind: 'emissions',
    reduces: 'CO2e and commute exposure',
    computed: 'wfh',
    confidence: 'medium',
    basis: 'A WFH day eliminates the entire commute CO2e and commute-exposure term for that day.',
    sourceIds: ['transport-factors-range', 'airwise-exposure-model'],
  },
  'tr-ev-long-term': {
    kind: 'emissions',
    reduces: 'CO2e from driving (long term)',
    computed: 'ev',
    confidence: 'low',
    basis: 'An electric car on the Indian grid saves 30–70% of per-km CO2e vs a petrol car; the range widens as the grid greens.',
    sourceIds: ['transport-factors-range'],
  },
  'he-no-biomass-heating': {
    kind: 'qualitative',
    reduces: 'self-generated PM2.5 from heating',
    qualitative: 'Biomass and coal heaters are major local PM2.5 and CO sources; switching to electric or non-combustion heat removes the source.',
    confidence: 'high',
    basis: 'Residential biomass burning is a primary contributor to winter smog in South Asian cities.',
    sourceIds: ['who-household-air', 'open-burning'],
  },
  'he-warmth-without-burning': {
    kind: 'qualitative',
    reduces: 'PM2.5 from combustion heating',
    qualitative: 'Layering clothing, insulating the room, and using an electric heater avoids PM2.5 from burning.',
    confidence: 'medium',
    basis: 'Non-combustion warmth sources emit no PM2.5; insulation reduces the amount of heating needed.',
    sourceIds: ['airwise-action-library'],
  },
  'he-no-open-burning': {
    kind: 'qualitative',
    reduces: 'neighbourhood PM2.5',
    qualitative: 'Burning leaves, waste, or crop residue outdoors is one of the highest-impact PM2.5 sources during winter smog episodes.',
    confidence: 'high',
    basis: 'Open burning produces PM2.5 at rates orders of magnitude above ambient; avoiding it on high-pollution days is especially important.',
    sourceIds: ['open-burning'],
  },
  'co-check-vulnerable': {
    kind: 'qualitative',
    reduces: 'health risk for isolated vulnerable residents',
    qualitative: 'Checking on elderly neighbours and people with respiratory conditions during severe smog reduces the risk of undetected health deterioration.',
    confidence: 'low',
    basis: 'Vulnerable individuals may not monitor air quality or have the resources to protect themselves; community check-ins improve early response.',
    sourceIds: ['airwise-action-library'],
  },
  'co-school-protocol': {
    kind: 'qualitative',
    reduces: 'children\'s outdoor PM2.5 exposure',
    qualitative: 'Moving outdoor activities indoors on Very Poor/Severe days reduces children\'s PM2.5 dose during high-breathing-rate physical activity.',
    confidence: 'medium',
    basis: 'Schools that have indoor-exercise protocols reduce children\'s outdoor PM2.5 exposure on bad-air days.',
    sourceIds: ['airwise-risk-matrix'],
  },
  'co-guards-warmth': {
    kind: 'qualitative',
    reduces: 'outdoor exposure for guards and staff',
    qualitative: 'Providing warm shelters and clothing to guards and outdoor staff reduces their exposure time and severity.',
    confidence: 'medium',
    basis: 'Outdoor workers with long shift hours have disproportionate total PM2.5 exposure; shelter and protection equipment reduce this.',
    sourceIds: ['airwise-action-library'],
  },
  'co-dust-control': {
    kind: 'qualitative',
    reduces: 'resuspended road and construction dust PM2.5/PM10',
    qualitative: 'Water sprinkling and covering construction material prevents resuspension of coarse and fine particles on roads and sites.',
    confidence: 'medium',
    basis: 'Road and construction dust contribute 20–40% of ambient PM10 in many Indian cities; suppression measurably reduces local concentrations.',
    sourceIds: ['cpcb-naqi'],
  },
  'co-report-burning': {
    kind: 'qualitative',
    reduces: 'neighbourhood PM2.5 from waste burning',
    qualitative: 'Reporting open burning to local authorities via official channels can lead to enforcement action on a significant PM2.5 source.',
    confidence: 'low',
    basis: 'Citizen reporting supports enforcement of open-burning bans; actual impact depends on local enforcement capacity.',
    sourceIds: ['open-burning'],
  },
  'co-carpool-board': {
    kind: 'emissions',
    reduces: 'CO2e from car commuting in a community',
    computed: 'carpool',
    confidence: 'low',
    basis: 'A community carpool board can match drivers and passengers, illustratively doubling average car occupancy and roughly halving per-person emissions.',
    sourceIds: ['transport-factors-range'],
  },
};
