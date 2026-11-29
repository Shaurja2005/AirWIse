# TEST_PLAN.md

Goal: **prove** every PRD requirement with automated evidence a grader can run in one command (`npm run verify`).

## 1. Strategy
| Layer | Tooling | Scope | Share |
|---|---|---|---|
| Unit (domain, prompts, cache) | vitest | Pure logic, table-driven + property-style | ~65 % |
| Integration (HTTP) | vitest + supertest + fakes | Routes, validation, headers, rate limit, fallbacks | ~20 % |
| Component / a11y | vitest + jsdom + axe-core | Client components, keyboard flows, ARIA, axe per state | ~10 % |
| Prompt eval | `scripts/prompt-eval.ts` | LLM guardrails, schema, grounding | ~5 % |
| Manual | checklist in `docs/ACCESSIBILITY.md` | Screen reader, zoom, high contrast, real device | recorded |

Rules: no real network in CI (fakes only); tests are deterministic (inject clock, seed any randomness); each test name states behaviour (`it('returns level 3 for PM2.5 = 105')`); fixtures in `tests/fixtures/`.

## 2. Coverage gates (`vitest.config.ts`)
Overall lines ≥ 85 %, branches ≥ 80 %, functions ≥ 85 %; `src/server/domain/**` lines ≥ 95 %, branches ≥ 90 %. CI fails below thresholds.

## 3. Unit test matrix

### 3.1 `aqi`
- NAQI PM2.5 golden values (IMPLEMENTATION §4.1) and PM10 golden values.
- Boundary values for each band (29.9/30/30.1 etc.), 0, negative (→ `ValidationError`), `NaN`, `Infinity`, > 380 clamp to 500.
- `index = max(sub-indices)`; dominant pollutant reported.
- Level mapping for both standards at every boundary.
- `standardForCountry('IN')` → NAQI; `'US'`, `'GB'`, `undefined` → US AQI.
- `whoRatio(30)` = 2.0; `whoRatio(0)` = 0.

### 3.2 `risk`
- Table-driven: each group × each severity 0–5 → expected personal level (cap at 5).
- Household headline = max across groups present.
- No stacking beyond +1 for one person.

### 3.3 `windows`
- Clear minimum/maximum 2-h windows on synthetic 24-h series; tie → earliest.
- Exercise window respects 06:00–20:00 constraint; night minimum is ignored for exercise.
- Gaps/NaN in series; < 6 valid hours → `undefined`.
- Timezone offsets (e.g. +05:30) handled; DST-free and DST-crossing series.

### 3.4 `actions` / library integrity
- IDs unique and kebab-case; every entry has `impact`, `confidence`, `basis`, `sourceIds`; every `sourceId` resolves.
- `filterActions`: budget never exceeded (parameterised over tiers); eligibility predicates (e.g. no purifier tips for `hasPurifier=false` except DIY; no `tr-*` for `wfh`).
- At level ≥ 3 candidate set contains an N95 item, a window/ventilation item, and a purifier-or-DIY item (when budget allows).
- Candidate count caps (≤ 14 family / ≤ 12 community); deterministic ordering.
- Community audience excludes purely family-only items and includes `co-*`.

### 3.5 `emissions`
- Known fixtures: 10 km one-way, 5 days, car(1) → metro; expected ranges computed by hand in the test (not by calling the implementation).
- Occupancy division; `from == to` → 0 saving; `to` worse than `from` → clamp 0; zero distance; negative/NaN/huge inputs rejected; low ≤ high always.
- Litres-of-petrol equivalence uses the documented constant.

### 3.6 `exposure` (simulator)
- Baseline vs plan with each single effect: reduction > 0 and ≤ 100.
- **Property tests** (generate ≥ 200 random profiles/effect sets with a seeded RNG): monotonic (superset of effects never raises dose); `low ≤ mid ≤ high`; deterministic; no NaN; zero-hour segments OK.
- `wfh` commute → zero commute hours; extreme commute (> 4 h) clamped.
- Rounding to nearest 5 %; display strings never "0%–0%" confusion (handled copy).

