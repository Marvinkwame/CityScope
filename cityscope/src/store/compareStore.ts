import { create } from 'zustand';
import { pairByClock, pairRestored } from '../lib/cityModel/pairs';
import type { Pair } from '../lib/cityModel/pairs';
import { NEED_IDS, withNeedToggled } from '../lib/reach/model';
import type { NeedId, ReachMinutes } from '../lib/reach/model';

/** What is asked of both cities: Everyday needs, or who can walk to an open supermarket. */
export type Question = 'needs' | 'clock';

/** Two cities, by id, and what is asked of both. */
export interface Comparison {
  a: string;
  b: string;
  minutes: ReachMinutes;
  needs: NeedId[];
  /** The half hour of the week, present when the question is open supermarkets. */
  slot?: number;
}

interface CompareState extends Comparison {
  open: boolean;
  question: Question;
  /** Kept while Everyday needs is asked, for when open supermarkets is asked again. */
  slot: number;
  /** The cities that open supermarkets took away, by side, until they come back or the visitor changes that side. */
  replaced: Partial<Pair>;
  openWith: (comparison: Comparison) => void;
  close: () => void;
  ask: (question: Question) => void;
  setSlot: (slot: number) => void;
  setCity: (half: 0 | 1, id: string) => void;
  setMinutes: (minutes: ReachMinutes) => void;
  toggleNeed: (id: NeedId) => void;
}

/** Sunday at 14:00, when the cities differ most. At most other times both are bright. */
const FIRST_SLOT = 316;

/** What a link, the browser's history or the map needs to ask the same again. */
export function comparisonOf({
  a,
  b,
  minutes,
  needs,
  question,
  slot,
}: Pick<CompareState, 'a' | 'b' | 'minutes' | 'needs' | 'question' | 'slot'>): Comparison {
  return { a, b, minutes, needs, ...(question === 'clock' ? { slot } : {}) };
}

/**
 * The comparison's own time and needs, apart from the map's in reachStore:
 * shared ones would recolour the hidden map with every change made here.
 */
export const useCompareStore = create<CompareState>((set) => ({
  open: false,
  a: 'paris',
  b: 'london',
  minutes: 10,
  needs: [...NEED_IDS],
  question: 'needs',
  slot: FIRST_SLOT,
  replaced: {},

  // Exactly the pair asked for: a link or the browser's Back never has a city replaced.
  openWith: ({ a, b, minutes, needs, slot }) =>
    set({
      open: true,
      a,
      b,
      minutes,
      needs: [...needs],
      replaced: {},
      ...(slot === undefined ? { question: 'needs' } : { question: 'clock', slot }),
    }),
  close: () => set({ open: false }),

  // The usual pair includes London, which can't say when its supermarkets are open.
  ask: (question) =>
    set((state) => {
      if (question === state.question) return state;
      if (question === 'needs') return { question, replaced: {}, ...pairRestored(state, state.replaced) };
      const pair = pairByClock(state);
      return {
        question,
        ...pair,
        replaced: {
          ...(pair.a === state.a ? {} : { a: state.a }),
          ...(pair.b === state.b ? {} : { b: state.b }),
        },
      };
    }),

  setSlot: (slot) => set({ slot }),

  // A city is never compared with itself.
  setCity: (half, id) =>
    set((state) => {
      if (id === (half === 0 ? state.b : state.a)) return state;
      const { a, b } = state.replaced;
      const other = half === 0 ? b : a;
      // Neither this side's city, nor the other's if this is it back again, is missing any more.
      const missing = other === id ? undefined : other;
      if (half === 0) return { a: id, replaced: missing ? { b: missing } : {} };
      return { b: id, replaced: missing ? { a: missing } : {} };
    }),

  setMinutes: (minutes) => set({ minutes }),
  toggleNeed: (id) => set((state) => ({ needs: withNeedToggled(state.needs, id) })),
}));
