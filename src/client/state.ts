/**
 * Simple pub-sub state store for AirWise client.
 * No external dependencies. Immutable state updates via discriminated-union actions.
 */

import type {
  GeoResult,
  AirResponse,
  PlanResponse,
  Language,
  Audience,
  Profile,
  AqiStandard,
} from '../shared/types.js';

export interface CommunityConfig {
  type: 'rwa' | 'school' | 'workplace';
  size: '<50' | '50-300' | '300+';
}

export interface ManualReading {
  pm25?: number;
  usAqi?: number;
}

/** Full application state shape. */
export interface AppState {
  location: GeoResult | null;
  profile: Profile;
  air: AirResponse | null;
  plan: PlanResponse | null;
  lang: Language;
  audience: Audience;
  standard?: AqiStandard;
  manualReading?: ManualReading;
  community: CommunityConfig;
  loading: boolean;
  error: string | null;
}

/** Default profile — all safe zero/false values. */
const DEFAULT_PROFILE: Profile = {
  children0to12: 0,
  teens13to17: 0,
  olderAdults: 0,
  pregnancy: false,
  respiratoryOrCardiac: false,
  commuteMode: 'wfh',
  commuteKmOneWay: 0,
  commuteDaysPerWeek: 5,
  outdoorExerciseMinutes: 0,
  cookingFuel: 'lpg',
  heating: 'none',
  homeType: 'apartment',
  hasPurifier: false,
  budget: 'low',
};

const INITIAL_STATE: AppState = {
  location: null,
  profile: DEFAULT_PROFILE,
  air: null,
  plan: null,
  lang: 'en',
  audience: 'family',
  standard: undefined,
  manualReading: undefined,
  community: { type: 'rwa', size: '50-300' },
  loading: false,
  error: null,
};

/** Discriminated union of all dispatchable actions. */
export type Action =
  | { type: 'SetLocation'; payload: GeoResult }
  | { type: 'SetProfile'; payload: Profile }
  | { type: 'SetAir'; payload: AirResponse | null }
  | { type: 'SetPlan'; payload: PlanResponse }
  | { type: 'SetLang'; payload: Language }
  | { type: 'SetAudience'; payload: Audience }
  | { type: 'SetStandard'; payload: AqiStandard | undefined }
  | { type: 'SetManualReading'; payload: ManualReading | undefined }
  | { type: 'SetCommunity'; payload: CommunityConfig }
  | { type: 'SetLoading'; payload: boolean }
  | { type: 'SetError'; payload: string | null }
  | { type: 'Reset' };

type Listener = (state: AppState) => void;

/** Store returned by createStore(). */
export interface Store {
  getState: () => AppState;
  dispatch: (action: Action) => void;
  subscribe: (listener: Listener) => () => void;
}

const SIMPLE_FIELD: Partial<Record<Action['type'], keyof AppState>> = {
  SetLocation: 'location',
  SetProfile: 'profile',
  SetAir: 'air',
  SetLang: 'lang',
  SetAudience: 'audience',
  SetStandard: 'standard',
  SetManualReading: 'manualReading',
  SetCommunity: 'community',
  SetLoading: 'loading',
};

function reduce(state: AppState, action: Action): AppState {
  if (action.type === 'Reset') return { ...INITIAL_STATE };
  if (action.type === 'SetPlan')
    return { ...state, plan: action.payload, loading: false, error: null };
  if (action.type === 'SetError') return { ...state, error: action.payload, loading: false };
  const field = SIMPLE_FIELD[action.type];
  if (field && 'payload' in action) {
    return { ...state, [field]: action.payload };
  }
  return state;
}

/**
 * Create a reactive pub-sub store.
 * @returns Store with getState, dispatch, and subscribe.
 */
export function createStore(): Store {
  let state: AppState = { ...INITIAL_STATE };
  const listeners = new Set<Listener>();

  function getState(): AppState {
    return state;
  }

  function dispatch(action: Action): void {
    state = reduce(state, action);
    for (const listener of listeners) {
      listener(state);
    }
  }

  function subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  return { getState, dispatch, subscribe };
}
