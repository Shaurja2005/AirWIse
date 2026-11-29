# Architecture — AirWise

## 1. High-level overview

AirWise uses a layered **ports-and-adapters** architecture:

```mermaid
flowchart LR
  U["Browser (ES2022 TS + semantic HTML + CSS)"] -->|/api/geocode| R
  U -->|/api/air| R
  U -->|/api/plan| R
  U -->|/api/chat| R
  U -->|/api/impact/commute| R
  U -->|/api/impact/exposure| R
  subgraph S["Express Server (src/server)"]
    R["Routes + zod strict validation"] --> SV["Services (airQuality, plan, chat)"]
    SV --> D["Pure Domain (aqi, risk, windows, actions, exposure, emissions)"]
    SV --> C[("MemoryCache (LRU + TTL + coalescing)")]
    SV --> P1["OpenMeteoProvider"]
    SV --> P2["GeminiClient / NullLlmClient"]
  end
  P1 --> OM[("Open-Meteo APIs")]
  P2 --> G[("Gemini API")]
```

## 2. Layering rules (enforced by ESLint)

- `src/server/routes/` — HTTP parsing, zod validation, error delegation (`next(err)`).
- `src/server/services/` — Orchestration, caching, LLM/fallback coordination.
- `src/server/domain/` — **Pure functions only**: no I/O, no `Date.now()`, no `process.env`, no imports from `routes/`, `services/`, or `adapters/`.
- `src/server/adapters/` — Concrete implementations (`OpenMeteoProvider`, `GeminiClient`, `NullLlmClient`, `MemoryCache`, `SystemClock`) behind interfaces so tests inject deterministic fakes.
- `src/shared/` — Shared TypeScript types, strict zod schemas, typed error classes, named constants with units.

## 3. Plan pipeline (`POST /api/plan`)

```mermaid
sequenceDiagram
  participant Browser
  participant PlanRoute
  participant PlanService
  participant Domain
  participant Gemini
  Browser->>PlanRoute: POST /api/plan (PlanRequest)
  PlanRoute->>PlanService: generatePlan(req)
  PlanService->>Domain: summarise + findWindows + filterActions
  alt Cache Hit
    PlanService-->>Browser: Cached PlanResponse
  else Cache Miss
    PlanService->>Gemini: generateJson (structured schema, candidate ids only)
    alt Valid JSON + allow-listed ids
      PlanService->>Domain: simulateExposure + buildItemImpact (code-owned numbers)
      PlanService-->>Browser: PlanResponse (source: "ai")
    else Timeout / Error / Invalid / Missing Key
      PlanService->>Domain: buildFallbackPlan (en/hi/te static strings)
      PlanService-->>Browser: PlanResponse (source: "rules-fallback")
    end
  end
```

## 4. Client architecture

Framework-free TypeScript bundled with `esbuild` (`scripts/build-client.mjs`):
- Single pub-sub store (`src/client/state.ts`).
- Modular components (`src/client/components/`): `locationPicker`, `profileForm`, `airCard`, `chart` (hand-rolled SVG + toggleable data table), `plan`, `simulator`, `commute`, `chat`, `community`, `sources`.
- Zero `innerHTML`, zero runtime CSS/JS frameworks.
