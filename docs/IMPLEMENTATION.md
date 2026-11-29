# IMPLEMENTATION.md — AirWise build guide

Audience: the AI coding agent. Follow section order for design, and §13 for build order.
All numeric "seed" values are starting points: **verify and cite them** (see AGENTS.md §9). When unverifiable, widen the range / lower confidence / remove.

---

## 0. Design principles
1. **Deterministic core, generative shell.** Domain logic (AQI, risk, windows, exposure, emissions, action filtering) is pure, typed and exhaustively tested. Gemini personalises *language* only.
2. **Ports & adapters.** Every external dependency (Open-Meteo, Gemini, clock, cache) is an interface with a real adapter and a fake for tests.
3. **Fail soft.** Every failure path yields a useful screen (fallback plan, manual entry, retry).
4. **Least data.** No DB, no accounts. Round coordinates. Don't log bodies.
5. **Small surface.** Few dependencies, framework-free client, hand-rolled SVG chart.

## 1. Architecture

```mermaid
flowchart LR
  U[Browser: TS + semantic HTML] -->|/api/geocode| S
  U -->|/api/air| S
  U -->|/api/plan| S
  U -->|/api/chat| S
  U -->|/api/impact/commute| S
  subgraph S[Express server]
    R[routes + zod validation] --> SV[services]
    SV --> D[domain: aqi, risk, windows, actions, exposure, emissions]
    SV --> C[(LRU+TTL cache)]
    SV --> P1[OpenMeteoProvider]
    SV --> P2[GeminiClient]
  end
  P1 --> OM[(Open-Meteo APIs)]
  P2 --> G[(Gemini API)]
```

### 1.1 Plan pipeline (`POST /api/plan`)
1. Validate body (zod).
2. Obtain snapshot: `AirQualityService.getSnapshot(lat, lon)` (cached) **or** use `manualReading`.
3. Domain: compute `severity`, per-group `risk`, `windows`, `candidateActions = filterActions(library, {severity, profile, budget, windows})`, `exposure = simulate(profile, snapshot, recommendedActionIds)`.
4. Plan cache lookup (key = hash(severityBand, profileHash, lang, audience, hourBucket)).
5. LLM: build prompt (`PROMPTS.md`) with **only** facts from steps 2–3 → Gemini structured JSON → zod-validate → **allow-list** `actionId`s ⊆ candidates → drop unknown ids.
6. Merge: for each selected id attach code-owned `impact`, `effort`, `cost`, `sourceIds`; attach `exposure` and `windows`.
7. On any LLM failure/invalid output/timeout → `buildFallbackPlan()` (deterministic text from library + static translations). Response `source: "ai" | "rules-fallback"`.
8. Respond with `PlanResponse` (see §6).

---

## 2. Repository layout

```
.
├─ AGENTS.md
├─ README.md
├─ .env.example
├─ .github/workflows/ci.yml
├─ Dockerfile
├─ .dockerignore  .gitignore  .editorconfig  .prettierrc  eslint.config.js
├─ package.json  package-lock.json  tsconfig.json  tsconfig.client.json  vitest.config.ts
├─ docs/
│  ├─ PRD.md  IMPLEMENTATION.md  PROMPTS.md  TEST_PLAN.md  DOD.md  EVAL_MAP.md  SUBMISSION.md
│  ├─ ARCHITECTURE.md  SECURITY.md  ACCESSIBILITY.md  SOURCES.md  ASSUMPTIONS.md  PROGRESS.md
│  └─ adr/0001-*.md
├─ public/
│  ├─ index.html  (generated assets in public/assets/, git-ignored)
│  ├─ styles.css
│  └─ favicon.svg
├─ scripts/
│  ├─ build-client.mjs        # esbuild bundle + size budget check
│  ├─ check-bundle-size.mjs
│  └─ prompt-eval.ts          # offline eval of prompts/schema/fallback (npm run eval)
├─ src/
│  ├─ shared/                 # types + zod schemas shared by client & server
│  │  ├─ types.ts  schemas.ts  constants.ts
│  ├─ server/
│  │  ├─ index.ts             # bootstrap only
│  │  ├─ app.ts               # createApp(deps) — no side effects at import
│  │  ├─ config.ts            # zod-validated env
│  │  ├─ errors.ts            # typed errors
│  │  ├─ logger.ts
│  │  ├─ middleware/          # security.ts rateLimit.ts requestId.ts validate.ts errorHandler.ts
│  │  ├─ routes/              # health.ts geocode.ts air.ts plan.ts chat.ts commute.ts
│  │  ├─ services/            # airQualityService.ts planService.ts chatService.ts fallbackPlan.ts
│  │  ├─ adapters/            # openMeteo.ts gemini.ts memoryCache.ts systemClock.ts
│  │  ├─ domain/              # PURE
│  │  │  ├─ aqi.ts risk.ts windows.ts actions.ts exposure.ts emissions.ts profile.ts
│  │  │  └─ knowledge/        # actionLibrary.ts impactFactors.ts sources.ts translations.ts
│  │  └─ prompts/             # system.ts planPrompt.ts chatPrompt.ts sanitize.ts schema.ts
│  └─ client/
│     ├─ main.ts  api.ts  state.ts  dom.ts  a11y.ts  storage.ts
│     └─ components/          # locationPicker.ts profileForm.ts airCard.ts chart.ts plan.ts simulator.ts chat.ts community.ts sources.ts
└─ tests/
   ├─ unit/  integration/  a11y/  fixtures/  helpers/
```

