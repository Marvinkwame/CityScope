import { useEffect, useMemo, useRef } from 'react';
import type { KeyboardEvent, PointerEvent, Ref } from 'react';
import Box from '@mui/material/Box';
import { openRuns, slotAt, stepArea } from '../../lib/clock/chart';
import { blockHoursWords, sliderWords } from '../../lib/clock/copy';
import { DAY_SLOTS, SLOTS, moveSlot } from '../../lib/clock/model';
import type { WeekShares } from '../../lib/clock/week';
import { INK, ROLE, SURFACE } from '../../theme';

/** How long the time must rest before the map follows. */
const SETTLE_MS = 150;

/** Room above the chart for the gold line's handle. */
const HANDLE_ROOM = 14;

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

/** The two shares over a range of half hours: solid for "at least", faint above it for "at most". */
export function ShareAreas({ shares, from, to, height }: { shares: WeekShares; from: number; to: number; height: number }) {
  const low = useMemo(() => stepArea(shares.low, from, to), [shares, from, to]);
  const high = useMemo(() => stepArea(shares.high, from, to), [shares, from, to]);
  const midnights = [];
  for (let slot = from + DAY_SLOTS; slot < to; slot += DAY_SLOTS) midnights.push(`M${slot - from} 0V100`);

  return (
    <Box
      component="svg"
      viewBox={`0 0 ${to - from} 100`}
      preserveAspectRatio="none"
      aria-hidden
      focusable="false"
      sx={{ display: 'block', width: '100%', height, borderBottom: '1px solid rgba(255,255,255,0.18)' }}
    >
      <path d={high} fill={ROLE.answer} fillOpacity={0.22} />
      <path d={low} fill={ROLE.answer} fillOpacity={0.8} />
      {midnights.length > 0 && (
        <path d={midnights.join('')} stroke={SURFACE.land} strokeWidth={2} vectorEffect="non-scaling-stroke" />
      )}
    </Box>
  );
}

interface WeekChartProps {
  shares: WeekShares;
  /** The half hours shown: the whole week, or one day of it. */
  from: number;
  to: number;
  height: number;
  slot: number;
  /** With a block selected, the half hours it has an open shop within reach. */
  blockHours: Uint8Array | null;
  onPreview: (slot: number) => void;
  onSettle: () => void;
  ref?: Ref<HTMLDivElement>;
}

/**
 * The share of residents who can walk to an open supermarket, by the half hour.
 * It is also the slider that picks the time: always over the whole week for the
 * keyboard and screen readers, even where only one day is drawn.
 */
export function WeekChart({ shares, from, to, height, slot, blockHours, onPreview, onSettle, ref }: WeekChartProps) {
  const dragging = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latestSettle = useRef(onSettle);
  useEffect(() => {
    latestSettle.current = onSettle;
  });

  const settle = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    latestSettle.current();
  };

  // A change still waiting when the chart goes must not leave the map behind.
  useEffect(
    () => () => {
      if (timer.current === undefined) return;
      clearTimeout(timer.current);
      latestSettle.current();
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
    <Box>
      <Box
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label="Time of the week"
        aria-valuemin={0}
        aria-valuemax={SLOTS - 1}
        aria-valuenow={slot}
        aria-valuetext={sliderWords(slot, shares.low[slot], shares.high[slot])}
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
        <ShareAreas shares={shares} from={from} to={to} height={height} />
        <Box
          sx={{
            position: 'absolute',
            top: `${HANDLE_ROOM / 2}px`,
            bottom: 0,
            left: `${((slot - from + 0.5) / (to - from)) * 100}%`,
            width: '2px',
            ml: '-1px',
            background: ROLE.you,
            // An ink edge, so the line and its handle stand clear of the chart behind.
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
      {blockHours && (
        <Box
          component="svg"
          viewBox={`0 0 ${to - from} 1`}
          preserveAspectRatio="none"
          role="img"
          aria-label={blockHoursWords(blockHours, from, to)}
          sx={{ display: 'block', width: '100%', height: 4, mt: '4px' }}
        >
          {openRuns(blockHours, from, to).map(([first, length]) => (
            <rect key={first} x={first} width={length} height={1} fill={ROLE.you} />
          ))}
        </Box>
      )}
    </Box>
  );
}
