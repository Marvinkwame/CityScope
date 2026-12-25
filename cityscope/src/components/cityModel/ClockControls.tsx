import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { CLOCK_KEY, pairWords, slotWords } from '../../lib/clock/copy';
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
      brief={phone || short}
    />
  );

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
        {!phone && !short && key}
      </Box>

      {/* The names' column has room for Amsterdam, the longest that can answer. */}
      <Box sx={{ display: 'grid', gridTemplateColumns: `${phone || short ? 68 : 78}px minmax(0, 1fr)`, mt: 0.5 }}>
        <Box
          aria-hidden
          sx={{
            pt: `${HANDLE_ROOM}px`,
            display: 'grid',
            gridAutoRows: height + 1,
            rowGap: `${ROW_GAP}px`,
            alignItems: 'end',
          }}
        >
          {cities.map(({ name }) => (
            <Typography
              key={name}
              component="span"
              noWrap
              sx={{ fontSize: phone || short ? '0.7rem' : '0.8rem', lineHeight: 1.2, color: 'rgba(255,255,255,0.86)' }}
            >
              {name}
            </Typography>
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
                      <Typography component="span" sx={{ fontSize: '0.7rem', lineHeight: 1.2, color: 'rgba(255,255,255,0.62)' }}>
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

      {(phone || short) && <Box sx={{ mt: 0.75 }}>{key}</Box>}
      {credits && <Box sx={{ mt: 0.75 }}>{credits}</Box>}
    </Box>
  );
}

export default ClockControls;
