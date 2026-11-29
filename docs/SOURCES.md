# Sources, Factors & Limitations

All numeric factors, thresholds, and citations are registered in `src/server/domain/knowledge/sources.ts` and `src/shared/constants.ts`.

## 1. Air-quality standards & thresholds

| Standard / Metric | Value / Breakpoints | Source ID | Citation |
|---|---|---|---|
| WHO 24-h PM2.5 guideline | 15 µg/m³ (annual: 5 µg/m³) | `who-aqg-2021` | WHO Global Air Quality Guidelines 2021 |
| Indian NAQI (PM2.5 / PM10) | 6-band linear scale (0–500); current-hour labelled **indicative** | `cpcb-naqi` | CPCB National Air Quality Index, India |
| US EPA AQI (PM2.5) | 2024 revised breakpoints (Good ≤ 9.0 µg/m³) | `epa-aqi-2026` | US EPA Technical Assistance Document (2024 revision) |
| Live & forecast data | Current + 48-h hourly PM2.5/PM10/gases | — | Open-Meteo.com Air Quality & Geocoding APIs (CC BY 4.0) |

## 2. Exposure & intervention factors

| Intervention | Range | Confidence | Source ID |
|---|---|---|---|
| HEPA purifier (closed room, continuous) | 40–80% indoor PM2.5 reduction | Medium | `hepa-effectiveness` (residential HEPA studies) |
| DIY Corsi–Rosenthal box-fan filter | 30–70% room PM2.5 reduction | Low | `diy-box-fan` (Clean Air Crew) |
| Well-fitted N95 / FFP2 respirator | 50–90% real-world PM2.5 reduction | Medium | `n95-filtration` (NIOSH / CDC) |
| Clean cooking switch (biomass → LPG/induction) | Qualitative large household PM2.5 cut | High | `who-household-air` (WHO Household Air Pollution 2014) |
| Exposure simulator model | Relative dose proxy (`hours × PM2.5 × activity × I/O × mask`), rounded to 5% | Educational | `airwise-exposure-model` |

## 3. Transport & fuel emission factors

| Mode / Factor | Value / Range | Source ID |
|---|---|---|
| Walk / cycle / WFH | 0 kg CO₂e / pkm | `transport-factors-range` |
| Metro / rail | 0.02–0.05 kg CO₂e / pkm | `transport-factors-range` |
| Bus | 0.03–0.08 kg CO₂e / pkm | `transport-factors-range` |
| Two-wheeler (petrol) | 0.03–0.06 kg CO₂e / pkm | `transport-factors-range` |
| Car (petrol/diesel/CNG, 1 occupant) | 0.10–0.20 kg CO₂e / pkm (divided by occupancy) | `transport-factors-range` |
| Electric car (grid-dependent) | 0.05–0.12 kg CO₂e / pkm (divided by occupancy) | `transport-factors-range` |
| Petrol CO₂ factor | 2.35 kg CO₂e / litre (tailpipe) | `epa-ghg-gasoline` |
| Vehicle idling fuel consumption | 0.6–1.2 L/hour | `idle-fuel-range` |

## 4. Limitations

- **Indicative NAQI:** Formal CPCB NAQI uses 24-hour averages; AirWise computes an indicative index from current-hour readings.
- **Educational exposure estimates:** The Exposure Simulator computes relative changes in a dose proxy, not clinical or personal medical doses.
- **Wide emission ranges:** Transport factors represent broad order-of-magnitude ranges rather than a city-specific lifecycle inventory.
- **Translations:** Hindi (`hi`) and Telugu (`te`) static strings are drafted carefully and flagged in `docs/ASSUMPTIONS.md` for native-speaker review.
