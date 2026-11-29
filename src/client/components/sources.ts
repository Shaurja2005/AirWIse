/** Sources & About component — lists verified factors, confidence, limitations, and Open-Meteo attribution. */
import { createElement } from '../dom.js';

interface FactorRow {
  factor: string;
  value: string;
  confidence: string;
  source: string;
}

const FACTOR_ROWS: FactorRow[] = [
  {
    factor: 'WHO 24-h PM2.5 guideline',
    value: '15 µg/m³',
    confidence: 'High',
    source: 'WHO AQG 2021',
  },
  {
    factor: 'Indian NAQI (PM2.5 / PM10)',
    value: '6-band linear scale (indicative hourly)',
    confidence: 'High',
    source: 'CPCB NAQI',
  },
  {
    factor: 'US EPA AQI (PM2.5)',
    value: '2024 revised breakpoints (Good ≤ 9.0 µg/m³)',
    confidence: 'High',
    source: 'US EPA TAD',
  },
  {
    factor: 'HEPA purifier in closed room',
    value: '40–80% indoor PM2.5 reduction',
    confidence: 'Medium',
    source: 'Peer-reviewed studies',
  },
  {
    factor: 'DIY Corsi–Rosenthal box fan',
    value: '30–70% indoor PM2.5 reduction',
    confidence: 'Low',
    source: 'Clean Air Crew',
  },
  {
    factor: 'Well-fitted N95 / FFP2 respirator',
    value: '50–90% real-world PM2.5 reduction',
    confidence: 'Medium',
    source: 'NIOSH / CDC',
  },
  {
    factor: 'Transport CO₂e factors',
    value: '0 (walk/cycle) to 0.10–0.20 kg/pkm (car)',
    confidence: 'Medium',
    source: 'IPCC AR6 / GHG Protocol',
  },
  {
    factor: 'Petrol CO₂ factor',
    value: '2.35 kg CO₂e / litre (tailpipe)',
    confidence: 'High',
    source: 'US EPA GHG Equivalencies',
  },
];

/**
 * Mounts the Sources & Methodology table into `#sources-section`.
 * @param container - `#sources-section`.
 */
export function mountSources(container: HTMLElement): void {
  const tableWrap = createElement('div', {
    class: 'table-scroll',
    tabindex: '0',
    'aria-label': 'Impact factors and sources table',
  });
  const table = createElement('table', { class: 'hourly-table' });
  table.append(createElement('caption', {}, 'Impact factors, ranges, and confidence levels'));

  const thead = createElement('thead');
  const hr = createElement('tr');
  ['Factor', 'Range / Value', 'Confidence', 'Source'].forEach((h) =>
    hr.append(createElement('th', { scope: 'col' }, h)),
  );
  thead.append(hr);

  const tbody = createElement('tbody');
  for (const r of FACTOR_ROWS) {
    const tr = createElement('tr');
    tr.append(
      createElement('td', {}, r.factor),
      createElement('td', {}, r.value),
      createElement('td', {}, r.confidence),
      createElement('td', {}, r.source),
    );
    tbody.append(tr);
  }
  table.append(thead, tbody);
  tableWrap.append(table);

  const limits = createElement(
    'p',
    { class: 'sources-limits' },
    'Limitations: NAQI formally requires 24-hour averages; AirWise labels current-hour readings indicative. Exposure percentages are relative educational estimates, not medical doses. No personal data is stored on the server.',
  );

  container.append(tableWrap, limits);
}
