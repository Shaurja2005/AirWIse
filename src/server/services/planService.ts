/** Plan service — orchestrates AI or deterministic plan generation with caching. */

import { LlmError } from '../../shared/errors.js';
import type {
  AirSnapshot,
  PlanItem,
  PlanRequest,
  PlanResponse,
  SeveritySummary,
  Windows,
} from '../../shared/types.js';
import { pm25FromUsAqi, standardForCountry, summarise } from '../domain/aqi.js';
import { assessRisk } from '../domain/risk.js';
import { findWindows } from '../domain/windows.js';
import { simulateExposure } from '../domain/exposure.js';
import { ACTION_LIBRARY, filterActions } from '../domain/knowledge/actionLibrary.js';
import { buildFallbackPlan } from './fallbackPlan.js';
import { AirQualityService } from './airQualityService.js';
import {
  buildAiPlanResponse,
  buildPlanCacheKey,
  buildPromptFacts,
  toLlmPlanItem,
} from './planBuilders.js';
import { buildPlanPrompt } from '../prompts/planPrompt.js';
import {
  LLM_RESPONSE_SCHEMA,
  llmPlanResponseSchema,
  type LlmPlanOutput,
} from '../prompts/schema.js';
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
    const cacheKey = buildPlanCacheKey(summary.level, standard, request, snapshot, now);
    const cached = this.cache.get(cacheKey);
    if (cached) {
      this.logger.info({ cache_hit: true, plan_source: cached.source }, 'Plan cache hit');
      return cached;
    }
    const candidates = filterActions({
      severity: summary.level,
      profile: request.profile,
      budget: request.profile.budget,
      audience: request.audience,
    });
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
      this.logger.info(
        { llm_outcome: 'ok', llm_latency_ms: Date.now() - startMs, plan_source: 'ai' },
        'Plan served',
      );
      return plan;
    } catch (err) {
      const outcome = err instanceof LlmError ? err.outcome : 'invalid';
      this.logger.warn(
        {
          llm_outcome: outcome,
          llm_latency_ms: Date.now() - startMs,
          plan_source: 'rules-fallback',
        },
        'Fallback plan',
      );
      return buildFallbackPlan({
        snapshot,
        profile: request.profile,
        audience: request.audience,
        language: request.language,
        standard: summary.standard,
        now,
      });
    }
  }

  private async resolveSnapshot(request: PlanRequest, now: Date): Promise<AirSnapshot> {
    const m = request.manualReading;
    if (m && (m.pm25 !== undefined || m.usAqi !== undefined)) {
      return {
        location: { ...request.location, timezone: request.location.timezone ?? 'UTC' },
        fetchedAt: now.toISOString(),
        current: { pm25: m.pm25 ?? pm25FromUsAqi(m.usAqi ?? 0), usAqi: m.usAqi },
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
    const { system, user } = buildPlanPrompt(
      buildPromptFacts(request, summary, windows, candidates),
    );
    const signal = AbortSignal.timeout(15_000);
    const raw = await this.llm.generateJson({
      system,
      user,
      schema: LLM_RESPONSE_SCHEMA,
      maxOutputTokens: this.config.GEMINI_MAX_OUTPUT_TOKENS,
      signal,
    });
    return this.mergeAiPlan(
      llmPlanResponseSchema.parse(raw),
      request,
      snapshot,
      summary,
      candidates,
      windows,
      now,
    );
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
    const valid = llmOut.items.filter((i) => candidateIds.has(i.actionId));
    if (valid.length === 0)
      throw new LlmError('invalid', 'No valid candidate action ids returned.');
    return buildMergedPlan({ valid, llmOut, request, snapshot, summary, windows, now });
  }
}

function buildMergedPlan(opts: {
  valid: LlmPlanOutput['items'];
  llmOut: LlmPlanOutput;
  request: PlanRequest;
  snapshot: AirSnapshot;
  summary: SeveritySummary;
  windows: Windows;
  now: Date;
}): PlanResponse {
  const { valid, llmOut, request, snapshot, summary, windows, now } = opts;
  const effects = valid.flatMap(
    (i) => ACTION_LIBRARY.find((a) => a.id === i.actionId)?.effects ?? [],
  );
  const pm25 = snapshot.current.pm25;
  const exposure = simulateExposure({
    profile: request.profile,
    pm25,
    severity: summary.level,
    exerciseWindowPm25: windows.exerciseBest?.meanPm25,
    effects,
  });
  const allowed = new Set([String(pm25.toFixed(0)), String(summary.level), String(summary.index)]);
  const items = valid
    .map((i) => toLlmPlanItem(i, request.profile, windows, allowed))
    .filter((i): i is PlanItem => i !== null);
  return buildAiPlanResponse({
    llmOut,
    request,
    snapshot,
    summary,
    windows,
    now,
    risk: assessRisk(summary.level, request.profile, summary.standard),
    exposure,
    items,
  });
}
