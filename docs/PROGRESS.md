# Progress

## 2026-11-27 — Step 0 and Step 1

- Read `AGENTS.md`, PRD, implementation guide, prompts, test plan, DoD, eval map, and submission notes.
- Moved specifications into `docs/`. Wrote `BUILD_PLAN.md` and `ASSUMPTIONS.md`.
- Open risks: deployment needs a Google Cloud project; screen-reader pass is manual; Hindi/Telugu need a native review.

## 2026-11-27 — Phase 0 started

- Scaffold in progress: TypeScript strict, ESLint, Vitest, Docker, CI, config, and health route.

## 2026-11-30 — Phases 1–6 completed & verified

- **Backend fixes & additions:**
  - Fixed `planService.ts` cache key (`profileHash`, `standard`, `manualReading` tag), passed `LLM_RESPONSE_SCHEMA`, added `manualReading.usAqi`-only support via `pm25FromUsAqi`, added code-owned `computedText` (`planImpact.ts`), and fixed `gemini.ts` single retry + `responseJsonSchema`.
  - Added `POST /api/impact/exposure` (`src/server/routes/exposure.ts`) and unified `413` / `429` JSON error handling (`errorHandler.ts`, `app.ts`).
  - Added `en`/`hi`/`te` fallback copy templates (`translations.ts`, `fallbackPlan.ts`) and prompt-leak guard (`chatService.ts`).
- **Frontend UI completed (`11.9 KB` JS gzip, `2.9 KB` CSS gzip):**
  - Fixed client relative imports, added `chart.ts` (hand-rolled SVG + toggleable data table), `simulator.ts` (interactive toggles), `commute.ts`, `chat.ts`, `community.ts` (printable checklist + myths card), `sources.ts`, manual PM2.5/AQI entry, and WCAG 2.2 AA contrast tokens + `@media print`.
- **Verification & docs:**
  - `npm run verify` passed (ESLint 0 warnings, `tsc` 0 errors, **178 tests / 15 files** passing, **87.51%** lines / **82.07%** branches / **92.03%** functions, `server/domain` **98.36%** lines, build budgets met, `npm audit --omit=dev --audit-level=high` 0 vulnerabilities).
  - `npm run eval` passed **12/12** scenarios (`docs/EVAL_RESULTS.md`).
  - Wrote `README.md`, `LICENSE`, `scripts/deploy.sh`, `.github/dependabot.yml`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md`, `docs/ACCESSIBILITY.md`, `docs/SOURCES.md`, `docs/TRACEABILITY.md`, `docs/adr/0001..0003.md`, `docs/FINAL_AUDIT.md`.
  - Git object size: `395.14 KiB`.
- **Open risks:** Live Cloud Run deploy (`H2`) and manual NVDA/VoiceOver screen-reader pass (`F10`) remain pending human execution.
