/** Community checklist (printable) & Myth-busting card components. */
import { announce, createElement, hide, show } from '../dom.js';
import type { Store } from '../state.js';
import type { PlanItem, PlanResponse } from '../../shared/types.js';

const MYTHS: Array<{ myth: string; fact: string }> = [
  {
    myth: 'Indoor houseplants clean smog from your room.',
    fact: 'Controlled studies show houseplants remove negligible PM2.5 compared with room air exchange; use a HEPA purifier or DIY box-fan filter instead.',
  },
  {
    myth: 'Cloth or surgical masks block PM2.5.',
    fact: 'Cloth and loose surgical masks do not seal or filter fine 2.5 µm particles well. Use a well-fitted N95/FFP2 respirator; for young children, shorten outdoor time.',
  },
  {
    myth: 'Ozone-generating "air purifiers" are safe indoors.',
    fact: 'Ozone irritates lungs and worsens respiratory symptoms. Avoid ionisers/ozone generators; choose mechanical HEPA filtration.',
  },
  {
    myth: 'Dry sweeping keeps indoor dust down.',
    fact: 'Dry sweeping throws settled particles back into breathing height. Use a damp mop or wet cloth.',
  },
  {
    myth: 'Incense, mosquito coils, or candles barely affect indoor air.',
    fact: 'Indoor combustion creates sharp PM2.5 spikes that can exceed outdoor smog levels.',
  },
];

/**
 * Mounts the printable community checklist into `container`.
 * @param container - `#community-section`.
 * @param store - App store.
 */
export function mountCommunityChecklist(container: HTMLElement, store: Store): void {
  const wrap = createElement('div', { class: 'community-checklist' });
  const actionsRow = createElement('div', { class: 'community-actions no-print' });
  const printBtn = createElement(
    'button',
    { type: 'button', class: 'btn-primary' },
    'Print checklist',
  );
  const copyBtn = createElement(
    'button',
    { type: 'button', class: 'btn-secondary' },
    'Copy summary',
  );
  actionsRow.append(printBtn, copyBtn);

  const listWrap = createElement('div', { class: 'checklist-body' });
  wrap.append(actionsRow, listWrap);
  container.append(wrap);

  let latestText = '';

  printBtn.addEventListener('click', () => window.print());
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard?.writeText(latestText);
      announce('Community checklist copied to clipboard.');
    } catch {
      announce('Copy not supported here; use Print checklist instead.');
    }
  });

  store.subscribe((state) => {
    const { plan, audience, community } = state;
    if (!plan || audience !== 'community') {
      hide(container);
      return;
    }
    show(container);
    latestText = renderChecklist(listWrap, plan, community);
  });
}

function renderChecklist(
  target: HTMLElement,
  plan: PlanResponse,
  community: { type: string; size: string },
): string {
  target.textContent = '';
  const header = `Community Air-Quality Checklist (${community.type.toUpperCase()}, ${community.size}) — ${plan.snapshot.label} (PM2.5: ${plan.snapshot.current.pm25.toFixed(0)} µg/m³)`;
  target.append(createElement('p', { class: 'checklist-meta' }, header));

  const items: PlanItem[] = [
    ...plan.routine.morning,
    ...plan.routine.daytime,
    ...plan.routine.evening,
    ...plan.indoor,
    ...plan.sustainable,
  ];
  const seen = new Set<string>();
  const ul = createElement('ul', { class: 'checklist-items' });
  const lines = [header];

  for (const item of items) {
    if (seen.has(item.actionId)) continue;
    seen.add(item.actionId);
    const line = `[ ] ${item.title} — ${item.how}`;
    lines.push(line);
    ul.append(createElement('li', {}, line));
  }
  target.append(ul);
  target.append(createElement('p', { class: 'disclaimer' }, plan.disclaimers.join(' ')));
  return lines.join('\n');
}

/**
 * Mounts the evidence-based myth-busting card into `container`.
 * @param container - `#myths-section`.
 */
export function mountMythsCard(container: HTMLElement): void {
  const list = createElement('dl', { class: 'myths-list' });
  for (const m of MYTHS) {
    list.append(
      createElement('dt', {}, `Myth: ${m.myth}`),
      createElement('dd', {}, `Fact: ${m.fact}`),
    );
  }
  container.append(list);
}
