/** Plan service — orchestrates AI or deterministic plan generation with caching. */

import { LlmError } from '../../shared/errors.js';
import type { AirSnapshot, AqiStandard, PlanItem, PlanRequest, PlanResponse, SeveritySummary, Windows } from '../../shared/types.js';
import { pm25FromUsAqi, standardForCountry, summarise } from '../domain/aqi.js';
import { profileHash } from '../domain/profile.js';
import { assessRisk } from '../domain/risk.js';
import { findWindows } from '../domain/windows.js';
import { simulateExposure } from '../domain/exposure.js';
import { ACTION_LIBRARY, filterActions } from '../domain/knowledge/actionLibrary.js';
import { t } from '../domain/knowledge/translations.js';
import { buildFallbackPlan } from './fallbackPlan.js';
import { buildItemImpact } from './planImpact.js';
import { AirQualityService } from './airQualityService.js';
import { buildPlanPrompt } from '../prompts/planPrompt.js';
import { sanitize, containsUngroundedNumbers } from '../prompts/sanitize.js';
import { LLM_RESPONSE_SCHEMA, llmPlanResponseSchema, type LlmPlanOutput } from '../prompts/schema.js';
import type { LlmClient } from '../adapters/gemini.js';
import type { MemoryCache } from '../adapters/memoryCache.js';
import type { Config } from '../config.js';
import type { Logger } from '../logger.js';
import type { Clock } from '../adapters/systemClock.js';

type PlanCache = MemoryCache<PlanResponse>;

/** Orchestrates plan generation: AI-first with deterministic fallback. */
export class PlanService {
  constructor(
    private readonly airService: AirQualityService,
    private readonly llm: LlmClient,
    private readonly cache: PlanCache,
    private readonly logger: Logger,
    private readonly config: Pick<Config, 'GEMINI_MAX_OUTPUT_TOKENS'>,
    private readonly clock: Clock,
  ) {}

  /** Generates or serves a cached personalised air-quality action plan. @param request - Validated PlanRequest. */
  async generatePlan(request: PlanRequest): Promise<PlanResponse> {
    const now = this.clock.now();
    const standard = request.standard ?? standardForCountry(request.location.countryCode);
    const snapshot = await this.resolveSnapshot(request, now);
    const summary = summarise(snapshot, standard, now);
    const cacheKey = buildCacheKey(summary.level, standard, request, snapshot, now);
    const cached = this.cache.get(cacheKey);
    if (cached) {
      this.logger.info({ cache_hit: true, plan_source: cached.source }, 'Plan cache hit');
      return cached;
    }
    const candidates = filterActions({ severity: summary.level, profile: request.profile, budget: request.profile.budget, audience: request.audience });
    const plan = await this.tryGenerateAi(request, snapshot, summary, candidates, now);
    this.cache.set(cacheKey, plan);
    return plan;
  }

  private async tryGenerateAi(
    request: PlanRequest,
    snapshot: AirSnapshot,
    summary: SeveritySummary,
    candidates: ReturnType<typeof filterActions>,
    now: Date,
  ): Promise<PlanResponse> {
    const startMs = Date.now();
    try {
      const plan = await this.generateAiPlan(request, snapshot, summary, candidates, now);
      this.logger.info({ llm_outcome: 'ok', llm_latency_ms: Date.now() - startMs, plan_source: 'ai', cache_hit: false }, 'Plan served');
      return plan;
    } catch (err) {
      const outcome = err instanceof LlmError ? err.outcome : 'invalid';
      this.logger.warn({ llm_outcome: outcome, llm_latency_ms: Date.now() - startMs, plan_source: 'rules-fallback', cache_hit: false }, 'Falling back to rules plan');
      return buildFallbackPlan({ snapshot, profile: request.profile, audience: request.audience, language: request.language, standard: summary.standard, now });
    }
  }

  private async resolveSnapshot(request: PlanRequest, now: Date): Promise<AirSnapshot> {
    const m = request.manualReading;
    if (m && (m.pm25 !== undefined || m.usAqi !== undefined)) {
      const pm25 = m.pm25 ?? pm25FromUsAqi(m.usAqi ?? 0);
      return {
        location: { ...request.location, timezone: request.location.timezone ?? 'UTC' },
        fetchedAt: now.toISOString(),
        current: { pm25, usAqi: m.usAqi },
        hourly: [],
        source: 'manual',
      };
    }
    return this.airService.getSnapshot(request.location.lat, request.location.lon);
  }

  private async generateAiPlan(
    request: PlanRequest,
    snapshot: AirSnapshot,
    summary: SeveritySummary,
    candidates: ReturnType<typeof filterActions>,
    now: Date,
  ): Promise<PlanResponse> {
    const windows: Windows = findWindows(snapshot.hourly, now) ?? {};
    const facts = buildPromptFacts(request, summary, windows, candidates);
    const { system, user } = buildPlanPrompt(facts);
    const signal = AbortSignal.timeout(15_000);
    const raw = await this.llm.generateJson({ system, user, schema: LLM_RESPONSE_SCHEMA, maxOutputTokens: this.config.GEMINI_MAX_OUTPUT_TOKENS, signal });
    const parsed = llmPlanResponseSchema.parse(raw);
    return this.mergeAiPlan(parsed, request, snapshot, summary, candidates, windows, now);
  }

