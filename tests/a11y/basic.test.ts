/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import axe from 'axe-core';
import { createStore } from '../../src/client/state.js';
import { mountPlan } from '../../src/client/components/plan.js';
import { buildFallbackPlan } from '../../src/server/services/fallbackPlan.js';
import { DELHI_MODERATE } from '../fixtures/airSnapshots.js';
import { PROFILE_SOLO_COMMUTER } from '../fixtures/profiles.js';

const htmlPath = resolve('public/index.html');
const cssPath = resolve('public/styles.css');

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relLuminance([r, g, b]: [number, number, number]): number {
  const chan = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
}

function contrastRatio(hex1: string, hex2: string): number {
  const l1 = relLuminance(hexToRgb(hex1));
  const l2 = relLuminance(hexToRgb(hex2));
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

beforeAll(() => {
  const html = readFileSync(htmlPath, 'utf8');
  document.open();
  document.write(html);
  document.close();
});

describe('Accessibility: axe-core', () => {
  it('has 0 axe violations on the main page', async () => {
    const results = await axe.run(document as unknown as axe.ElementContext);
    expect(results.violations).toEqual([]);
  });
});

describe('Accessibility: semantic structure & safety', () => {
  it('has skip link, single h1, lang, main#main, polite live region, attribution, and no inline handlers/scripts', () => {
    const link = document.querySelector('.skip-link') as HTMLAnchorElement | null;
    expect(link?.getAttribute('href')).toBe('#main');
    expect(document.querySelectorAll('h1').length).toBe(1);
    expect(document.documentElement.getAttribute('lang')).toBe('en');
    expect(document.getElementById('main')?.tagName.toLowerCase()).toBe('main');
    const live = document.getElementById('status-live');
    expect(live?.getAttribute('role')).toBe('status');
    expect(live?.getAttribute('aria-live')).toBe('polite');
    expect(document.querySelector('footer')?.textContent).toContain('Open-Meteo');
    expect(document.documentElement.outerHTML).not.toMatch(/\bon\w+\s*=/);
  });

  it('renders XSS payloads in plan text literally as textContent (never creates DOM nodes)', () => {
    const container = document.createElement('div');
    const store = createStore();
    mountPlan(container, store);
    const plan = buildFallbackPlan({
      snapshot: DELHI_MODERATE,
      profile: PROFILE_SOLO_COMMUTER,
      audience: 'family',
      language: 'en',
      standard: 'IN_NAQI',
      now: new Date('2026-11-30T08:00:00Z'),
    });
    plan.headline = '<img src=x onerror=alert(1)><script>window.pwned=1</script>';
    store.dispatch({ type: 'SetPlan', payload: plan });

    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>');
  });
});

describe('Accessibility: WCAG 2.2 AA contrast & reduced-motion CSS', () => {
  const css = readFileSync(cssPath, 'utf8');

  it('honours prefers-reduced-motion: reduce and forced-colors: active', () => {
    expect(css).toContain('prefers-reduced-motion: reduce');
    expect(css).toContain('forced-colors: active');
    expect(css).toContain('@media print');
  });

  it('severity colours meet >= 4.5:1 contrast against background and surface in light and dark modes', () => {
    const lightSevs = ['#146c2e', '#4a5d00', '#8a4b00', '#b5241b', '#6c1ca6', '#7a1010'];
    for (const c of lightSevs) {
      expect(css).toContain(c);
      expect(contrastRatio(c, '#ffffff')).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c, '#f8f9fa')).toBeGreaterThanOrEqual(4.5);
    }

    const darkSevs = ['#5ad27a', '#b9df4b', '#ffb833', '#ff7468', '#cf8bff', '#ff8585'];
    for (const c of darkSevs) {
      expect(css).toContain(c);
      expect(contrastRatio(c, '#121212')).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c, '#1e1e1e')).toBeGreaterThanOrEqual(4.5);
    }
  });
});