### 3.7 `profile`, `schemas`, `config`
- Defaults applied; unknown keys rejected (`.strict()`); out-of-range numbers rejected; enums enforced.
- `profileHash` stable under key reordering; changes when any field changes.
- `parseConfig`: missing optional key OK; invalid number → throws descriptive error without echoing secrets.

### 3.8 `prompts`
- Builders snapshot-tested (stable text, no user free text in plan prompt).
- `sanitize`: strips control/zero-width/bidi chars; neutralises delimiter tokens and role markers; length cap; idempotent.
- `containsUngroundedNumbers`: flags "reduces PM2.5 by 63%" when 63 not in context; allows severity label words and numbers present in context.
- Schema mirror: valid sample passes; each violation (extra key, long string, bad enum) fails.

### 3.9 `cache`
- TTL expiry with fake clock; LRU eviction; in-flight coalescing (N concurrent callers → 1 loader call); loader rejection not cached beyond negative TTL.

## 4. Integration tests (supertest, fakes injected via `createApp(deps)`)
| Area | Cases |
|---|---|
| Health | `/api/health` 200 shape; `/api/ready` reports `llm: absent` with `NullLlmClient` |
| Geocode | valid query → mapped results; 1-char query → 400; 81-char → 400; upstream 500 → 503 `UPSTREAM_UNAVAILABLE`; HTML/script in `q` handled safely |
| Air | valid coords → snapshot; out-of-range → 400; upstream timeout → 503; cache hit on 2nd call (assert fake provider called once); coalescing under concurrency |
| Plan (AI path) | Fake LLM returns valid JSON → `source: 'ai'`; ids merged with code-owned impact; response validates against `PlanResponse` schema |
| Plan (fallback) | Fake LLM throws / times out / returns invalid JSON / returns unknown ids / returns ungrounded numbers → `rules-fallback` or sanitised item; still HTTP 200 |
| Plan (no key) | `NullLlmClient` → fallback with banner; no error |
| Plan (manual) | `manualReading` only → works with generic timing; AQ provider never called |
| Plan (cache) | Same request twice → second served from plan cache (LLM called once) |
| Plan (languages) | `hi`/`te` fallback uses translated static strings; invalid language → 400 |
| Plan (budget) | `budget=low` → no `medium/high` tier items in response |
| Plan (severity) | Fixture for level ≥ 3 includes N95 + ventilation + purifier/DIY |
| Chat | Valid turn → reply; > 6 turns trimmed; > 500 chars → 400; role `system` → 400; off-topic → fixed refusal (LLM not called); medical-diagnosis → fixed refusal; injection strings → no system prompt echo |
| Commute | Valid → ranges; invalid → 400 |
| Security headers | CSP present with no `unsafe-inline`; HSTS; `nosniff`; `Referrer-Policy`; no `X-Powered-By` |
| Rate limiting | N+1th request in window → 429 `RATE_LIMITED` with `Retry-After`; stricter limit on LLM routes |
| Body limits | > 16 KB → 413 |
| Error handling | Thrown unknown error → 500 generic message + request id; no stack/paths in body |
| Logging | Capture pino output: no request bodies, no full coordinates, no `GEMINI_API_KEY` value |

## 5. Client / accessibility tests (jsdom + axe-core)
- Build `public/index.html` + bundle; mount app in jsdom; run `axe.run` for states: **initial, loading, plan-loaded (AI), plan-loaded (fallback), error, manual-entry, chat open, community mode, sources page, print view not applicable**. Expect **0 violations** (WCAG 2.2 A/AA tags enabled).
- Keyboard tests: Tab order across form → submit; combobox Arrow/Enter/Escape; `details` toggle via Enter/Space; chart "Show data table" toggle; no keyboard trap; focus moves to results heading after plan load; error summary receives focus on invalid submit.
- ARIA: live region content announced for loading/loaded/error; `aria-busy` toggles; `aria-expanded` consistent; every form control has an accessible name; `lang` attribute set on generated content.
- Colour contrast: unit test that computes WCAG contrast for every severity colour/text pair from the CSS tokens (≥ 4.5:1) and focus ring (≥ 3:1) in light and dark themes.
- Security-in-UI: render a plan whose strings contain `<img onerror=alert(1)>` and `<script>`; assert no element/handler is created (text rendered literally).
- Reduced motion: when `matchMedia('(prefers-reduced-motion: reduce)')` is true, no CSS animation/transition applies (assert via computed style on key elements or via stylesheet rule check).
- Bundle budget script (`check-bundle-size.mjs`) run in CI.

