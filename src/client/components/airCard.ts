/** Air quality card component — severity (text + icon + colour), PM2.5/PM10, WHO ratio, trend. */
import { createElement, setText, show, hide } from '../dom.js';
import type { Store } from '../state.js';
import type { AirResponse, SeverityLevel } from '../../shared/types.js';

const SEV_ICONS: Record<SeverityLevel, string> = {
  0: '✔',
  1: '●',
  2: '▲',
  3: '◆',
  4: '✖',
  5: '⬣',
};

const TREND_TEXT: Record<string, string> = {
  improving: '↘ Improving over next 6 h',
  steady: '→ Steady over next 6 h',
  worsening: '↗ Worsening over next 6 h',
};

interface CardEls {
  badge: HTMLElement;
  icon: HTMLElement;
  label: HTMLElement;
  pmRow: HTMLElement;
  whoRow: HTMLElement;
  trendRow: HTMLElement;
  freshRow: HTMLElement;
}

function updateCardContent(els: CardEls, air: AirResponse): void {
  const level = air.summary.level as SeverityLevel;
  els.badge.className = `sev-badge sev-${level}`;
  setText(els.icon, SEV_ICONS[level]);
  const stdTag = air.summary.standard === 'IN_NAQI' ? 'NAQI (indicative)' : 'US AQI';
  setText(els.label, `${air.summary.label} · ${stdTag} ${air.summary.index}`);

  const pm10Part =
    air.current.pm10 !== undefined ? ` · PM10: ${air.current.pm10.toFixed(0)} µg/m³` : '';
  setText(els.pmRow, `PM2.5: ${air.current.pm25.toFixed(1)} µg/m³${pm10Part}`);
  setText(els.whoRow, `${air.summary.whoRatio.toFixed(1)}× WHO 24-h guideline (15 µg/m³)`);
  setText(els.trendRow, `Trend: ${TREND_TEXT[air.summary.trend] ?? air.summary.trend}`);

  const ageMin = Math.max(0, Math.round((Date.now() - new Date(air.fetchedAt).getTime()) / 60_000));
  const ageTxt = ageMin <= 1 ? 'Updated just now' : `Updated ${ageMin} min ago`;
  setText(els.freshRow, `${ageTxt} · Source: Open-Meteo (CC BY 4.0)`);
}

/**
 * Mounts the air quality card into the given container.
 * @param container - Element to mount into.
 * @param store - App store; subscribes to air state changes.
 */
export function mountAirCard(container: HTMLElement, store: Store): void {
  const card = createElement('div', {
    class: 'air-card',
    role: 'region',
    'aria-label': 'Current air quality',
  });
  const badge = createElement('div', { class: 'sev-badge' });
  const icon = createElement('span', { class: 'sev-icon', 'aria-hidden': 'true' });
  const label = createElement('span', { class: 'sev-label' });
  badge.append(icon, label);

  const els: CardEls = {
    badge,
    icon,
    label,
    pmRow: createElement('p', { class: 'air-stat' }),
    whoRow: createElement('p', { class: 'air-stat' }),
    trendRow: createElement('p', { class: 'air-stat' }),
    freshRow: createElement('p', { class: 'air-fresh' }),
  };

  card.append(badge, els.pmRow, els.whoRow, els.trendRow, els.freshRow);
  container.append(card);

  store.subscribe((state) => {
    if (!state.air) {
      hide(card);
      return;
    }
    show(card);
    updateCardContent(els, state.air);
  });
}
