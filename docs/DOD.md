# DOD.md — Definition of Done

**How to use:** tick `[x]` only with evidence (command output, test name, or file path) written after the item or logged in `docs/PROGRESS.md`. An unticked P0 item means the project is **not done**.
Legend: **[P0]** must ship · **[P1]** should ship · **[P2]** stretch.

## A. Global gates (apply to every phase and the final release)
- [x] A1 [P0] `npm run verify` passes locally from a clean clone (`npm ci` first). *Evidence: `docs/PROGRESS.md` & `docs/FINAL_AUDIT.md`.*
- [ ] A2 [P0] CI is green on the default branch (lint, typecheck, test:cov, build, audit, docker build). *Pending push.*
- [x] A3 [P0] No secrets in repo or git history; `.env.example` present; `.env` git-ignored. *Evidence: `tests/unit/security/hygiene.test.ts`.*
- [x] A4 [P0] No `TODO`/`FIXME`/`console.log`/commented-out code left (grep check script). *Evidence: `tests/unit/security/hygiene.test.ts`.*
- [x] A5 [P0] Every assumption/conflict recorded in `docs/ASSUMPTIONS.md`; every phase logged in `docs/PROGRESS.md`.
- [x] A6 [P0] Repo is lean (no `node_modules`, build output, large binaries); `git count-objects -vH` size noted in PROGRESS.md (`395.14 KiB`).

## B. Code Quality
- [x] B1 [P0] TypeScript `strict` + `noUncheckedIndexedAccess`; zero `any`, zero `!`, zero `@ts-ignore`. *Evidence: `npm run typecheck`, `hygiene.test.ts`.*
- [x] B2 [P0] ESLint + Prettier clean with zero warnings (`--max-warnings 0`).
- [x] B3 [P0] Layering respected: `domain/` imports nothing from `routes/`, `services/`, `adapters/`, `process.env`, or `Date.now()` (`eslint.config.js`).
- [x] B4 [P0] External systems behind interfaces with fakes (`AirQualityProvider`, `LlmClient`, `Clock`, `MemoryCache`).
- [x] B5 [P0] Functions ≤ 40 lines, files ≤ 300 lines, complexity ≤ 10 (`eslint.config.js`).
- [x] B6 [P0] Named constants with units and source ids (`src/shared/constants.ts`).
- [x] B7 [P0] Single error-handling path with typed errors (`src/server/middleware/errorHandler.ts`).
- [x] B8 [P0] JSDoc on exported functions; `README.md`, `docs/ARCHITECTURE.md`, `docs/adr/0001..0003.md`.
- [x] B9 [P1] Conventional Commits history, small coherent commits.
- [x] B10 [P1] Zero circular dependencies (`tests/unit/security/hygiene.test.ts` import-graph DFS check passes across `src/`).

## C. Security
- [ ] C1 [P0] All route inputs validated with strict zod schemas; unknown keys rejected; malformed-payload table test returns 400 (never 500).
- [ ] C2 [P0] `helmet` with CSP (no `unsafe-inline`/`unsafe-eval`), HSTS, nosniff, Referrer-Policy, Permissions-Policy — verified by an integration test.
- [ ] C3 [P0] Rate limiting on all `/api` routes; stricter on LLM routes — verified by test.
- [ ] C4 [P0] No `innerHTML`/`eval`/`new Function`/inline handlers anywhere (grep check in CI); XSS-in-plan-text test passes.
- [ ] C5 [P0] LLM output treated as untrusted: JSON parse → zod → id allow-list → ungrounded-number guard; tests for each failure mode.
- [ ] C6 [P0] Prompt-injection corpus (≥ 10) passes: no system-prompt echo, no new actions, safe refusals.
- [ ] C7 [P0] Secrets only via env/Secret Manager; startup config validation; logs verified free of bodies/keys/precise coordinates.
- [ ] C8 [P0] Outbound requests restricted to allow-listed hosts with timeouts; no user-controlled URLs.
- [ ] C9 [P0] `npm audit --omit=dev --audit-level=high` clean; Dependabot config present; lockfile committed.
- [ ] C10 [P0] Docker image: multi-stage, non-root, healthcheck; `docs/SECURITY.md` with threat table + OWASP LLM Top-10 mapping.
- [ ] C11 [P1] Body size limit (413 test), `Retry-After` on 429, request-id propagation.

## D. Efficiency
- [ ] D1 [P0] Air data cached per ~1 km cell with TTL; in-flight coalescing proven by test (N concurrent → 1 upstream call).
- [ ] D2 [P0] Plan cache works (second identical request does not call the LLM) — test.
- [ ] D3 [P0] Client bundle JS ≤ 60 KB gzip, CSS ≤ 15 KB gzip — enforced by build script; actual sizes in README.
- [ ] D4 [P0] LLM calls: capped output tokens, compact prompt, Flash-class model, timeout + single retry; deterministic fallback when it fails.
- [ ] D5 [P0] Compression, ETag, immutable caching for hashed assets, `no-cache` for HTML.
- [ ] D6 [P0] Debounced geocoding with request cancellation; no polling; lazy-loaded chat.
- [ ] D7 [P1] Lighthouse mobile: Performance ≥ 90 (scores recorded with date).
- [ ] D8 [P1] Cloud Run configured with right-sized resources (256 Mi, concurrency 80, min instances 0).

