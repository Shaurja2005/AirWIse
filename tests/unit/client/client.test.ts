/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createStore } from '../../../src/client/state.js';
import { loadProfile, saveProfile, clearStorage } from '../../../src/client/storage.js';
import { createElement, qs, qsAll, setText, show, hide, setAttr } from '../../../src/client/dom.js';
import {
  geocode,
  getAir,
  getPlan,
  sendChat,
  computeCommute,
  computeExposure,
} from '../../../src/client/api.js';
import { mountLocationPicker } from '../../../src/client/components/locationPicker.js';
import { mountProfileForm } from '../../../src/client/components/profileForm.js';
import { mountAirCard } from '../../../src/client/components/airCard.js';
import { mountChart } from '../../../src/client/components/chart.js';
import { mountPlan } from '../../../src/client/components/plan.js';
import { mountSimulator } from '../../../src/client/components/simulator.js';
import { mountCommuteCalculator } from '../../../src/client/components/commute.js';
import { mountChat } from '../../../src/client/components/chat.js';
import {
  mountCommunityChecklist,
  mountMythsCard,
} from '../../../src/client/components/community.js';
import { mountSources } from '../../../src/client/components/sources.js';
import { buildFallbackPlan } from '../../../src/server/services/fallbackPlan.js';
import { DELHI_MODERATE } from '../../fixtures/airSnapshots.js';
import { PROFILE_SOLO_COMMUTER } from '../../fixtures/profiles.js';
import { AirQualityService } from '../../../src/server/services/airQualityService.js';

const originalFetch = globalThis.fetch;

beforeEach(() => {
  document.body.textContent = '';
  localStorage.clear();
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe('client state, storage & dom helpers', () => {
  it('store dispatches all actions and notifies subscribers', () => {
    const store = createStore();
    const seen: number[] = [];
    const unsub = store.subscribe(() => seen.push(1));
    store.dispatch({ type: 'SetLang', payload: 'hi' });
    store.dispatch({ type: 'SetAudience', payload: 'community' });
    store.dispatch({ type: 'SetStandard', payload: 'IN_NAQI' });
    store.dispatch({ type: 'SetManualReading', payload: { pm25: 120 } });
    store.dispatch({ type: 'SetCommunity', payload: { type: 'school', size: '300+' } });
    store.dispatch({ type: 'SetLoading', payload: true });
    store.dispatch({ type: 'SetError', payload: 'oops' });
    expect(store.getState().lang).toBe('hi');
    expect(store.getState().loading).toBe(false);
    store.dispatch({ type: 'Reset' });
    expect(store.getState().lang).toBe('en');
    unsub();
    expect(seen.length).toBe(8);
  });

  it('storage saves, loads and clears profile', () => {
    expect(loadProfile()).toBeNull();
    saveProfile(PROFILE_SOLO_COMMUTER);
    expect(loadProfile()?.commuteMode).toBe('car');
    clearStorage();
    expect(loadProfile()).toBeNull();
  });

  it('dom helpers safely manipulate elements without innerHTML', () => {
    const box = createElement('div', { id: 'box' }, 'hello');
    document.body.append(box);
    setText(box, '<script>alert(1)</script>');
    expect(box.textContent).toBe('<script>alert(1)</script>');
    expect(box.querySelector('script')).toBeNull();
    setAttr(box, 'data-x', '1');
    hide(box);
    expect(box.hasAttribute('hidden')).toBe(true);
    show(box);
    expect(box.hasAttribute('hidden')).toBe(false);
    expect(qs('#box')).toBe(box);
    expect(qsAll('#box')).toHaveLength(1);
  });
});

describe('client api wrappers', () => {
  it('calls all endpoints and throws friendly errors on !ok', async () => {
    const sig = new AbortController().signal;
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ results: [] }), { status: 200 }),
      ) as typeof fetch;
    expect(await geocode('Delhi', sig)).toEqual([]);

    globalThis.fetch = vi
      .fn()
      .mockImplementation(
        async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
      ) as typeof fetch;
    await getAir(28.6, 77.2, sig, 'IN_NAQI');
    await getPlan(
      {
        location: { lat: 28.6, lon: 77.2, label: 'Delhi' },
        profile: PROFILE_SOLO_COMMUTER,
        audience: 'family',
        language: 'en',
      },
      sig,
    );
    await sendChat(
      {
        location: { lat: 28.6, lon: 77.2, label: 'Delhi' },
        profile: PROFILE_SOLO_COMMUTER,
        language: 'en',
        turns: [{ role: 'user', text: 'hi' }],
      },
      sig,
    );
    await computeCommute({ distanceKmOneWay: 10, daysPerWeek: 5, from: 'car', to: 'metro' }, sig);
    await computeExposure(
      { profile: PROFILE_SOLO_COMMUTER, pm25: 100, severity: 3, effects: ['purifier'] },
      sig,
    );

    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(new Response('err', { status: 500 })) as typeof fetch;
    await expect(geocode('Delhi', sig)).rejects.toThrow();
    await expect(getAir(28.6, 77.2, sig)).rejects.toThrow();
  });
});

