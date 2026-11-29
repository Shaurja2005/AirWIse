/** Hand-rolled SVG 24-hour PM2.5 forecast chart + accessible toggleable data table. */
import { createElement, hide, setAttr, setText, show } from '../dom.js';
import type { Store } from '../state.js';
import type { HourPoint, Windows } from '../../shared/types.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const W = 600;
const H = 200;
const PAD = 32;

function svgEl(tag: string, attrs: Record<string, string>): SVGElement {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

function wireTableToggle(toggleBtn: HTMLElement, tableWrap: HTMLElement): void {
  toggleBtn.addEventListener('click', () => {
    const isHidden = tableWrap.hasAttribute('hidden');
    if (isHidden) show(tableWrap);
    else hide(tableWrap);
    setAttr(toggleBtn, 'aria-expanded', isHidden ? 'true' : 'false');
    setText(toggleBtn, isHidden ? 'Hide hourly data table' : 'Show hourly data table');
  });
}

/**
 * Mounts the 24-hour PM2.5 SVG chart and its paired data table into `container`.
 * @param container - Target element inside `#air-section`.
 * @param store - App store.
 */
export function mountChart(container: HTMLElement, store: Store): void {
  const wrap = createElement('div', { class: 'chart-wrap', hidden: '' });
  const summary = createElement('p', { id: 'chart-summary', class: 'chart-summary' });
  const svgWrap = createElement('div', { class: 'chart-svg-wrap' });
  const toggleBtn = createElement(
    'button',
    {
      type: 'button',
      class: 'btn-ghost chart-table-toggle',
      'aria-expanded': 'false',
      'aria-controls': 'hourly-table-wrap',
    },
    'Show hourly data table',
  );
  const tableWrap = createElement('div', {
    id: 'hourly-table-wrap',
    class: 'table-scroll',
    tabindex: '0',
    'aria-label': 'Hourly PM2.5 forecast data table',
    hidden: '',
  });

  wrap.append(summary, svgWrap, toggleBtn, tableWrap);
  container.append(wrap);
  wireTableToggle(toggleBtn, tableWrap);

  store.subscribe((state) => {
    const hours = state.air?.hourly.slice(-24) ?? [];
    if (hours.length < 2) {
      hide(wrap);
      return;
    }
    show(wrap);
    renderChart(svgWrap, summary, hours, state.plan?.windows);
    renderTable(tableWrap, hours);
  });
}

function drawWhoLine(svg: SVGElement, maxVal: number, yOf: (v: number) => number): void {
  if (15 > maxVal) return;
  const whoY = yOf(15).toFixed(1);
  svg.append(
    svgEl('line', {
      x1: String(PAD),
      y1: whoY,
      x2: String(W - PAD),
      y2: whoY,
      class: 'chart-who-line',
      'stroke-dasharray': '5 4',
    }),
  );
  const lbl = svgEl('text', {
    x: String(PAD + 4),
    y: String(Number(whoY) - 4),
    class: 'chart-label',
  });
  lbl.textContent = 'WHO 15';
  svg.append(lbl);
}

function renderChart(
  svgWrap: HTMLElement,
  summary: HTMLElement,
  hours: HourPoint[],
  windows?: Windows,
): void {
  svgWrap.textContent = '';
  const values = hours.map((h) => h.pm25);
  const minVal = Math.min(...values);
  const maxVal = Math.max(20, ...values);
  setText(
    summary,
    `Next 24 hours PM2.5 ranges from ${minVal.toFixed(0)} to ${maxVal.toFixed(0)} µg/m³ (WHO 24-h guideline: 15 µg/m³).`,
  );

  const svg = svgEl('svg', {
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-labelledby': 'chart-summary',
    class: 'forecast-svg',
  });
  const xOf = (i: number) => PAD + (i / Math.max(1, hours.length - 1)) * (W - 2 * PAD);
  const yOf = (v: number) => H - PAD - (v / maxVal) * (H - 2 * PAD);

  shadeWindow(svg, hours, windows?.cleanest, 'chart-win-clean', 'Cleanest');
  shadeWindow(svg, hours, windows?.worst, 'chart-win-worst', 'Worst');
  drawWhoLine(svg, maxVal, yOf);

  const pts = hours.map((h, i) => `${xOf(i).toFixed(1)},${yOf(h.pm25).toFixed(1)}`).join(' ');
  svg.append(
    svgEl('polyline', { fill: 'none', points: pts, class: 'chart-line', 'stroke-width': '2.5' }),
  );
  appendAxisLabel(svg, PAD, fmtHour(hours[0]?.time ?? ''));
  appendAxisLabel(svg, W - PAD - 36, fmtHour(hours[hours.length - 1]?.time ?? ''));
  svgWrap.append(svg);
}

function appendAxisLabel(svg: SVGElement, x: number, text: string): void {
  const lbl = svgEl('text', { x: String(x), y: String(H - 8), class: 'chart-label' });
  lbl.textContent = text;
  svg.append(lbl);
}

function shadeWindow(
  svg: SVGElement,
  hours: HourPoint[],
  win: Windows['cleanest'],
  cls: string,
  label: string,
): void {
  if (!win) return;
  const i0 = hours.findIndex((h) => h.time === win.start);
  const i1 = hours.findIndex((h) => h.time === win.end);
  if (i0 < 0 || i1 <= i0) return;
  const x0 = PAD + (i0 / Math.max(1, hours.length - 1)) * (W - 2 * PAD);
  const x1 = PAD + (i1 / Math.max(1, hours.length - 1)) * (W - 2 * PAD);
  svg.append(
    svgEl('rect', {
      x: x0.toFixed(1),
      y: String(PAD),
      width: Math.max(8, x1 - x0).toFixed(1),
      height: String(H - 2 * PAD),
      class: cls,
    }),
  );
  const t = svgEl('text', { x: (x0 + 2).toFixed(1), y: String(PAD + 12), class: 'chart-label' });
  t.textContent = label;
  svg.append(t);
}

function renderTable(wrap: HTMLElement, hours: HourPoint[]): void {
  wrap.textContent = '';
  const table = createElement('table', { class: 'hourly-table' });
  table.append(createElement('caption', {}, 'Hourly PM2.5 and PM10 forecast'));
  const thead = createElement('thead');
  const hrow = createElement('tr');
  hrow.append(
    createElement('th', { scope: 'col' }, 'Time'),
    createElement('th', { scope: 'col' }, 'PM2.5 (µg/m³)'),
    createElement('th', { scope: 'col' }, 'PM10 (µg/m³)'),
  );
  thead.append(hrow);
  const tbody = createElement('tbody');
  for (const h of hours) {
    const tr = createElement('tr');
    tr.append(
      createElement('td', {}, fmtHour(h.time)),
      createElement('td', {}, h.pm25.toFixed(1)),
      createElement('td', {}, h.pm10 !== undefined ? h.pm10.toFixed(1) : '—'),
    );
    tbody.append(tr);
  }
  table.append(thead, tbody);
  wrap.append(table);
}

function fmtHour(iso: string): string {
  const m = /T(\d{2}:\d{2})/.exec(iso);
  return m?.[1] ?? iso;
}
