/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import axe from 'axe-core';

const htmlPath = resolve('public/index.html');

beforeAll(() => {
  const html = readFileSync(htmlPath, 'utf8');
  document.open();
  document.write(html);
  document.close();
});

describe('Accessibility: axe-core', () => {
  it('has 0 axe violations on the main page', async () => {
    const results = await axe.run(document as unknown as axe.ElementContext);
    const violations = results.violations;

    if (violations.length > 0) {
      const msgs = violations
        .map((v) => `${v.id}: ${v.description} (${v.nodes.length} nodes)`)
        .join('\n');
      throw new Error(`axe found ${violations.length} violation(s):\n${msgs}`);
    }

    expect(violations.length).toBe(0);
  });
});

describe('Accessibility: skip link', () => {
  it('skip link exists and targets #main', () => {
    const link = document.querySelector('.skip-link') as HTMLAnchorElement | null;
    expect(link).toBeTruthy();
    expect(link?.getAttribute('href')).toBe('#main');
  });
});

describe('Accessibility: semantic structure', () => {
  it('has a single h1', () => {
    const h1s = document.querySelectorAll('h1');
    expect(h1s.length).toBe(1);
  });

  it('html element has lang attribute', () => {
    expect(document.documentElement.getAttribute('lang')).toBeTruthy();
  });

  it('main element has id="main"', () => {
    const main = document.getElementById('main');
    expect(main).toBeTruthy();
    expect(main?.tagName.toLowerCase()).toBe('main');
  });

  it('status-live region exists with correct aria attrs', () => {
    const live = document.getElementById('status-live');
    expect(live).toBeTruthy();
    expect(live?.getAttribute('role')).toBe('status');
    expect(live?.getAttribute('aria-live')).toBe('polite');
  });

  it('footer has Open-Meteo attribution', () => {
    const footer = document.querySelector('footer');
    expect(footer?.textContent).toContain('Open-Meteo');
  });

  it('no inline event handlers on elements', () => {
    const html = document.documentElement.outerHTML;
    expect(html).not.toMatch(/\bon\w+\s*=/);
  });

  it('no inline scripts with dynamic code', () => {
    const inlineScripts = Array.from(document.querySelectorAll('script'))
      .filter((s) => !s.src && !s.type.includes('module') && Boolean(s.textContent?.trim()));
    expect(inlineScripts.length).toBe(0);
  });
});
