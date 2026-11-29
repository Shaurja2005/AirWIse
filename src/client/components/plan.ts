/** Plan display component — AI/fallback banner, risk table, routine, indoor, sustainable, family notes. */
import { createElement, setAttr, setText, show, hide } from '../dom.js';
import type { Store } from '../state.js';
import type { PlanItem, PlanResponse, SeverityLevel } from '../../shared/types.js';

const SEV_LABELS: Record<SeverityLevel, string> = {
  0: 'Good',
  1: 'Satisfactory',
  2: 'Moderate',
  3: 'Poor',
  4: 'Very Poor',
  5: 'Severe',
};

const GROUP_NAMES: Record<string, string> = {
  general_adult: 'General adults',
  child_0_12: 'Children (0–12)',
  teen_13_17: 'Teens (13–17)',
  adult_65_plus: 'Older adults (65+)',
  pregnancy: 'Pregnancy',
  respiratory_cardiac: 'Respiratory / cardiac condition',
};

function renderPlanHeader(section: HTMLElement, plan: PlanResponse): void {
  const banner = createElement(
    'div',
    {
      class:
        plan.source === 'ai'
          ? 'source-banner source-banner--ai'
          : 'source-banner source-banner--fallback',
    },
    plan.source === 'ai'
      ? 'AI-personalised wording (all numbers computed by verified code)'
      : 'Basic plan (AI is unavailable). The numbers and safety steps below are still checked.',
  );

  const badge = createElement('div', { class: `sev-badge sev-${plan.snapshot.level}` });
  setText(badge, `${SEV_LABELS[plan.snapshot.level as SeverityLevel]} — ${plan.snapshot.label}`);
  section.append(
    banner,
    createElement('h3', { class: 'plan-headline' }, plan.headline),
    createElement('p', { class: 'plan-summary' }, plan.situationSummary),
    badge,
  );
  appendWindowRows(section, plan);
}

function appendWindowRows(section: HTMLElement, plan: PlanResponse): void {
  if (plan.windows.cleanest) {
    section.append(
      createElement(
        'p',
        { class: 'plan-window' },
        `Cleanest window: ${formatTime(plan.windows.cleanest.start)}–${formatTime(plan.windows.cleanest.end)} (avg PM2.5: ${plan.windows.cleanest.meanPm25.toFixed(0)} µg/m³)`,
      ),
    );
  }
  if (plan.windows.worst) {
    section.append(
      createElement(
        'p',
        { class: 'plan-window' },
        `Worst window: ${formatTime(plan.windows.worst.start)}–${formatTime(plan.windows.worst.end)} (avg PM2.5: ${plan.windows.worst.meanPm25.toFixed(0)} µg/m³)`,
      ),
    );
  }
  if (plan.windows.exerciseBest) {
    section.append(
      createElement(
        'p',
        { class: 'plan-window' },
        `Best for outdoor exercise (06:00–20:00): ${formatTime(plan.windows.exerciseBest.start)}–${formatTime(plan.windows.exerciseBest.end)}`,
      ),
    );
  }
}

function renderRiskSection(section: HTMLElement, plan: PlanResponse): void {
  const sec = createElement('section', { class: 'plan-section' });
  sec.append(createElement('h3', {}, 'Household risk assessment'));
  const list = createElement('ul', { class: 'risk-list' });
  for (const g of plan.risk.groups) {
    const li = createElement('li', { class: 'risk-row' });
    const name = createElement('span', {}, GROUP_NAMES[g.group] ?? g.group);
    const pill = createElement(
      'span',
      { class: `sev-badge sev-${g.level}` },
      `Level ${g.level}: ${g.label}`,
    );
    li.append(name, pill);
    list.append(li);
  }
  sec.append(list);
  section.append(sec);
}

