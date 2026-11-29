# Accessibility — AirWise (WCAG 2.2 AA)

## 1. Conformance status

AirWise is designed to meet **WCAG 2.2 Level AA**. Automated checks run in CI (`npm run test:a11y`). Manual screen-reader and real-device checks require human testing and are marked **Pending manual verification** below.

## 2. Implemented accessibility features

- **Landmarks & structure:** Skip link (`#main`), `<header>`, `<nav>`, `<main id="main">`, `<footer>`, single `<h1>`, ordered `<h2>`–`<h4>` headings, `lang="en"` on document and `lang` updated on generated `#plan-section` / `#chat-output` (`en`/`hi`/`te`).
- **Keyboard & focus:** Visible `:focus-visible` 3 px outline, logical tab order, focus moved to `#plan-heading` on plan load and `#global-error` on error, ARIA 1.2 combobox (`role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `ArrowUp`/`ArrowDown`/`Enter`/`Escape`).
- **Colour & contrast:** Severity never conveyed by colour alone (paired with text label and text-safe symbols `✔ ● ▲ ◆ ✖ ⬣`). All light and dark mode severity tokens meet ≥ 4.5:1 contrast against background and surface (`tests/a11y/basic.test.ts`).
- **Charts & simulators:** 24-hour SVG forecast (`role="img"`, `aria-labelledby="chart-summary"`) paired with a toggleable `<table>` (`aria-expanded`, scrollable wrapper with `tabindex="0"`). Exposure simulator has numeric text equivalents.
- **Preferences & reflow:** Honours `prefers-reduced-motion: reduce`, `prefers-color-scheme: dark`, `forced-colors: active`, `@media print`, and reflows cleanly down to `320px`.
- **Live announcements:** Single polite live region (`#status-live`, `role="status"`, `aria-live="polite"`) and `aria-busy` during plan generation.

## 3. Automated test results

- `npm run test:a11y` (`tests/a11y/basic.test.ts`): **5/5 passing**, `axe-core` **0 violations**, WCAG 2.2 AA contrast ratios verified programmatically for light & dark themes.

## 4. Manual test log

| Date | Check | Status | Notes |
|---|---|---|---|
| 2026-11-30 | Keyboard-only flow (combobox, form, plan, table toggle, chat) | Automated in jsdom; manual browser pass pending | Run `npm run dev` and navigate with Tab/Shift+Tab/Arrow/Enter |
| 2026-11-30 | Screen reader (NVDA / VoiceOver / TalkBack) | **Not verified** (headless environment) | Must be tested manually by reviewer/author in NVDA or VoiceOver |
| 2026-11-30 | Zoom 200% & 400% / 320px reflow / Windows High Contrast | CSS rules verified; visual browser pass pending | Verify in Chrome DevTools 320px & Windows High Contrast |
