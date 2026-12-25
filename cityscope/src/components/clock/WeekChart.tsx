import { useMemo } from 'react';
import type { Ref } from 'react';
import Box from '@mui/material/Box';
import { openRuns, stepArea } from '../../lib/clock/chart';
import { blockHoursWords, sliderWords } from '../../lib/clock/copy';
import { DAY_SLOTS } from '../../lib/clock/model';
import type { WeekShares } from '../../lib/clock/week';
import { ROLE, SURFACE } from '../../theme';
import { WeekSlider } from './WeekSlider';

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
 * The share of residents who can walk to an open supermarket, by the half hour,
 * which is also the slider that picks the time.
 */
export function WeekChart({ shares, from, to, height, slot, blockHours, onPreview, onSettle, ref }: WeekChartProps) {
  return (
    <Box>
      <WeekSlider
        ref={ref}
        from={from}
        to={to}
        slot={slot}
        valueText={sliderWords(slot, shares.low[slot], shares.high[slot])}
        onPreview={onPreview}
        onSettle={onSettle}
      >
        <ShareAreas shares={shares} from={from} to={to} height={height} />
      </WeekSlider>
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
