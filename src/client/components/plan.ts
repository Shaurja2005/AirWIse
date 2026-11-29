/** Plan display component — routine, indoor, sustainable, family notes, exposure. */
import { createElement, setText, show, hide } from '../dom.js';
import type { Store } from '../state.js';
import type { PlanItem, SeverityLevel, PlanResponse } from '../../../shared/types.js';

const SEV_LABELS: Record<SeverityLevel, string> = {
  0: 'Good', 1: 'Satisfactory', 2: 'Moderate', 3: 'Poor', 4: 'Very Poor', 5: 'Severe',
};

/** Renders the top-level plan info (headline, summary, badge, windows). */
function renderPlanHeader(section: HTMLElement, plan: PlanResponse): void {
  const h2 = createElement('h2', { class: 'plan-headline' });
  setText(h2, plan.headline);
  section.append(h2);

  const summary = createElement('p', { class: 'plan-summary' });
  setText(summary, plan.situationSummary);
  section.append(summary);

  const badge = createElement('div', { class: `sev-badge sev-${plan.snapshot.level}` });
  setText(badge, `${SEV_LABELS[plan.snapshot.level as SeverityLevel]} — ${plan.snapshot.label}`);
  section.append(badge);

  if (plan.windows.cleanest) {
    const w = createElement('p', { class: 'plan-window' });
    setText(w, `🕐 Cleanest window: ${formatTime(plan.windows.cleanest.start)}–${formatTime(plan.windows.cleanest.end)} (avg PM2.5: ${plan.windows.cleanest.meanPm25.toFixed(0)} µg/m³)`);
    section.append(w);
  }
  if (plan.windows.exerciseBest) {
    const w = createElement('p', { class: 'plan-window' });
    setText(w, `🏃 Best for exercise: ${formatTime(plan.windows.exerciseBest.start)}–${formatTime(plan.windows.exerciseBest.end)}`);
    section.append(w);
  }
}

/** Renders the routine, indoor, sustainable, family notes and disclaimers. */
function renderPlanBody(section: HTMLElement, plan: PlanResponse): void {
  section.append(buildRoutineSection('Morning routine', plan.routine.morning));
  section.append(buildRoutineSection('Daytime actions', plan.routine.daytime));
  section.append(buildRoutineSection('Evening routine', plan.routine.evening));

  if (plan.indoor.length > 0) section.append(buildItemSection('Indoor air quality', plan.indoor));
  if (plan.sustainable.length > 0) section.append(buildItemSection('Sustainable alternatives', plan.sustainable));

  if (plan.familyNotes.length > 0) {
    const notesSection = createElement('section', { class: 'plan-section' });
    const h3 = createElement('h3');
    setText(h3, 'Notes for your household');
    notesSection.append(h3);
    for (const note of plan.familyNotes) {
      const p = createElement('p', { class: 'family-note' });
      setText(p, note.note);
      notesSection.append(p);
    }
    section.append(notesSection);
  }

  section.append(buildExposureBar(plan.exposure));
  for (const disc of plan.disclaimers) {
    const p = createElement('p', { class: 'disclaimer' });
    setText(p, disc);
    section.append(p);
  }
}

/**
 * Mounts the plan display into the given container.
 * @param container - Element to mount into.
 * @param store - App store; subscribes to plan state.
 */
export function mountPlan(container: HTMLElement, store: Store): void {
  const section = createElement('div', { class: 'plan-output', role: 'region', 'aria-label': 'Your action plan' });
  container.append(section);

  store.subscribe((state) => {
    const { plan } = state;
    section.textContent = '';
    if (!plan) { hide(section); return; }
    show(section);
    renderPlanHeader(section, plan);
    renderPlanBody(section, plan);
  });
}

function buildRoutineSection(title: string, items: PlanItem[]): HTMLElement {
  const sec = createElement('section', { class: 'plan-section' });
  const h3 = createElement('h3');
  setText(h3, title);
  sec.append(h3);
  if (items.length === 0) {
    const p = createElement('p', { class: 'plan-empty' });
    setText(p, 'No specific actions for this time of day.');
    sec.append(p);
    return sec;
  }
  for (const item of items) sec.append(buildPlanItem(item));
  return sec;
}

function buildItemSection(title: string, items: PlanItem[]): HTMLElement {
  const sec = createElement('section', { class: 'plan-section' });
  const h3 = createElement('h3');
  setText(h3, title);
  sec.append(h3);
  for (const item of items) sec.append(buildPlanItem(item));
  return sec;
}

function buildPlanItem(item: PlanItem): HTMLElement {
  const article = createElement('article', { class: 'plan-item' });
  const h4 = createElement('h4');
  setText(h4, item.title);
  const chip = createElement('span', { class: `impact-chip impact-${item.impact.kind}` });
  const chipText = item.impact.rangePct
    ? `${item.impact.reduces}: ${item.impact.rangePct.low}–${item.impact.rangePct.high}% (${item.impact.confidence} confidence)`
    : `${item.impact.reduces} — ${item.impact.qualitative ?? item.impact.kind}`;
  setText(chip, chipText);
  const how = createElement('p', { class: 'plan-how' });
  setText(how, item.how);
  const details = createElement('details');
  const detSum = createElement('summary');
  setText(detSum, 'Why this helps');
  const why = createElement('p');
  setText(why, item.why);
  details.append(detSum, why);
  const effort = createElement('span', { class: `effort-badge effort-${item.effort}` });
  setText(effort, `Effort: ${item.effort} · Budget: ${item.budgetTier}`);
  article.append(h4, chip, how, details, effort);
  return article;
}

type ExposureData = { baselineLabel: string; withPlanLabel: string; reductionPct: { low: number; mid: number; high: number }; assumptions: string[] };

function buildExposureBar(exposure: ExposureData): HTMLElement {
  const sec = createElement('section', { class: 'plan-section exposure-section' });
  const h3 = createElement('h3');
  setText(h3, 'Estimated exposure reduction');
  sec.append(h3);
  const p = createElement('p');
  setText(p, `With this plan: estimated ${exposure.reductionPct.low}–${exposure.reductionPct.high}% reduction in PM2.5 exposure (mid: ${exposure.reductionPct.mid}%)`);
  sec.append(p);
  const barWrap = createElement('div', { class: 'exposure-bar-wrap', role: 'img', 'aria-label': `Exposure reduction ${exposure.reductionPct.mid}%` });
  const bar = createElement('div', { class: 'exposure-bar' });
  bar.style.width = `${Math.min(100, exposure.reductionPct.mid)}%`;
  barWrap.append(bar);
  sec.append(barWrap);
  if (exposure.assumptions.length > 0) {
    const details = createElement('details');
    const sum = createElement('summary');
    setText(sum, 'Assumptions');
    details.append(sum);
    for (const a of exposure.assumptions) {
      const li = createElement('p', { class: 'assumption' });
      setText(li, a);
      details.append(li);
    }
    sec.append(details);
  }
  return sec;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch {
    return iso;
  }
}
