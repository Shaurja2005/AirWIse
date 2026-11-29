# PRD — AirWise: Urban Air Quality Assistant

| Field | Value |
|---|---|
| Version | 1.0 |
| Status | Approved for build |
| Challenge | Google PromptWars (Virtual) — "Urban Air Quality Assistant" |
| Build window | ~12 days (see `IMPLEMENTATION.md §13`) |

## 1. Problem statement (verbatim from the challenge)
> Create a GenAI-powered assistant that helps families and communities navigate severe winter smog and urban air pollution. The application should suggest low-emission daily routines, indoor air quality hacks, and sustainable alternatives tailored to their location and lifestyle, while clearly explaining the direct impact of their choices.

### 1.1 Alignment matrix (every phrase must map to a shipped feature)
| Phrase in the statement | Feature(s) | Requirement IDs |
|---|---|---|
| "families" | Household profile (children, elderly, pregnancy, respiratory/cardiac conditions) → risk-adjusted guidance per group | FR-3, FR-6 |
| "communities" | Community Mode: printable action checklist for RWAs, schools, workplaces | FR-11 |
| "severe winter smog" | Live + 24 h forecast PM2.5/PM10, 6-level severity ladder, best/worst time windows, winter-specific actions (heating, burning, inversion-aware ventilation) | FR-2, FR-4, FR-5 |
| "low-emission daily routines" | Time-of-day routine (morning / daytime / evening) + commute swap suggestions | FR-6, FR-8 |
| "indoor air quality hacks" | Indoor action set: window timing, purifier sizing, DIY Corsi–Rosenthal box, cooking, wet cleaning, smoke-source avoidance | FR-6, FR-7 |
| "sustainable alternatives" | Clean cooking, public transport, carpool, non-burning warmth, long-term EV | FR-6, FR-8 |
| "tailored to location" | Geocoded city/locality or device location → local air data, local-time windows, AQI standard by country | FR-1, FR-2 |
| "tailored to lifestyle" | Commute mode/distance, outdoor exercise, cooking fuel, heating, budget, home type, purifier ownership | FR-3 |
| "clearly explaining the direct impact" | Impact chips on every action + **Routine Exposure Simulator** (before/after daily exposure) + commute emissions calculator + plain-language "why" | FR-7, FR-8, FR-9 |

## 2. Vision & goals
**Vision:** Anyone, in any language, in under 60 seconds, learns *what the air is like right now, what to do about it today, and exactly how much each choice helps.*

**Goals**
- G1. Deliver a personalised daily plan within ≤ 60 s of first load and ≤ 6 s generation time (p95, warm cache).
- G2. Make impact legible: every recommendation shows *what it reduces* (exposure or emissions), *by roughly how much* (a range, never a fake-precise number), and *how confident we are*.
- G3. Be trustworthy: numbers from tested code, wording from the LLM, safe fallbacks, honest limitations.
- G4. Be inclusive: WCAG 2.2 AA, low-bandwidth friendly, multiple output languages, plain-language reading level (≈ grade 8).
- G5. Be a model submission on code quality, security, efficiency, testing, accessibility.

**Non-goals (v1)**
- No user accounts, no server-side storage, no push notifications.
- No medical diagnosis, no symptom checker.
- No indoor sensor integration, no maps/heatmaps, no native mobile app.
- No e-commerce/product recommendations by brand or price.

## 3. Users & personas
| Persona | Context | Needs | Success looks like |
|---|---|---|---|
| **Meera, 34** — parent of a 6-yr-old and a 68-yr-old father-in-law, Delhi-NCR apartment, drives 12 km to work | Smog season, worried, limited time, ₹ budget-conscious | "What do I do today, concretely? Is school outdoor play OK? Which purifier steps are worth it?" | Opens app, gets a clear Today plan with child/elder notes and a cheap indoor fix |
| **Ravi, 52** — RWA secretary of a 300-flat society | Wants collective action, can't brief everyone | A one-page checklist to print/share with residents and guards | Prints Community checklist in two clicks |
| **Aisha, 19** — college student, two-wheeler commuter, rented room, tiny budget | No purifier, no AC | Low-cost hacks, honest masks advice, commute alternatives | Gets budget-appropriate plan and sees emissions saved by metro swap |
| **Screen-reader user / low-vision user** | Any of the above | Fully keyboard/AT operable, chart alternatives | Completes the full flow without a mouse or sight |

