# ADR 0003: Deterministic fallback & manual air-quality entry

## Status
Accepted (2026-11-30)

## Context
Evaluators or users may run AirWise without a `GEMINI_API_KEY`, during Gemini quota/outages, or when Open-Meteo is unreachable.

## Decision
1. When `GEMINI_API_KEY` is unset, `createLlmClient()` injects `NullLlmClient`; `PlanService` catches `LlmError` / `LlmUnavailable` and calls `buildFallbackPlan()`, returning a schema-identical `PlanResponse` (`source: 'rules-fallback'`).
2. Users can enter a manual PM2.5 (µg/m³) or US AQI (0–500) reading in the UI (`manualReading`), allowing plan generation even if Open-Meteo is unavailable.

## Consequences
- Zero-config local startup (`npm ci && npm run dev`) works immediately without API credentials.
- Graceful degradation across all upstream failure modes.
