/** Profile form component — all inputs labelled, keyboard operable. */
import { createElement, qs } from '../dom.js';
import { saveProfile } from '../storage.js';
import type { Store } from '../state.js';
import type {
  Budget, CommuteMode, CookingFuel, Heating, HomeType, Profile,
} from '../../../shared/types.js';

/**
 * Mounts the profile form into the given container.
 * @param container - Element to mount into.
 * @param store - App store for dispatching profile updates.
 */
export function mountProfileForm(container: HTMLElement, store: Store): void {
  const form = createElement('form', { id: 'profile-form', novalidate: '', 'aria-label': 'Your household profile' });

  form.append(
    buildHouseholdFieldset(),
    buildLifestyleFieldset(),
    buildRememberRow(),
  );

  container.append(form);

  let rememberChecked = false;

  form.addEventListener('change', (e) => {
    const target = e.target as HTMLInputElement | HTMLSelectElement;
    const name = target.name;
    if (name === 'remember') {
      rememberChecked = (target as HTMLInputElement).checked;
      return;
    }
    const updated = readFormProfile(form);
    store.dispatch({ type: 'SetProfile', payload: updated });
    if (rememberChecked) saveProfile(updated);
  });

  // Populate from store on first render.
  store.subscribe((state) => populateForm(form, state.profile));
}

function buildHouseholdFieldset(): HTMLFieldSetElement {
  const fs = createElement('fieldset') as HTMLFieldSetElement;
  const legend = createElement('legend', {}, 'Household members');
  fs.append(legend);
  fs.append(numInput('children0to12', 'Children aged 0–12', 0, 10));
  fs.append(numInput('teens13to17', 'Teenagers aged 13–17', 0, 10));
  fs.append(numInput('olderAdults', 'Adults aged 65+', 0, 10));
  fs.append(checkInput('pregnancy', 'Someone is pregnant'));
  fs.append(checkInput('respiratoryOrCardiac', 'Someone has respiratory or cardiac condition'));
  return fs;
}

function buildLifestyleFieldset(): HTMLFieldSetElement {
  const fs = createElement('fieldset') as HTMLFieldSetElement;
  const legend = createElement('legend', {}, 'Lifestyle & commute');
  fs.append(legend);
  fs.append(selectInput('commuteMode', 'How do you commute?', [
    ['walk', 'Walk'], ['cycle', 'Cycle'], ['two-wheeler', 'Two-wheeler'],
    ['bus', 'Bus'], ['metro', 'Metro'], ['car', 'Car'], ['wfh', 'Work from home'],
  ] as [CommuteMode, string][]));
  fs.append(numInput('commuteKmOneWay', 'Commute distance one-way (km)', 0, 100));
  fs.append(numInput('commuteDaysPerWeek', 'Commute days per week', 0, 7));
  fs.append(numInput('outdoorExerciseMinutes', 'Outdoor exercise (minutes/day)', 0, 120));
  fs.append(selectInput('cookingFuel', 'Cooking fuel', [
    ['lpg', 'LPG'], ['induction', 'Induction / electric'], ['png', 'PNG (piped gas)'],
    ['biomass', 'Biomass / wood / cow dung'], ['other', 'Other'],
  ] as [CookingFuel, string][]));
  fs.append(selectInput('heating', 'Home heating', [
    ['none', 'None'], ['electric', 'Electric'], ['biomass-or-coal', 'Biomass or coal'], ['other', 'Other'],
  ] as [Heating, string][]));
  fs.append(selectInput('homeType', 'Home type', [
    ['apartment', 'Apartment'], ['independent-house', 'Independent house'], ['shared-room', 'Shared room'],
  ] as [HomeType, string][]));
  fs.append(checkInput('hasPurifier', 'I have an air purifier at home'));
  fs.append(selectInput('budget', 'Budget for changes', [
    ['low', 'Low (free or cheap)'], ['medium', 'Medium'], ['high', 'High'],
  ] as [Budget, string][]));
  return fs;
}

function buildRememberRow(): HTMLDivElement {
  const div = createElement('div', { class: 'remember-row' });
  const id = 'remember-check';
  const cb = createElement('input', { type: 'checkbox', id, name: 'remember' }) as HTMLInputElement;
  const lbl = createElement('label', { for: id }, 'Remember my settings on this device');
  div.append(cb, lbl);
  return div;
}

function numInput(name: keyof Profile, labelText: string, min: number, max: number): HTMLDivElement {
  const id = `profile-${name}`;
  const div = createElement('div', { class: 'field-row' });
  const lbl = createElement('label', { for: id }, labelText);
  const inp = createElement('input', {
    type: 'number', id, name, min: String(min), max: String(max), value: String(min),
  });
  div.append(lbl, inp);
  return div;
}

function checkInput(name: keyof Profile, labelText: string): HTMLDivElement {
  const id = `profile-${name}`;
  const div = createElement('div', { class: 'field-row field-row--check' });
  const inp = createElement('input', { type: 'checkbox', id, name }) as HTMLInputElement;
  const lbl = createElement('label', { for: id }, labelText);
  div.append(inp, lbl);
  return div;
}

function selectInput<T extends string>(name: keyof Profile, labelText: string, options: [T, string][]): HTMLDivElement {
  const id = `profile-${name}`;
  const div = createElement('div', { class: 'field-row' });
  const lbl = createElement('label', { for: id }, labelText);
  const sel = createElement('select', { id, name }) as HTMLSelectElement;
  for (const [val, text] of options) {
    const opt = createElement('option', { value: val }, text);
    sel.append(opt);
  }
  div.append(lbl, sel);
  return div;
}

function readFormProfile(form: HTMLFormElement): Profile {
  const data = new FormData(form);
  const num = (k: string, def = 0) => Number(data.get(k) ?? def);
  const bool = (k: string) => (data.get(k) ?? '') === 'on';
  return {
    children0to12: num('children0to12'),
    teens13to17: num('teens13to17'),
    olderAdults: num('olderAdults'),
    pregnancy: bool('pregnancy'),
    respiratoryOrCardiac: bool('respiratoryOrCardiac'),
    commuteMode: (data.get('commuteMode') ?? 'wfh') as CommuteMode,
    commuteKmOneWay: num('commuteKmOneWay'),
    commuteDaysPerWeek: num('commuteDaysPerWeek', 5),
    outdoorExerciseMinutes: num('outdoorExerciseMinutes'),
    cookingFuel: (data.get('cookingFuel') ?? 'lpg') as CookingFuel,
    heating: (data.get('heating') ?? 'none') as Heating,
    homeType: (data.get('homeType') ?? 'apartment') as HomeType,
    hasPurifier: bool('hasPurifier'),
    budget: (data.get('budget') ?? 'low') as Budget,
  };
}

function populateForm(form: HTMLFormElement, profile: Profile): void {
  const setVal = (name: string, value: string | number | boolean) => {
    const el = qs<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`, form);
    if (!el) return;
    if (el instanceof HTMLInputElement && el.type === 'checkbox') {
      el.checked = Boolean(value);
    } else {
      el.value = String(value);
    }
  };
  for (const [key, val] of Object.entries(profile)) {
    setVal(key, val as string | number | boolean);
  }
}
