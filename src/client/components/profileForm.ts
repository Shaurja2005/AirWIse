/** Profile form component — all inputs labelled, keyboard operable, community fields included. */
import { createElement, qs } from '../dom.js';
import { saveProfile } from '../storage.js';
import type { CommunityConfig, Store } from '../state.js';
import type { Budget, CommuteMode, CookingFuel, Heating, HomeType, Profile } from '../../shared/types.js';

/**
 * Mounts the profile form into the given container.
 * @param container - Element to mount into.
 * @param store - App store for dispatching profile updates.
 */
export function mountProfileForm(container: HTMLElement, store: Store): void {
  const form = createElement('form', { id: 'profile-form', novalidate: '', 'aria-label': 'Your household profile' });
  const communityFs = buildCommunityFieldset(store);
  form.append(buildHouseholdFieldset(), buildLifestyleFieldset(), communityFs, buildRememberRow());
  container.append(form);

  let rememberChecked = false;
  form.addEventListener('change', (e) => {
    const target = e.target as HTMLInputElement | HTMLSelectElement;
    if (target.name === 'remember') {
      rememberChecked = (target as HTMLInputElement).checked;
      return;
    }
    const updated = readFormProfile(form);
    store.dispatch({ type: 'SetProfile', payload: updated });
    if (rememberChecked) saveProfile(updated);
  });

  store.subscribe((state) => {
    populateForm(form, state.profile);
    if (state.audience === 'community') communityFs.removeAttribute('hidden');
    else communityFs.setAttribute('hidden', '');
  });
}

function buildHouseholdFieldset(): HTMLFieldSetElement {
  const fs = createElement('fieldset');
  fs.append(createElement('legend', {}, 'Household members'));
  fs.append(numInput('children0to12', 'Children aged 0–12', 0, 10));
  fs.append(numInput('teens13to17', 'Teenagers aged 13–17', 0, 10));
  fs.append(numInput('olderAdults', 'Adults aged 65+', 0, 10));
  fs.append(checkInput('pregnancy', 'Someone is pregnant'));
  fs.append(checkInput('respiratoryOrCardiac', 'Someone has a respiratory or cardiac condition'));
  return fs;
}

function buildLifestyleFieldset(): HTMLFieldSetElement {
  const fs = createElement('fieldset');
  fs.append(createElement('legend', {}, 'Lifestyle & commute'));
  fs.append(selectInput('commuteMode', 'How do you commute?', [
    ['walk', 'Walk'], ['cycle', 'Cycle'], ['two-wheeler', 'Two-wheeler'],
    ['bus', 'Bus'], ['metro', 'Metro'], ['car', 'Car'], ['wfh', 'Work from home'],
  ] as [CommuteMode, string][]));
  fs.append(numInput('commuteKmOneWay', 'Commute distance one-way (km)', 0, 200));
  fs.append(numInput('commuteDaysPerWeek', 'Commute days per week', 0, 7));
  fs.append(numInput('outdoorExerciseMinutes', 'Outdoor exercise (minutes/day)', 0, 180));

  const extra = createElement('details', { class: 'profile-extra' });
  extra.append(createElement('summary', {}, 'Home, cooking, heating & budget options'));
  extra.append(selectInput('cookingFuel', 'Cooking fuel', [
    ['lpg', 'LPG'], ['induction', 'Induction / electric'], ['png', 'PNG (piped gas)'],
    ['biomass', 'Biomass / wood / cow dung'], ['other', 'Other'],
  ] as [CookingFuel, string][]));
  extra.append(selectInput('heating', 'Home heating', [
    ['none', 'None'], ['electric', 'Electric'], ['biomass-or-coal', 'Biomass or coal'], ['other', 'Other'],
  ] as [Heating, string][]));
  extra.append(selectInput('homeType', 'Home type', [
    ['apartment', 'Apartment'], ['independent-house', 'Independent house'], ['shared-room', 'Shared room'],
  ] as [HomeType, string][]));
  extra.append(checkInput('hasPurifier', 'I have a HEPA air purifier at home'));
  extra.append(selectInput('budget', 'Budget for changes', [
    ['low', 'Low (free or low-cost)'], ['medium', 'Medium'], ['high', 'High'],
  ] as [Budget, string][]));
  fs.append(extra);
  return fs;
}

