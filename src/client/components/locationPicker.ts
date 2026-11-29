/** Location picker component: ARIA 1.2 combobox + geolocation + standard + manual fallback. */
import { geocode } from '../api.js';
import { announce, createElement, qs, setAttr, setText } from '../dom.js';
import type { Store } from '../state.js';
import type { AqiStandard, GeoResult } from '../../shared/types.js';

const DEBOUNCE_MS = 300;

const PRESET_CITIES: GeoResult[] = [
  { id: 1273294, name: 'Delhi', admin1: 'Delhi', country: 'India', countryCode: 'IN', lat: 28.61, lon: 77.21, timezone: 'Asia/Kolkata' },
  { id: 1275339, name: 'Mumbai', admin1: 'Maharashtra', country: 'India', countryCode: 'IN', lat: 19.08, lon: 72.88, timezone: 'Asia/Kolkata' },
  { id: 1277333, name: 'Bengaluru', admin1: 'Karnataka', country: 'India', countryCode: 'IN', lat: 12.97, lon: 77.59, timezone: 'Asia/Kolkata' },
];

function buildPresetsRow(input: HTMLInputElement, store: Store): HTMLDivElement {
  const row = createElement('div', { class: 'preset-cities', role: 'group', 'aria-label': 'Quick city presets' });
  row.append(createElement('span', { class: 'preset-label' }, 'Quick select: '));
  for (const city of PRESET_CITIES) {
    const btn = createElement('button', { type: 'button', class: 'btn-ghost preset-btn' }, city.name);
    btn.addEventListener('click', () => {
      input.value = `${city.name}, ${city.country}`;
      store.dispatch({ type: 'SetLocation', payload: city });
      announce(`Selected ${city.name}, ${city.country}`);
    });
    row.append(btn);
  }
  return row;
}

function buildPickerElements(inputId: string, listboxId: string) {
  const wrapper = createElement('div', { class: 'location-picker' });
  const label = createElement('label', { for: inputId }, 'Search for your city');
  const input = createElement('input', {
    id: inputId, type: 'text', role: 'combobox',
    'aria-expanded': 'false', 'aria-controls': listboxId,
    'aria-autocomplete': 'list', 'aria-haspopup': 'listbox',
    autocomplete: 'off', placeholder: 'e.g. Delhi, Mumbai, London…', class: 'location-input',
  }) as HTMLInputElement;
  const listbox = createElement('ul', {
    id: listboxId, role: 'listbox', 'aria-label': 'Location suggestions',
    hidden: '', class: 'location-listbox',
  });
  const geoBtn = createElement('button', { type: 'button', class: 'btn-secondary geo-btn' }, 'Use my location');
  const errorDiv = createElement('div', { role: 'alert', 'aria-live': 'polite', class: 'location-error' });
  const stdRow = buildStandardSelect();
  const manualDetails = buildManualEntry();
  wrapper.append(label, input, geoBtn, listbox, errorDiv, stdRow, manualDetails);
  return { wrapper, input, listbox, geoBtn, errorDiv };
}

function buildStandardSelect(): HTMLDivElement {
  const row = createElement('div', { class: 'field-row' });
  const lbl = createElement('label', { for: 'aqi-standard-select' }, 'AQI standard');
  const sel = createElement('select', { id: 'aqi-standard-select', name: 'standard' }) as HTMLSelectElement;
  const opts: Array<[string, string]> = [
    ['auto', 'Auto by country (India: NAQI, others: US AQI)'],
    ['IN_NAQI', 'Indian National AQI (NAQI)'],
    ['US_AQI', 'US EPA AQI'],
  ];
  for (const [val, txt] of opts) sel.append(createElement('option', { value: val }, txt));
  row.append(lbl, sel);
  return row;
}

function buildManualEntry(): HTMLDetailsElement {
  const det = createElement('details', { id: 'manual-reading-details', class: 'manual-details' });
  const sum = createElement('summary', {}, 'Enter PM2.5 or US AQI manually (if live data is unavailable)');
  const help = createElement('p', { id: 'manual-help', class: 'field-help' }, 'Optional: enter a local sensor or news reading if the air-quality service is unreachable.');
  const pmRow = createElement('div', { class: 'field-row' });
  const pmLbl = createElement('label', { for: 'manual-pm25' }, 'Manual PM2.5 (µg/m³)');
  const pmInp = createElement('input', {
    id: 'manual-pm25', type: 'number', inputmode: 'decimal', min: '0', max: '1000',
    placeholder: 'e.g. 180', 'aria-describedby': 'manual-help',
  });
  pmRow.append(pmLbl, pmInp);

  const aqiRow = createElement('div', { class: 'field-row' });
  const aqiLbl = createElement('label', { for: 'manual-aqi' }, 'Or Manual US AQI (0–500)');
  const aqiInp = createElement('input', {
    id: 'manual-aqi', type: 'number', inputmode: 'numeric', min: '0', max: '500',
    placeholder: 'e.g. 220', 'aria-describedby': 'manual-help',
  });
  aqiRow.append(aqiLbl, aqiInp);

  det.append(sum, help, pmRow, aqiRow);
  return det;
}

