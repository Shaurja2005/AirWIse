/** Location picker component: ARIA 1.2 combobox + geolocation button. */
import { geocode } from '../api.js';
import { createElement, setText, setAttr, qs } from '../dom.js';
import type { Store } from '../state.js';
import type { GeoResult } from '../../../shared/types.js';

const DEBOUNCE_MS = 300;

/**
 * Mounts the location picker into the given container.
 * @param container - The element to mount into.
 * @param store - App store for dispatching location selection.
 */
export function mountLocationPicker(container: HTMLElement, store: Store): void {
  const listboxId = 'location-listbox';
  const inputId = 'location-input';

  const wrapper = createElement('div', { class: 'location-picker' });

  const label = createElement('label', { for: inputId }, 'Search for your city');
  const input = createElement('input', {
    id: inputId,
    type: 'text',
    role: 'combobox',
    'aria-expanded': 'false',
    'aria-controls': listboxId,
    'aria-autocomplete': 'list',
    'aria-haspopup': 'listbox',
    autocomplete: 'off',
    placeholder: 'e.g. Delhi, Mumbai…',
    class: 'location-input',
  }) as HTMLInputElement;

  const listbox = createElement('ul', {
    id: listboxId,
    role: 'listbox',
    'aria-label': 'Location suggestions',
    hidden: '',
    class: 'location-listbox',
  });

  const geoBtn = createElement('button', { type: 'button', class: 'geo-btn' }, '📍 Use my location');
  const errorDiv = createElement('div', { role: 'alert', 'aria-live': 'polite', class: 'location-error' });

  wrapper.append(label, input, geoBtn, listbox, errorDiv);
  container.append(wrapper);

  let debounceTimer = 0;
  let currentController: AbortController | null = null;
  let results: GeoResult[] = [];

  function clearResults(): void {
    results = [];
    listbox.textContent = '';
    setAttr(listbox, 'hidden', '');
    setAttr(input, 'aria-expanded', 'false');
  }

  function showError(msg: string): void {
    setText(errorDiv, msg);
  }

  function renderResults(items: GeoResult[]): void {
    listbox.textContent = '';
    if (items.length === 0) {
      setAttr(listbox, 'hidden', '');
      setAttr(input, 'aria-expanded', 'false');
      return;
    }
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item) continue;
      const li = createElement('li', {
        role: 'option',
        'aria-selected': 'false',
        tabindex: '-1',
        class: 'location-option',
        'data-index': String(i),
      }, `${item.name}${item.admin1 ? ', ' + item.admin1 : ''}, ${item.country}`);
      listbox.append(li);
    }
    listbox.removeAttribute('hidden');
    setAttr(input, 'aria-expanded', 'true');
  }

  function selectResult(item: GeoResult): void {
    setText(input, `${item.name}, ${item.country}`);
    input.value = `${item.name}, ${item.country}`;
    store.dispatch({ type: 'SetLocation', payload: item });
    clearResults();
    setText(errorDiv, '');
  }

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
        showError('Search failed. Please try again.');
      }
    }, DEBOUNCE_MS);
  });

  listbox.addEventListener('click', (e) => {
    const li = (e.target as Element).closest('[role="option"]');
    if (!li) return;
    const idx = Number(li.getAttribute('data-index'));
    const item = results[idx];
    if (item) selectResult(item);
  });

  geoBtn.addEventListener('click', () => {
    if (!navigator.geolocation) {
      showError('Geolocation is not supported by your browser.');
      return;
    }
    setText(geoBtn, 'Locating…');
    setAttr(geoBtn, 'disabled', '');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 100) / 100;
        const lon = Math.round(pos.coords.longitude * 100) / 100;
        const geo: GeoResult = {
          id: 0, name: 'My location', country: '', countryCode: 'IN',
          lat, lon, timezone: 'Asia/Kolkata',
        };
        store.dispatch({ type: 'SetLocation', payload: geo });
        input.value = `${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E`;
        geoBtn.textContent = '📍 Use my location';
        geoBtn.removeAttribute('disabled');
      },
      () => {
        showError('Location access was denied. Please search manually.');
        geoBtn.textContent = '📍 Use my location';
        geoBtn.removeAttribute('disabled');
      },
    );
  });

  const selectedInput = qs<HTMLInputElement>('#' + inputId, wrapper);
  if (selectedInput) {
    selectedInput.addEventListener('keydown', (e) => {
      const options = Array.from(listbox.querySelectorAll('[role="option"]')) as HTMLElement[];
      const current = listbox.querySelector('[aria-selected="true"]');
      let idx = current ? options.indexOf(current as HTMLElement) : -1;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        idx = Math.min(idx + 1, options.length - 1);
        options.forEach((o, i) => o.setAttribute('aria-selected', i === idx ? 'true' : 'false'));
        options[idx]?.focus();
      } else if (e.key === 'Escape') {
        clearResults();
      }
    });
  }
}
