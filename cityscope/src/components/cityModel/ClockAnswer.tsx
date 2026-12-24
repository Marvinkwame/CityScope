import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import type { useCityReach } from '../../hooks/useCityReach';
import { atMostLine, tooFewLine } from '../../lib/clock/copy';
import { percent } from '../../lib/reach/copy';
import type { ReachMinutes } from '../../lib/reach/model';
import { MONO, ROLE } from '../../theme';
import { ACTION_SX } from '../reach/panelStyles';
import type { WordsLayout } from './CityHalf';
import { LoadingLine, RetryLine } from './HalfMessages';
import { NOTE_SX } from './halfStyles';
import type { ClockAnswerData } from './useClockAnswer';

/** The share known to be able to shop at this time, and how much higher it could be. */
function Shares({ low, high, minutes, layout }: { low: number; high: number; minutes: ReachMinutes; layout: WordsLayout }) {
  const compact = layout !== 'corner';
  const line = atMostLine(low, high);
  const textSx = { fontSize: compact ? '0.72rem' : '0.85rem', lineHeight: 1.35, color: 'rgba(255,255,255,0.9)' } as const;
  return (
    <>
      <Typography sx={textSx}>
        At least{' '}
        <Box
          component="span"
          sx={{
            display: compact ? 'inline' : 'block',
            my: compact ? 0 : 0.25,
            fontFamily: MONO,
            fontSize: compact ? '1.6rem' : '2.6rem',
            fontWeight: 600,
            lineHeight: 1,
            letterSpacing: '-1px',
            color: ROLE.answer,
          }}
        >
          {percent(low)}
        </Box>
      </Typography>
      {/* A phone's strip says this once for both cities, above them. */}
      {layout !== 'strip' && (
        <Typography sx={{ ...textSx, mt: compact ? 0.25 : 0.75 }}>
          {`can walk to an open supermarket within ${minutes} minutes`}
        </Typography>
      )}
      {/* The line keeps its space when it has nothing to say, so the model doesn't jump. */}
      <Typography sx={{ ...NOTE_SX, fontSize: compact ? '0.72rem' : NOTE_SX.fontSize, minHeight: '1.45em', mt: 0.25 }}>
        {compact ? line && `At most ${percent(high)}` : line}
      </Typography>
    </>
  );
}

interface ClockAnswerProps {
  name: string;
  clock: ClockAnswerData;
  /** The blocks of a city that can't answer: it is still drawn, in grey. */
  reach: ReturnType<typeof useCityReach>;
  slot: number;
  minutes: ReachMinutes;
  layout: WordsLayout;
  /** A city that can answer, for when this one can't. */
  instead: { name: string; onShow: () => void } | null;
}

/** Who can walk to an open supermarket in one city at this time, or why it can't be said. */
function ClockAnswer({ name, clock, reach, slot, minutes, layout, instead }: ClockAnswerProps) {
  const { availability, hours, shares, blocks, retry } = clock;
  if (shares) return <Shares low={shares.low[slot]} high={shares.high[slot]} minutes={minutes} layout={layout} />;
  if (availability === 'loading') return <LoadingLine words={blocks ? 'Loading opening hours…' : `Loading ${name}…`} />;
  if (availability === 'error') return <RetryLine words="Couldn't load opening hours" onRetry={retry} />;

  return (
    <Box sx={{ maxWidth: 300 }}>
      <Typography sx={{ ...NOTE_SX, fontSize: layout === 'corner' ? NOTE_SX.fontSize : '0.72rem' }}>
        {availability === 'too-few' && hours ? tooFewLine(hours) : 'No opening hours for this city yet'}
      </Typography>
      {instead && (
        <Button
          size="small"
          onClick={(event) => {
            // This button is about to go, and would take the keyboard's place on the page with it.
            event.currentTarget.closest('section')?.focus();
            instead.onShow();
          }}
          sx={{ ...ACTION_SX, mx: -0.75, mt: 0.25 }}
        >
          {`Show ${instead.name} instead`}
        </Button>
      )}
      {reach.availability === 'error' && (
        <RetryLine words="Couldn't load the model" onRetry={() => void reach.refetch()} busy={reach.isFetching} />
      )}
    </Box>
  );
}

export default ClockAnswer;
