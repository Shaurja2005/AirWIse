# SUBMISSION.md — README skeleton, blog/LinkedIn template, final checklist

## 1. README.md skeleton (agent fills with real, measured data)

```markdown
# AirWise — Urban Air Quality Assistant
> GenAI assistant that helps families and communities navigate severe winter smog with
> location-aware routines, indoor-air hacks and sustainable alternatives — and shows the
> direct impact of every choice.

**Live demo:** <cloud-run-url> · **Repo:** <github-url> · **Post:** <linkedin/blog-url>

## Reviewer fast-path
(copy §4 of docs/EVAL_MAP.md)

## What it does (maps to the problem statement)
| Problem-statement phrase | Where to see it | Test / evidence |
|---|---|---|
| ... fill from PRD §1.1 ... | | |

## Screenshots / demo
(small images in docs/media/)

## How it works
- Architecture diagram (mermaid) + one-paragraph explanation
- "Code owns numbers, LLM owns words": grounding strategy
- Graceful degradation matrix (no key / LLM fail / AQ API fail)

## Impact methodology
Exposure simulator + emissions calculator: formulas, assumptions, ranges, confidence → docs/SOURCES.md

## Quality evidence (measured — paste real output)
| Area | Result | Command |
|---|---|---|
| Tests | N passing | `npm test` |
| Coverage | x % lines / y % branches (domain z %) | `npm run test:cov` |
| Accessibility | axe: 0 violations in N states; Lighthouse A11y xx | `npm run test:a11y` |
| Security | headers, rate limit, injection corpus, audit clean | `npm run verify` |
| Efficiency | JS xx KB gz, CSS xx KB gz; cache hit-rate; plan p95 | `npm run build` / eval |

## Security & privacy
(summary + link to docs/SECURITY.md)

## Accessibility
(summary + link to docs/ACCESSIBILITY.md)

## Run locally
npm ci · cp .env.example .env · npm run dev (Gemini key optional)

## Deploy (Cloud Run)
(exact commands from IMPLEMENTATION §12; secrets via Secret Manager)

## How this was built — prompt structure & tools
- Tools: Google Antigravity (agentic IDE), Gemini API, Open-Meteo
- Prompt structure: AGENTS.md (rules) → PRD → IMPLEMENTATION → PROMPTS → TEST_PLAN → DoD, phased with gates
- What worked / what I corrected (3–5 honest bullets)

## Limitations & responsible use
Estimates not medical advice; NAQI approximation; model assumptions; data latency; English UI.

## Data attribution
Air-quality and geocoding data: Open-Meteo.com (CC BY 4.0).

## License
MIT
```

## 2. Build-in-public post template (LinkedIn / blog)

> Adjust tags/handles to the organiser's current instructions (commonly Google for Developers and Hack2skill).

```text
I just shipped AirWise 🌫️➡️🌿 — a GenAI assistant that helps families and communities get through
severe winter smog.

The problem: "AQI 400" tells you the air is bad. It doesn't tell you what to do at 7 a.m. with a
6-year-old, a car commute and no purifier — or how much any of it actually helps.

What AirWise does
• Pulls live + 24-hour local air data and finds the cleanest window of the day
• Builds a routine tailored to your household, commute, cooking, heating and budget
• Shows the *impact* of each choice (exposure ↓ / emissions ↓) with ranges and confidence
• Works for communities too: a printable RWA/school checklist
• Answers follow-ups in English, हिन्दी and తెలుగు

The design choice I'm proudest of: **code owns the numbers, the LLM owns the words.**
Gemini picks and explains actions from a vetted library; every figure comes from tested code —
and if the model is down, a deterministic plan still works.

Quality evidence (all reproducible):
• 178 tests, 87.5% line coverage (domain 98.4%)
• axe-core: 0 violations
• JS bundle 11.9 KB gzipped (CSS 2.9 KB gzipped)
• Prompt-injection corpus + schema/id allow-listing for LLM output

How I built it: a rules file + PRD + implementation guide + test plan + Definition of Done fed to
Google Antigravity, built in gated phases (domain → API → UI → hardening → deploy).

Live: <url> · Code: <github> 
#PromptWars #GoogleForDevelopers #Hack2skill #GenAI #AirQuality #Accessibility #BuildInPublic
```

Blog outline (if a long-form post is required): 1) Problem & users, 2) Design principles (grounding, fallback, accessibility-first), 3) Architecture, 4) Prompt/agent workflow (what the agent got right/wrong), 5) Testing & security story with numbers, 6) What I'd do next.

## 3. Final submission checklist
- [ ] Live URL opens without login and generates a plan
- [ ] Public repo; default branch clean; README complete with measured data
- [ ] `docs/FINAL_AUDIT.md` shows every P0 item ticked with evidence
- [ ] Post published with the required tags; link added to README
- [ ] Gemini key stored only in Secret Manager; repo scan shows no secrets
- [ ] Submitted before the deadline with all required links in the portal
