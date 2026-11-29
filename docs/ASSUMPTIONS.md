# Assumptions and conflicts

Precedence used when documents disagree: `DOD.md` > `IMPLEMENTATION.md` > `PRD.md` > other docs.

| Date | Topic | Decision |
|---|---|---|
| 2026-11-27 | Docs lived in the repo root, not `docs/` | Moved the specification set into `docs/` so the layout matches `IMPLEMENTATION.md` §2. `AGENTS.md` stays at the root. |
| 2026-11-27 | `GEMINI_MODEL` example was `gemini-2.5-flash` | Official deprecation note (ai.google.dev, checked 2026-11-27) says new projects should use current Gemini 3 Flash models and that 2.5 access is limited. Default is `gemini-3.8-flash`. Override with env. |
| 2026-11-27 | Local Node is v24; spec pins Node 22 LTS | `engines` is `>=22`. Docker and CI use `node:22`. |
| 2026-11-27 | US AQI PM2.5 breakpoints | Implemented from EPA Technical Assistance Document EPA-403/B-26-003 (May 2026) and 40 CFR Appendix G: 0.0–9.0, 9.1–35.4, 35.5–55.4, 55.5–125.4, 125.5–225.4, 225.5–325.4 (AQI 500). Values above 325.4 clamp to 500. Concentrations are truncated to 1 decimal before the index, then the index is rounded. |
| 2026-11-27 | NAQI formula | CPCB bands are implemented as the contiguous breakpoints in `IMPLEMENTATION.md` §4.1 so the golden tests hold. The UI labels the current-hour index "indicative". |
| 2026-11-27 | Dominant pollutant tie | If PM2.5 and PM10 sub-indices match, PM2.5 is reported as dominant. |
| 2026-11-27 | Car occupancy vs bus/metro | Emission factors for bus, metro, and two-wheelers are already per person. Occupancy divides only `car` and `electric-car`. Applying it to every mode would double-count passengers. |
| 2026-11-27 | Petrol kg/L | Seed text said ≈ 2.3. EPA's gasoline factor is 8.89 kg CO2 per US gallon, which is 2.35 kg/L. Code uses 2.35. |
| 2026-11-27 | Idle fuel and transport factors | Kept as wide ranges. They are order-of-magnitude engineering ranges, not a city inventory. See `docs/SOURCES.md`. |
| 2026-11-27 | Weather endpoint | Open-Meteo weather is optional in the spec and is not called. Plans do not depend on temperature. |
| 2026-11-27 | Exposure toggles | Interactive simulator toggles call `POST /api/impact/exposure`, which runs the same domain function. The client does not reimplement the formula. This route is an addition to the §6 table so numbers stay in code. |
| 2026-11-27 | Hindi and Telugu | Drafted as plain-language translations. A native-speaker review is still recommended before treating the copy as final. |
| 2026-11-27 | `verify` script | Kept exactly as lint + typecheck + test:cov + build + audit:ci. Secret scanning and hygiene greps run in CI and as unit tests so the script definition does not drift. |
| 2026-11-27 | Test file length | ESLint `max-lines` applies to `src/`. Table-driven tests are exempt so a golden matrix can live in one file. |
| 2026-11-27 | Typed errors | Live in `src/shared/errors.ts` so domain code can throw `ValidationError` without importing the HTTP layer. |
| 2026-11-27 | Commute-mode exposure | A mode change that would raise the dose proxy is ignored. Protective actions must not increase exposure. |
| 2026-11-27 | Screen reader | This environment cannot drive NVDA/VoiceOver. Manual screen-reader status stays "not verified" until a person records it. |

No blocking credential is required to build or test. A Gemini key is optional and is never read from the repo.