describe('client UI components', () => {
  it('mounts and updates airCard, chart + table toggle, plan, simulator, commute, community, myths, sources, chat', async () => {
    const store = createStore();
    const airDiv = createElement('div');
    const planDiv = createElement('div');
    const simDiv = createElement('div');
    const commDiv = createElement('div');
    const communityDiv = createElement('div');
    const mythsDiv = createElement('div');
    const sourcesDiv = createElement('div');
    const chatDiv = createElement('section', { id: 'chat-section' });
    chatDiv.append(
      createElement('div', { id: 'chat-output' }),
      (() => {
        const f = createElement('form', { id: 'chat-form' });
        f.append(
          createElement('textarea', { id: 'chat-input' }),
          createElement('button', { type: 'submit' }, 'Send'),
        );
        return f;
      })(),
    );
    const locDiv = createElement('div');
    const profDiv = createElement('div');
    document.body.append(
      locDiv,
      profDiv,
      airDiv,
      planDiv,
      simDiv,
      commDiv,
      communityDiv,
      mythsDiv,
      sourcesDiv,
      chatDiv,
    );

    mountLocationPicker(locDiv, store);
    mountProfileForm(profDiv, store);
    mountAirCard(airDiv, store);
    mountChart(airDiv, store);
    mountPlan(planDiv, store);
    mountSimulator(simDiv, store);
    mountCommuteCalculator(commDiv, store);
    mountChat(chatDiv, store);
    mountCommunityChecklist(communityDiv, store);
    mountMythsCard(mythsDiv);
    mountSources(sourcesDiv);

    const airRes = AirQualityService.toAirResponse(DELHI_MODERATE, 'IN');
    const planRes = buildFallbackPlan({
      snapshot: DELHI_MODERATE,
      profile: PROFILE_SOLO_COMMUTER,
      audience: 'community',
      language: 'en',
      standard: 'IN_NAQI',
      now: new Date('2026-11-30T08:00:00Z'),
    });

    store.dispatch({
      type: 'SetLocation',
      payload: {
        id: 1,
        name: 'Delhi',
        country: 'India',
        countryCode: 'IN',
        lat: 28.6,
        lon: 77.2,
        timezone: 'Asia/Kolkata',
      },
    });
    store.dispatch({ type: 'SetAudience', payload: 'community' });
    store.dispatch({ type: 'SetAir', payload: airRes });
    store.dispatch({ type: 'SetPlan', payload: planRes });

    expect(airDiv.textContent).toContain('PM2.5:');
    expect(planDiv.textContent).toContain('Morning routine');
    expect(communityDiv.textContent).toContain('Community Air-Quality Checklist');
    expect(mythsDiv.textContent).toContain('houseplants');
    expect(sourcesDiv.textContent).toContain('WHO AQG 2021');

    // Toggle chart data table
    const toggleBtn = qs<HTMLButtonElement>('.chart-table-toggle', airDiv);
    expect(toggleBtn?.getAttribute('aria-expanded')).toBe('false');
    toggleBtn?.click();
    expect(toggleBtn?.getAttribute('aria-expanded')).toBe('true');

    // Submit commute calculator
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          perWeekKg: { low: 5, high: 15 },
          seasonKg: { low: 60, high: 180 },
          litresPetrolEquivalent: { low: 2.1, high: 6.3 },
          assumptions: [],
        }),
        { status: 200 },
      ),
    ) as typeof fetch;
    qs<HTMLFormElement>('#commute-calc-form', commDiv)?.dispatchEvent(
      new Event('submit', { cancelable: true }),
    );
    await new Promise((r) => setTimeout(r, 10));
    expect(commDiv.textContent).toContain('Saves 5.0–15.0 kg');
  });
});
