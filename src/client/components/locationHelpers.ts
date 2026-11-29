/** Helper builders and search/geolocation wiring for LocationPicker. */
import { geocode } from '../api.js';
import { announce, createElement, qs, setAttr, setText } from '../dom.js';
import type { Store } from '../state.js';
import type { AqiStandard, GeoResult } from '../../shared/types.js';

const DEBOUNCE_MS = 300;

/** Builds the standard-selection row (`IN_NAQI` vs `US_AQI` vs Auto). */
export function buildStandardSelect(): HTMLDivElement {
  const row = createElement('div', { class: 'field-row' });
  const sel = createElement('select', {
    id: 'aqi-standard-select',
    name: 'standard',
  }) as HTMLSelectElement;
  const opts: Array<[string, string]> = [
    ['auto', 'Auto by country (India: NAQI, others: US AQI)'],
    ['IN_NAQI', 'Indian National AQI (NAQI)'],
    ['US_AQI', 'US EPA AQI'],
  ];
  for (const [val, txt] of opts) sel.append(createElement('option', { value: val }, txt));
  row.append(createElement('label', { for: 'aqi-standard-select' }, 'AQI standard'), sel);
  return row;
}

/** Builds collapsible manual PM2.5 / US AQI fallback inputs. */
export function buildManualEntry(): HTMLDetailsElement {
  const det = createElement('details', { id: 'manual-reading-details', class: 'manual-details' });
  const help = createElement(
    'p',
    { id: 'manual-help', class: 'field-help' },
    'Optional: enter a local sensor or news reading if the air-quality service is unreachable.',
  );
  det.append(
    createElement('summary', {}, 'Enter PM2.5 or US AQI manually (if live data is unavailable)'),
    help,
    buildManualRow('manual-pm25', 'Manual PM2.5 (µg/m³)', 'decimal', 1000, 'e.g. 180'),
    buildManualRow('manual-aqi', 'Or Manual US AQI (0–500)', 'numeric', 500, 'e.g. 220'),
  );
  return det;
}

function buildManualRow(
  id: string,
  label: string,
  inputmode: string,
  max: number,
  placeholder: string,
): HTMLDivElement {
  const row = createElement('div', { class: 'field-row' });
  row.append(
    createElement('label', { for: id }, label),
    createElement('input', {
      id,
      type: 'number',
      inputmode,
      min: '0',
      max: String(max),
      placeholder,
      'aria-describedby': 'manual-help',
    }),
  );
  return row;
}

function createSearchHandlers(
  input: HTMLInputElement,
  listbox: HTMLElement,
  errorDiv: HTMLElement,
  store: Store,
) {
  let results: GeoResult[] = [];
  let activeIdx = -1;
  const clearResults = () => {
    results = [];
    activeIdx = -1;
    listbox.textContent = '';
    setAttr(listbox, 'hidden', '');
    setAttr(input, 'aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  };
  const selectResult = (item: GeoResult) => {
    input.value = `${item.name}, ${item.country}`;
    store.dispatch({ type: 'SetLocation', payload: item });
    clearResults();
    setText(errorDiv, '');
    announce(`Selected ${item.name}, ${item.country}`);
  };
  const renderResults = (items: GeoResult[]) => {
    results = items;
    activeIdx = -1;
    renderResultList(items, input, listbox, clearResults);
  };
  return {
    clearResults,
    selectResult,
    renderResults,
    getResults: () => results,
    getActive: () => activeIdx,
    setActive: (i: number) => {
      activeIdx = i;
    },
  };
}

function renderResultList(
  items: GeoResult[],
  input: HTMLInputElement,
  listbox: HTMLElement,
  clearResults: () => void,
): void {
  listbox.textContent = '';
  if (items.length === 0) {
    clearResults();
    announce('No matching locations found.');
    return;
  }
  items.forEach((item, i) => listbox.append(buildOptionLi(item, i)));
  listbox.removeAttribute('hidden');
  setAttr(input, 'aria-expanded', 'true');
  announce(`${items.length} location suggestions available.`);
}

/** Wires debounced geocoding search, listbox clicks, and ARIA 1.2 keyboard navigation. */
export function wireLocationSearch(
  input: HTMLInputElement,
  listbox: HTMLElement,
  errorDiv: HTMLElement,
  store: Store,
): void {
  const ctx = createSearchHandlers(input, listbox, errorDiv, store);
  wireDebouncedInput(input, errorDiv, ctx.renderResults, ctx.clearResults);
  listbox.addEventListener('click', (e) => {
    const li = (e.target as Element).closest('[role="option"]');
    const item = li ? ctx.getResults()[Number(li.getAttribute('data-index'))] : undefined;
    if (item) ctx.selectResult(item);
  });
  wireComboboxKeys(input, listbox, ctx);
}

function buildOptionLi(item: GeoResult, i: number): HTMLLIElement {
  return createElement(
    'li',
    {
      id: `loc-opt-${i}`,
      role: 'option',
      'aria-selected': 'false',
      class: 'location-option',
      'data-index': String(i),
    },
    `${item.name}${item.admin1 ? ', ' + item.admin1 : ''}, ${item.country}`,
  );
}

function wireDebouncedInput(
  input: HTMLInputElement,
  errorDiv: HTMLElement,
  renderResults: (items: GeoResult[]) => void,
  clearResults: () => void,
): void {
  let debounceTimer = 0;
  let ctrl: AbortController | null = null;
  input.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    const q = input.value.trim();
    if (q.length < 2) {
      clearResults();
      return;
    }
    debounceTimer = window.setTimeout(async () => {
      ctrl?.abort();
      ctrl = new AbortController();
      try {
        renderResults(await geocode(q, ctrl.signal));
      } catch (err) {
        if (!(err instanceof Error && err.name === 'AbortError'))
          setText(errorDiv, 'Search failed. Please try again.');
      }
    }, DEBOUNCE_MS);
  });
}

