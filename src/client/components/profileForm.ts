/** Profile form component — all inputs labelled, keyboard operable, community fields included. */
import { createElement, qs } from '../dom.js';
import { saveProfile } from '../storage.js';
import type { CommunityConfig, Store } from '../state.js';
import type {
  Budget,
  CommuteMode,
  CookingFuel,
  Heating,
  HomeType,
  Profile,
} from '../../shared/types.js';

const COMMUTE_MODES: [CommuteMode, string][] = [
  ['walk', 'Walk'],
  ['cycle', 'Cycle'],
  ['two-wheeler', 'Two-wheeler'],
  ['bus', 'Bus'],
  ['metro', 'Metro'],
  ['car', 'Car'],
  ['wfh', 'Work from home'],
];
const COOKING_FUELS: [CookingFuel, string][] = [
  ['lpg', 'LPG'],
  ['induction', 'Induction / electric'],
  ['png', 'PNG (piped gas)'],
  ['biomass', 'Biomass / wood / cow dung'],
  ['other', 'Other'],
];
const HEATING_TYPES: [Heating, string][] = [
  ['none', 'None'],
  ['electric', 'Electric'],
  ['biomass-or-coal', 'Biomass or coal'],
  ['other', 'Other'],
];
const HOME_TYPES: [HomeType, string][] = [
  ['apartment', 'Apartment'],
  ['independent-house', 'Independent house'],
  ['shared-room', 'Shared room'],
];
const BUDGETS: [Budget, string][] = [
  ['low', 'Low (free or low-cost)'],
  ['medium', 'Medium'],
  ['high', 'High'],
];

/**
 * Mounts the profile form into the given container.
 * @param container - Element to mount into.
 * @param store - App store for dispatching profile updates.
 */
export function mountProfileForm(container: HTMLElement, store: Store): void {
  const form = createElement('form', {
    id: 'profile-form',
    novalidate: '',
    'aria-label': 'Your household profile',
  });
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
  fs.append(
    createElement('legend', {}, 'Household members'),
    numInput('children0to12', 'Children aged 0–12', 0, 10),
    numInput('teens13to17', 'Teenagers aged 13–17', 0, 10),
    numInput('olderAdults', 'Adults aged 65+', 0, 10),
    checkInput('pregnancy', 'Someone is pregnant'),
    checkInput('respiratoryOrCardiac', 'Someone has a respiratory or cardiac condition'),
  );
  return fs;
}

function buildLifestyleFieldset(): HTMLFieldSetElement {
  const fs = createElement('fieldset');
  const extra = createElement('details', { class: 'profile-extra' });
  extra.append(
    createElement('summary', {}, 'Home, cooking, heating & budget options'),
    selectInput('cookingFuel', 'Cooking fuel', COOKING_FUELS),
    selectInput('heating', 'Home heating', HEATING_TYPES),
    selectInput('homeType', 'Home type', HOME_TYPES),
    checkInput('hasPurifier', 'I have a HEPA air purifier at home'),
    selectInput('budget', 'Budget for changes', BUDGETS),
  );
  fs.append(
    createElement('legend', {}, 'Lifestyle & commute'),
    selectInput('commuteMode', 'How do you commute?', COMMUTE_MODES),
    numInput('commuteKmOneWay', 'Commute distance one-way (km)', 0, 200),
    numInput('commuteDaysPerWeek', 'Commute days per week', 0, 7),
    numInput('outdoorExerciseMinutes', 'Outdoor exercise (minutes/day)', 0, 180),
    extra,
  );
  return fs;
}

function buildCommunityFieldset(store: Store): HTMLFieldSetElement {
  const fs = createElement('fieldset', { id: 'community-fieldset', hidden: '' });
  const typeSel = createSelectWithOpts('comm-type', 'communityType', [
    ['rwa', 'RWA / Housing society'],
    ['school', 'School'],
    ['workplace', 'Workplace'],
  ]);
  const sizeSel = createSelectWithOpts(
    'comm-size',
    'communitySize',
    [
      ['<50', 'Under 50 people'],
      ['50-300', '50–300 people'],
      ['300+', 'Over 300 people'],
    ],
    '50-300',
  );

  const sync = () =>
    store.dispatch({
      type: 'SetCommunity',
      payload: {
        type: typeSel.value as CommunityConfig['type'],
        size: sizeSel.value as CommunityConfig['size'],
      },
    });
  typeSel.addEventListener('change', sync);
  sizeSel.addEventListener('change', sync);
  fs.append(
    createElement('legend', {}, 'Community details'),
    wrapFieldRow('comm-type', 'Group type', typeSel),
    wrapFieldRow('comm-size', 'Approximate size', sizeSel),
  );
  return fs;
}

function createSelectWithOpts(
  id: string,
  name: string,
  opts: Array<[string, string]>,
  def?: string,
): HTMLSelectElement {
  const sel = createElement('select', { id, name }) as HTMLSelectElement;
  for (const [v, txt] of opts)
    sel.append(createElement('option', { value: v, ...(v === def ? { selected: '' } : {}) }, txt));
  return sel;
}

function wrapFieldRow(forId: string, labelText: string, control: HTMLElement): HTMLDivElement {
  const row = createElement('div', { class: 'field-row' });
  row.append(createElement('label', { for: forId }, labelText), control);
  return row;
}

function buildRememberRow(): HTMLDivElement {
  const div = createElement('div', { class: 'remember-row' });
  const cb = createElement('input', {
    type: 'checkbox',
    id: 'remember-check',
    name: 'remember',
  }) as HTMLInputElement;
  div.append(
    cb,
    createElement('label', { for: 'remember-check' }, 'Remember my settings on this device'),
  );
  return div;
}

function numInput(
  name: keyof Profile,
  labelText: string,
  min: number,
  max: number,
): HTMLDivElement {
  const id = `profile-${name}`;
  return wrapFieldRow(
    id,
    labelText,
    createElement('input', {
      type: 'number',
      inputmode: 'numeric',
      id,
      name,
      min: String(min),
      max: String(max),
      value: String(min),
    }),
  );
}

function checkInput(name: keyof Profile, labelText: string): HTMLDivElement {
  const id = `profile-${name}`;
  const div = createElement('div', { class: 'field-row field-row--check' });
  div.append(
    createElement('input', { type: 'checkbox', id, name }),
    createElement('label', { for: id }, labelText),
  );
  return div;
}

function selectInput<T extends string>(
  name: keyof Profile,
  labelText: string,
  options: [T, string][],
): HTMLDivElement {
  const id = `profile-${name}`;
  return wrapFieldRow(id, labelText, createSelectWithOpts(id, name, options));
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
  for (const [key, val] of Object.entries(profile)) {
    const el = qs<HTMLInputElement | HTMLSelectElement>(`[name="${key}"]`, form);
    if (!el) continue;
    if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = Boolean(val);
    else el.value = String(val);
  }
}
