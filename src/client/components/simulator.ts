/** Interactive Routine Exposure Simulator — baseline vs with-plan + server-computed toggles. */
import { computeExposure } from '../api.js';
import { createElement, setText } from '../dom.js';
import type { Store } from '../state.js';

const TOGGLE_EFFECTS: Array<{ effect: string; label: string }> = [
  { effect: 'windows-closed-peak', label: 'Keep windows closed during peak pollution hours' },
  { effect: 'purifier', label: 'Run HEPA purifier or DIY box-fan filter indoors' },
  { effect: 'n95-commute', label: 'Wear N95/FFP2 respirator during commute' },
  { effect: 'shift-exercise-window', label: 'Shift outdoor exercise to cleanest window' },
  { effect: 'skip-outdoor-exercise', label: 'Move exercise indoors today' },
  { effect: 'wfh-day', label: 'Work from home instead of commuting' },
];

/**
 * Mounts the exposure simulator into `container`.
 * @param container - Target section element.
 * @param store - App store.
 */
export function mountSimulator(container: HTMLElement, store: Store): void {
  const box = createElement('div', { class: 'simulator-box' });
  const summary = createElement('p', { class: 'sim-result', 'aria-live': 'polite' });
  const bars = buildBars();
  const { togglesWrap, checkboxes } = buildEffectCheckboxes();
  const assumpDetails = createElement('details', { class: 'sim-assumptions' });
  const assumpList = createElement('ul');
  assumpDetails.append(createElement('summary', {}, 'Model assumptions'), assumpList);

  box.append(
    createElement('h3', {}, 'Routine Exposure Simulator'),
    createElement('p', { class: 'sim-disclaimer' }, 'Estimate for education, not medical advice.'),
    summary,
    bars.wrap,
    togglesWrap,
    assumpDetails,
  );
  container.append(box);

  const updateDisplay = (low: number, mid: number, high: number, assumptions: string[]) => {
    setText(
      summary,
      `With selected actions: estimated ${low}–${high}% lower daily PM2.5 dose proxy (mid: ${mid}%).`,
    );
    bars.planBar.style.width = `${Math.max(10, 100 - mid)}%`;
    setText(bars.planNum, `With plan: ${100 - mid}% of usual routine`);
    assumpList.textContent = '';
    for (const a of assumptions) assumpList.append(createElement('li', {}, a));
  };

  wireSimulatorToggles(togglesWrap, checkboxes, store, updateDisplay);
  store.subscribe((state) => {
    if (!state.plan) return;
    const { reductionPct, assumptions } = state.plan.exposure;
    updateDisplay(reductionPct.low, reductionPct.mid, reductionPct.high, assumptions);
  });
}

function buildEffectCheckboxes() {
  const togglesWrap = createElement('fieldset', { class: 'sim-toggles' });
  togglesWrap.append(
    createElement('legend', {}, 'Try toggling actions to see how your relative exposure changes'),
  );
  const checkboxes: HTMLInputElement[] = [];
  for (const item of TOGGLE_EFFECTS) {
    const id = `sim-eff-${item.effect}`;
    const row = createElement('div', { class: 'field-row field-row--check' });
    const cb = createElement('input', {
      type: 'checkbox',
      id,
      value: item.effect,
      checked: '',
    }) as HTMLInputElement;
    row.append(cb, createElement('label', { for: id }, item.label));
    togglesWrap.append(row);
    checkboxes.push(cb);
  }
  return { togglesWrap, checkboxes };
}

function wireSimulatorToggles(
  togglesWrap: HTMLElement,
  checkboxes: HTMLInputElement[],
  store: Store,
  onUpdate: (low: number, mid: number, high: number, assumptions: string[]) => void,
): void {
  let controller: AbortController | null = null;
  togglesWrap.addEventListener('change', async () => {
    const state = store.getState();
    if (!state.plan) return;
    controller?.abort();
    controller = new AbortController();
    const active = checkboxes.filter((c) => c.checked).map((c) => c.value);
    try {
      const res = await computeExposure(
        {
          profile: state.profile,
          pm25: state.plan.snapshot.current.pm25,
          severity: state.plan.snapshot.level,
          exerciseWindowPm25: state.plan.windows.exerciseBest?.meanPm25,
          effects: active,
        },
        controller.signal,
      );
      onUpdate(res.reductionPct.low, res.reductionPct.mid, res.reductionPct.high, res.assumptions);
    } catch {
      /* Aborted or transient error — keep previous values */
    }
  });
}

function buildBars() {
  const wrap = createElement('div', { class: 'sim-bars' });
  const baseNum = createElement(
    'p',
    { class: 'sim-bar-label' },
    'Your usual routine: 100% baseline',
  );
  const baseWrap = createElement('div', {
    class: 'exposure-bar-wrap',
    role: 'img',
    'aria-label': 'Baseline routine 100%',
  });
  const baseBar = createElement('div', { class: 'exposure-bar exposure-bar--base' });
  baseBar.style.width = '100%';
  baseWrap.append(baseBar);

  const planNum = createElement('p', { class: 'sim-bar-label' }, 'With plan: —');
  const planWrap = createElement('div', {
    class: 'exposure-bar-wrap',
    role: 'img',
    'aria-label': 'With plan relative exposure',
  });
  const planBar = createElement('div', { class: 'exposure-bar' });
  planWrap.append(planBar);

  wrap.append(baseNum, baseWrap, planNum, planWrap);
  return { wrap, planBar, planNum };
}
