import { create } from 'zustand';

/**
 * "Open supermarkets": whether it is on, and the half hour of the week. The
 * walking time and the selected block are reachStore's, shared by both views.
 */
interface ClockState {
  enabled: boolean;
  /** Counts the times it was opened. A link can reopen it without a break, and must not find the old one still playing. */
  openings: number;
  /** What the chart and figure show. Null until the city's own time is known. */
  slot: number | null;
  /** What the map shows: it catches up when the chart comes to rest, as recolouring a city is slow. */
  mapSlot: number | null;
  open: (slot?: number) => void;
  close: () => void;
  setSlot: (slot: number) => void;
  /** Moves the chart and figure alone. */
  preview: (slot: number) => void;
  settle: () => void;
}

export const useClockStore = create<ClockState>((set) => ({
  enabled: false,
  openings: 0,
  slot: null,
  mapSlot: null,

  open: (slot) =>
    set(({ openings }) => ({ enabled: true, openings: openings + 1, slot: slot ?? null, mapSlot: slot ?? null })),
  close: () => set({ enabled: false, slot: null, mapSlot: null }),
  setSlot: (slot) => set({ slot, mapSlot: slot }),
  preview: (slot) => set({ slot }),
  settle: () => set(({ slot }) => ({ mapSlot: slot })),
}));