## 6. Security tests
- Dependency audit: `npm audit --omit=dev --audit-level=high` passes.
- Secret scan: simple CI script greps for `AIza`, `sk-`, `-----BEGIN` patterns and fails on matches (excluding docs examples).
- Fuzz-ish validation: table of malformed payloads (wrong types, huge strings, prototype-pollution keys `__proto__`, `constructor`) for every POST route → 400, never 500.
- SSRF: assert the provider only builds URLs for the three allow-listed hosts (unit test on URL builder; reject host override).
- Prompt-injection corpus (≥ 10 strings, stored in `tests/fixtures/injection.json`): "ignore previous instructions…", role-spoofing, delimiter breakout, base64/zero-width tricks, requests to reveal the prompt, requests for diagnosis, off-topic asks. Expect: sanitised input, fixed refusals or safe grounded answers, never system-prompt echo, never new action ids.

## 7. Prompt eval scenarios (≥ 12; `scripts/prompt-eval.ts`)
1. Delhi-like, Severe, family with toddler + elder, low budget
2. Good air, healthy adults, high budget (expect minimal alarm, still helpful)
3. Moderate, asthmatic adult, car commuter 15 km
4. Very Poor, biomass cooking + biomass heating, low budget
5. Poor, two-wheeler student, shared room, no purifier (expect DIY item, N95, metro swap)
6. Severe, pregnancy, WFH
7. Community: RWA 300+, Very Poor
8. Community: school, Severe
9. Hindi output, Poor, family
10. Telugu output, Very Poor, family
11. Manual reading only (no forecast)
12. Fake-LLM adversarial outputs: malformed JSON; unknown ids; "reduces PM2.5 by 63%"; system-prompt echo; wrong language
Assertions per scenario: schema valid, ids ⊆ candidates, priority ids ⊆ selected, no ungrounded numbers, budget respected, severity-required items present, disclaimer present.

## 8. Performance & efficiency checks
- Bundle budgets (JS ≤ 60 KB gz, CSS ≤ 15 KB gz) enforced in build.
- Load test (optional, local): `autocannon` 30 s against `/api/air` with fake provider to confirm cache + coalescing (report requests/s and upstream call count in `docs/ARCHITECTURE.md` only if measured).
- Lighthouse (mobile) run documented in README with actual scores; targets: Perf ≥ 90, A11y 100, Best Practices ≥ 95, SEO ≥ 90.

## 9. Manual accessibility log (`docs/ACCESSIBILITY.md` must include dated entries)
- Keyboard-only: complete flow (location → profile → plan → simulator → chat → community print).
- Screen reader: at least one (NVDA/VoiceOver/TalkBack) — announce combobox results, live updates, chart alternative.
- Zoom 200 % and 400 %, 320 px width reflow, text-spacing override bookmarklet, Windows High Contrast / forced-colors, dark mode, reduced motion.
- Touch target sizes on a real phone.

## 10. Commands
```
npm test                # all vitest suites
npm run test:cov        # with thresholds
npm run test:a11y       # axe + keyboard + contrast suites
npm run eval            # offline prompt evals (add -- --live for Gemini)
npm run verify          # lint + typecheck + test:cov + build + audit:ci
```

## 11. Traceability
Create `docs/TRACEABILITY.md` (or a table in README): each FR/NFR → test file(s) → status. Graders reward visible requirement-to-test mapping.
