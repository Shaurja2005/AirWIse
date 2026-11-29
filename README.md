# AirWise — Urban Air Quality Assistant

> GenAI-powered assistant that helps families and communities navigate severe winter smog with location-aware routines, indoor air quality hacks, and sustainable alternatives — while clearly quantifying the direct impact of every choice.

## Reviewer fast-path

```bash
Live demo:     https://airwise-olive.vercel.app/
Run locally:   npm ci && npm run dev        # works without a Gemini key
Verify all:    npm run verify               # lint + typecheck + test:cov + build + audit:ci
Tests:         npm run test:cov | npm run test:a11y | npm run eval
Architecture:  docs/ARCHITECTURE.md
Security:      docs/SECURITY.md
Accessibility: docs/ACCESSIBILITY.md
Sources:       docs/SOURCES.md
Traceability:  docs/TRACEABILITY.md
Final audit:   docs/FINAL_AUDIT.md
```

## What it does (maps to the problem statement)

| Problem-statement phrase | Where to see it | Test / evidence |
|---|---|---|
| "families" | Household profile (`children 0–12`, `65+`, `pregnancy`, `respiratory/cardiac`) + risk assessment | `tests/unit/domain/risk.test.ts` |
| "communities" | Community Mode (`RWA`, `school`, `workplace`) + printable checklist (`@media print`) | `src/client/components/community.ts` |
| "severe winter smog" | Live + 24 h PM2.5/PM10 forecast, 6-level severity ladder, cleanest/worst windows, heating/burning actions | `tests/unit/domain/aqi.test.ts`, `windows.test.ts` |
| "low-emission daily routines" | Morning / daytime / evening routine + commute swap suggestions | `src/server/domain/knowledge/actionData.ts` |
| "indoor air quality hacks" | Window timing, HEPA purifier, DIY Corsi–Rosenthal box fan, wet mopping, no indoor smoke | `tests/unit/domain/actionLibrary.test.ts` |
| "sustainable alternatives" | Clean cooking, metro/bus, carpool, non-burning warmth, EV transition | `src/server/domain/emissions.ts` |
| "tailored to location" | Open-Meteo geocoding + device location + local-time windows + IN NAQI / US AQI by country | `tests/unit/adapters/openMeteo.test.ts` |
| "tailored to lifestyle" | Commute mode/distance, exercise, cooking fuel, heating, home type, purifier, budget | `src/client/components/profileForm.ts` |
| "clearly explaining the direct impact" | Impact chips on every action + Routine Exposure Simulator + Commute CO₂e calculator | `tests/unit/domain/exposure.test.ts` |

## How it works

```mermaid
flowchart LR
  U["Browser (TS + semantic HTML)"] -->|/api/geocode| R
  U -->|/api/air| R
  U -->|/api/plan| R
  U -->|/api/chat| R
  U -->|/api/impact/commute| R
  U -->|/api/impact/exposure| R
  subgraph S["Express server"]
    R["Routes + zod"] --> SV["Services"]
    SV --> D["Pure domain (aqi, risk, windows, actions, exposure, emissions)"]
    SV --> C[("LRU+TTL cache")]
    SV --> P1["OpenMeteoProvider"]
    SV --> P2["GeminiClient / NullLlmClient"]
  end
  P1 --> OM[("Open-Meteo APIs")]
  P2 --> G[("Gemini API")]
```

- **Code owns numbers, LLM owns words:** All AQI indices, WHO ratios, risk shifts, forecast windows, exposure dose percentages, and kg CO₂e calculations run in pure TypeScript under `src/server/domain/`. Gemini only selects `actionId`s from `CANDIDATE_ACTIONS` and writes plain-language explanations, which are zod-validated, allow-listed, and checked by `containsUngroundedNumbers()`.
- **Graceful degradation:**
  - **No `GEMINI_API_KEY` / Gemini down:** `NullLlmClient` / `LlmError` triggers `buildFallbackPlan()`, returning a schema-identical deterministic plan (`source: 'rules-fallback'`) in `en`, `hi`, or `te`.
  - **Open-Meteo down:** Users can enter a manual PM2.5 (µg/m³) or US AQI (0–500) reading directly in the UI.

## Quality evidence (measured)

| Area | Result | Command |
|---|---|---|
| Tests | **179 passing** across 15 test files (incl. zero circular deps & static hygiene checks) | `npm test` |
| Coverage | **87.04%** lines / **82.34%** branches / **89.86%** functions (`server/domain`: **97.62%** lines) | `npm run test:cov` |
| Accessibility | `axe-core`: **0 violations**; light & dark severity tokens ≥ 4.5:1 contrast; XSS-as-text verified | `npm run test:a11y` |
| Prompt eval | **12/12** offline scenarios passed (`docs/EVAL_RESULTS.md`) | `npm run eval` |
| Code quality & security | Prettier + ESLint 0 warnings (≤40 lines/fn, ≤300 lines/file, complexity ≤10), strict zod, **0** prod vulns | `npm run format:check && npm run verify` |
| Efficiency | Client JS **12.5 KB gzip** (≤ 60 KB budget); CSS **3.0 KB gzip** (≤ 15 KB budget) | `npm run build` |

## Run locally

```bash
npm ci
cp .env.example .env   # optional: add GEMINI_API_KEY (app works without it)
npm run dev            # builds client & starts server at http://localhost:8080
```

To build and run in production mode:

```bash
npm run build
npm start
```

## Deploy (Google Cloud Run)

AirWise is a full-stack Node.js 22 Express app (`Dockerfile` + `scripts/deploy.sh`), not a static-only site:

```bash
./scripts/deploy.sh
```

Or directly:

```bash
gcloud run deploy airwise \
  --source . --region asia-south1 --allow-unauthenticated \
  --set-env-vars NODE_ENV=production,GEMINI_MODEL=gemini-3.8-flash \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest \
  --memory 256Mi --cpu 1 --concurrency 80 --min-instances 0 --max-instances 5
```

## Limitations & responsible use

- General wellness guidance only — not medical advice. Red-flag symptoms (chest pain, severe breathlessness, fainting) require urgent medical care.
- Indian NAQI is formally defined over 24-hour averages; AirWise labels current-hour readings **indicative**.
- Exposure simulator percentages are relative educational estimates, not clinical doses.
- Hindi (`hi`) and Telugu (`te`) static strings are drafted carefully and recommended for native-speaker review (`docs/ASSUMPTIONS.md`).

## Data attribution

Air-quality and geocoding data provided by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0).

## License

MIT — see [LICENSE](./LICENSE).