function buildCommunityFieldset(store: Store): HTMLFieldSetElement {
  const fs = createElement('fieldset', { id: 'community-fieldset', hidden: '' });
  fs.append(createElement('legend', {}, 'Community details'));

  const typeRow = createElement('div', { class: 'field-row' });
  const typeLbl = createElement('label', { for: 'comm-type' }, 'Group type');
  const typeSel = createElement('select', { id: 'comm-type', name: 'communityType' }) as HTMLSelectElement;
  [['rwa', 'RWA / Housing society'], ['school', 'School'], ['workplace', 'Workplace']].forEach((pair) => {
    const [v, txt] = pair as [string, string];
    typeSel.append(createElement('option', { value: v }, txt));
  });
  typeRow.append(typeLbl, typeSel);

  const sizeRow = createElement('div', { class: 'field-row' });
  const sizeLbl = createElement('label', { for: 'comm-size' }, 'Approximate size');
  const sizeSel = createElement('select', { id: 'comm-size', name: 'communitySize' }) as HTMLSelectElement;
  [['<50', 'Under 50 people'], ['50-300', '50–300 people'], ['300+', 'Over 300 people']].forEach((pair) => {
    const [v, txt] = pair as [string, string];
    sizeSel.append(createElement('option', { value: v, ...(v === '50-300' ? { selected: '' } : {}) }, txt));
  });
  sizeRow.append(sizeLbl, sizeSel);

  const sync = () => {
    store.dispatch({
      type: 'SetCommunity',
      payload: {
        type: typeSel.value as CommunityConfig['type'],
        size: sizeSel.value as CommunityConfig['size'],
      },
    });
  };
  typeSel.addEventListener('change', sync);
  sizeSel.addEventListener('change', sync);
  fs.append(typeRow, sizeRow);
  return fs;
}

function buildRememberRow(): HTMLDivElement {
  const div = createElement('div', { class: 'remember-row' });
  const cb = createElement('input', { type: 'checkbox', id: 'remember-check', name: 'remember' }) as HTMLInputElement;
  const lbl = createElement('label', { for: 'remember-check' }, 'Remember my settings on this device');
  div.append(cb, lbl);
  return div;
}

function numInput(name: keyof Profile, labelText: string, min: number, max: number): HTMLDivElement {
  const id = `profile-${name}`;
  const div = createElement('div', { class: 'field-row' });
  const lbl = createElement('label', { for: id }, labelText);
  const inp = createElement('input', {
    type: 'number', inputmode: 'numeric', id, name, min: String(min), max: String(max), value: String(min),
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
  for (const [val, text] of options) sel.append(createElement('option', { value: val }, text));
  div.append(lbl, sel);
  return div;
}

function readFormProfile(form: HTMLFormElement): Profile {
  const data = new FormData(form);
  const num = (k: string, def = 0) => Number(data.get(k) ?? def);
  const bool = (k: string) => (data.get(k) ?? '') === 'on';
  return {
    children0to12: num('children0to12'), teens13to17: num('teens13to17'), olderAdults: num('olderAdults'),
    pregnancy: bool('pregnancy'), respiratoryOrCardiac: bool('respiratoryOrCardiac'),
    commuteMode: (data.get('commuteMode') ?? 'wfh') as CommuteMode,
    commuteKmOneWay: num('commuteKmOneWay'), commuteDaysPerWeek: num('commuteDaysPerWeek', 5),
    outdoorExerciseMinutes: num('outdoorExerciseMinutes'),
    cookingFuel: (data.get('cookingFuel') ?? 'lpg') as CookingFuel,
    heating: (data.get('heating') ?? 'none') as Heating,
    homeType: (data.get('homeType') ?? 'apartment') as HomeType,
    hasPurifier: bool('hasPurifier'),
    budget: (data.get('budget') ?? 'low') as Budget,
  };
}

function populateForm(form: HTMLFormElement, profile: Profile): void {
  for (const [key, val] of Object.entries(profile)) {
    const el = qs<HTMLInputElement | HTMLSelectElement>(`[name="${key}"]`, form);
    if (!el) continue;
    if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = Boolean(val);
    else el.value = String(val);
  }
}