function wireComboboxKeys(
  input: HTMLInputElement,
  listbox: HTMLElement,
  ctx: {
    getResults: () => GeoResult[];
    getActive: () => number;
    setActive: (i: number) => void;
    clearResults: () => void;
    selectResult: (item: GeoResult) => void;
  },
): void {
  input.addEventListener('keydown', (e) => {
    const options = Array.from(listbox.querySelectorAll('[role="option"]')) as HTMLElement[];
    if (e.key === 'ArrowDown' && options.length > 0) {
      e.preventDefault();
      ctx.setActive(Math.min(ctx.getActive() + 1, options.length - 1));
      updateActiveOption(input, options, ctx.getActive());
    } else if (e.key === 'ArrowUp' && options.length > 0) {
      e.preventDefault();
      ctx.setActive(Math.max(ctx.getActive() - 1, 0));
      updateActiveOption(input, options, ctx.getActive());
    } else if (e.key === 'Enter' && ctx.getActive() >= 0) {
      e.preventDefault();
      const item = ctx.getResults()[ctx.getActive()];
      if (item) ctx.selectResult(item);
    } else if (e.key === 'Escape') ctx.clearResults();
  });
}

function updateActiveOption(
  input: HTMLInputElement,
  options: HTMLElement[],
  activeIdx: number,
): void {
  options.forEach((o, i) => o.setAttribute('aria-selected', i === activeIdx ? 'true' : 'false'));
  const active = options[activeIdx];
  if (active?.id) setAttr(input, 'aria-activedescendant', active.id);
}

function applyGeoPosition(
  pos: GeolocationPosition,
  input: HTMLInputElement,
  store: Store,
  resetBtn: () => void,
): void {
  const lat = Math.round(pos.coords.latitude * 100) / 100;
  const lon = Math.round(pos.coords.longitude * 100) / 100;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  store.dispatch({
    type: 'SetLocation',
    payload: { id: 0, name: 'My location', country: '', countryCode: 'IN', lat, lon, timezone: tz },
  });
  input.value = `${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E`;
  resetBtn();
  announce('Location set from device.');
}

/** Wires device geolocation button with graceful denial message. */
export function wireGeoButton(
  geoBtn: HTMLElement,
  errorDiv: HTMLElement,
  input: HTMLInputElement,
  store: Store,
): void {
  const resetBtn = () => {
    geoBtn.textContent = 'Use my location';
    geoBtn.removeAttribute('disabled');
  };
  geoBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      setText(errorDiv, 'Geolocation is not supported by your browser.');
      return;
    }
    setText(geoBtn, 'Locating…');
    setAttr(geoBtn, 'disabled', '');
    navigator.geolocation.getCurrentPosition(
      (pos) => applyGeoPosition(pos, input, store, resetBtn),
      () => {
        setText(errorDiv, 'Location access was denied. Please search for your city manually.');
        resetBtn();
      },
    );
  });
}

/** Wires AQI standard dropdown and manual reading inputs. */
export function wireStandardAndManual(wrapper: HTMLElement, store: Store): void {
  const stdSel = qs<HTMLSelectElement>('#aqi-standard-select', wrapper);
  stdSel?.addEventListener('change', () =>
    store.dispatch({
      type: 'SetStandard',
      payload: stdSel.value === 'auto' ? undefined : (stdSel.value as AqiStandard),
    }),
  );
  const pmInp = qs<HTMLInputElement>('#manual-pm25', wrapper);
  const aqiInp = qs<HTMLInputElement>('#manual-aqi', wrapper);
  const parseOptNum = (inp: HTMLInputElement | null, round: boolean): number | undefined => {
    const n = inp?.value.trim() ? Number(inp.value.trim()) : NaN;
    return Number.isFinite(n) ? (round ? Math.round(n) : n) : undefined;
  };
  const syncManual = () => {
    const pm25 = parseOptNum(pmInp, false);
    const usAqi = parseOptNum(aqiInp, true);
    store.dispatch({
      type: 'SetManualReading',
      payload: pm25 === undefined && usAqi === undefined ? undefined : { pm25, usAqi },
    });
  };
  pmInp?.addEventListener('input', syncManual);
  aqiInp?.addEventListener('input', syncManual);
}
