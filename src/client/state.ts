/**
 * Simple pub-sub state store for AirWise client.
 * No external dependencies. Immutable state updates via discriminated-union actions.
 */

import type { GeoResult, AirResponse, PlanResponse, Language, Audience, Profile } from '../../shared/types.js';

/** Full application state shape. */
export interface AppState {
  location: GeoResult | null;
  profile: Profile;
  air: AirResponse | null;
  plan: PlanResponse | null;
  lang: Language;
  audience: Audience;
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
  loading: false,
  error: null,
};

/** Discriminated union of all dispatchable actions. */
export type Action =
  | { type: 'SetLocation'; payload: GeoResult }
  | { type: 'SetProfile'; payload: Profile }
  | { type: 'SetAir'; payload: AirResponse }
  | { type: 'SetPlan'; payload: PlanResponse }
  | { type: 'SetLang'; payload: Language }
  | { type: 'SetAudience'; payload: Audience }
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

/** Reduce an action into a new state (pure). */
function reduce(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SetLocation':
      return { ...state, location: action.payload };
    case 'SetProfile':
      return { ...state, profile: action.payload };
    case 'SetAir':
      return { ...state, air: action.payload };
    case 'SetPlan':
      return { ...state, plan: action.payload, loading: false, error: null };
    case 'SetLang':
      return { ...state, lang: action.payload };
    case 'SetAudience':
      return { ...state, audience: action.payload };
    case 'SetLoading':
      return { ...state, loading: action.payload };
    case 'SetError':
      return { ...state, error: action.payload, loading: false };
    case 'Reset':
      return { ...INITIAL_STATE };
    default:
      return state;
  }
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
