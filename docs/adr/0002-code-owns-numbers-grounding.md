# ADR 0002: Code owns numbers, LLM owns words

## Status
Accepted (2026-11-30)

## Context
LLMs can hallucinate AQI values, impact percentages, emission factors, or medical thresholds.

## Decision
All numeric calculations (CPCB NAQI, US EPA AQI, WHO ratio, risk shifts, 2-hour windows, exposure dose proxy, commute CO₂e) run deterministically in pure TypeScript under `src/server/domain/`. Gemini only selects `actionId`s from `CANDIDATE_ACTIONS` and writes plain-language explanations, which are zod-validated, allow-listed, and checked by `containsUngroundedNumbers()`.

## Consequences
- Every quantitative claim is unit-tested and traceable to `docs/SOURCES.md`.
- Ungrounded percentages or invented action IDs from the model are automatically stripped or replaced.
