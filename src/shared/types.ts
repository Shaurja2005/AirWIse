/** Shared domain types. No I/O. */

export const SEVERITY_LEVELS = [0, 1, 2, 3, 4, 5] as const;
export type SeverityLevel = (typeof SEVERITY_LEVELS)[number];

export type AqiStandard = 'IN_NAQI' | 'US_AQI';
export type Trend = 'improving' | 'steady' | 'worsening';
export type Language = 'en' | 'hi' | 'te';
export type Audience = 'family' | 'community';
export type CommuteMode = 'walk' | 'cycle' | 'two-wheeler' | 'bus' | 'metro' | 'car' | 'wfh';
export type CookingFuel = 'lpg' | 'induction' | 'png' | 'biomass' | 'other';
export type Heating = 'none' | 'electric' | 'biomass-or-coal' | 'other';
export type HomeType = 'apartment' | 'independent-house' | 'shared-room';
export type Budget = 'low' | 'medium' | 'high';
export type BudgetTier = 'free' | 'low' | 'medium' | 'high';
export type Effort = 'easy' | 'moderate' | 'hard';
export type ActionCategory = 'exposure' | 'indoor' | 'transport' | 'energy' | 'community';
export type TimeOfDay = 'morning' | 'daytime' | 'evening' | 'anytime';
export type Confidence = 'high' | 'medium' | 'low';
export type ImpactKind = 'exposure' | 'emissions' | 'qualitative';
export type SensitiveGroup = 'children' | 'older_adults' | 'pregnancy' | 'respiratory_cardiac';
export type RiskGroup =
  | 'general_adult'
  | 'child_0_12'
  | 'teen_13_17'
  | 'adult_65_plus'
  | SensitiveGroup;

export interface Profile {
  children0to12: number;
  teens13to17: number;
  olderAdults: number;
  pregnancy: boolean;
  respiratoryOrCardiac: boolean;
  commuteMode: CommuteMode;
  commuteKmOneWay: number;
  commuteDaysPerWeek: number;
  outdoorExerciseMinutes: number;
  cookingFuel: CookingFuel;
  heating: Heating;
  homeType: HomeType;
  hasPurifier: boolean;
  budget: Budget;
}

export interface Range {
  low: number;
  high: number;
}

export interface GeoResult {
  id: number;
  name: string;
  admin1?: string;
  country: string;
  countryCode: string;
  lat: number;
  lon: number;
  timezone: string;
}

export interface HourPoint {
  time: string;
  pm25: number;
  pm10?: number;
}

export interface AirCurrent {
  pm25: number;
  pm10?: number;
  no2?: number;
  o3?: number;
  co?: number;
  so2?: number;
  usAqi?: number;
}

export interface AirSnapshot {
  location: { label: string; lat: number; lon: number; countryCode?: string; timezone: string };
  fetchedAt: string;
  current: AirCurrent;
  hourly: HourPoint[];
  source: 'open-meteo' | 'manual';
}

export interface SeveritySummary {
  level: SeverityLevel;
  label: string;
  index: number;
  standard: AqiStandard;
  dominantPollutant: 'pm25' | 'pm10' | 'us_aqi';
  whoRatio: number;
  trend: Trend;
}

export interface TimeWindow {
  start: string;
  end: string;
  meanPm25: number;
}

export interface Windows {
  cleanest?: TimeWindow;
  worst?: TimeWindow;
  exerciseBest?: TimeWindow;
}

export interface GroupRisk {
  group: RiskGroup;
  level: SeverityLevel;
  label: string;
}

export interface PlanItemImpact {
  kind: ImpactKind;
  reduces: string;
  rangePct?: Range;
  qualitative?: string;
  computedText?: string;
  confidence: Confidence;
  basis: string;
}

export interface PlanItem {
  actionId: string;
  title: string;
  how: string;
  why: string;
  timing: TimeOfDay;
  effort: Effort;
  budgetTier: BudgetTier;
  impact: PlanItemImpact;
  sourceIds: string[];
}

export interface PlanResponseSnapshot {
  level: SeverityLevel;
  label: string;
  index: number;
  standard: AqiStandard;
  whoRatio: number;
  trend: Trend;
  current: AirCurrent;
  stale: boolean;
}

export interface PlanResponse {
  source: 'ai' | 'rules-fallback';
  generatedAt: string;
  language: Language;
  snapshot: PlanResponseSnapshot;
  windows: Windows;
  risk: { household: SeverityLevel; groups: GroupRisk[] };
  headline: string;
  situationSummary: string;
  routine: { morning: PlanItem[]; daytime: PlanItem[]; evening: PlanItem[] };
  indoor: PlanItem[];
  sustainable: PlanItem[];
  familyNotes: Array<{ group: SensitiveGroup; note: string }>;
  communityNote?: string;
  exposure: {
    baselineLabel: string;
    withPlanLabel: string;
    reductionPct: { low: number; mid: number; high: number };
    assumptions: string[];
  };
  disclaimers: string[];
  sources: string[];
}

export interface PlanRequest {
  location: {
    lat: number;
    lon: number;
    label: string;
    countryCode?: string;
    timezone?: string;
  };
  manualReading?: { pm25?: number; usAqi?: number };
  standard?: AqiStandard;
  profile: Profile;
  audience: Audience;
  community?: { type: 'rwa' | 'school' | 'workplace'; size: '<50' | '50-300' | '300+' };
  language: Language;
}

export interface AirResponse {
  location: { label: string; lat: number; lon: number; countryCode?: string; timezone: string };
  fetchedAt: string;
  current: AirCurrent;
  hourly: HourPoint[];
  summary: SeveritySummary;
}

export interface ChatResponse {
  reply: string;
  source: 'ai' | 'unavailable';
}

