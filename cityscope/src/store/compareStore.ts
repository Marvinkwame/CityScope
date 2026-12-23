import { create } from 'zustand';
import { NEED_IDS, withNeedToggled } from '../lib/reach/model';
import type { NeedId, ReachMinutes } from '../lib/reach/model';

/** Two cities, by id, and the question asked of both. */
export interface Comparison {
  a: string;
  b: string;
  minutes: ReachMinutes;
  needs: NeedId[];
}

interface CompareState extends Comparison {
  open: boolean;
  openWith: (comparison: Comparison) => void;
  close: () => void;
  setCity: (half: 0 | 1, id: string) => void;
  setMinutes: (minutes: ReachMinutes) => void;
  toggleNeed: (id: NeedId) => void;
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

  openWith: ({ a, b, minutes, needs }) => set({ open: true, a, b, minutes, needs: [...needs] }),
  close: () => set({ open: false }),

  // A city is never compared with itself.
  setCity: (half, id) =>
    set((state) => {
      if (id === (half === 0 ? state.b : state.a)) return state;
      return half === 0 ? { a: id } : { b: id };
    }),

  setMinutes: (minutes) => set({ minutes }),
  toggleNeed: (id) => set((state) => ({ needs: withNeedToggled(state.needs, id) })),
}));
