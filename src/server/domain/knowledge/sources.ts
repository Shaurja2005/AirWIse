/** Source registry. Every source id used in the action library or constants must have an entry here. */

export interface Source {
  id: string;
  name: string;
  url: string;
  note: string;
}

/** All sources cited by AirWise. Source ids must be stable (do not rename). */
export const SOURCES: Record<string, Source> = {
  'who-aqg-2021': {
    id: 'who-aqg-2021',
    name: 'WHO Global Air Quality Guidelines 2021',
    url: 'https://www.who.int/publications/i/item/9789240034228',
    note: 'Sets PM2.5 24-h guideline at 15 µg/m³ and annual at 5 µg/m³.',
  },
  'cpcb-naqi': {
    id: 'cpcb-naqi',
    name: 'CPCB National Air Quality Index, India',
    url: 'https://cpcb.nic.in/air-quality-index/',
    note: 'Defines NAQI breakpoints and 6-category scale for India. Formally uses 24-h averages; AirWise applies it to current-hour values as "indicative".',
  },
  'epa-aqi-2026': {
    id: 'epa-aqi-2026',
    name: 'US EPA AQI Technical Assistance Document (2024 revision)',
    url: 'https://document.airnow.gov/technical-assistance-document-for-the-reporting-of-daily-air-quailty.pdf',
    note: '2024 revision lowered the Good/Moderate PM2.5 breakpoint from 12.0 to 9.0 µg/m³.',
  },
  'epa-ghg-gasoline': {
    id: 'epa-ghg-gasoline',
    name: 'US EPA Greenhouse Gas Equivalencies Calculator Methodology',
    url: 'https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator',
    note: 'Uses 2.35 kg CO2e per litre of petrol (tailpipe, well-to-wheel excluded).',
  },
  'transport-factors-range': {
    id: 'transport-factors-range',
    name: 'Indian transport emission factors (compiled range)',
    url: 'https://www.ghgprotocol.org/sites/default/files/2023-03/Scope3_Calculation_Guidance_0.pdf',
    note: 'Wide per-passenger-km ranges compiled from IPCC AR6, GHG Protocol, and IEA data for the Indian grid and traffic mix. Treat as order-of-magnitude guidance.',
  },
  'idle-fuel-range': {
    id: 'idle-fuel-range',
    name: 'Vehicle idling fuel consumption — compiled range',
    url: 'https://www.nrcan.gc.ca/energy-efficiency/transportation-alternative-fuels/personal-vehicles/fuel-efficient-driving-techniques/idling-wastes-fuel-and-money/18451',
    note: 'Passenger car idle consumption ranges 0.6–1.2 L/h depending on engine size and AC use.',
  },
  'airwise-exposure-model': {
    id: 'airwise-exposure-model',
    name: 'AirWise internal exposure model specification',
    url: '',
    note: 'Simplified relative teaching model: segment hours × outdoor PM2.5 × activity multiplier × I/O ratio × protection factor. Not a medical dose model.',
  },
  'airwise-window-spec': {
    id: 'airwise-window-spec',
    name: 'AirWise clean/worst window algorithm',
    url: '',
    note: 'Sliding 2-hour mean over next 24 h hourly PM2.5 forecast from Open-Meteo.',
  },
  'airwise-trend-heuristic': {
    id: 'airwise-trend-heuristic',
    name: 'AirWise trend heuristic',
    url: '',
    note: 'Compares mean of next 6 h vs prior 3 h; ±15% threshold for improving/worsening.',
  },
  'airwise-risk-matrix': {
    id: 'airwise-risk-matrix',
    name: 'AirWise risk shift matrix',
    url: '',
    note: 'Children 0–12, adults 65+, pregnancy, and respiratory/cardiac conditions receive a +1 severity shift, capped at level 5.',
  },
  'airwise-action-library': {
    id: 'airwise-action-library',
    name: 'AirWise action library specification',
    url: '',
    note: 'Curated set of low-emission actions; impact ranges are conservative estimates drawn from WHO, EPA, and peer-reviewed literature.',
  },
  'airwise-cache': {
    id: 'airwise-cache',
    name: 'AirWise caching specification',
    url: '',
    note: 'Air data cached 10 min per ~1 km cell; plan cached 30 min per (band, profile-hash, lang, audience, hour).',
  },
  'airwise-validation': {
    id: 'airwise-validation',
    name: 'AirWise input validation rules',
    url: '',
    note: 'All inputs validated with zod at the edge; input caps defined here.',
  },
  'airwise-chat': {
    id: 'airwise-chat',
    name: 'AirWise chat specification',
    url: '',
    note: 'Chat: 500 chars/message, ≤6 turns, ≤150 word replies, scope-limited to air quality topics.',
  },
  'airwise-security': {
    id: 'airwise-security',
    name: 'AirWise security specification',
    url: '',
    note: 'OWASP ASVS L1-aligned; upstream response size capped at 1 MB.',
  },
  'hepa-effectiveness': {
    id: 'hepa-effectiveness',
    name: 'HEPA filtration effectiveness in residential settings',
    url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7489340/',
    note: 'Studies show HEPA air purifiers can reduce indoor PM2.5 by 40–80% in well-sealed rooms when properly sized and run continuously.',
  },
  'diy-box-fan': {
    id: 'diy-box-fan',
    name: 'Corsi–Rosenthal box fan filter effectiveness',
    url: 'https://cleanaircrew.org/box-fan-filters/',
    note: 'DIY box fan HEPA filter assemblies show 30–70% PM2.5 reduction in room-scale studies; confidence lower than commercial HEPA units.',
  },
  'n95-filtration': {
    id: 'n95-filtration',
    name: 'N95/FFP2 respirator filtration for PM2.5',
    url: 'https://www.cdc.gov/niosh/topics/emres/chemagent/n95factsheet.html',
    note: 'Well-fitted N95/FFP2 respirators filter ≥95% of particles ≥0.3 µm. Real-world protection is 50–90% due to fit and wear time.',
  },
  'who-household-air': {
    id: 'who-household-air',
    name: 'WHO Household Air Pollution Guidelines 2014',
    url: 'https://www.who.int/publications/i/item/9789241548885',
    note: 'Switching from biomass/solid fuel to clean fuels (LPG, induction) can cut household PM2.5 by >90%.',
  },
  'open-burning': {
    id: 'open-burning',
    name: 'Open burning PM contribution',
    url: 'https://www.epa.gov/air-emissions-factors-and-quantification/open-burning',
    note: 'Open burning of waste and crop residue is a major contributor to ambient PM2.5 in South Asian urban areas.',
  },
};

/**
 * Returns true when a source id is registered.
 * @param id - Source id to look up.
 */
export function sourceExists(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(SOURCES, id);
}
