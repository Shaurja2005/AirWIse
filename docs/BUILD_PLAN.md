# Build plan

## Product and architecture

AirWise is a single-page assistant for winter smog. A person picks a place, describes their household with structured fields, and gets a daily plan: when the air is cleaner, what to do morning/day/evening, indoor steps, and lower-emission alternatives. Every figure (AQI, exposure change, kilograms of CO2e) is computed in pure TypeScript. Gemini only chooses action ids from a fixed library and writes short explanations. If the model or the air API is down, the same library still produces a plan, and the user can type a PM2.5 reading.

The browser is framework-free HTML, CSS, and a small TypeScript bundle. It talks only to the Express app. Routes validate with zod, services orchestrate, and `domain/` does the math with no I/O. Open-Meteo and Gemini sit behind interfaces. An in-memory LRU cache coalesces air and plan calls. The page is one document: location, household, air card and chart with a data table, plan, exposure simulator, commute calculator, chat, community checklist, and sources.

## Phases and Definition of Done

| Phase | Work | DoD IDs |
|---|---|---|
| 0 Scaffold | Tooling, CI, Docker, config, logger, security headers, `/api/health` | A3, A5, B1, B2, B7, C2, C10 (image), partial A1 |
| 1 Domain | AQI, risk, windows, profile, library, emissions, exposure, sources | B3, B6, E1 (domain), E2, E3, E4, G6 (math) |
| 2 API | Open-Meteo, cache, Gemini, prompts, plan, chat, commute, errors | B4, C1, C3, C5, C6, C7, C8, C11, D1, D2, D4, E5, E6, E7, G9 |
| 3 UI | P0 screens, chart + table, simulator, commute, CSS, bundle budget | C4, D3, D5, D6, F1–F9, G1–G8, G11, G12 |
| 4 P1 | Chat UI, community print, en/hi/te, myths, simulator toggles | G10, F12 |
| 5 Hardening | Security and accessibility docs, contrast, hygiene, Lighthouse if runnable | A4, C9, C10 (SECURITY.md), F5, F10, F11, D7 |
| 6 Docs and deploy | README with measured numbers, ADRs, audit, Cloud Run commands | A2, A6, B8, B9, B10, D8, E8, E9, H1–H5, J |

## Top risks

1. **Gemini quota or outage.** `LlmClient` has a timeout and one retry; any failure returns the rules plan. The app boots with an empty API key.
2. **Invented numbers.** The model output is schema-checked, action ids are allow-listed, and percent/kg/AQI claims that are not in context are replaced with library text.
3. **Contested factors.** Impact is always a range plus a confidence label. Unverified seeds stay wide and are listed on the sources page.
4. **Bundle and coverage gates.** Client code stays dependency-light. Domain tests are table-driven and property-tested so the 95% domain gate is real.
5. **Accessibility regressions.** The page is semantic HTML first. axe, contrast, keyboard, and an XSS-as-text test run in CI. Screen-reader passes that this environment cannot run are marked not verified.
