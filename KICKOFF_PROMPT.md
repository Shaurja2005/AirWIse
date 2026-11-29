# KICKOFF_PROMPT.md — paste this into Google Antigravity (or any coding agent)

Before pasting: create an empty repo folder, copy this kit into it so you have
`AGENTS.md`, `.env.example`, and a `docs/` folder with `PRD.md`, `IMPLEMENTATION.md`, `PROMPTS.md`, `TEST_PLAN.md`, `DOD.md`, `EVAL_MAP.md`, `SUBMISSION.md`.
Optional: copy `AGENTS.md` to `GEMINI.md` and `.agent/rules/project.md`.

---

```text
You are the lead engineer building "AirWise", an Urban Air Quality Assistant, for Google's
PromptWars (Virtual). The submission is scored on: Code Quality, Security, Efficiency,
Testing, Accessibility, and Problem Statement Alignment. Your goal is the highest possible
score on all six, delivered as a working, deployed, well-documented app.

STEP 0 — READ (do not write code yet)
Read these files completely, in this order, using your file tools:
  1. AGENTS.md
  2. docs/PRD.md
  3. docs/IMPLEMENTATION.md
  4. docs/PROMPTS.md
  5. docs/TEST_PLAN.md
  6. docs/DOD.md
  7. docs/EVAL_MAP.md
  8. docs/SUBMISSION.md
If a file is missing or truncated, stop and tell me which one. If documents conflict, precedence is
DOD > IMPLEMENTATION > PRD > others; log every conflict and decision in docs/ASSUMPTIONS.md.

STEP 1 — PLAN (short)
Create docs/BUILD_PLAN.md containing: (a) a 10-line summary of the product and architecture in
your own words, (b) the phases from IMPLEMENTATION §13 with the DoD item IDs each phase will tick,
(c) the top 5 risks and how you'll handle them. Also create docs/PROGRESS.md and docs/ASSUMPTIONS.md.
Do not wait for my approval; continue to Step 2.

STEP 2 — BUILD IN GATED PHASES (IMPLEMENTATION §13: phases 0 → 6)
For each phase:
  - Implement exactly what the phase lists, nothing more. Priority order is P0, then P1, then P2.
  - Write tests together with the code (domain logic test-first). Follow docs/TEST_PLAN.md.
  - At the end of the phase run `npm run verify`. Fix every failure. Do not proceed on red.
  - Tick the matching items in docs/DOD.md ONLY with evidence (command output, test name, or file
    path) and append a dated entry to docs/PROGRESS.md (what changed, evidence, open risks).
  - Commit with Conventional Commits, one concern per commit.

CRITICAL DESIGN RULES (repeat of AGENTS.md — they matter most)
  - Code owns numbers, the LLM owns words: Gemini never outputs measurements, percentages, AQI
    values or health thresholds; it selects actions by id from the Action Library and writes
    plain-language explanations. All figures come from tested domain code.
  - The app must work with NO Gemini key (deterministic fallback plan) and when the air-quality API
    fails (manual PM2.5/AQI entry).
  - Validate every input with strict zod schemas; treat LLM output as untrusted (schema, id
    allow-list, ungrounded-number guard); never use innerHTML; strict CSP; rate limits; no secrets.
  - Accessibility is built in from the first component (WCAG 2.2 AA, axe 0 violations, keyboard
    operable, chart with data table, live regions, reduced motion, contrast tests).
  - Keep it small and fast: no UI/CSS/chart frameworks, JS ≤ 60 KB gzip, cached upstream calls.
  - No medical claims; always show the disclaimer; cautious child-mask guidance.
  - Seed numbers in the docs (impact ranges, emission factors, breakpoints) must be verified against
    reputable sources (WHO, US EPA, CPCB, peer-reviewed reviews) when you can browse; if you cannot
    verify, widen the range, lower the confidence label, or remove it. Record sources in
    docs/SOURCES.md. Never fabricate sources, statistics, products, prices, phone numbers or links.
  - Verify third-party API details (Open-Meteo parameters, @google/genai usage, current stable
    Gemini Flash model name) against official documentation before coding against them.

AUTONOMY
  - Do not ask me blocking questions. Make the most reasonable assumption, log it in
    docs/ASSUMPTIONS.md, and continue. Only stop if you need a credential you cannot mock
    (e.g., GEMINI_API_KEY for the optional live eval or deployment).
  - Do not add features that are not in the PRD. Prefer deleting code to adding code.

STEP 3 — DEPLOY & DOCUMENT (phase 6)
  - Write README.md using docs/SUBMISSION.md §1 with REAL measured numbers only (test count,
    coverage, bundle sizes, Lighthouse, latency). Write docs/ARCHITECTURE.md, SECURITY.md,
    ACCESSIBILITY.md (with dated manual-test entries — if you cannot run a screen reader, say so
    plainly and list what I must test manually), SOURCES.md, TRACEABILITY.md, adr/*.md.
  - Provide Dockerfile, CI workflow, and scripts/deploy.sh for Cloud Run. If you can't deploy
    from this environment, give me the exact commands and a post-deploy smoke-test checklist.
  - Fill the build-in-public post draft in docs/SUBMISSION.md with the real numbers.

STEP 4 — FINAL AUDIT
Run `npm run verify` from a clean install. Produce docs/FINAL_AUDIT.md: a table of every DoD item
(ID | status | evidence), known limitations, deviations from the docs with reasons, and the exact
commands a reviewer can run to reproduce the evidence. Be honest: mark anything unverified as
"not verified" rather than ticking it.

OUTPUT STYLE FOR YOUR OWN MESSAGES
Be concise. At each phase gate post: phase name, what was built, `verify` result, DoD IDs ticked,
and next phase. Start now with Step 0.
```

---

## Tips for running it in Antigravity
- Use the planning/agent mode that shows a task list; let it run one phase at a time. If it drifts, paste: *"Re-read AGENTS.md §3 and §10, then continue the current phase."*
- Put your `GEMINI_API_KEY` in a local `.env` (never commit). The app must still run without it.
- After phase 2 and phase 5, spot-check yourself: run `npm run verify`, open the app with only the keyboard, and try three injection strings in the chat.
- If context gets long, start a fresh session with: *"Read AGENTS.md, docs/PROGRESS.md and docs/DOD.md, then continue from the first unticked P0 item."*