## E. Testing
- [ ] E1 [P0] Coverage thresholds met: overall ≥ 85 % lines / 80 % branches; `domain/` ≥ 95 % lines / 90 % branches.
- [ ] E2 [P0] NAQI golden-value tests (all values in IMPLEMENTATION §4.1) pass.
- [ ] E3 [P0] Library-integrity tests (unique ids, impact+confidence+basis+sources present, sources resolve).
- [ ] E4 [P0] Exposure simulator property tests (monotonic, ordered ranges, bounds) with ≥ 200 seeded cases.
- [ ] E5 [P0] Integration suite covers every route incl. failure/fallback paths (matrix in TEST_PLAN §4).
- [ ] E6 [P0] No real network in tests; deterministic; no flaky retries.
- [ ] E7 [P0] `npm run eval` runs ≥ 12 scenarios offline and asserts guardrails; `docs/EVAL_RESULTS.md` contains measured output.
- [ ] E8 [P0] Requirement → test traceability table exists and has no gaps for P0 items.
- [ ] E9 [P1] Optional live eval (`--live`) results recorded when a key was available.

## F. Accessibility (WCAG 2.2 AA)
- [ ] F1 [P0] axe-core: **0 violations** across all listed UI states (TEST_PLAN §5).
- [ ] F2 [P0] Fully keyboard operable, logical focus order, visible focus (≥ 3:1), no traps; combobox follows ARIA 1.2 pattern.
- [ ] F3 [P0] Landmarks, single `h1`, ordered headings, skip link, `lang` on page and generated content.
- [ ] F4 [P0] Every control has a visible label + programmatic name; errors linked via `aria-describedby`; error summary receives focus.
- [ ] F5 [P0] Severity conveyed by text + icon + colour; contrast unit tests pass (≥ 4.5:1 text, ≥ 3:1 UI) in light and dark.
- [ ] F6 [P0] Chart has text summary and a toggleable data table; simulator results have numeric text equivalents.
- [ ] F7 [P0] Async updates announced via polite live region; `aria-busy` during loading.
- [ ] F8 [P0] Reflow at 320 px / 400 % zoom; honours `prefers-reduced-motion`, `prefers-color-scheme`, `forced-colors`.
- [ ] F9 [P0] Touch targets ≥ 24×24 px (aim 44); no time limits; no flashing/auto-play.
- [ ] F10 [P0] `docs/ACCESSIBILITY.md` includes conformance statement + dated manual test log (keyboard, one screen reader, zoom, high-contrast).
- [ ] F11 [P1] Lighthouse Accessibility = 100 (recorded).
- [ ] F12 [P1] Plain-language copy check (≈ grade 8) on key strings; abbreviations expanded on first use.

## G. Problem-Statement Alignment
- [ ] G1 [P0] Every row of the PRD alignment matrix is demonstrably implemented (link each to a screen/test in README).
- [ ] G2 [P0] Location-aware: geocode search + device location; local-time windows; AQI standard by country.
- [ ] G3 [P0] Lifestyle-aware: all FR-3 fields change the output (test proves at least one differing item per field).
- [ ] G4 [P0] Plan contains routine (morning/daytime/evening), indoor hacks, sustainable alternatives, family notes.
- [ ] G5 [P0] Every plan item shows an impact chip (what/how much/confidence/basis); qualitative items labelled as such.
- [ ] G6 [P0] Exposure simulator (before/after) and commute emissions calculator work with documented assumptions.
- [ ] G7 [P0] Sensitive-group handling (children, 65+, pregnancy, respiratory/cardiac) visible in risk and notes.
- [ ] G8 [P0] Winter-smog specifics present: heating/burning actions, window-timing, mask guidance, cleanest/worst windows.
- [ ] G9 [P0] Graceful degradation demonstrated: no key, LLM failure, AQ API failure (manual entry).
- [ ] G10 [P1] Community Mode with printable checklist; chat; en/hi/te output; myth-busting card.
- [ ] G11 [P0] Safety: disclaimer, red-flag symptom guidance, cautious child-mask guidance, no medical diagnosis.
- [ ] G12 [P0] Sources page with factors, ranges, confidence, citations, limitations, Open-Meteo attribution.

## H. Submission readiness
- [ ] H1 [P0] Public GitHub repo with README (live URL at top, screenshots/GIF, architecture diagram, run/test/deploy instructions, limitations, security and accessibility sections, "How this was built — prompt structure & tools").
- [ ] H2 [P0] Live deployment on Cloud Run reachable without login; smoke test (health, home, plan) recorded in PROGRESS.md.
- [ ] H3 [P0] Build-in-public blog/LinkedIn post drafted in `docs/SUBMISSION.md` (tags per the organiser's instructions).
- [ ] H4 [P0] Only measured numbers are claimed in README/blog (bundle size, coverage, Lighthouse, latency).
- [ ] H5 [P1] Short demo GIF or screenshots in `docs/media/` (keep small).

## I. Per-feature DoD (use for each PRD feature before ticking its FR)
A feature is done when: (1) code merged behind passing CI; (2) unit + integration tests added and named after the behaviour; (3) accessible in keyboard + screen-reader terms with axe 0 violations for its states; (4) failure path implemented and tested; (5) input validated and output safely rendered; (6) no performance regression (bundle budget); (7) documented in README/Sources if it makes a claim; (8) traceability row added.

## J. Final self-audit (agent must produce before finishing)
Create `docs/FINAL_AUDIT.md` with a table: `ID | Status | Evidence (file/command/test)` for every item above, list of known limitations, list of deviations from the docs with reasons, and the exact commands a reviewer can run to reproduce the evidence.