  private mergeAiPlan(
    llmOut: LlmPlanOutput,
    request: PlanRequest,
    snapshot: AirSnapshot,
    summary: SeveritySummary,
    candidates: ReturnType<typeof filterActions>,
    windows: Windows,
    now: Date,
  ): PlanResponse {
    const candidateIds = new Set(candidates.map((a) => a.id));
    const validItems = llmOut.items.filter((i) => candidateIds.has(i.actionId));
    if (validItems.length === 0) throw new LlmError('invalid', 'No valid candidate action ids returned.');
    const risk = assessRisk(summary.level, request.profile, summary.standard);
    const selectedEffects = validItems.flatMap((i) => ACTION_LIBRARY.find((a) => a.id === i.actionId)?.effects ?? []);
    const exposure = simulateExposure({ profile: request.profile, pm25: snapshot.current.pm25, severity: summary.level, exerciseWindowPm25: windows.exerciseBest?.meanPm25, effects: selectedEffects });
    const allowedNums = new Set([String(snapshot.current.pm25.toFixed(0)), String(summary.level), String(summary.index)]);
    const items = validItems.map((i) => toLlmPlanItem(i, request.profile, windows, allowedNums)).filter((i): i is PlanItem => i !== null);
    return buildAiPlanResponse({ llmOut, request, snapshot, summary, windows, now, risk, exposure, items });
  }
}

function buildPromptFacts(req: PlanRequest, summary: SeveritySummary, windows: Windows, candidates: ReturnType<typeof filterActions>) {
  const fmt = (w: Windows['cleanest']) =>
    w ? `${new Date(w.start).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', hour12: false })}–${new Date(w.end).toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', hour12: false })}` : 'not available';
  const p = req.profile;
  return {
    language: req.language, audience: req.audience, label: req.location.label,
    severityLabel: summary.label, level: summary.level, trend: summary.trend,
    cleanest: fmt(windows.cleanest), worst: fmt(windows.worst), exerciseBest: fmt(windows.exerciseBest),
    household: `children_0_12=${p.children0to12}, teens=${p.teens13to17}, older_adults=${p.olderAdults}, pregnancy=${p.pregnancy}, respiratory_or_cardiac=${p.respiratoryOrCardiac}`,
    lifestyle: `commute_mode=${p.commuteMode}, commute_km=${p.commuteKmOneWay}, commute_days=${p.commuteDaysPerWeek}, exercise_min=${p.outdoorExerciseMinutes}, cooking_fuel=${p.cookingFuel}, heating=${p.heating}, home_type=${p.homeType}, has_purifier=${p.hasPurifier}, budget=${p.budget}`,
    community: req.community ? `${req.community.type} (${req.community.size})` : undefined,
    candidates: candidates.map((a) => ({ id: a.id, category: a.category, titleEn: a.titleEn, basis: a.impact.basis })),
  };
}

function toLlmPlanItem(i: LlmPlanOutput['items'][number], profile: PlanRequest['profile'], windows: Windows, allowedNums: Set<string>): PlanItem | null {
  const def = ACTION_LIBRARY.find((a) => a.id === i.actionId);
  if (!def) return null;
  const safeWhy = containsUngroundedNumbers(i.personalisedWhy, allowedNums) ? (def.impact.qualitative ?? def.impact.basis) : sanitize(i.personalisedWhy);
  return {
    actionId: def.id, title: def.titleEn, how: sanitize(i.howTo), why: safeWhy,
    timing: i.timing, effort: def.effort, budgetTier: def.budgetTier,
    impact: buildItemImpact(def, profile, windows), sourceIds: def.sourceIds,
  };
}

function buildAiPlanResponse(opts: {
  llmOut: LlmPlanOutput; request: PlanRequest; snapshot: AirSnapshot; summary: SeveritySummary;
  windows: Windows; now: Date; risk: ReturnType<typeof assessRisk>;
  exposure: ReturnType<typeof simulateExposure>; items: PlanItem[];
}): PlanResponse {
  const { llmOut, request, snapshot, summary, windows, now, risk, exposure, items } = opts;
  const transCats = new Set(['transport', 'energy']);
  return {
    source: 'ai', generatedAt: now.toISOString(), language: request.language,
    snapshot: { level: summary.level, label: summary.label, index: summary.index, standard: summary.standard, whoRatio: summary.whoRatio, trend: summary.trend, current: snapshot.current, stale: false },
    windows, risk,
    headline: sanitize(llmOut.headline),
    situationSummary: sanitize(llmOut.situationSummary),
    routine: { morning: items.filter((i) => i.timing === 'morning'), daytime: items.filter((i) => i.timing === 'daytime'), evening: items.filter((i) => i.timing === 'evening' || i.timing === 'anytime') },
    indoor: items.filter((i) => ACTION_LIBRARY.find((x) => x.id === i.actionId)?.category === 'indoor'),
    sustainable: items.filter((i) => { const c = ACTION_LIBRARY.find((x) => x.id === i.actionId)?.category; return c ? transCats.has(c) : false; }),
    familyNotes: (llmOut.familyNotes ?? []).map((n) => ({ group: n.group, note: sanitize(n.note) })),
    communityNote: llmOut.communityNote ? sanitize(llmOut.communityNote) : undefined,
    exposure: { baselineLabel: 'Your usual routine', withPlanLabel: 'With this plan', reductionPct: exposure.reductionPct, assumptions: exposure.assumptions },
    disclaimers: [t('disclaimer.general', request.language), t('disclaimer.redFlag', request.language)],
    sources: ['who-aqg-2021', 'cpcb-naqi', 'epa-aqi-2026', 'airwise-exposure-model'],
  };
}

function buildCacheKey(level: number, standard: AqiStandard, req: PlanRequest, snap: AirSnapshot, now: Date): string {
  const hourBucket = Math.floor(now.getHours() / 2);
  const manualTag = snap.source === 'manual' ? `:m${Math.round(snap.current.pm25)}` : '';
  return `plan:${level}:${standard}:${profileHash(req.profile)}:${req.language}:${req.audience}:${hourBucket}${manualTag}`;
}