---

## 3. Configuration (`src/server/config.ts`)

`.env.example` (commit this, never `.env`):

```dotenv
NODE_ENV=development
PORT=8080
LOG_LEVEL=info

# Gemini (optional: app falls back to rules-based plans if unset)
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash   # verify current stable Flash model in official docs
GEMINI_TIMEOUT_MS=12000
GEMINI_MAX_OUTPUT_TOKENS=1200

# Upstream data
OPEN_METEO_TIMEOUT_MS=5000

# Caching (seconds)
AIR_CACHE_TTL_S=600
PLAN_CACHE_TTL_S=1800
CACHE_MAX_ENTRIES=500

# Rate limits (per IP per minute)
RATE_LIMIT_API_PER_MIN=60
RATE_LIMIT_LLM_PER_MIN=10
```

Validate with zod at boot (`parseConfig(process.env)`); fail fast with a clear message. Never print secret values.

---

## 4. Domain specifications (pure functions, 95 %+ coverage)

### 4.1 AQI (`domain/aqi.ts`)

**Internal severity ladder (0–5)** — shared by both standards:

| Level | NAQI label | US AQI label | UI colour token | Icon (text-safe) |
|---|---|---|---|---|
| 0 | Good | Good | `--sev-0` green | ✔ |
| 1 | Satisfactory | Moderate | `--sev-1` yellow-green | ● |
| 2 | Moderate | Unhealthy for Sensitive Groups | `--sev-2` amber | ▲ |
| 3 | Poor | Unhealthy | `--sev-3` orange | ◆ |
| 4 | Very Poor | Very Unhealthy | `--sev-4` red | ✖ |
| 5 | Severe | Hazardous | `--sev-5` maroon | ⬣ |

(Pick colours that meet ≥ 4.5:1 against their text colour; never rely on colour alone.)

**NAQI (PM-based approximation)** — linear interpolation per pollutant, then `index = max(subIndices)`:

`I = Ilo + (Ihi − Ilo) × (C − BPlo) / (BPhi − BPlo)`; clamp to [0, 500].

| Band | PM2.5 BP (µg/m³) | PM10 BP (µg/m³) | Index range |
|---|---|---|---|
| Good | 0–30 | 0–50 | 0–50 |
| Satisfactory | 30–60 | 50–100 | 50–100 |
| Moderate | 60–90 | 100–250 | 100–200 |
| Poor | 90–120 | 250–350 | 200–300 |
| Very Poor | 120–250 | 350–430 | 300–400 |
| Severe | 250–380 | 430–510 | 400–500 |

Index → level: ≤50→0, ≤100→1, ≤200→2, ≤300→3, ≤400→4, else 5.
**Golden tests** (PM2.5): 15→25, 30→50, 45→75, 60→100, 75→150, 90→200, 105→250, 120→300, 185→350, 250→400, 315→450, ≥380→500. (PM10): 75→75, 175→150, 300→250, 390→350, 430→400, 470→450.
Document: NAQI formally uses 24-h averages; AirWise labels the current-hour value "indicative" and shows 24-h mean when available.

**US AQI**: use `us_aqi` from the provider when present; level: ≤50→0, ≤100→1, ≤150→2, ≤200→3, ≤300→4, else 5. If only PM2.5 is manual input, compute US AQI with the EPA PM2.5 breakpoints (verify the current breakpoints in the EPA technical assistance document and cite in `SOURCES.md`).

`standardForCountry(countryCode)`: `IN → 'IN_NAQI'`, otherwise `'US_AQI'`. User override allowed.
`whoRatio(pm25) = pm25 / 15` (WHO 2021 24-h guideline), formatted to 1 decimal.

### 4.2 Risk (`domain/risk.ts`)

`personalLevel(severity, group) = min(5, severity + shift(group))`

| Group | Shift |
|---|---|
| general adult | 0 |
| child 0–12 | +1 |
| teen 13–17 | 0 |
| adult 65+ | +1 |
| pregnancy | +1 |
| respiratory/cardiac condition | +1 |

