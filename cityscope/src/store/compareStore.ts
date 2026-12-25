import { create } from 'zustand';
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

  openWith: ({ a, b, minutes, needs, slot }) =>
    set({
      open: true,
      a,
      b,
      minutes,
      needs: [...needs],
      ...(slot === undefined ? { question: 'needs' } : { question: 'clock', slot }),
    }),
  close: () => set({ open: false }),
  ask: (question) => set({ question }),
  setSlot: (slot) => set({ slot }),

  // A city is never compared with itself.
  setCity: (half, id) =>
    set((state) => {
      if (id === (half === 0 ? state.b : state.a)) return state;
      return half === 0 ? { a: id } : { b: id };
    }),

  setMinutes: (minutes) => set({ minutes }),
  toggleNeed: (id) => set((state) => ({ needs: withNeedToggled(state.needs, id) })),
}));
