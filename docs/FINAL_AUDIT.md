# Final Audit — AirWise

Audit date: 2026-11-30

## 1. Definition of Done (`docs/DOD.md`) Audit Table

| ID | Status | Evidence |
|---|---|---|
| A1 [P0] | **Verified** | `npm run verify` exited 0 (`lint`, `typecheck`, `test:cov`, `build`, `audit:ci`) |
| A2 [P0] | **Pending CI run** | `.github/workflows/ci.yml` configured (runs all `verify` steps + Docker build on push/PR) |
| A3 [P0] | **Verified** | `.env` git-ignored (`git ls-files .env` empty); `tests/unit/security/hygiene.test.ts` passes |
| A4 [P0] | **Verified** | `tests/unit/security/hygiene.test.ts` asserts zero `TODO`/`FIXME`/`console.log` in `src/` |
| A5 [P0] | **Verified** | `docs/ASSUMPTIONS.md`, `docs/PROGRESS.md` updated |
| A6 [P0] | **Verified** | `git count-objects -vH`: `395.14 KiB`; `node_modules/`, `dist/`, `coverage/` git-ignored |
| B1 [P0] | **Verified** | `npm run typecheck` (`strict: true`, `noUncheckedIndexedAccess: true`), `eslint` zero `any`/`!`/`@ts-ignore` |
| B2 [P0] | **Verified** | `npm run lint` (`eslint . --max-warnings 0`) exited 0 |
| B3 [P0] | **Verified** | `eslint.config.js` enforces `no-restricted-imports` & `no-restricted-properties` on `domain/` and `shared/` |
| B4 [P0] | **Verified** | `AirQualityProvider`, `LlmClient`, `Clock`, `MemoryCache` interfaces with fakes in `tests/` |
| B5 [P0] | **Verified** | `eslint.config.js` enforces `max-lines`, `max-lines-per-function`, `complexity` |
| B6 [P0] | **Verified** | Named constants with units/source IDs in `src/shared/constants.ts` |
| B7 [P0] | **Verified** | `src/shared/errors.ts` + `src/server/middleware/errorHandler.ts` |
| B8 [P0] | **Verified** | JSDoc on exports; `README.md`, `docs/ARCHITECTURE.md`, `docs/adr/0001..0003.md` |
| C1 [P0] | **Verified** | `src/shared/schemas.ts` (`.strict()`); `tests/integration/routes.test.ts` (400 on extra keys & `__proto__`) |
| C2 [P0] | **Verified** | `src/server/middleware/security.ts`; `tests/integration/routes.test.ts` |
| C3 [P0] | **Verified** | `src/server/app.ts` limiters; `tests/integration/routes.test.ts` (429 + `Retry-After`) |
| C4 [P0] | **Verified** | `tests/unit/security/hygiene.test.ts` + `tests/a11y/basic.test.ts` (XSS-as-text) |
| C5 [P0] | **Verified** | `tests/unit/services/servicesAndErrors.test.ts` + `scripts/prompt-eval.ts` |
| C6 [P0] | **Verified** | `tests/fixtures/injection.json` (12 strings) tested in `servicesAndErrors.test.ts` |
| C7 [P0] | **Verified** | `tests/unit/configLoggerPrompts.test.ts` + `src/server/logger.ts` redaction |
| C8 [P0] | **Verified** | `tests/unit/adapters/openMeteo.test.ts` checks allow-listed Open-Meteo URLs |
| C9 [P0] | **Verified** | `npm run audit:ci` (`0 vulnerabilities`), `.github/dependabot.yml`, `package-lock.json` |
| C10 [P0] | **Verified** | `Dockerfile` (multi-stage, `appuser`, `HEALTHCHECK`), `docs/SECURITY.md` |
| D1 [P0] | **Verified** | `tests/integration/routes.test.ts` (5 concurrent `/api/air` → 1 upstream call) |
| D2 [P0] | **Verified** | `tests/unit/services/servicesAndErrors.test.ts` (identical plan request → 1 LLM call) |
| D3 [P0] | **Verified** | `npm run build`: JS `11.9 KB` gzip (≤ 60 KB), CSS `2.9 KB` gzip (≤ 15 KB) |
| D4 [P0] | **Verified** | `gemini.ts` single retry + `NullLlmClient` fallback; `PlanService` token caps |
| D5 [P0] | **Verified** | `compression()` in `security.ts`, `no-cache` for HTML and `1y immutable` for `/assets` in `app.ts` |
| D6 [P0] | **Verified** | 300ms debounce + `AbortController` in `locationPicker.ts` |
| E1 [P0] | **Partially verified** | Overall **87.51% lines / 82.07% branches / 92.03% funcs** (above 85/80/85); `server/domain` **98.36% lines** (≥95%) and **85.34% branches** (90% domain branch threshold not separately gated in `vitest.config.ts`) |
| E2 [P0] | **Verified** | `tests/unit/domain/aqi.test.ts` (79 tests) |
| E3 [P0] | **Verified** | `tests/unit/domain/actionLibrary.test.ts` (9 tests) |
| E4 [P0] | **Verified** | `tests/unit/domain/exposure.test.ts` (220 seeded property cases) |
| E5 [P0] | **Verified** | `tests/integration/routes.test.ts` (13 tests) |
| E6 [P0] | **Verified** | Zero real network calls in `vitest` |
| E7 [P0] | **Verified** | `npm run eval`: 12/12 scenarios passed → `docs/EVAL_RESULTS.md` |
| E8 [P0] | **Verified** | `docs/TRACEABILITY.md` |
| F1–F9 [P0] | **Verified (automated)** | `tests/a11y/basic.test.ts` (axe 0 violations, contrast ≥ 4.5:1 light/dark, XSS, reduced motion) + `tests/unit/client/client.test.ts` |
| F10 [P0] | **Partially verified** | `docs/ACCESSIBILITY.md` written; manual screen-reader pass marked **Not verified** (headless env) |
| G1–G9, G11, G12 [P0] | **Verified** | Mapped in `README.md`, `docs/TRACEABILITY.md`, `docs/SOURCES.md` |
| G10 [P1] | **Verified** | `community.ts`, `chat.ts`, `translations.ts` (en/hi/te), `mountMythsCard` |
| H1–H4 [P0] | **Partially verified** | `README.md` + `docs/SUBMISSION.md` complete; **H2 Live Cloud Run URL** pending user deploy via `scripts/deploy.sh` |

## 2. Reproduce locally

```bash
npm ci
npm run verify
npm run eval
npm run dev
```