Shifts do not stack beyond +1 for a single person (a person's own level uses `max` of applicable shifts). Household headline level = max over present groups.

Guidance bands by **personal level** (used by `filterActions` and copy):

| Level | Posture |
|---|---|
| 0 | Normal activity |
| 1 | Normal; sensitive people watch symptoms |
| 2 | Reduce long/heavy outdoor exertion for sensitive groups; ventilate in cleanest window |
| 3 | Move exercise indoors or to cleanest window; N95 for outdoor trips > 15–30 min; purifier on |
| 4 | Avoid outdoor exertion; N95 outdoors for everyone; windows closed except cleanest window; consider WFH |
| 5 | Stay indoors where possible; seek care for symptoms; community protocols (schools indoors) |

### 4.3 Windows (`domain/windows.ts`)

`findWindows(hourly: {time: ISO, pm25: number}[], opts)` returns `{ cleanest, worst, exerciseBest? }`.
- Sliding window of 2 h over the next 24 local hours; pick min/max mean PM2.5.
- `exerciseBest`: same search constrained to local hours 06:00–20:00 (start and end).
- Tie → earliest. Missing hourly values → skip the window; fewer than 6 valid hours → return `undefined` (UI says "Forecast not available").
- Inputs carry the location's timezone offset; the domain never calls `Date.now()` (inject `now`).

### 4.4 Profile (`domain/profile.ts`)
- zod schema in `shared/schemas.ts`; defaults: no sensitive groups, `commuteMode='wfh'`, `commuteKmOneWay=0`, `cookingFuel='lpg'`, `heating='none'`, `homeType='apartment'`, `hasPurifier=false`, `budget='low'`.
- `profileHash(profile)` = stable JSON → SHA-256 (hex, first 16 chars) for caching.

### 4.5 Action Library (`domain/knowledge/actionLibrary.ts`)

```ts
export interface ActionDef {
  id: string;                    // kebab-case, stable
  category: 'exposure' | 'indoor' | 'transport' | 'energy' | 'community';
  titleKey: string;              // static translations key (en/hi/te)
  when: ('morning'|'daytime'|'evening'|'anytime')[];
  minPersonalLevel: 0|1|2|3|4|5; // appears when household level >= this
  maxPersonalLevel?: 0|1|2|3|4|5;
  requires?: (p: Profile) => boolean;   // eligibility predicate
  budgetTier: 'free' | 'low' | 'medium' | 'high';
  effort: 'easy' | 'moderate' | 'hard';
  impact: ImpactDef;             // code-owned; see §4.6
  effects: SimEffect[];          // used by exposure simulator
  audience: ('family'|'community')[];
  sourceIds: string[];
}
```

**Seed library** (implement all; adjust per verification). "Level" = minPersonalLevel.

| id | Category | Level | Eligibility / budget | Impact (seed) | Confidence |
|---|---|---|---|---|---|
| `ex-check-forecast` | exposure | 0 | always, free | enables timing choices | n/a (qualitative) |
| `ex-shift-exercise-window` | exposure | 1 (≤3) | outdoorExerciseMinutes>0, free | **computed** from forecast: conc. in `exerciseBest` vs day mean | medium |
| `ex-indoor-exercise` | exposure | 3 | outdoorExerciseMinutes>0, free | removes outdoor exertion exposure (computed) | medium |
| `ex-n95-outdoors` | exposure | 3 | low (₹/$ small), moderate effort | 50–90 % less PM2.5 inhaled while worn & well-fitted | medium |
| `ex-kids-outdoor-limits` | exposure | 3 | children>0, free | qualitative (reduces dose for high-breathing-rate children) | low |
| `ex-avoid-roadside` | exposure | 2 | free | qualitative (traffic-adjacent PM higher) | low |
| `in-window-timing` | indoor | 2 | free | 20–50 % lower indoor PM2.5 vs windows open at peak | low |
| `in-hepa-purifier` | indoor | 2 | hasPurifier \|\| budget≥medium | 40–80 % lower indoor PM2.5 (closed room, sized, continuous) | medium |
| `in-diy-box-fan-filter` | indoor | 2 | !hasPurifier, budget low/medium | 30–70 % lower PM2.5 in room (DIY Corsi–Rosenthal) | low |
| `in-purifier-sizing-care` | indoor | 2 | hasPurifier, free | keeps the above effect from decaying (qualitative) | medium |
| `in-seal-gaps` | indoor | 3 | low cost | small additive reduction in infiltration (qualitative) | low |
| `in-wet-clean` | indoor | 1 | free | qualitative (avoids resuspending settled dust) | medium |
| `in-no-indoor-smoke` | indoor | 0 | free | qualitative (incense, coils, candles, smoking add indoor PM) | high |
| `in-cooking-ventilation` | indoor | 1 | free | qualitative (extractor/chimney, lids, window in cleanest window) | medium |
| `in-clean-cooking-switch` | indoor | 0 | cookingFuel==='biomass', medium/high | **large** household PM reduction (qualitative; cite WHO household air pollution guidance) | high |
| `tr-metro-bus` | transport | 0 | commute car/two-wheeler, km≥3 | **computed** kg CO₂e/week | medium |
| `tr-carpool` | transport | 0 | commute car, km≥3 | **computed** (occupancy 1→3) | medium |
| `tr-walk-cycle-short` | transport | 0 (≤2) | trips<2 km, level ≤2 | **computed** | medium |
| `tr-no-idling` | transport | 0 | commute car/two-wheeler | **computed** 0.2–0.5 kg CO₂ per 10 min avoided | medium |
| `tr-maintain-vehicle` | transport | 0 | car/two-wheeler, low | qualitative (emission test / service) | low |
| `tr-recirculate-in-traffic` | transport | 3 | car, free | qualitative (cabin recirculation + closed windows) | low |
| `tr-wfh-or-stagger` | transport | 4 | commute≠wfh, free | **computed** commute exposure removed + emissions | medium |
| `tr-ev-long-term` | transport | 0 | car/two-wheeler, budget high | **computed** (grid-dependent range) | low |
| `he-no-biomass-heating` | energy | 0 | heating==='biomass-or-coal' | qualitative–large (stops a local PM source) | high |
| `he-warmth-without-burning` | energy | 0 | any, low | qualitative (layers, insulated room, electric heater) | medium |
| `he-no-open-burning` | energy | 0 | free | qualitative (leaves/waste burning is a major PM source) | high |
| `co-check-vulnerable` | community | 2 | free | qualitative | n/a |
| `co-school-protocol` | community | 4 | audience community, free | qualitative (indoor activities at Very Poor/Severe) | medium |
| `co-guards-warmth` | community | 0 | audience community, low | qualitative (non-burning warmth for guards/staff) | medium |
| `co-dust-control` | community | 2 | audience community, low | qualitative (water sprinkling, covered construction material) | medium |
| `co-report-burning` | community | 0 | audience community, free | qualitative (generic: contact local authority channels) | low |
| `co-carpool-board` | community | 0 | audience community, free | **computed** (sum over participants, illustrative) | low |

Rules:
- `filterActions` returns ≤ 14 candidates (family) / ≤ 12 (community), sorted by `(levelRelevance desc, impact magnitude desc, effort asc)`.
- Budget filter: `free` ≤ `low` ≤ `medium` ≤ `high`; never exceed the user's tier.
- At level ≥ 3 the candidate set **must** include one N95 item, one window/ventilation item, and one purifier-or-DIY item (budget permitting).
- Unit test: every id unique, every entry has impact/confidence/basis/sourceIds, every `sourceId` exists in `sources.ts`.

### 4.6 Impact definitions & factors (`knowledge/impactFactors.ts`)

```ts
export type Confidence = 'high' | 'medium' | 'low';
export interface RangePct { low: number; high: number }            // 0..100
export interface ImpactDef {
  kind: 'exposure' | 'emissions' | 'qualitative';
  reduces: string;                 // plain words, e.g. "PM2.5 you breathe indoors"
  rangePct?: RangePct;             // fixed-range exposure impacts
  computed?: 'exercise-shift' | 'commute-swap' | 'idling' | 'wfh' | 'carpool' | 'ev' | 'exercise-indoors';
  qualitative?: string;
  confidence: Confidence;
  basis: string;                   // mechanism in 1 sentence
}
```

**Seed emission factors (kg CO₂e per passenger-km, tailpipe/electricity-use basis; India-leaning; widen if unverified):**

| Mode | low | high | Note |
|---|---|---|---|
| walk / cycle | 0 | 0 | |
| metro | 0.02 | 0.05 | grid-dependent |
| bus | 0.03 | 0.08 | occupancy-dependent |
| two-wheeler (petrol) | 0.03 | 0.06 | single rider |
| car (petrol/diesel/CNG), 1 occupant | 0.10 | 0.20 | per km |
| car, n occupants | divide by n | | |
| electric car | 0.05 | 0.12 | Indian grid, varies |

Fuel: petrol ≈ 2.3 kg CO₂/L, diesel ≈ 2.7 kg CO₂/L (verify). Idling fuel ≈ 0.6–1.2 L/h → per 10 min: 0.1–0.2 L → 0.23–0.54 kg CO₂ (compute from constants, don't hard-code the result).

**`computeCommuteSwap({distanceKmOneWay, daysPerWeek, from, to, occupancyFrom=1, occupancyTo=1, weeks=12})`**
→ `{ perWeekKg: {low, high}, seasonKg: {low, high}, litresPetrolEquivalent: {low, high}, assumptions: string[] }`.
`weekly = 2 × distance × days × (fromFactor/occFrom − toFactor/occTo)`; low/high pair factors conservatively (low saving = fromLow−toHigh, clamped ≥ 0; high saving = fromHigh−toLow). Reject negative/NaN; cap distance at 200 km, days at 7.

### 4.7 Routine Exposure Simulator (`domain/exposure.ts`)

A deliberately simple, transparent **relative** model. Output is "% change in daily PM2.5 dose proxy", not µg.

Segments (hours/day): `sleepHome = 24 − commuteHours − exerciseHours`, `commute = 2 × commuteKmOneWay / speed(mode)` (clamp ≤ 4 h; speeds: walk 5, cycle 14, two-wheeler 25, bus 18, metro 30, car 22 km/h; `wfh`/0 km → 0), `exercise = outdoorExerciseMinutes / 60` (≤ 3 h).

Dose proxy: `Σ hours × concentration × activityMultiplier × protection`.
- Activity multipliers (relative inhalation): home 1.0, commute 1.5 (walk/cycle/two-wheeler 1.5; enclosed 1.2), exercise 4.0.
- Outdoor concentration: current PM2.5 (or the forecast mean for the user's segment time when known).
- Indoor concentration = outdoor × I/O ratio: windows open 0.9; windows closed 0.6; closed + HEPA/DIY 0.3 (uncertainty bands: ±; see below). Baseline assumes windows open at home unless severity ≥ 3 (assume "sometimes" → 0.75).
- Protection: N95 on commute/exercise segment → factor 0.2 (range 0.1–0.5 depending on fit); none → 1.0.
- `SimEffect` kinds: `windows-closed-peak`, `purifier`, `n95-commute`, `n95-exercise`, `shift-exercise-window`, `skip-outdoor-exercise`, `commute-mode:<mode>`, `wfh-day`.
- Compute `baseline` and `withPlan` for **low / mid / high** parameter sets (uncertainty on I/O ratios and protection factors). Report `% reduction` = `1 − withPlan/baseline` as `{low, mid, high}` ordered ascending, rounded to nearest 5 %.
- Guarantees (property tests): monotonic (adding an effect never increases dose); `0 ≤ reduction ≤ 100`; `low ≤ mid ≤ high`; zero-hour segments handled; deterministic.
- UI must display the model's assumptions list (from `exposureAssumptions()`), and "education, not medical advice".

### 4.8 Severity-of-day summary
`summarise(snapshot, standard)` → `{ level, label, index, dominantPollutant, whoRatio, trend: 'improving'|'steady'|'worsening' }`; trend = compare mean of next 6 h vs the last-3-h mean (±15 % threshold).

---

## 5. Services & adapters

### 5.1 `AirQualityProvider` (port) and `OpenMeteoProvider` (adapter)
```ts
interface AirQualityProvider {
  geocode(query: string, signal: AbortSignal): Promise<GeoResult[]>;
  fetchSnapshot(lat: number, lon: number, signal: AbortSignal): Promise<AirSnapshot>;
}
```
Endpoints (fixed hosts; query-string built with `URL`/`URLSearchParams`, never string concatenation):
- Geocoding: `https://geocoding-api.open-meteo.com/v1/search?name={q}&count=5&language=en&format=json`
- Air quality: `https://air-quality-api.open-meteo.com/v1/air-quality?latitude={lat}&longitude={lon}&current=us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone&hourly=pm10,pm2_5,us_aqi&forecast_days=2&past_days=1&timezone=auto`
- Weather (optional): `https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&timezone=auto`

Verify field/parameter names against the official Open-Meteo docs at build time. Map provider JSON → internal `AirSnapshot` via a zod schema (reject/repair unexpected shapes). Timeout via `AbortController`; one retry on network error/5xx with jitter; map failures to `UpstreamError`. **Attribution required**: show "Air-quality data by Open-Meteo.com (CC BY 4.0)" in the footer and Sources page.

### 5.2 Cache (`adapters/memoryCache.ts`)
- LRU + TTL, `max` entries from config, injectable clock; **in-flight coalescing** (`getOrLoad(key, loader)` shares one promise per key).
- Air key: `air:${round(lat,2)}:${round(lon,2)}` (≈ 1 km). Plan key: `plan:${band}:${profileHash}:${lang}:${audience}:${hourBucket}`.
- Negative results are not cached for longer than 30 s.

### 5.3 `LlmClient` (port) & `GeminiClient` (adapter)
```ts
interface LlmClient {
  generateJson<T>(req: { system: string; user: string; schema: JsonSchema; maxOutputTokens: number; signal: AbortSignal }): Promise<unknown>;
  generateText(req: { system: string; user: string; maxOutputTokens: number; signal: AbortSignal }): Promise<string>;
}
```
- Use `@google/genai` with `responseMimeType: 'application/json'` and a `responseSchema` for plans; low temperature (≈ 0.3) for plans, ≈ 0.4 for chat.
- Set safety settings to Google's defaults or stricter; handle blocked/empty responses as `LlmError`.
- Timeout (config), one retry on 429/5xx with backoff; never retry on 4xx validation errors.
- If `GEMINI_API_KEY` is empty, inject a `NullLlmClient` that throws `LlmUnavailable` → fallback path (log once at boot).
- Never log prompts or completions.

### 5.4 Fallback plan (`services/fallbackPlan.ts`)
Deterministic composer: picks `candidateActions` in rank order, fills `personalisedWhy` from the library's `basis` plus profile-aware templates (translations for en/hi/te in `knowledge/translations.ts`). Output is schema-identical to the AI plan with `source: 'rules-fallback'`. It is the **reference implementation** the LLM output is compared with in `npm run eval`.

---

## 6. API contracts (zod schemas live in `src/shared/schemas.ts`)

All routes: JSON, `Content-Type: application/json`, body limit 16 KB, `X-Request-Id` echoed. Error shape:
`{ "error": { "code": "VALIDATION_ERROR" | "UPSTREAM_UNAVAILABLE" | "RATE_LIMITED" | "INTERNAL", "message": string, "requestId": string } }`

| Method & path | Request | Response |
|---|---|---|
| `GET /api/health` | — | `{ status:"ok", version, uptimeS }` (no secrets, no deps check) |
| `GET /api/ready` | — | `{ llm: "configured"|"absent", cache: {size} }` |
| `GET /api/geocode?q=` | `q` 2–80 chars, trimmed | `{ results: [{ id, name, admin1?, country, countryCode, lat, lon, timezone }] }` |
| `GET /api/air?lat=&lon=` | lat ∈ [−90,90], lon ∈ [−180,180] | `AirResponse` `{ location, fetchedAt, current:{pm25,pm10,no2?,o3?,co?,so2?,usAqi?}, hourly:[{time,pm25,pm10}], summary }` |
| `POST /api/plan` | `PlanRequest` | `PlanResponse` |
| `POST /api/chat` | `ChatRequest` | `{ reply: string, source: "ai"|"unavailable" }` |
| `POST /api/impact/commute` | `{ distanceKmOneWay, daysPerWeek, from, to, occupancyFrom?, occupancyTo?, weeks? }` | `CommuteSwapResult` |

```ts
PlanRequest = {
  location: { lat, lon, label (≤80), countryCode?: string(2), timezone?: string },
  manualReading?: { pm25?: number (0..1000), usAqi?: number (0..500) },
  standard?: 'IN_NAQI'|'US_AQI',
  profile: Profile,
  audience: 'family'|'community',
  community?: { type:'rwa'|'school'|'workplace', size:'<50'|'50-300'|'300+' },
  language: 'en'|'hi'|'te'
}
PlanResponse = {
  source: 'ai'|'rules-fallback',
  generatedAt: string,
  language: string,
  snapshot: { level, label, index, standard, whoRatio, trend, current, stale: boolean },
  windows: { cleanest?, worst?, exerciseBest? },
  risk: { household: number, groups: [{group, level, label}] },
  headline: string, situationSummary: string,
  routine: { morning: PlanItem[], daytime: PlanItem[], evening: PlanItem[] },
  indoor: PlanItem[], sustainable: PlanItem[],
  familyNotes: [{ group, note }], communityNote?: string,
  exposure: { baselineLabel, withPlanLabel, reductionPct:{low,mid,high}, assumptions: string[] },
  disclaimers: string[], sources: string[]
}
PlanItem = { actionId, title, how, why, timing, effort, budgetTier, impact:{ kind, reduces, rangePct?, qualitative?, computedText?, confidence, basis }, sourceIds: string[] }
```
`computedText` is rendered by code (e.g., "Saves about 3.2–7.1 kg CO₂e per week on your commute").

---

## 7. LLM integration details
See `docs/PROMPTS.md` for exact prompts, schema, sanitiser and injection defences. Implementation checklist:
- Prompt builder is a **pure function** `(facts) => {system, user}`; snapshot-tested.
- `sanitize(text)`: NFKC normalise, strip control chars, collapse whitespace, cap length, neutralise delimiter tokens (`<user_input>`, code fences, role markers).
- Post-LLM validation: zod parse → every `actionId` ∈ candidates → length caps → strip any digits-with-% claims not present in context (`containsUngroundedNumbers()` heuristic; if hit, replace field with fallback text for that item).
- Language: pass `language` as an allow-listed enum; instruct JSON keys remain English.
- Observability (without content): log `llm_latency_ms`, `llm_outcome` ("ok"|"timeout"|"invalid"|"blocked"|"unavailable"), `plan_source`, `cache_hit`.

---

## 8. Security implementation

| Area | Implementation |
|---|---|
| Input validation | zod on every route (query, body); strict objects (`.strict()`), enums, numeric ranges, string length caps; reject unknown keys |
| HTTP headers | `helmet` with CSP: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'`; HSTS; `Referrer-Policy: no-referrer`; `Permissions-Policy: geolocation=(self), camera=(), microphone=()`; `X-Content-Type-Options: nosniff` |
| Rate limiting | `express-rate-limit`: global API limiter + stricter limiter on `/api/plan` and `/api/chat` (LLM cost control); trust proxy configured for Cloud Run |
| CORS | none (same origin). No wildcard. |
| Body/size | JSON limit 16 KB; upstream response size caps; query length caps |
| SSRF | Outbound only to the three Open-Meteo hosts + Gemini SDK; no user-supplied URLs anywhere |
| XSS | Client uses `textContent`/`createElement`; no `innerHTML`; CSP forbids inline script/style; sanitised LLM text is still rendered as text |
| Prompt injection | See `PROMPTS.md §6`; no tools/side effects given to the LLM; output validated; chat scope-limited |
| Secrets | Env only; Secret Manager on Cloud Run; `.env` git-ignored; gitleaks-style pattern check in CI (simple grep script acceptable); no keys in client |
| Logging | pino redaction (`req.headers.authorization`, cookies); no bodies; coordinates not logged |
| Errors | One handler; generic messages; request id; no stack in responses |
| Dependencies | Lockfile committed; `npm audit --omit=dev --audit-level=high` in CI; Dependabot config; minimal deps |
| Container | Multi-stage build; `node:22-slim` (or distroless); non-root user; read-only FS friendly; `HEALTHCHECK` |
| Privacy | No accounts/DB; localStorage opt-in only; "Forget my data" button |

Write `docs/SECURITY.md` summarising the above, a threat table (STRIDE-lite) and the OWASP Top-10-for-LLM mapping (prompt injection, insecure output handling, excessive agency, sensitive info disclosure, model DoS).

---

## 9. Efficiency
- Client bundle: esbuild `--minify --target=es2020`; budget check script fails CI if JS > 60 KB gzip or CSS > 15 KB gzip.
- Server: `compression`, `ETag`, `Cache-Control: public, max-age=31536000, immutable` for hashed assets, `no-cache` for HTML.
- Caching & coalescing per §5.2; plan cache per §1.1; static fallback is O(ms).
- LLM cost control: Flash-class model, `maxOutputTokens` cap, compact structured prompt (≤ ~1.5 K input tokens), candidate list limited to ≤ 14 ids, no chat history beyond 6 turns.
- Debounced geocode (300 ms), `AbortController` cancels stale requests, no polling.
- No layout thrash: build DOM fragments, single `replaceChildren`.
- Lazy-init chat module only when opened.
- Cloud Run: `--min-instances=0` (cold start OK), `--concurrency=80`, `--memory=256Mi`, `--cpu=1`.
- Document measured numbers (bundle size, Lighthouse, cache hit rate, p95) in README — only measured values.

---

## 10. Frontend specification

### 10.1 Page structure (single page, progressive disclosure)
```
<a class="skip-link" href="#main">Skip to main content</a>
<header role="banner"> product name · language selector · "About & sources" </header>
<main id="main">
  <section aria-labelledby="where-h">  1. Where are you?  (combobox + "Use my location")
  <section aria-labelledby="who-h">    2. Tell us about your household (fieldsets, details for optional)
  <button type="submit">Get my plan</button>
  <div id="status" role="status" aria-live="polite"></div>
  <section aria-labelledby="air-h">    Today's air (card + chart + data table)
  <section aria-labelledby="plan-h">   Your plan (Routine · Indoor · Sustainable · Family notes)
  <section aria-labelledby="impact-h"> What your choices do (Exposure Simulator + Commute calculator)
  <section aria-labelledby="ask-h">    Ask AirWise (P1)
  <section aria-labelledby="community-h"> Community checklist (P1, print stylesheet)
</main>
<footer> disclaimer · privacy · Open-Meteo attribution · "Forget my data" </footer>
```

### 10.2 Components (each exports `mount(root, deps)` and is unit-testable in jsdom)
- `locationPicker`: ARIA 1.2 combobox pattern (`role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, listbox with options), Arrow/Enter/Escape support, debounced fetch, results announced via live region ("5 results").
- `profileForm`: native `<fieldset>/<legend>`, `<label for>`, `inputmode="numeric"`, units in labels, `aria-describedby` for help and errors; optional sections inside `<details>`.
- `airCard`: severity as large text + icon + label + colour; PM2.5, PM10, WHO ratio; "updated N min ago"; trend text.
- `chart`: SVG line chart of next-24 h PM2.5 with shaded cleanest/worst windows, `role="img"` + `aria-labelledby` summary, **adjacent visually-hidden-toggleable `<table>`** of hourly values ("Show data table" button, `aria-expanded`). Patterns for colour-blind users (dash styles/labels, not colour alone).
- `plan`: ordered sections; each item is an `<article>` with `<h3>`, chips (when/effort/cost), impact chip, `<details>` "Why this works" (basis + source links to `#sources`). Skeleton + `aria-busy` while loading.
- `simulator`: two bars ("Your usual routine" / "With this plan") with numeric text equivalents; P1 toggles (`<input type="checkbox">` per action) update `aria-live="polite"` result; shows assumptions in `<details>`.
- `commute` calculator: from/to selects, distance/days numerics, result text with range + assumptions.
- `chat`: `role="log"` with `aria-live="polite"`, labelled textarea, character counter, Enter to send/Shift+Enter newline, disabled-with-reason states.
- `community`: print stylesheet (`@media print`: hide forms/chat, black-on-white, URLs expanded) + "Copy summary" button (announces success).
- `sources`: table of impact factors, ranges, confidence, source ids → references; assumptions; limitations.

### 10.3 Accessibility checklist (WCAG 2.2 AA) — design-time constraints
- Document language `lang="en"`; generated content container gets `lang` of selected language.
- Single `<h1>`; logical heading order; landmarks `header/main/footer/nav`.
- All interactive elements are native or have complete ARIA; focus order matches DOM; **visible focus indicator ≥ 3:1**, `:focus-visible` outline 3 px with offset; no keyboard traps; target size ≥ 24×24 CSS px (aim 44).
- Colours: text ≥ 4.5:1, UI components/graphics ≥ 3:1; severity never colour-only.
- Reflow at 320 px width and 400 % zoom with no horizontal scroll (except data table in its own scroll region with `tabindex="0"` and label).
- Respect `prefers-reduced-motion` (no animations when set), `prefers-color-scheme`, `forced-colors`.
- Forms: errors identified in text, linked via `aria-describedby`, error summary focus on submit failure; no placeholder-as-label; `autocomplete` attributes where relevant.
- Dynamic updates announced through one polite live region; loading states use `aria-busy`.
- No time limits; no auto-playing content; no flashing.
- Plain-language copy (≈ grade 8); abbreviations expanded on first use (`<abbr>`).
- Write `docs/ACCESSIBILITY.md` with the conformance statement, automated results and manual test log (keyboard-only, one screen reader, 200/400 % zoom, high-contrast).

### 10.4 Client state
Single in-memory store (`state.ts`) with typed actions; no framework. Optional `localStorage` persistence only when "Remember on this device" is on; wrap in try/catch; version the stored schema; validate on load with the shared zod schema.

---

## 11. Testing implementation
See `docs/TEST_PLAN.md` for the full matrix. Minimum structure:
- `tests/unit/domain/*` (aqi, risk, windows, actions, exposure, emissions, profile, sanitize, schema, cache)
- `tests/integration/*` (routes with `supertest`, fake providers; rate limit; headers; error shapes; fallback path; injection attempts)
- `tests/a11y/*` (jsdom + axe on built HTML and rendered states; component keyboard tests)
- `scripts/prompt-eval.ts` (offline evals; optional live Gemini run when key present, never in CI by default)
- Coverage gates in `vitest.config.ts` (lines 85, branches 80; `domain/` 95).

---

## 12. CI/CD & deployment

`.github/workflows/ci.yml` (on push + PR): checkout → setup-node 22 (npm cache) → `npm ci` → `npm run lint` → `npm run typecheck` → `npm run test:cov` → `npm run build` (incl. bundle budget) → `npm run audit:ci` → `docker build` (smoke) → upload coverage summary artifact.

Dockerfile (multi-stage): build stage `npm ci && npm run build`; runtime stage copies `dist/`, `public/`, prod deps only (`npm ci --omit=dev`), `USER node`, `ENV NODE_ENV=production`, `EXPOSE 8080`, `HEALTHCHECK` hitting `/api/health`.

Cloud Run deploy (document in README; script `scripts/deploy.sh`):
```bash
gcloud run deploy airwise \
  --source . --region asia-south1 --allow-unauthenticated \
  --set-env-vars NODE_ENV=production,GEMINI_MODEL=<model> \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest \
  --memory 256Mi --concurrency 80 --min-instances 0 --max-instances 5
```
Smoke test after deploy: `/api/health`, load `/`, generate a plan for a known city. Put the live URL in the README header.

---

## 13. Build phases with exit gates
Time budget assumes ~12 days. Each gate: run `npm run verify`, tick DoD items, append `docs/PROGRESS.md`.

| Phase | Deliverables | Exit criteria |
|---|---|---|
| **0. Scaffold** (day 1) | Repo, TS strict, eslint/prettier, vitest, CI, Dockerfile skeleton, `/api/health`, config, logger, security middleware shell, `docs/ASSUMPTIONS.md`, `docs/PROGRESS.md` | CI green; `docker build` ok; health test passes |
| **1. Domain core** (days 2–3) | `aqi`, `risk`, `windows`, `profile`, `actionLibrary`, `impactFactors`, `emissions`, `exposure`, `sources` + exhaustive unit/property tests | `domain/` coverage ≥ 95 %; golden AQI tests pass; library integrity tests pass |
| **2. Services & API** (days 4–6) | `OpenMeteoProvider`, cache, `LlmClient`+`GeminiClient`+`NullLlmClient`, prompt builders+sanitiser, `planService`, fallback plan, routes, validation, rate limits, error handler | Integration tests green incl. fallback, injection, validation, headers; plan p95 measured |
| **3. Frontend** (days 6–9) | All P0 components, chart + table, simulator, commute calculator, a11y baseline, responsive CSS, print CSS | axe 0 violations on all states; keyboard-only flow works; bundle budgets met |
| **4. P1 features** (day 9–10) | Chat, community mode, languages, myths card, simulator toggles | Tests for each; DoD P1 items ticked |
| **5. Hardening** (day 10–11) | Security review pass, perf pass, error-state polish, Lighthouse, manual a11y log, dependency audit | `SECURITY.md`, `ACCESSIBILITY.md` complete with evidence; Lighthouse targets met |
| **6. Docs & deploy** (day 12) | README (architecture, run, test, deploy, limitations, how prompts were structured), `SOURCES.md`, ADRs, blog/LinkedIn draft, Cloud Run deploy + smoke test | Live URL works; DoD fully ticked with evidence; final `verify` green |

P2 stretch (only if everything above is green): SSE streaming for chat, boundary-layer/wind "stagnation" note, PWA offline shell, UI translation.

---

## 14. Required documentation outputs (the agent writes these)
`README.md`, `docs/ARCHITECTURE.md` (mermaid diagrams), `docs/SECURITY.md`, `docs/ACCESSIBILITY.md`, `docs/SOURCES.md`, `docs/ASSUMPTIONS.md`, `docs/PROGRESS.md`, `docs/adr/*.md` (stack choice, LLM-grounding approach, fallback strategy), `docs/SUBMISSION.md` filled in with live URL, repo link, blog/LinkedIn text. See `SUBMISSION.md` for the README template.
