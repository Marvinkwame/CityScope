import { create } from 'zustand';
import { NEED_IDS, canonicalNeeds, withNeedToggled } from '../lib/reach/model';
import type { NeedId, ReachMinutes } from '../lib/reach/model';

interface ReachState {
  enabled: boolean;
  minutes: ReachMinutes;
  needs: NeedId[];
  selectedCell: string | null;
  setEnabled: (enabled: boolean) => void;
  setMinutes: (minutes: ReachMinutes) => void;
  toggleNeed: (id: NeedId) => void;
  setNeeds: (ids: readonly NeedId[]) => void;
  selectCell: (cell: string | null) => void;
}

export const useReachStore = create<ReachState>((set) => ({
  enabled: false,
  minutes: 15,
  needs: [...NEED_IDS],
  selectedCell: null,

  // Switching off also drops the selected block, so nothing stale reappears.
  setEnabled: (enabled) =>
    set(enabled ? { enabled } : { enabled, selectedCell: null }),

  setMinutes: (minutes) => set({ minutes }),

  toggleNeed: (id) => set((state) => ({ needs: withNeedToggled(state.needs, id) })),

  setNeeds: (ids) =>
    set((state) => {
      const next = canonicalNeeds(ids);
      return next.length === 0 ? state : { needs: next };
    }),

  selectCell: (cell) => set({ selectedCell: cell }),
}));