function renderPlanBody(section: HTMLElement, plan: PlanResponse): void {
  renderRiskSection(section, plan);
  section.append(buildRoutineSection('Morning routine', plan.routine.morning));
  section.append(buildRoutineSection('Daytime actions', plan.routine.daytime));
  section.append(buildRoutineSection('Evening routine', plan.routine.evening));

  if (plan.indoor.length > 0)
    section.append(buildItemSection('Indoor air quality hacks', plan.indoor));
  if (plan.sustainable.length > 0)
    section.append(buildItemSection('Sustainable alternatives', plan.sustainable));

  if (plan.familyNotes.length > 0) {
    const notesSection = createElement('section', { class: 'plan-section' });
    notesSection.append(createElement('h3', {}, 'Notes for your household'));
    for (const note of plan.familyNotes) {
      notesSection.append(createElement('p', { class: 'family-note' }, note.note));
    }
    section.append(notesSection);
  }

  if (plan.communityNote) {
    const commSec = createElement('section', { class: 'plan-section' });
    commSec.append(
      createElement('h3', {}, 'Community note'),
      createElement('p', { class: 'family-note' }, plan.communityNote),
    );
    section.append(commSec);
  }

  for (const disc of plan.disclaimers) {
    section.append(createElement('p', { class: 'disclaimer' }, disc));
  }
}

/**
 * Mounts the plan display into the given container.
 * @param container - Element to mount into.
 * @param store - App store; subscribes to plan state.
 */
export function mountPlan(container: HTMLElement, store: Store): void {
  const section = createElement('div', {
    class: 'plan-output',
    role: 'region',
    'aria-label': 'Your action plan',
  });
  container.append(section);

  store.subscribe((state) => {
    const { plan } = state;
    setAttr(container, 'aria-busy', state.loading ? 'true' : 'false');
    section.textContent = '';
    if (!plan) {
      hide(section);
      return;
    }
    show(section);
    setAttr(section, 'lang', plan.language);
    renderPlanHeader(section, plan);
    renderPlanBody(section, plan);
  });
}

function buildRoutineSection(title: string, items: PlanItem[]): HTMLElement {
  const sec = createElement('section', { class: 'plan-section' });
  sec.append(createElement('h3', {}, title));
  if (items.length === 0) {
    sec.append(
      createElement('p', { class: 'plan-empty' }, 'No specific actions for this time of day.'),
    );
    return sec;
  }
  for (const item of items) sec.append(buildPlanItem(item));
  return sec;
}

function buildItemSection(title: string, items: PlanItem[]): HTMLElement {
  const sec = createElement('section', { class: 'plan-section' });
  sec.append(createElement('h3', {}, title));
  for (const item of items) sec.append(buildPlanItem(item));
  return sec;
}

function buildPlanItem(item: PlanItem): HTMLElement {
  const article = createElement('article', { class: 'plan-item' });
  article.append(createElement('h4', {}, item.title));

  const chip = createElement('span', { class: `impact-chip impact-${item.impact.kind}` });
  const chipText = item.impact.rangePct
    ? `${item.impact.reduces}: ${item.impact.rangePct.low}–${item.impact.rangePct.high}% (${item.impact.confidence} confidence)`
    : (item.impact.computedText ??
      `${item.impact.reduces} — qualitative (${item.impact.confidence} confidence)`);
  setText(chip, chipText);

  const how = createElement('p', { class: 'plan-how' }, item.how);
  const details = createElement('details');
  details.append(createElement('summary', {}, 'Why this helps'), createElement('p', {}, item.why));
  const srcLink = createElement(
    'a',
    { href: '#sources-section', class: 'source-ref' },
    `Sources: ${item.sourceIds.join(', ')}`,
  );
  details.append(srcLink);

  const effort = createElement(
    'span',
    { class: `effort-badge effort-${item.effort}` },
    `Effort: ${item.effort} · Budget: ${item.budgetTier}`,
  );
  article.append(chip, how, details, effort);
  return article;
}

function formatTime(iso: string): string {
  const m = /T(\d{2}:\d{2})/.exec(iso);
  return m?.[1] ?? iso;
}
