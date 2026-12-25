import { useEffect, useRef } from 'react';
import type { KeyboardEvent, PointerEvent, ReactNode, Ref } from 'react';
import Box from '@mui/material/Box';
import { slotAt } from '../../lib/clock/chart';
import { DAY_SLOTS, SLOTS, moveSlot } from '../../lib/clock/model';
import { INK, ROLE } from '../../theme';

/** How long the time must rest before `onSettle`. */
const SETTLE_MS = 150;

/** Room above the charts for the gold line's handle. */
export const HANDLE_ROOM = 14;

const STEPS: Record<string, number> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
  PageUp: DAY_SLOTS,
  PageDown: -DAY_SLOTS,
};

function slotForKey(key: string, slot: number): number | null {
  if (key === 'Home') return 0;
  if (key === 'End') return SLOTS - 1;
  return key in STEPS ? moveSlot(slot, STEPS[key]) : null;
}

interface WeekSliderProps {
  /** The half hours its charts show: the whole week, or one day of it. */
  from: number;
  to: number;
  slot: number;
  valueText: string;
  onPreview: (slot: number) => void;
  /** Called once the time comes to rest, for what is too slow to follow every step. */
  onSettle?: () => void;
  ref?: Ref<HTMLDivElement>;
  /** The charts it lies over, one above the other. */
  children: ReactNode;
}

/**
 * Picks the time of the week on the charts it holds, with one gold line through
 * them all: always over the whole week for the keyboard and screen readers,
 * even where only one day is drawn.
 */
export function WeekSlider({ from, to, slot, valueText, onPreview, onSettle, ref, children }: WeekSliderProps) {
  const dragging = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latestSettle = useRef(onSettle);
  useEffect(() => {
    latestSettle.current = onSettle;
  });

  const settle = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    latestSettle.current?.();
  };

  // A change still waiting when the slider goes must not leave the map behind.
  useEffect(
    () => () => {
      if (timer.current === undefined) return;
      clearTimeout(timer.current);
      latestSettle.current?.();
    },
    [],
  );

  const preview = (next: number) => {
    onPreview(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(settle, SETTLE_MS);
  };

  const slotUnder = (event: PointerEvent<HTMLDivElement>): number => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    return slotAt(event.clientX - left, width, from, to);
  };

  const letGo = () => {
    if (!dragging.current) return;
    dragging.current = false;
    settle();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = slotForKey(event.key, slot);
    if (next === null) return;
    event.preventDefault();
    preview(next);
  };

  return (
    <Box
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label="Time of the week"
      aria-valuemin={0}
      aria-valuemax={SLOTS - 1}
      aria-valuenow={slot}
      aria-valuetext={valueText}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        dragging.current = true;
        // Even at the time already shown: grabbing the handle stops a day that is playing.
        preview(slotUnder(event));
      }}
      onPointerMove={(event) => {
        if (!dragging.current) return;
        const next = slotUnder(event);
        if (next !== slot) preview(next);
      }}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      sx={{
        position: 'relative',
        pt: `${HANDLE_ROOM}px`,
        cursor: 'pointer',
        touchAction: 'none',
        userSelect: 'none',
        borderRadius: '4px',
        outline: 'none',
        '&:focus-visible': { outline: `2px solid ${ROLE.you}`, outlineOffset: '3px' },
      }}
    >
      {children}
      <Box
        sx={{
          position: 'absolute',
          top: `${HANDLE_ROOM / 2}px`,
          bottom: 0,
          left: `${((slot - from + 0.5) / (to - from)) * 100}%`,
          width: '2px',
          ml: '-1px',
          background: ROLE.you,
          // An ink edge, so the line and its handle stand clear of the charts behind.
          boxShadow: `0 0 0 1.5px ${INK}`,
          '&::before': {
            content: '""',
            position: 'absolute',
            top: '-6px',
            left: '-5px',
            width: '12px',
            height: '12px',
            borderRadius: '50%',
            background: ROLE.you,
            boxShadow: `0 0 0 2px ${INK}`,
          },
        }}
      />
    </Box>
  );
}
