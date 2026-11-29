/** Main entry point — mounts components, wires up events, handles manual fallback cleanly. */
import { createStore } from './state.js';
import { loadProfile, clearStorage } from './storage.js';
import { mountLocationPicker } from './components/locationPicker.js';
import { mountProfileForm } from './components/profileForm.js';
import { mountAirCard } from './components/airCard.js';
import { mountChart } from './components/chart.js';
import { mountPlan } from './components/plan.js';
import { mountSimulator } from './components/simulator.js';
import { mountCommuteCalculator } from './components/commute.js';
import { mountChat } from './components/chat.js';
import { mountCommunityChecklist, mountMythsCard } from './components/community.js';
import { mountSources } from './components/sources.js';
import { getAir, getPlan } from './api.js';
import { qs, setText, show, hide, announce } from './dom.js';
import type { Language, Audience } from '../shared/types.js';

const store = createStore();

function mountIf(sel: string, fn: (el: HTMLElement) => void): void {
  const el = qs<HTMLElement>(sel);
  if (el) fn(el);
}

function mountComponents(): void {
  mountIf('#location-section', (el) => mountLocationPicker(el, store));
  mountIf('#profile-section', (el) => mountProfileForm(el, store));
  mountIf('#air-section', (el) => {
    mountAirCard(el, store);
    mountChart(el, store);
  });
  mountIf('#plan-section', (el) => mountPlan(el, store));
  mountIf('#simulator-container', (el) => mountSimulator(el, store));
  mountIf('#commute-container', (el) => mountCommuteCalculator(el, store));
  mountIf('#chat-section', (el) => mountChat(el, store));
  mountIf('#community-section', (el) => mountCommunityChecklist(el, store));
  mountIf('#myths-section', (el) => mountMythsCard(el));
  mountIf('#sources-section', (el) => mountSources(el));
}

function wireControls(): void {
  const langSel = qs<HTMLSelectElement>('#lang-select');
  langSel?.addEventListener('change', () => {
    store.dispatch({ type: 'SetLang', payload: langSel.value as Language });
  });
  document.querySelectorAll<HTMLInputElement>('input[name="audience"]').forEach((inp) => {
    inp.addEventListener('change', () => {
      if (inp.checked) store.dispatch({ type: 'SetAudience', payload: inp.value as Audience });
    });
  });
}

async function resolveAirSection(
  lat: number,
  lon: number,
  signal: AbortSignal,
  hasManual: boolean,
): Promise<boolean> {
  const airSec = qs<HTMLElement>('#air-section');
  if (hasManual) {
    store.dispatch({ type: 'SetAir', payload: null });
    if (airSec) hide(airSec);
    return true;
  }
  announce('Fetching air quality data…');
  try {
    const air = await getAir(lat, lon, signal, store.getState().standard);
    store.dispatch({ type: 'SetAir', payload: air });
    if (airSec) show(airSec);
    return true;
  } catch {
    store.dispatch({
      type: 'SetError',
      payload:
        'Live air-quality data is unavailable. Enter a manual PM2.5 or US AQI reading above to continue.',
    });
    store.dispatch({ type: 'SetLoading', payload: false });
    return false;
  }
}

async function fetchAndSetPlan(): Promise<void> {
  const state = store.getState();
  const hasManual = Boolean(
    state.manualReading &&
    (state.manualReading.pm25 !== undefined || state.manualReading.usAqi !== undefined),
  );
  if (!state.location && !hasManual) {
    announce('Please select a location or enter a manual PM2.5 reading first.');
    store.dispatch({
      type: 'SetError',
      payload: 'Please select a location or enter a manual reading below.',
    });
    return;
  }

  const loc = state.location ?? {
    id: 0,
    name: 'Manual reading',
    country: '',
    countryCode: 'IN',
    lat: 28.6,
    lon: 77.2,
    timezone: 'Asia/Kolkata',
  };
  store.dispatch({ type: 'SetLoading', payload: true });
  store.dispatch({ type: 'SetError', payload: null });

  const ctrl = new AbortController();
  if (!(await resolveAirSection(loc.lat, loc.lon, ctrl.signal, hasManual))) return;
  await loadAndShowPlan(loc, hasManual, ctrl.signal);
}

async function loadAndShowPlan(
  loc: { lat: number; lon: number; name: string; countryCode: string; timezone: string },
  hasManual: boolean,
  signal: AbortSignal,
): Promise<void> {
  const state = store.getState();
  announce('Generating your personalised plan…');
  const plan = await getPlan(
    {
      location: {
        lat: loc.lat,
        lon: loc.lon,
        label: loc.name,
        countryCode: loc.countryCode,
        timezone: loc.timezone,
      },
      manualReading: hasManual ? state.manualReading : undefined,
      standard: state.standard,
      profile: state.profile,
      audience: state.audience,
      community: state.audience === 'community' ? state.community : undefined,
      language: state.lang,
    },
    signal,
  );

  store.dispatch({ type: 'SetPlan', payload: plan });
  store.dispatch({ type: 'SetLoading', payload: false });
  ['#plan-section', '#impact-section', '#chat-section'].forEach((s) => {
    const el = qs<HTMLElement>(s);
    if (el) show(el);
  });
  announce('Your plan is ready.');
  qs<HTMLElement>('#plan-heading')?.focus();
}

function wireButtons(): void {
  const planBtn = qs<HTMLButtonElement>('#get-plan-btn');
  planBtn?.addEventListener('click', async () => {
    try {
      await fetchAndSetPlan();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Something went wrong.';
      store.dispatch({ type: 'SetError', payload: msg });
      store.dispatch({ type: 'SetLoading', payload: false });
      announce(msg);
    }
  });

  const forgetBtn = qs<HTMLButtonElement>('#forget-btn');
  forgetBtn?.addEventListener('click', () => {
    clearStorage();
    store.dispatch({ type: 'Reset' });
    [
      '#air-section',
      '#plan-section',
      '#impact-section',
      '#chat-section',
      '#community-section',
    ].forEach((s) => {
      const el = qs<HTMLElement>(s);
      if (el) hide(el);
    });
    announce('Your saved settings have been cleared.');
  });
}

function wireStateSync(): void {
  const errorDiv = qs<HTMLElement>('#global-error');
  store.subscribe((state) => {
    const btn = qs<HTMLButtonElement>('#get-plan-btn');
    if (btn) {
      setText(btn, state.loading ? 'Loading…' : 'Get my plan');
      if (state.loading) btn.setAttribute('disabled', '');
      else btn.removeAttribute('disabled');
    }
    if (errorDiv) {
      if (state.error) {
        setText(errorDiv, state.error);
        show(errorDiv);
        errorDiv.focus();
      } else {
        hide(errorDiv);
      }
    }
  });
}

function init(): void {
  const saved = loadProfile();
  if (saved) store.dispatch({ type: 'SetProfile', payload: saved });
  mountComponents();
  wireControls();
  wireButtons();
  wireStateSync();

  // Auto-load a live Delhi winter-smog demo plan on first visit so all features are immediately usable.
  const defaultLoc = {
    id: 1273294,
    name: 'Delhi',
    admin1: 'Delhi',
    country: 'India',
    countryCode: 'IN',
    lat: 28.61,
    lon: 77.21,
    timezone: 'Asia/Kolkata',
  };
  store.dispatch({ type: 'SetLocation', payload: defaultLoc });
  const locInput = qs<HTMLInputElement>('#location-input');
  if (locInput) locInput.value = 'Delhi, India';
  void fetchAndSetPlan().catch(() => {
    /* User can retry or use manual entry */
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
