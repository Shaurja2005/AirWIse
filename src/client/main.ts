/** Main entry point — mounts components, wires up events. */
import { createStore } from './state.js';
import { loadProfile, clearStorage } from './storage.js';
import { mountLocationPicker } from './components/locationPicker.js';
import { mountProfileForm } from './components/profileForm.js';
import { mountAirCard } from './components/airCard.js';
import { mountPlan } from './components/plan.js';
import { getAir, getPlan } from './api.js';
import { qs, setText, show, announce } from './dom.js';
import type { Language, Audience } from '../../shared/types.js';

const store = createStore();

/** Mounts all UI components into the DOM. */
function mountComponents(): void {
  const locationSection = qs<HTMLElement>('#location-section');
  const profileSection = qs<HTMLElement>('#profile-section');
  const airSection = qs<HTMLElement>('#air-section');
  const planSection = qs<HTMLElement>('#plan-section');
  if (locationSection) mountLocationPicker(locationSection, store);
  if (profileSection) mountProfileForm(profileSection, store);
  if (airSection) mountAirCard(airSection, store);
  if (planSection) mountPlan(planSection, store);
}

/** Wires the language selector and audience radio buttons. */
function wireControls(): void {
  const langSel = qs<HTMLSelectElement>('#lang-select');
  if (langSel) {
    langSel.addEventListener('change', () => {
      store.dispatch({ type: 'SetLang', payload: langSel.value as Language });
    });
  }
  const audInputs = document.querySelectorAll<HTMLInputElement>('input[name="audience"]');
  audInputs.forEach((inp) => {
    inp.addEventListener('change', () => {
      if (inp.checked) store.dispatch({ type: 'SetAudience', payload: inp.value as Audience });
    });
  });
}

/** Fetches air + plan data and updates the store. */
async function fetchAndSetPlan(airSection: HTMLElement | null, planSection: HTMLElement | null): Promise<void> {
  const state = store.getState();
  if (!state.location) { announce('Please select a location first.'); return; }
  store.dispatch({ type: 'SetLoading', payload: true });
  store.dispatch({ type: 'SetError', payload: null });
  announce('Fetching air quality data…');
  const ctrl = new AbortController();
  const air = await getAir(state.location.lat, state.location.lon, ctrl.signal);
  store.dispatch({ type: 'SetAir', payload: air });
  if (airSection) show(airSection);
  announce('Generating your personalised plan…');
  const plan = await getPlan({
    location: { lat: state.location.lat, lon: state.location.lon, label: state.location.name, countryCode: state.location.countryCode, timezone: state.location.timezone },
    profile: state.profile, audience: state.audience, language: state.lang,
  }, ctrl.signal);
  store.dispatch({ type: 'SetPlan', payload: plan });
  store.dispatch({ type: 'SetLoading', payload: false });
  if (planSection) show(planSection);
  announce('Plan ready.');
}

/** Wires the "Get my plan" and "Forget my data" buttons. */
function wireButtons(): void {
  const airSection = qs<HTMLElement>('#air-section');
  const planSection = qs<HTMLElement>('#plan-section');
  const planBtn = qs<HTMLButtonElement>('#get-plan-btn');
  if (planBtn) {
    planBtn.addEventListener('click', async () => {
      try {
        await fetchAndSetPlan(airSection, planSection);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Something went wrong.';
        store.dispatch({ type: 'SetError', payload: msg });
        store.dispatch({ type: 'SetLoading', payload: false });
        announce(msg);
      }
    });
  }
  const forgetBtn = qs<HTMLButtonElement>('#forget-btn');
  if (forgetBtn) {
    forgetBtn.addEventListener('click', () => {
      clearStorage();
      store.dispatch({ type: 'Reset' });
      announce('Your data has been cleared.');
    });
  }
}

/** Subscribes to store to sync loading/error UI state. */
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
      if (state.error) { setText(errorDiv, state.error); errorDiv.removeAttribute('hidden'); }
      else { errorDiv.setAttribute('hidden', ''); }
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
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