## 4. Scope — features & requirements
Priority: **P0** = must ship, **P1** = should ship, **P2** = stretch (only after all P0/P1 DoD items are green).

### FR-1 Location (P0)
- City/locality search via geocoding (debounced autosuggest, keyboard-operable combobox, 5 results).
- "Use my location" button (explicit user gesture; coordinates rounded to 2 decimals before leaving the browser; graceful denial path).
- Show chosen place label + timezone; user can change at any time.
- *Acceptance:* typing "Amaravati" returns candidates incl. country/region; denying geolocation shows a helpful inline message and the search box remains usable; no coordinates are logged server-side.

### FR-2 Live & forecast air quality (P0)
- Current PM2.5, PM10, NO₂, O₃, CO, SO₂ (when available) + 24 h hourly PM2.5/PM10 forecast.
- Severity on a **6-level ladder** using the **Indian National AQI (PM-based)** when country = IN, otherwise **US AQI**; user can switch standard.
- Show "× WHO 24-h PM2.5 guideline (15 µg/m³)" ratio.
- Show data freshness ("updated N min ago") and source attribution (Open-Meteo, CC BY 4.0).
- *Acceptance:* severity is communicated by **text + icon + colour**; unit tests cover every band boundary.

### FR-3 Household & lifestyle profile (P0)
Fields (all optional, sensible defaults, no free-text):
`children (0–12 / 13–17 counts)`, `olderAdults (65+ count)`, `pregnancy (bool)`, `respiratoryOrCardiac (bool)`,
`commuteMode (walk|cycle|two-wheeler|bus|metro|car|wfh)`, `commuteKmOneWay`, `commuteDaysPerWeek`,
`outdoorExerciseMinutes`, `cookingFuel (lpg|induction|png|biomass|other)`, `heating (none|electric|biomass-or-coal|other)`,
`homeType (apartment|independent-house|shared-room)`, `hasPurifier (bool)`, `budget (low|medium|high)`.
- *Acceptance:* form works with keyboard only; every field has a visible label and help text; invalid input shows an error tied via `aria-describedby`; "Remember on this device" is an **opt-in** toggle (localStorage), default off.

### FR-4 Time windows (P0)
- Compute the **cleanest** and **worst** 2-hour windows in the next 24 h (local time) using the forecast; outdoor-exercise window restricted to 06:00–20:00.
- *Acceptance:* deterministic, unit-tested; windows shown as text and highlighted in the chart.

### FR-5 Risk assessment per group (P0)
- Personal risk level = severity level + 1 shift if the household has a sensitive group (cap at top level), shown per group (children, older adults, pregnancy, respiratory/cardiac, general adults).
- *Acceptance:* matrix defined in `IMPLEMENTATION.md §4.2` and covered by table-driven tests.

### FR-6 Personalised daily plan (P0)
- Sections: **Today at a glance**, **Routine (morning / daytime / evening)**, **Indoor air hacks**, **Sustainable alternatives**, **Family notes**, **Community note**.
- Each item: title, when, how-to, personalised "why", effort, cost tier, and an **Impact chip** (FR-7).
- Items come from a curated **Action Library**; the LLM selects and personalises (by id) — it cannot invent actions.
- Fallback when the LLM is unavailable/invalid: deterministic plan from the same library, flagged "Basic plan (AI unavailable)".
- *Acceptance:* plan is generated for ≥ 10 distinct fixture profiles; budget "low" never yields purchases above the tier; severity ≥ Poor always includes N95 guidance + window/ventilation guidance.

