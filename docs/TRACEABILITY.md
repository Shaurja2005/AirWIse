# Requirements Traceability Matrix

| Requirement | Implementation | Tests | Status |
|---|---|---|---|
| FR-1 Location search & geolocation | `src/server/routes/geocode.ts`, `src/client/components/locationPicker.ts` | `tests/integration/routes.test.ts`, `tests/unit/adapters/openMeteo.test.ts` | Verified |
| FR-2 Live & 24h forecast AQ + standards | `src/server/domain/aqi.ts`, `src/server/routes/air.ts`, `airCard.ts`, `chart.ts` | `tests/unit/domain/aqi.test.ts`, `tests/unit/client/client.test.ts` | Verified |
| FR-3 Household & lifestyle profile | `src/shared/schemas.ts`, `src/client/components/profileForm.ts`, `storage.ts` | `tests/unit/domain/profile.test.ts`, `tests/unit/client/client.test.ts` | Verified |
| FR-4 Cleanest / worst / exercise windows | `src/server/domain/windows.ts`, `src/client/components/chart.ts` | `tests/unit/domain/windows.test.ts` | Verified |
| FR-5 Per-group risk assessment | `src/server/domain/risk.ts`, `src/client/components/plan.ts` | `tests/unit/domain/risk.test.ts` | Verified |
| FR-6 Personalised daily plan + fallback | `src/server/services/planService.ts`, `fallbackPlan.ts`, `actionLibrary.ts` | `tests/unit/services/servicesAndErrors.test.ts`, `tests/integration/routes.test.ts` | Verified |
| FR-7 Impact chips & sources | `src/server/domain/knowledge/impactFactors.ts`, `planImpact.ts`, `plan.ts` | `tests/unit/domain/actionLibrary.test.ts` | Verified |
| FR-8 Commute emissions calculator | `src/server/domain/emissions.ts`, `routes/commute.ts`, `commute.ts` | `tests/unit/domain/emissions.test.ts`, `tests/integration/routes.test.ts` | Verified |
| FR-9 Exposure simulator | `src/server/domain/exposure.ts`, `routes/exposure.ts`, `simulator.ts` | `tests/unit/domain/exposure.test.ts` (220+ seeded property tests) | Verified |
| FR-10 Ask AirWise chat | `src/server/services/chatService.ts`, `routes/chat.ts`, `chat.ts` | `tests/unit/services/servicesAndErrors.test.ts` (injection corpus) | Verified |
| FR-11 Community checklist & print CSS | `src/client/components/community.ts`, `public/styles.css` (`@media print`) | `tests/unit/client/client.test.ts`, `tests/a11y/basic.test.ts` | Verified |
| FR-12 Multi-language (en/hi/te) | `src/server/domain/knowledge/translations.ts`, `plan.ts` (`lang` attr) | `tests/unit/configLoggerPrompts.test.ts`, `tests/integration/routes.test.ts` | Verified |
| FR-13 Manual reading fallback | `src/shared/schemas.ts`, `planService.ts`, `locationPicker.ts` | `tests/unit/services/servicesAndErrors.test.ts`, `tests/integration/routes.test.ts` | Verified |
| FR-14 Myth-busting card | `src/client/components/community.ts` (`mountMythsCard`) | `tests/unit/client/client.test.ts` | Verified |
| FR-15 Sources & About | `src/server/domain/knowledge/sources.ts`, `src/client/components/sources.ts` | `tests/unit/domain/actionLibrary.test.ts`, `tests/unit/client/client.test.ts` | Verified |
| NFR-1 Bundle & efficiency | `scripts/build-client.mjs`, `memoryCache.ts`, `security.ts` | `npm run build`, `tests/unit/adapters/geminiAndCache.test.ts` | Verified |
| NFR-4 Security | `middleware/security.ts`, `prompts/sanitize.ts`, `schemas.ts` | `tests/integration/routes.test.ts`, `tests/unit/security/hygiene.test.ts` | Verified |
| NFR-5 Accessibility (WCAG 2.2 AA) | `public/index.html`, `public/styles.css`, `src/client/components/*` | `tests/a11y/basic.test.ts` (axe + contrast + XSS + reduced motion) | Automated verified; manual screen reader pending |
