# EVAL_MAP.md — How this submission will be judged, and where the evidence lives

## 1. What we know about the evaluation
Official focus areas (from the organiser): **Code Quality, Security, Efficiency, Testing, Accessibility, Problem Statement Alignment**.
Tiers: High / Medium / Low impact. *The tier-to-criterion mapping was not included in the guidelines we have.* Until it is known, treat **all six as scoring criteria** and cover each to a "perfect score" standard; the order below is only a tie-breaker for effort.

Public information about earlier PromptWars editions (third-party pages, not an official rubric) suggests graders also look at: a working live URL, a public GitHub repo, a short explanation of the prompt structure and tools used, a build-in-public post, functionality, and "narrative depth". Treat these as submission hygiene.

Likely automated/AI-assisted review means graders probably **read the repo, run or inspect scripts, and look for explicit evidence**. So: make every claim verifiable, names descriptive, structure obvious, and docs scannable.

## 2. Criterion → what a reviewer looks for → where we provide it

| Criterion | Reviewer questions | Evidence in repo |
|---|---|---|
| **Code Quality** | Clear structure? Readable? Maintainable? Separation of concerns? Types? Lint? Docs? | Layered `src/` (routes→services→domain), ports/adapters, strict TS, ESLint limits (function/file size, complexity), JSDoc, ADRs, `ARCHITECTURE.md` with mermaid, Conventional Commits, no dead code |
| **Security** | Input validation? Secrets? Headers? Injection (XSS, prompt)? Dependency hygiene? Safe errors? Least privilege? | zod strict schemas, helmet+CSP, rate limits, SSRF allow-list, output validation for LLM, injection corpus tests, `SECURITY.md`, `npm audit` in CI, non-root Docker, no secrets, log redaction |
| **Efficiency** | Resource use? Caching? Bundle size? LLM cost control? Latency? | LRU+TTL cache + coalescing, plan cache, token caps, Flash model, ≤ 60 KB JS gz budget enforced in CI, compression/ETag, debounced/cancelled requests, Cloud Run sizing, measured numbers in README |
| **Testing** | Meaningful tests? Coverage? Edge cases? Failure paths? Reproducible? | Unit+integration+a11y+prompt-eval suites, golden AQI values, property tests, thresholds in CI, `TRACEABILITY.md`, `EVAL_RESULTS.md` |
| **Accessibility** | Keyboard? Screen reader? Contrast? Semantics? Reflow? Alt for charts? Language? | Semantic landmarks, ARIA combobox, axe 0 violations (tests), contrast unit tests, chart data table, live regions, reduced motion, forced colors, multi-language output, `ACCESSIBILITY.md` manual log |
| **Problem Statement Alignment** | Does it solve *this* problem for *families and communities* in *winter smog*, with routines, indoor hacks, sustainable alternatives, location + lifestyle tailoring, and explained impact? | PRD alignment matrix → feature screens, Impact chips, Exposure Simulator, Commute calculator, Community Mode, winter-specific actions, README "How each requirement is met" |

## 3. Differentiators (cheap, high signal)
1. **"Code owns numbers, LLM owns words"** — a clear, explainable grounding strategy (shows responsible GenAI).
2. **Deterministic fallback** — app works without Gemini; evaluators who run it without a key still see value.
3. **Impact you can see** — exposure simulator + emissions calculator with ranges and confidence, not vague claims.
4. **Honest uncertainty** — Sources page, assumptions list, "estimate, not medical advice".
5. **Measured claims** — every metric in README is reproducible via a command.
6. **Accessibility evidence** — automated + manual log, chart table alternative.

## 4. Reviewer fast-path (put at the top of README)
```
Live demo: <url>
Run locally:   npm ci && npm run dev        (works without a Gemini key)
Verify all:    npm run verify
Tests:         npm run test:cov   |  npm run test:a11y  |  npm run eval
Architecture:  docs/ARCHITECTURE.md   Security: docs/SECURITY.md   A11y: docs/ACCESSIBILITY.md
Requirements → tests: docs/TRACEABILITY.md   Final audit: docs/FINAL_AUDIT.md
```

## 5. Repo hygiene signals
- Short, accurate README (no marketing fluff); badges only for real CI.
- Consistent naming; no leftover scaffolding; no giant files; no committed build artefacts.
- Scripts for everything a reviewer might run.
- A `LICENSE` (MIT) and `CONTRIBUTING`-lite note not required, but a LICENSE is cheap.
- Keep the repository small and the default branch clean (one primary branch).

## 6. Prioritisation if time runs short
1. All P0 items in DOD sections G (alignment) and F (a11y), B (quality), C (security) — these are visible in the first 5 minutes of review.
2. E (testing) P0 items with the evidence artefacts.
3. D (efficiency) P0 items.
4. P1 features, then P2.
Never trade away tests/accessibility/security for extra features.