### FR-7 Impact explanation per action (P0)
- Impact chip = `{ what it reduces, range, confidence (high/medium/low), basis }`, e.g. "Cuts PM2.5 you breathe indoors by roughly 40–80% (medium confidence) — HEPA filtering, windows closed."
- Ranges only; never single-point certainty. Qualitative items say "qualitative".
- "Why this works" expandable (`<details>`) with a 1–2 sentence mechanism and a link to the source id in the Sources page.
- *Acceptance:* every Action Library entry has `impact`, `confidence`, `basis`, `sourceIds`; test fails if any is missing.

### FR-8 Commute / swap emissions calculator (P0)
- Inputs from profile (+ editable what-if): distance, days/week, from-mode → to-mode, occupancy.
- Output: kg CO₂e saved per week and across a 12-week winter season, as a range, plus plain-language equivalence ("≈ X litres of petrol not burned").
- *Acceptance:* unit-tested with fixed factors; shows assumptions; handles zero/NaN/negative input.

### FR-9 Routine Exposure Simulator (P0 baseline vs plan, P1 interactive toggles)
- Simplified, transparent model of **relative daily PM2.5 exposure**: segments (sleep/home, commute, exercise) × concentration × activity multiplier × protection factor.
- Shows "Your usual routine" vs "With this plan": e.g. "≈ 35% lower (range 22–48%)". P1: user toggles individual actions and sees the number update (`aria-live="polite"`).
- Always displays "Estimate for education, not medical advice" and the model assumptions.
- *Acceptance:* monotonic (adding a protective action never increases exposure); property-tested; low ≤ mid ≤ high ordering always holds.

### FR-10 Ask AirWise (chat follow-up) (P1)
- Short Q&A grounded in the current snapshot + profile + plan. Max 6 turns kept, 500 chars/message, ≤ 150-word replies.
- Refuses off-topic and medical-diagnosis requests politely; resists prompt injection.
- Fallback: shows a friendly "AI unavailable" message with FAQ links.

### FR-11 Community Mode (P1)
- Toggle "For a community (RWA / school / workplace)". Inputs: group type, approximate size.
- Produces a one-page **printable checklist** (print stylesheet) + shareable text summary: school outdoor-activity protocol by severity, non-burning warmth for guards/staff, dust control, carpool board, checking on vulnerable neighbours, how to report open burning (generic wording, no invented phone numbers).

### FR-12 Language (P1)
- Output language selector for plan and chat: English, हिन्दी, తెలుగు (extensible allow-list). UI chrome in English in v1 but string-table ready.
- *Acceptance:* `lang` attribute updated on the generated content container; JSON keys remain English; fallback plan uses translated static strings for the three languages.

### FR-13 Manual reading fallback (P0)
- If the AQ provider fails, user can enter PM2.5 (µg/m³) or AQI manually; plan still works (no forecast windows → generic timing guidance).

### FR-14 Myth-busting card (P1)
Short, sourced facts: indoor plants are not a meaningful purifier; cloth/surgical masks are not equivalent to N95 for PM2.5; ozone-generating "air purifiers" are harmful; dry sweeping resuspends dust; burning incense/mosquito coils adds indoor PM.

### FR-15 Sources & About (P0)
- `/sources` section listing every impact factor, its range, source and confidence; model assumptions; limitations; data attribution; privacy statement.

