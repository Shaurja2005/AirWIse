/** Commute swap CO2e emissions calculator — calls POST /api/impact/commute. */
import { computeCommute } from '../api.js';
import { createElement, setText } from '../dom.js';
import type { Store } from '../state.js';

const MODES: Array<[string, string]> = [
  ['car', 'Car (petrol/diesel/CNG)'],
  ['two-wheeler', 'Two-wheeler'],
  ['bus', 'Bus'],
  ['metro', 'Metro / rail'],
  ['electric-car', 'Electric car'],
  ['cycle', 'Cycle'],
  ['walk', 'Walk'],
];

/**
 * Mounts the commute swap emissions calculator into `container`.
 * @param container - Target section element.
 * @param store - App store (syncs defaults from user profile).
 */
export function mountCommuteCalculator(container: HTMLElement, store: Store): void {
  const box = createElement('div', { class: 'commute-box' });
  box.append(createElement('h3', {}, 'Commute emissions calculator'));

  const form = createElement('form', {
    id: 'commute-calc-form',
    'aria-label': 'Commute emissions swap calculator',
  });
  const fromSel = buildSelect('commute-from', 'Current mode', MODES, 'car');
  const toSel = buildSelect('commute-to', 'Switch to', MODES, 'metro');
  const kmInp = buildNum('commute-km', 'One-way distance (km)', 10, 0, 200);
  const daysInp = buildNum('commute-days', 'Days per week', 5, 0, 7);
  const occInp = buildNum('commute-occ', 'Current car occupancy', 1, 1, 8);
  const calcBtn = createElement(
    'button',
    { type: 'submit', class: 'btn-secondary' },
    'Calculate savings',
  );
  const outDiv = createElement('div', { class: 'commute-result', 'aria-live': 'polite' });

  form.append(fromSel.row, toSel.row, kmInp.row, daysInp.row, occInp.row, calcBtn);
  box.append(form, outDiv);
  container.append(box);

  wireCommuteSubmit(form, outDiv, {
    fromSel: fromSel.select,
    toSel: toSel.select,
    km: kmInp.input,
    days: daysInp.input,
    occ: occInp.input,
  });
  store.subscribe((state) => {
    const p = state.profile;
    if (p.commuteMode !== 'wfh') fromSel.select.value = p.commuteMode;
    if (p.commuteKmOneWay > 0) kmInp.input.value = String(p.commuteKmOneWay);
    daysInp.input.value = String(p.commuteDaysPerWeek);
  });
}

function wireCommuteSubmit(
  form: HTMLFormElement,
  outDiv: HTMLElement,
  fields: {
    fromSel: HTMLSelectElement;
    toSel: HTMLSelectElement;
    km: HTMLInputElement;
    days: HTMLInputElement;
    occ: HTMLInputElement;
  },
): void {
  let controller: AbortController | null = null;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    controller?.abort();
    controller = new AbortController();
    await runCommuteCalc(fields, outDiv, controller.signal);
  });
}

async function runCommuteCalc(
  fields: {
    fromSel: HTMLSelectElement;
    toSel: HTMLSelectElement;
    km: HTMLInputElement;
    days: HTMLInputElement;
    occ: HTMLInputElement;
  },
  outDiv: HTMLElement,
  signal: AbortSignal,
): Promise<void> {
  try {
    const res = await computeCommute(
      {
        distanceKmOneWay: Number(fields.km.value || 0),
        daysPerWeek: Number(fields.days.value || 0),
        from: fields.fromSel.value,
        to: fields.toSel.value,
        occupancyFrom: Number(fields.occ.value || 1),
      },
      signal,
    );
    outDiv.textContent = '';
    outDiv.append(
      createElement(
        'p',
        { class: 'commute-highlight' },
        `Saves ${res.perWeekKg.low.toFixed(1)}–${res.perWeekKg.high.toFixed(1)} kg CO₂e/week (${res.seasonKg.low.toFixed(0)}–${res.seasonKg.high.toFixed(0)} kg over a 12-week winter season).`,
      ),
      createElement(
        'p',
        {},
        `Equivalent to roughly ${res.litresPetrolEquivalent.low.toFixed(1)}–${res.litresPetrolEquivalent.high.toFixed(1)} litres of petrol not burned per week.`,
      ),
    );
  } catch (err) {
    setText(outDiv, err instanceof Error ? err.message : 'Calculation failed.');
  }
}

function buildSelect(id: string, label: string, opts: Array<[string, string]>, def: string) {
  const row = createElement('div', { class: 'field-row' });
  const select = createElement('select', { id }) as HTMLSelectElement;
  for (const [v, t] of opts)
    select.append(createElement('option', { value: v, ...(v === def ? { selected: '' } : {}) }, t));
  row.append(createElement('label', { for: id }, label), select);
  return { row, select };
}

function buildNum(id: string, label: string, def: number, min: number, max: number) {
  const row = createElement('div', { class: 'field-row' });
  const input = createElement('input', {
    id,
    type: 'number',
    inputmode: 'numeric',
    min: String(min),
    max: String(max),
    value: String(def),
  }) as HTMLInputElement;
  row.append(createElement('label', { for: id }, label), input);
  return { row, input };
}
