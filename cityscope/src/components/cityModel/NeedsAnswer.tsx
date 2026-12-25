import Typography from '@mui/material/Typography';
import type { useCityReach } from '../../hooks/useCityReach';
import { reachSentence } from '../../lib/cityModel/words';
import { percent, switchCaption } from '../../lib/reach/copy';
import type { NeedId, ReachMinutes } from '../../lib/reach/model';
import type { ReachSummary } from '../../lib/reach/summary';
import { MONO, ROLE } from '../../theme';
import { LoadingLine, RetryLine } from './HalfMessages';
import { NOTE_SX } from './halfStyles';

interface NeedsAnswerProps {
  name: string;
  reach: ReturnType<typeof useCityReach>;
  /** Present once the city can be shown. */
  summary: ReachSummary | undefined;
  needs: readonly NeedId[];
  minutes: ReachMinutes;
  compact: boolean;
}

/** How many of a city's residents can walk to everything chosen, or why it can't be said. */
function NeedsAnswer({ name, reach, summary, needs, minutes, compact }: NeedsAnswerProps) {
  const { availability, refetch, isFetching } = reach;
  if (summary) {
    return (
      <>
        <Typography
          sx={{
            fontFamily: MONO,
            fontSize: compact ? '1.6rem' : '2.6rem',
            fontWeight: 600,
            lineHeight: 1,
            letterSpacing: '-1px',
            color: ROLE.answer,
          }}
        >
          {percent(summary.share)}
        </Typography>
        <Typography
          sx={{
            fontSize: compact ? '0.72rem' : '0.85rem',
            lineHeight: 1.35,
            color: 'rgba(255,255,255,0.9)',
            mt: compact ? 0.5 : 1,
          }}
        >
          {reachSentence(needs, minutes)}
        </Typography>
      </>
    );
  }
  if (availability === 'loading') return <LoadingLine words={`Loading ${name}…`} />;
  if (availability === 'error') {
    return <RetryLine words="Couldn't load Everyday reach" onRetry={() => void refetch()} busy={isFetching} />;
  }
  return <Typography sx={NOTE_SX}>{switchCaption(availability)}</Typography>;
}

export default NeedsAnswer;
