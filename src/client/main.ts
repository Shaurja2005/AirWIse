/** Main entry point — mounts components, wires up events. */
import { createStore } from './state.js';
import { loadProfile, clearStorage } from './storage.js';
import { mountLocationPicker } from './components/locationPicker.js';
import { mountProfileForm } from './components/profileForm.js';
import { mountAirCard } from './components/airCard.js';
import { mountPlan } from './components/plan.js';
import { getAir, getPlan } from './api.js';
import { qs, setText, show, hide, announce } from './dom.js';
import type { Language, Audience } from '../../shared/types.js';

const store = createStore();

function init(): void {
  const saved = loadProfile();
  if (saved) store.dispatch({ type: 'SetProfile', payload: saved });

  const locationSection = qs<HTMLElement>('#location-section');
  const airSection = qs<HTMLElement>('#air-section');
  const planSection = qs<HTMLElement>('#plan-section');
  const errorDiv = qs<HTMLElement>('#global-error');

  if (locationSection) mountLocationPicker(locationSection, store);

  const profileSection = qs<HTMLElement>('#profile-section');
  if (profileSection) mountProfileForm(profileSection, store);

  if (airSection) mountAirCard(airSection, store);
  if (planSection) mountPlan(planSection, store);

  // Lang selector
  const langSel = qs<HTMLSelectElement>('#lang-select');
  if (langSel) {
    langSel.addEventListener('change', () => {
      store.dispatch({ type: 'SetLang', payload: langSel.value as Language });
    });
  }

  // Audience toggle
  const audInputs = document.querySelectorAll<HTMLInputElement>('input[name="audience"]');
  audInputs.forEach((inp) => {
    inp.addEventListener('change', () => {
      if (inp.checked) store.dispatch({ type: 'SetAudience', payload: inp.value as Audience });
    });
  });

  // Get my plan button
  const planBtn = qs<HTMLButtonElement>('#get-plan-btn');
  if (planBtn) {
    planBtn.addEventListener('click', async () => {
      const state = store.getState();
      if (!state.location) {
        announce('Please select a location first.');
        return;
      }
      store.dispatch({ type: 'SetLoading', payload: true });
      store.dispatch({ type: 'SetError', payload: null });
      announce('Fetching air quality data…');

      const ctrl = new AbortController();
      try {
        const air = await getAir(state.location.lat, state.location.lon, ctrl.signal);
        store.dispatch({ type: 'SetAir', payload: air });
        if (airSection) show(airSection);

        announce('Generating your personalised plan…');
        const plan = await getPlan({
          location: { lat: state.location.lat, lon: state.location.lon, label: state.location.name, countryCode: state.location.countryCode, timezone: state.location.timezone },
          profile: state.profile,
          audience: state.audience,
          language: state.lang,
        }, ctrl.signal);
        store.dispatch({ type: 'SetPlan', payload: plan });
        store.dispatch({ type: 'SetLoading', payload: false });
        if (planSection) show(planSection);
        announce('Plan ready.');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Something went wrong.';
        store.dispatch({ type: 'SetError', payload: msg });
        store.dispatch({ type: 'SetLoading', payload: false });
        announce(msg);
      }
    });
  }

  // Forget my data button
  const forgetBtn = qs<HTMLButtonElement>('#forget-btn');
  if (forgetBtn) {
    forgetBtn.addEventListener('click', () => {
      clearStorage();
      store.dispatch({ type: 'Reset' });
      announce('Your data has been cleared.');
    });
  }

  // Loading state
  store.subscribe((state) => {
    const btn = qs<HTMLButtonElement>('#get-plan-btn');
    if (btn) {
      setText(btn, state.loading ? 'Loading…' : 'Get my plan');
      if (state.loading) btn.setAttribute('disabled', '');
      else btn.removeAttribute('disabled');
    }
    if (errorDiv) {
      if (state.error) { setText(errorDiv, state.error); show(errorDiv); }
      else { hide(errorDiv); }
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
