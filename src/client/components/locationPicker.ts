/** Location picker component: ARIA 1.2 combobox + presets + geolocation + standard + manual fallback. */
import { announce, createElement, qs } from '../dom.js';
import type { Store } from '../state.js';
import type { GeoResult } from '../../shared/types.js';
import {
  buildManualEntry,
  buildStandardSelect,
  wireGeoButton,
  wireLocationSearch,
  wireStandardAndManual,
} from './locationHelpers.js';

const PRESET_CITIES: GeoResult[] = [
  {
    id: 1273294,
    name: 'Delhi',
    admin1: 'Delhi',
    country: 'India',
    countryCode: 'IN',
    lat: 28.61,
    lon: 77.21,
    timezone: 'Asia/Kolkata',
  },
  {
    id: 1275339,
    name: 'Mumbai',
    admin1: 'Maharashtra',
    country: 'India',
    countryCode: 'IN',
    lat: 19.08,
    lon: 72.88,
    timezone: 'Asia/Kolkata',
  },
  {
    id: 1277333,
    name: 'Bengaluru',
    admin1: 'Karnataka',
    country: 'India',
    countryCode: 'IN',
    lat: 12.97,
    lon: 77.59,
    timezone: 'Asia/Kolkata',
  },
];

function buildPresetsRow(input: HTMLInputElement, store: Store): HTMLDivElement {
  const row = createElement('div', {
    class: 'preset-cities',
    role: 'group',
    'aria-label': 'Quick city presets',
  });
  row.append(createElement('span', { class: 'preset-label' }, 'Quick select: '));
  for (const city of PRESET_CITIES) {
    const btn = createElement(
      'button',
      { type: 'button', class: 'btn-ghost preset-btn' },
      city.name,
    );
    btn.addEventListener('click', () => {
      input.value = `${city.name}, ${city.country}`;
      store.dispatch({ type: 'SetLocation', payload: city });
      announce(`Selected ${city.name}, ${city.country}`);
    });
    row.append(btn);
  }
  return row;
}

function buildComboboxInput(inputId: string, listboxId: string): HTMLInputElement {
  return createElement('input', {
    id: inputId,
    type: 'text',
    role: 'combobox',
    'aria-expanded': 'false',
    'aria-controls': listboxId,
    'aria-autocomplete': 'list',
    'aria-haspopup': 'listbox',
    autocomplete: 'off',
    placeholder: 'e.g. Delhi, Mumbai, London…',
    class: 'location-input',
  }) as HTMLInputElement;
}

function buildPickerElements(inputId: string, listboxId: string) {
  const wrapper = createElement('div', { class: 'location-picker' });
  const input = buildComboboxInput(inputId, listboxId);
  const listbox = createElement('ul', {
    id: listboxId,
    role: 'listbox',
    'aria-label': 'Location suggestions',
    hidden: '',
    class: 'location-listbox',
  });
  const geoBtn = createElement(
    'button',
    { type: 'button', class: 'btn-secondary geo-btn' },
    'Use my location',
  );
  const errorDiv = createElement('div', {
    role: 'alert',
    'aria-live': 'polite',
    class: 'location-error',
  });
  wrapper.append(
    createElement('label', { for: inputId }, 'Search for your city'),
    input,
    geoBtn,
    listbox,
    errorDiv,
    buildStandardSelect(),
    buildManualEntry(),
  );
  return { wrapper, input, listbox, geoBtn, errorDiv };
}

/**
 * Mounts the location picker into the given container.
 * @param container - The element to mount into.
 * @param store - App store for dispatching location selection.
 */
export function mountLocationPicker(container: HTMLElement, store: Store): void {
  const { wrapper, input, listbox, geoBtn, errorDiv } = buildPickerElements(
    'location-input',
    'location-listbox',
  );
  listbox.before(buildPresetsRow(input, store));
  container.append(wrapper);

  const inputEl = qs<HTMLInputElement>('#location-input', wrapper) ?? input;
  wireLocationSearch(inputEl, listbox, errorDiv, store);
  wireGeoButton(geoBtn, errorDiv, inputEl, store);
  wireStandardAndManual(wrapper, store);
}
