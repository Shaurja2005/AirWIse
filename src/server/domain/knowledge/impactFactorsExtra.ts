import type { Confidence, ImpactKind } from '../../../shared/types.js';

export interface RangePct {
  low: number;
  high: number;
}

export interface ImpactDef {
  kind: ImpactKind;
  reduces: string;
  rangePct?: RangePct;
  computed?:
    'exercise-shift' | 'commute-swap' | 'idling' | 'wfh' | 'carpool' | 'ev' | 'exercise-indoors';
  qualitative?: string;
  confidence: Confidence;
  basis: string;
  sourceIds: string[];
}

/** Impact factors for transport, energy, and community actions. */
export const IMPACT_FACTORS_EXTRA: Record<string, ImpactDef> = {
  'tr-metro-bus': {
    kind: 'emissions',
    reduces: 'CO2e from commuting',
    computed: 'commute-swap',
    confidence: 'medium',
    basis:
      'Metro and bus share the per-passenger CO2e cost across many riders; a typical car-to-metro switch saves 60–90% of commute emissions.',
    sourceIds: ['transport-factors-range'],
  },
  'tr-carpool': {
    kind: 'emissions',
    reduces: 'CO2e per person from car commuting',
    computed: 'carpool',
    confidence: 'medium',
    basis: "Sharing a car with one other commuter halves each person's per-km emissions.",
    sourceIds: ['transport-factors-range'],
  },
  'tr-walk-cycle-short': {
    kind: 'emissions',
    reduces: 'CO2e for short trips',
    computed: 'commute-swap',
    confidence: 'medium',
    basis:
      'Walking or cycling produces zero tailpipe emissions and also reduces traffic congestion.',
    sourceIds: ['transport-factors-range'],
  },
  'tr-no-idling': {
    kind: 'emissions',
    reduces: 'CO2e from engine idling',
    computed: 'idling',
    confidence: 'medium',
    basis:
      'A petrol engine burns 0.6–1.2 L/h at idle; turning off the engine avoids this waste entirely.',
    sourceIds: ['idle-fuel-range', 'epa-ghg-gasoline'],
  },
  'tr-maintain-vehicle': {
    kind: 'qualitative',
    reduces: 'vehicle tailpipe PM and CO2e',
    qualitative:
      'A tuned engine and clean air filter reduce PM2.5 and NOx from the tailpipe; emissions checks catch gross polluters.',
    confidence: 'low',
    basis:
      'Poorly maintained vehicles emit disproportionately more PM2.5 and CO than compliant vehicles.',
    sourceIds: ['transport-factors-range'],
  },
  'tr-recirculate-in-traffic': {
    kind: 'qualitative',
    reduces: 'in-cabin PM2.5 during commute',
    qualitative:
      'Switching to cabin-air recirculation and closing windows in heavy traffic cuts the in-cabin PM2.5 close to vehicle interior levels.',
    confidence: 'low',
    basis:
      'Vehicle cabin filters on recirculation mode can reduce in-cabin PM2.5 by 30–60% compared with fresh-air mode in traffic.',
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
    basis:
      'An electric car on the Indian grid saves 30–70% of per-km CO2e vs a petrol car; the range widens as the grid greens.',
    sourceIds: ['transport-factors-range'],
  },
  'he-no-biomass-heating': {
    kind: 'qualitative',
    reduces: 'self-generated PM2.5 from heating',
    qualitative:
      'Biomass and coal heaters are major local PM2.5 and CO sources; switching to electric or non-combustion heat removes the source.',
    confidence: 'high',
    basis:
      'Residential biomass burning is a primary contributor to winter smog in South Asian cities.',
    sourceIds: ['who-household-air', 'open-burning'],
  },
  'he-warmth-without-burning': {
    kind: 'qualitative',
    reduces: 'PM2.5 from combustion heating',
    qualitative:
      'Layering clothing, insulating the room, and using an electric heater avoids PM2.5 from burning.',
    confidence: 'medium',
    basis:
      'Non-combustion warmth sources emit no PM2.5; insulation reduces the amount of heating needed.',
    sourceIds: ['airwise-action-library'],
  },
  'he-no-open-burning': {
    kind: 'qualitative',
    reduces: 'neighbourhood PM2.5',
    qualitative:
      'Burning leaves, waste, or crop residue outdoors is one of the highest-impact PM2.5 sources during winter smog episodes.',
    confidence: 'high',
    basis:
      'Open burning produces PM2.5 at rates orders of magnitude above ambient; avoiding it on high-pollution days is especially important.',
    sourceIds: ['open-burning'],
  },
  'co-check-vulnerable': {
    kind: 'qualitative',
    reduces: 'health risk for isolated vulnerable residents',
    qualitative:
      'Checking on elderly neighbours and people with respiratory conditions during severe smog reduces the risk of undetected health deterioration.',
    confidence: 'low',
    basis:
      'Vulnerable individuals may not monitor air quality or have the resources to protect themselves; community check-ins improve early response.',
    sourceIds: ['airwise-action-library'],
  },
  'co-school-protocol': {
    kind: 'qualitative',
    reduces: "children's outdoor PM2.5 exposure",
    qualitative:
      "Moving outdoor activities indoors on Very Poor/Severe days reduces children's PM2.5 dose during high-breathing-rate physical activity.",
    confidence: 'medium',
    basis:
      "Schools that have indoor-exercise protocols reduce children's outdoor PM2.5 exposure on bad-air days.",
    sourceIds: ['airwise-risk-matrix'],
  },
  'co-guards-warmth': {
    kind: 'qualitative',
    reduces: 'outdoor exposure for guards and staff',
    qualitative:
      'Providing warm shelters and clothing to guards and outdoor staff reduces their exposure time and severity.',
    confidence: 'medium',
    basis:
      'Outdoor workers with long shift hours have disproportionate total PM2.5 exposure; shelter and protection equipment reduce this.',
    sourceIds: ['airwise-action-library'],
  },
  'co-dust-control': {
    kind: 'qualitative',
    reduces: 'resuspended road and construction dust PM2.5/PM10',
    qualitative:
      'Water sprinkling and covering construction material prevents resuspension of coarse and fine particles on roads and sites.',
    confidence: 'medium',
    basis:
      'Road and construction dust contribute 20–40% of ambient PM10 in many Indian cities; suppression measurably reduces local concentrations.',
    sourceIds: ['cpcb-naqi'],
  },
  'co-report-burning': {
    kind: 'qualitative',
    reduces: 'neighbourhood PM2.5 from waste burning',
    qualitative:
      'Reporting open burning to local authorities via official channels can lead to enforcement action on a significant PM2.5 source.',
    confidence: 'low',
    basis:
      'Citizen reporting supports enforcement of open-burning bans; actual impact depends on local enforcement capacity.',
    sourceIds: ['open-burning'],
  },
  'co-carpool-board': {
    kind: 'emissions',
    reduces: 'CO2e from car commuting in a community',
    computed: 'carpool',
    confidence: 'low',
    basis:
      'A community carpool board can match drivers and passengers, illustratively doubling average car occupancy and roughly halving per-person emissions.',
    sourceIds: ['transport-factors-range'],
  },
};
