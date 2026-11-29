/** Air quality card component — severity, PM2.5, WHO ratio, trend. */
import { createElement, setText, show, hide } from '../dom.js';
import type { Store } from '../state.js';
import type { SeverityLevel } from '../../../shared/types.js';

const SEV_LABELS: Record<SeverityLevel, string> = {
  0: 'Good', 1: 'Satisfactory', 2: 'Moderate', 3: 'Poor', 4: 'Very Poor', 5: 'Severe',
};
const SEV_ICONS: Record<SeverityLevel, string> = {
  0: '🟢', 1: '🟡', 2: '🟠', 3: '🔴', 4: '🟣', 5: '⛔',
};
const TREND_TEXT: Record<string, string> = {
  improving: '↘ Improving', steady: '→ Steady', worsening: '↗ Worsening',
};

/**
 * Mounts the air quality card into the given container.
 * @param container - Element to mount into.
 * @param store - App store; subscribes to air state changes.
 */
export function mountAirCard(container: HTMLElement, store: Store): void {
  const card = createElement('div', { class: 'air-card', role: 'region', 'aria-label': 'Current air quality' });

  const badge = createElement('div', { class: 'sev-badge' });
  const icon = createElement('span', { class: 'sev-icon', 'aria-hidden': 'true' });
  const label = createElement('span', { class: 'sev-label' });
  badge.append(icon, label);

  const pm25Row = createElement('p', { class: 'air-stat' });
  const whoRow = createElement('p', { class: 'air-stat' });
  const trendRow = createElement('p', { class: 'air-stat' });
  const freshRow = createElement('p', { class: 'air-fresh' });

  card.append(badge, pm25Row, whoRow, trendRow, freshRow);
  container.append(card);

  store.subscribe((state) => {
    const { air } = state;
    if (!air) { hide(card); return; }
    show(card);

    const level = air.summary.level as SeverityLevel;

    // Update badge — remove old sev class, add new one.
    badge.className = badge.className.replace(/\bsev-\d\b/g, '').trim();
    badge.classList.add(`sev-${level}`);
    setText(icon, SEV_ICONS[level]);
    setText(label, SEV_LABELS[level]);
    setAttr(badge, 'title', `Severity level ${level}: ${SEV_LABELS[level]}`);

    setText(pm25Row, `PM2.5: ${air.current.pm25.toFixed(1)} µg/m³`);
    setText(whoRow, `${air.summary.whoRatio.toFixed(1)}× WHO 24-h guideline`);
    setText(trendRow, `Trend: ${TREND_TEXT[air.summary.trend] ?? air.summary.trend}`);

    const ageMs = Date.now() - new Date(air.fetchedAt).getTime();
    const ageMin = Math.round(ageMs / 60_000);
    setText(freshRow, ageMin <= 1 ? 'Updated just now' : `Updated ${ageMin} min ago`);
  });
}

function setAttr(el: Element, name: string, value: string): void {
  el.setAttribute(name, value);
}