## 5. Non-functional requirements
| ID | Requirement | Target |
|---|---|---|
| NFR-1 Performance | LCP on mid-range mobile, 4G | ≤ 2.5 s; JS ≤ 60 KB gzip; CSS ≤ 15 KB gzip; no render-blocking third-party |
| NFR-2 Latency | `/api/plan` p95 (warm cache) | ≤ 6 s with LLM, ≤ 300 ms fallback |
| NFR-3 Efficiency | Upstream AQ calls | Cached 10 min per ~1 km cell; in-flight request coalescing; LLM plan cache 30 min per (band, profile-hash, lang, hour) |
| NFR-4 Security | OWASP ASVS L1-aligned; OWASP Top 10 for LLM apps considered | See `IMPLEMENTATION.md §8` |
| NFR-5 Accessibility | WCAG 2.2 AA | Automated axe: 0 violations; manual keyboard + screen-reader pass recorded |
| NFR-6 Reliability | Graceful degradation | No unhandled rejection; every upstream failure has a user-visible recovery path |
| NFR-7 Privacy | Data minimisation | No accounts, no DB, no analytics; coordinates rounded; no body logging |
| NFR-8 Maintainability | Code health | Coverage ≥ 85 % lines / 80 % branches overall, ≥ 95 % for `domain/`; lint/type clean; no file > 300 lines |
| NFR-9 Portability | Run anywhere | `docker run` works with only `PORT` set; Gemini key optional |
| NFR-10 i18n | Output language | en/hi/te for LLM + fallback |

## 6. Content & tone guidelines
- Calm, practical, never alarmist; no shaming ("you should have…"). Respect budget.
- Short sentences, active voice, ≈ grade 8. Avoid jargon; define PM2.5 once ("tiny particles that reach deep into the lungs").
- Always give **a next action**, not just a diagnosis of the air.
- Honest uncertainty: "roughly", ranges, confidence labels.

## 7. Responsible AI & safety
- Disclaimer on plan and chat: general guidance, not medical advice; red-flag symptoms (chest pain, severe breathlessness, wheeze not relieved by usual medicine, fainting) → seek urgent medical care.
- The LLM cannot create numbers or actions outside the library; outputs are schema-validated and id allow-listed.
- Prompt-injection resistant; chat is scope-limited.
- Child mask guidance is cautious: only well-fitting child-sized respirators, otherwise reduce time outdoors.
- Transparency: label output source ("AI-personalised" vs "Basic plan"), show assumptions and sources.

## 8. Data & privacy
- Collected in-session only: location (rounded), household profile, chat messages. Sent to Gemini only as needed for plan/chat; not stored by AirWise.
- localStorage only if the user opts in; one-click "Forget my data".
- Privacy statement in the footer and `/sources`.

## 9. Success metrics
**Product (for the write-up):** time-to-first-plan, % plans served by AI vs fallback, % requests served from cache, plan-generation p95.
**Quality gates (for graders):** `npm run verify` green; axe 0 violations; coverage thresholds met; Lighthouse (mobile) Performance ≥ 90, Accessibility = 100, Best Practices ≥ 95, SEO ≥ 90; `npm audit --omit=dev` no high/critical.

## 10. Assumptions, risks, mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| Gemini quota/latency/outage | Plan fails | Interface + timeout + retry(1) + deterministic fallback + plan cache |
| Open-Meteo outage/rate limit | No data | Cache + manual-entry path + clear error copy |
| Hallucinated health advice | Safety, trust | Action Library + schema + id allow-list + code-owned numbers + disclaimer |
| Impact numbers contested | Credibility | Ranges, confidence labels, sources page, conservative seeds, "estimate" labelling |
| Prompt injection via chat | Safety | Input wrapping, scope limits, output validation, no tools/side effects |
| Agent over-builds | Missed deadline | P0 → P1 → P2 order; DoD gates |
| NAQI formally uses 24 h averages | Accuracy | Label "indicative, based on current hourly reading"; show 24 h mean when available |

## 11. Out of scope for v1 / future
Indoor sensors, push alerts for severity changes, neighbourhood-level hyperlocal sensors, accounts/family sharing, school-district dashboards, UI translation.

## 12. Glossary
**PM2.5/PM10** particles ≤ 2.5/10 µm. **NAQI** India's National AQI (CPCB). **US AQI** US EPA index. **CADR** clean air delivery rate. **HEPA** high-efficiency particulate air filter. **N95/FFP2** filtering respirator classes. **I/O ratio** indoor-to-outdoor particle concentration ratio. **RWA** Resident Welfare Association.
