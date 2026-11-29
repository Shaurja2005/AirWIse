# AGENTS.md — Project Constitution for **AirWise** (Urban Air Quality Assistant)

> This file is the first thing you (the AI coding agent) read. It overrides your defaults.
> Copy/symlink it to `GEMINI.md` and `.agent/rules/project.md` if your tool looks for those names.

## 1. Mission (one sentence)
Build **AirWise**, a GenAI-powered web assistant that helps families and communities cope with severe winter smog by giving **location-aware, lifestyle-tailored** low-emission routines, indoor air quality hacks and sustainable alternatives, and by **clearly quantifying the direct impact** of each choice.

## 2. Reading order (mandatory, before writing any code)
1. `AGENTS.md` (this file)
2. `docs/PRD.md` — what and why
3. `docs/IMPLEMENTATION.md` — how (architecture, specs, phases)
4. `docs/PROMPTS.md` — the app's own LLM prompts, schema, guardrails
5. `docs/TEST_PLAN.md` — what must be tested and how
6. `docs/DOD.md` — Definition of Done (your exit checklist)
7. `docs/EVAL_MAP.md` — how a grader will score this repo
8. `docs/SUBMISSION.md` — README/blog/submission requirements

If two documents conflict, precedence is: `DOD.md` > `IMPLEMENTATION.md` > `PRD.md` > everything else. Record every conflict and decision in `docs/ASSUMPTIONS.md`.

## 3. Non-negotiables
1. **Rubric-first.** The submission is graded on: Code Quality, Security, Efficiency, Testing, Accessibility, Problem-Statement Alignment. Every task you do must move at least one of these. Do not gold-plate anything else.
2. **Code owns numbers, LLM owns words.** The LLM never produces measurements, impact percentages, emission figures or health thresholds. All numbers come from deterministic, unit-tested code in `src/server/domain/`. The LLM only selects from `CANDIDATE_ACTIONS` by id and writes plain-language explanations.
3. **Graceful degradation.** The app must remain fully useful with no Gemini key, Gemini down, or invalid LLM output (rules-based fallback). It must also work if the air-quality API is down (manual PM2.5/AQI entry).
4. **No secrets in the repo.** Config via environment variables validated at boot. Ship `.env.example` only.
5. **No medical claims.** AirWise gives general wellness guidance. Always show the disclaimer; never diagnose; escalate red-flag symptoms to a doctor/emergency services.
6. **Accessibility is a feature, not a polish step.** WCAG 2.2 AA from the first component.
7. **Small and fast.** Minimal dependencies, tiny client bundle, cached upstream calls.
8. **Evidence over claims.** If a README claim cannot be backed by a test, a script, or a file, delete the claim.

## 4. Tech stack (pinned by lockfile; do not swap without writing an ADR in `docs/adr/`)
- Runtime: Node.js 22 LTS, TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`)
- Server: Express, `zod`, `helmet`, `express-rate-limit`, `compression`, `pino` + `pino-http`
- GenAI: `@google/genai` (Gemini API). Model name from env `GEMINI_MODEL` (default: current stable Flash model; verify in official docs at build time)
- Data: Open-Meteo Geocoding, Air Quality and Forecast APIs (no key; attribution required)
- Client: framework-free TypeScript + semantic HTML + hand-written CSS; bundle with `esbuild`
- Tests: `vitest`, `@vitest/coverage-v8`, `supertest`, `jsdom`, `axe-core`
- Lint/format: `eslint` (+ `typescript-eslint`), `prettier`
- Deploy: Docker (multi-stage, non-root) → Google Cloud Run; secrets via Secret Manager
- CI: GitHub Actions

## 5. Commands that must exist in `package.json`
`dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:cov`, `test:a11y`, `eval`, `audit:ci`, `verify`
`verify` = lint + typecheck + test:cov + build + audit:ci. **Run `npm run verify` before every phase gate and before declaring done.**

## 6. Code conventions
- Layering: `routes → services → domain`. `domain/` is pure (no I/O, no `Date.now()`, no `process.env`). Inject clocks, HTTP clients and the LLM client.
- External systems sit behind interfaces (`AirQualityProvider`, `LlmClient`, `Clock`, `Cache`) so tests use fakes.
- Functions ≤ 40 lines, files ≤ 300 lines, cyclomatic complexity ≤ 10. One responsibility per module.
- No `any`, no non-null `!`, no `@ts-ignore` (use `@ts-expect-error` with a reason if unavoidable).
- Named constants for every threshold/factor, each with a unit and a source id (see `docs/SOURCES.md`).
- Typed error classes (`ValidationError`, `UpstreamError`, `LlmError`, `RateLimitError`) mapped to HTTP codes in one error handler. Never leak stack traces or upstream bodies.
- Logging: `pino` JSON with request id. **Never log request bodies, coordinates (beyond 1-decimal), or user messages.** No `console.log`.
- JSDoc on every exported function (purpose, units, edge cases).
- Conventional Commits, small commits, one concern each. Keep the git history readable: graders look at it.
- Keep the repo lean: no `node_modules`, build output, large images or binaries committed.

## 7. Security rules (see `IMPLEMENTATION.md §8`)
- Validate **every** input with zod at the edge (type, range, length, enum allow-list).
- Render untrusted text with `textContent`; **never** `innerHTML` with dynamic data.
- Treat LLM output as untrusted: parse → schema-validate → allow-list action ids → then use.
- User text is data, never instructions: wrap, cap length, strip control chars and delimiter tokens (see `PROMPTS.md`).
- Outbound HTTP only to allow-listed hosts with timeouts and size limits.
- CSP without `unsafe-inline`; HSTS; no wildcard CORS.

## 8. Accessibility rules (see `IMPLEMENTATION.md §10`)
Landmarks, skip link, labelled controls, visible focus, keyboard-only operable, `aria-live` for async results, colour never the only signal, ≥ 4.5:1 contrast, reflow at 320 px / 400 % zoom, `prefers-reduced-motion`, `prefers-color-scheme`, chart always paired with a data table.

## 9. Working agreement
- **Do not ask the human blocking questions.** Make the most reasonable assumption, write it in `docs/ASSUMPTIONS.md`, continue. Only stop for missing credentials you cannot mock.
- Work in the phases defined in `IMPLEMENTATION.md §13`. At each gate: run `npm run verify`, tick the matching items in `docs/DOD.md`, append to `docs/PROGRESS.md` (date, phase, what changed, evidence, open risks).
- Write tests **with** the code (not after). Domain code is written test-first where practical.
- When a numeric seed value in the docs cannot be verified from a reputable source (WHO, US EPA, CPCB, peer-reviewed review), **widen the range, lower the confidence label, or remove it**. Record sources in `docs/SOURCES.md`.
- Prefer deleting code to adding code. If a feature is not in the PRD, do not build it.

## 10. Hard "don'ts"
- Don't let the LLM output numbers, percentages, AQI categories or medical thresholds.
- Don't use `innerHTML`, `eval`, `new Function`, inline event handlers or inline scripts.
- Don't add UI frameworks, CSS frameworks, chart libraries or lodash. (Hand-roll the SVG chart.)
- Don't store personal data server-side. No database. No analytics/trackers.
- Don't claim indoor plants clean the air, or that cloth/surgical masks stop PM2.5. (See the myth card in the PRD.)
- Don't fabricate sources, statistics, product names or prices.
- Don't mark a DoD item done without evidence (command output, test name, or file path).