function wireSearch(input: HTMLInputElement, listbox: HTMLElement, errorDiv: HTMLElement, store: Store): void {
  let debounceTimer = 0;
  let currentController: AbortController | null = null;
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
    listbox.textContent = '';
    activeIdx = -1;
    if (items.length === 0) { clearResults(); announce('No matching locations found.'); return; }
    items.forEach((item, i) => {
      const optId = `loc-opt-${i}`;
      const li = createElement('li', {
        id: optId, role: 'option', 'aria-selected': 'false', class: 'location-option', 'data-index': String(i),
      }, `${item.name}${item.admin1 ? ', ' + item.admin1 : ''}, ${item.country}`);
      listbox.append(li);
    });
    listbox.removeAttribute('hidden');
    setAttr(input, 'aria-expanded', 'true');
    announce(`${items.length} location suggestions available.`);
  };

  input.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    const q = input.value.trim();
    if (q.length < 2) { clearResults(); return; }
    debounceTimer = window.setTimeout(async () => {
      currentController?.abort();
      currentController = new AbortController();
      try {
        const items = await geocode(q, currentController.signal);
        results = items;
        renderResults(items);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        setText(errorDiv, 'Search failed. Please try again.');
      }
    }, DEBOUNCE_MS);
  });

  listbox.addEventListener('click', (e) => {
    const li = (e.target as Element).closest('[role="option"]');
    if (!li) return;
    const item = results[Number(li.getAttribute('data-index'))];
    if (item) selectResult(item);
  });

  input.addEventListener('keydown', (e) => {
    const options = Array.from(listbox.querySelectorAll('[role="option"]')) as HTMLElement[];
    if (e.key === 'ArrowDown' && options.length > 0) {
      e.preventDefault();
      activeIdx = Math.min(activeIdx + 1, options.length - 1);
      updateActiveOption(input, options, activeIdx);
    } else if (e.key === 'ArrowUp' && options.length > 0) {
      e.preventDefault();
      activeIdx = Math.max(activeIdx - 1, 0);
      updateActiveOption(input, options, activeIdx);
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      const item = results[activeIdx];
      if (item) selectResult(item);
    } else if (e.key === 'Escape') {
      clearResults();
    }
  });
}

function updateActiveOption(input: HTMLInputElement, options: HTMLElement[], activeIdx: number): void {
  options.forEach((o, i) => o.setAttribute('aria-selected', i === activeIdx ? 'true' : 'false'));
  const active = options[activeIdx];
  if (active?.id) setAttr(input, 'aria-activedescendant', active.id);
}

function wireGeoButton(geoBtn: HTMLElement, errorDiv: HTMLElement, input: HTMLInputElement, store: Store): void {
  geoBtn.addEventListener('click', () => {
    if (!navigator.geolocation) { setText(errorDiv, 'Geolocation is not supported by your browser.'); return; }
    setText(geoBtn, 'Locating…');
    setAttr(geoBtn, 'disabled', '');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 100) / 100;
        const lon = Math.round(pos.coords.longitude * 100) / 100;
        store.dispatch({ type: 'SetLocation', payload: { id: 0, name: 'My location', country: '', countryCode: 'IN', lat, lon, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' } });
        input.value = `${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E`;
        geoBtn.textContent = 'Use my location';
        geoBtn.removeAttribute('disabled');
        announce('Location set from device.');
      },
      () => {
        setText(errorDiv, 'Location access was denied. Please search for your city manually.');
        geoBtn.textContent = 'Use my location';
        geoBtn.removeAttribute('disabled');
      },
    );
  });
}

function wireStandardAndManual(wrapper: HTMLElement, store: Store): void {
  const stdSel = qs<HTMLSelectElement>('#aqi-standard-select', wrapper);
  stdSel?.addEventListener('change', () => {
    const val = stdSel.value;
    store.dispatch({ type: 'SetStandard', payload: val === 'auto' ? undefined : (val as AqiStandard) });
  });

  const pmInp = qs<HTMLInputElement>('#manual-pm25', wrapper);
  const aqiInp = qs<HTMLInputElement>('#manual-aqi', wrapper);
  const parseOptNum = (inp: HTMLInputElement | null, round: boolean): number | undefined => {
    const raw = inp?.value.trim();
    if (!raw) return undefined;
    const n = Number(raw);
    if (!Number.isFinite(n)) return undefined;
    return round ? Math.round(n) : n;
  };
  const syncManual = () => {
    const pm25 = parseOptNum(pmInp, false);
    const usAqi = parseOptNum(aqiInp, true);
    const payload = pm25 === undefined && usAqi === undefined ? undefined : { pm25, usAqi };
    store.dispatch({ type: 'SetManualReading', payload });
  };
  pmInp?.addEventListener('input', syncManual);
  aqiInp?.addEventListener('input', syncManual);
}

/**
 * Mounts the location picker into the given container.
 * @param container - The element to mount into.
 * @param store - App store for dispatching location selection.
 */
export function mountLocationPicker(container: HTMLElement, store: Store): void {
  const { wrapper, input, listbox, geoBtn, errorDiv } = buildPickerElements('location-input', 'location-listbox');
  const presets = buildPresetsRow(input, store);
  listbox.before(presets);
  container.append(wrapper);

  const inputEl = qs<HTMLInputElement>('#location-input', wrapper) ?? input;
  wireSearch(inputEl, listbox, errorDiv, store);
  wireGeoButton(geoBtn, errorDiv, inputEl, store);
  wireStandardAndManual(wrapper, store);
}
