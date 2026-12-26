import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import { CLOCK_KEY, pairWords, slotWords, weekTitle } from '../../lib/clock/copy';
import { DAY_SLOTS, SLOTS } from '../../lib/clock/model';
import type { ReachMinutes } from '../../lib/reach/model';
import { INK_1, MONO, ROLE, SURFACE } from '../../theme';
import { DayLabels, HourLabels } from '../clock/ChartLabels';
import { PlayDayButton, TurnDayButton } from '../clock/ClockButtons';
import { ShareAreas } from '../clock/WeekChart';
import { HANDLE_ROOM, WeekSlider } from '../clock/WeekSlider';
import ModelKey from './ModelKey';
import WalkingTime from './WalkingTime';
import type { ClockAnswerData } from './useClockAnswer';

/** Between the two cities' charts. */
const ROW_GAP = 6;

/** What the charts show, and what their two shades mean. */
function ChartTitle({ words, compact }: { words: string; compact: boolean }) {
  // The shades of `ShareAreas`.
  const shades = [
    { label: 'at least', opacity: 0.8 },
    { label: 'at most', opacity: 0.22 },
  ];
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        columnGap: 2,
        fontSize: compact ? '0.74rem' : '0.78rem',
        lineHeight: 1.4,
        color: 'rgba(255,255,255,0.86)',
      }}
    >
      <span>{words}</span>
      <Box component="span" sx={{ display: 'flex', columnGap: 1.5, color: 'rgba(255,255,255,0.72)' }}>
        {shades.map(({ label, opacity }) => (
          <Box component="span" key={label} sx={{ display: 'flex', alignItems: 'center', gap: 0.6, whiteSpace: 'nowrap' }}>
            <Box
              component="span"
              sx={{
                width: 11,
                height: 11,
                borderRadius: '2px',
                // The fainter shade can hardly be told from the panel without an edge.
                border: '1px solid rgba(255,255,255,0.3)',
                background: alpha(ROLE.answer, opacity),
              }}
            />
            <span>{label}</span>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

interface ClockControlsProps {
  cities: readonly { name: string; clock: ClockAnswerData }[];
  slot: number;
  onPick: (slot: number) => void;
  playing: boolean;
  onPlay: () => void;
  /** Called as the keyboard reaches the charts and leaves them, which then say the figures themselves. */
  onChartFocus: (focused: boolean) => void;
  stops: readonly ReachMinutes[];
  minutes: ReachMinutes;
  onMinutes: (minutes: ReachMinutes) => void;
  /** One day at a time: a week is too narrow to drag. The walking time is in the sentence at the top. */
  phone: boolean;
  /** Little height: smaller charts, and the key below them. */
  short: boolean;
  /** Last, where there is no room for them beside the models. */
  credits: ReactNode;
}

/** The time asked of both cities, picked on their two weeks, and what the models' colours mean. */
function ClockControls({
  cities,
  slot,
  onPick,
  playing,
  onPlay,
  onChartFocus,
  stops,
  minutes,
  onMinutes,
  phone,
  short,
  credits,
}: ClockControlsProps) {
  const day = Math.floor(slot / DAY_SLOTS);
  const [from, to] = phone ? [day * DAY_SLOTS, (day + 1) * DAY_SLOTS] : [0, SLOTS];
  const height = short ? 17 : phone ? 26 : 34;
  const compact = phone || short;
  const said = cities.map(({ name, clock: { availability, shares } }) => ({
    name,
    loading: availability === 'loading',
    shares: shares && { low: shares.low[slot], high: shares.high[slot] },
  }));
  const grey = cities.some(({ clock: { availability, shares } }) => !shares && availability !== 'loading');
  const key = (
    <ModelKey
      entries={[
        ...CLOCK_KEY.map(({ label, brief, colour }) => ({ label: phone ? brief : label, colour })),
        ...(grey ? [{ label: 'No answer', colour: SURFACE.uncounted }] : []),
      ]}
      brief={compact}
    />
  );
  const title = <ChartTitle words={weekTitle(minutes, compact)} compact={compact} />;

  return (
    <Box
      sx={{
        flex: 'none',
        px: { xs: 1.75, sm: 2.75 },
        pt: short ? 0.5 : 1,
        pb: 1.25,
        background: INK_1,
        borderTop: '1px solid rgba(255,255,255,0.06)',
      }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: phone ? 0.75 : 1.5, rowGap: 0.75 }}>
        {phone && <TurnDayButton slot={slot} by={-1} onPick={onPick} />}
        <Typography
          sx={{
            fontFamily: MONO,
            fontWeight: 600,
            fontSize: phone ? '0.8rem' : '0.9rem',
            color: ROLE.you,
            whiteSpace: 'nowrap',
            // Room for the longest time, so the button beside it stays where it is.
            minWidth: phone ? '9ch' : '15ch',
            textAlign: phone ? 'center' : 'left',
          }}
        >
          {slotWords(slot, phone ? 'short' : 'long')}
        </Typography>
        {phone && <TurnDayButton slot={slot} by={1} onPick={onPick} />}
        {phone && <Box sx={{ flex: 1 }} />}
        <PlayDayButton playing={playing} onToggle={onPlay} brief={phone} />
        {!phone && (
          <WalkingTime stops={stops} minutes={minutes} onChange={onMinutes} label={(stop) => `Within ${stop} minutes`} />
        )}
        {!compact && key}
        {/* No height for a row of its own. */}
        {!phone && short && <Box sx={{ ml: 'auto' }}>{title}</Box>}
      </Box>

      {/* The names' column has room for Amsterdam, the longest that can answer, and its scale. */}
      <Box sx={{ display: 'grid', gridTemplateColumns: `${compact ? 98 : 114}px minmax(0, 1fr)`, mt: 0.75 }}>
        {(phone || !short) && <Box sx={{ gridColumn: phone ? '1 / -1' : 2 }}>{title}</Box>}
        <Box
          aria-hidden
          sx={{
            pt: `${HANDLE_ROOM}px`,
            display: 'grid',
            gridAutoRows: height + 1,
            rowGap: `${ROW_GAP}px`,
          }}
        >
          {cities.map(({ name, clock: { shares } }) => (
            <Box key={name} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height, pr: 0.75 }}>
              <Typography
                component="span"
                noWrap
                sx={{ fontSize: compact ? '0.7rem' : '0.8rem', lineHeight: 1.2, color: 'rgba(255,255,255,0.86)' }}
              >
                {name}
              </Typography>
              {shares && (
                <Box
                  component="span"
                  sx={{
                    alignSelf: 'stretch',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    textAlign: 'right',
                    fontSize: '0.62rem',
                    lineHeight: 1,
                    color: 'rgba(255,255,255,0.62)',
                  }}
                >
                  <span>100%</span>
                  <span>0</span>
                </Box>
              )}
            </Box>
          ))}
        </Box>
        <Box onFocus={() => onChartFocus(true)} onBlur={() => onChartFocus(false)}>
          <WeekSlider from={from} to={to} slot={slot} valueText={pairWords(slot, said)} onPreview={onPick}>
            <Box sx={{ display: 'grid', gridAutoRows: height + 1, rowGap: `${ROW_GAP}px` }}>
              {cities.map(({ name, clock: { availability, shares } }) =>
                shares ? (
                  <ShareAreas key={name} shares={shares} from={from} to={to} height={height} />
                ) : (
                  <Box
                    key={name}
                    sx={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.18)' }}
                  >
                    {availability === 'too-few' && (
                      <Typography
                        component="span"
                        sx={{
                          // Above the time's line, which would strike them out.
                          position: 'relative',
                          zIndex: 1,
                          pr: 1,
                          background: INK_1,
                          fontSize: '0.7rem',
                          lineHeight: 1.2,
                          color: 'rgba(255,255,255,0.62)',
                        }}
                      >
                        Not enough listed hours
                      </Typography>
                    )}
                  </Box>
                ),
              )}
            </Box>
          </WeekSlider>
          {phone ? <HourLabels /> : <DayLabels slot={slot} tight={short} />}
        </Box>
      </Box>

      {compact && <Box sx={{ mt: 0.75 }}>{key}</Box>}
      {credits && <Box sx={{ mt: 0.75 }}>{credits}</Box>}
    </Box>
  );
}

export default ClockControls;
