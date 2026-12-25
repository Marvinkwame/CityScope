import { Fragment } from 'react';
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { plain } from '../../lib/cityModel/headline';
import type { Part } from '../../lib/cityModel/headline';
import { ROLE } from '../../theme';

const LINE_HEIGHT = 1.45;
const lines = (count: number) => `${count * LINE_HEIGHT}em`;

interface HeadlineProps {
  parts: readonly Part[];
  /** A quieter line below the sentence. */
  under: string | null;
  /** A phone, or little height. */
  compact: boolean;
  /** Takes the walking time's place in the sentence, where nothing else on the screen picks it. */
  minutesMenu?: ReactNode;
}

/**
 * The answer in one sentence: the time in the colour of what the visitor
 * chose, and the figures in the colour of answers. It keeps the height of its
 * longest words, so the models don't move while a city loads or a day plays.
 */
function Headline({ parts, under, compact, minutesMenu }: HeadlineProps) {
  const drawn = (part: Part): ReactNode => {
    if (typeof part === 'string') return part;
    if ('minutes' in part) return minutesMenu ?? plain([part]);
    const [colour, words] = 'time' in part ? [ROLE.you, part.time] : [ROLE.answer, part.figure];
    return (
      <Box component="span" sx={{ color: colour, fontWeight: 600 }}>
        {words}
      </Box>
    );
  };

  return (
    <Box
      sx={{
        flex: 'none',
        px: { xs: 2, sm: 2.75 },
        py: compact ? 1 : 1.25,
        borderBottom: '1px solid rgba(255,255,255,0.08)',
      }}
    >
      <Typography
        data-headline
        // A paragraph can't hold a menu.
        component={minutesMenu ? 'div' : 'p'}
        sx={{
          fontSize: compact ? '0.88rem' : '1.08rem',
          lineHeight: LINE_HEIGHT,
          color: 'rgba(255,255,255,0.94)',
          textWrap: 'pretty',
          minHeight: { xs: lines(minutesMenu ? 3 : 2), sm: compact ? 0 : lines(2), md: 0 },
        }}
      >
        {parts.map((part, i) => (
          <Fragment key={i}>{drawn(part)}</Fragment>
        ))}
      </Typography>
      {under && (
        <Typography sx={{ mt: 0.25, fontSize: '0.8rem', lineHeight: LINE_HEIGHT, color: 'rgba(255,255,255,0.72)' }}>
          {under}
        </Typography>
      )}
    </Box>
  );
}

export default Headline;
