import { Fragment } from 'react';
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { plain } from '../../lib/cityModel/headline';
import type { Part } from '../../lib/cityModel/headline';
import { ROLE } from '../../theme';

const UNDER_SX = { fontSize: '0.8rem', lineHeight: 1.45, color: 'rgba(255,255,255,0.72)' } as const;

/** The parts in their colours, with `minutes` in place of the walking time. */
function drawn(parts: readonly Part[], minutes: ReactNode): ReactNode {
  return parts.map((part, i) => {
    if (typeof part === 'string') return <Fragment key={i}>{part}</Fragment>;
    if ('minutes' in part) return <Fragment key={i}>{minutes ?? plain([part])}</Fragment>;
    const [colour, words] = 'time' in part ? [ROLE.you, part.time] : [ROLE.answer, part.figure];
    return (
      <Box component="span" key={i} sx={{ color: colour, fontWeight: 600 }}>
        {words}
      </Box>
    );
  });
}

interface HeadlineProps {
  parts: readonly Part[];
  /** The sentence at its longest, which it always leaves room for. */
  room: readonly Part[];
  /** What the models' shapes mean, or null where the colour key says it. */
  shapes: string | null;
  /** Which city was replaced, or null when none was or its half says so. */
  note: string | null;
  /** A phone, or little height. */
  compact: boolean;
  /** Takes the walking time's place in the sentence, where nothing else on the screen picks it. */
  minutesMenu?: ReactNode;
}

/**
 * The answer in one sentence: the time in the colour of what the visitor
 * chose, and the figures in the colour of answers. It lies over an invisible
 * copy at its longest, so at any width the models don't move while a city
 * loads or a day plays.
 */
function Headline({ parts, room, shapes, note, compact, minutesMenu }: HeadlineProps) {
  const sentenceSx = {
    gridArea: '1 / 1',
    fontSize: compact ? '0.88rem' : '1.08rem',
    lineHeight: 1.45,
    color: 'rgba(255,255,255,0.94)',
    textWrap: 'pretty',
  } as const;

  return (
    <Box
      sx={{
        flex: 'none',
        px: { xs: 2, sm: 2.75 },
        py: compact ? 1 : 1.25,
        borderBottom: '1px solid rgba(255,255,255,0.08)',
      }}
    >
      <Box sx={{ display: 'grid' }}>
        {/* A paragraph can't hold a menu. */}
        <Typography data-headline component={minutesMenu ? 'div' : 'p'} sx={sentenceSx}>
          {drawn(parts, minutesMenu)}
        </Typography>
        <Typography aria-hidden sx={{ ...sentenceSx, visibility: 'hidden' }}>
          {/* As wide as the menu. */}
          {drawn(room, minutesMenu && <Box component="span" sx={{ display: 'inline-block', width: '7.7em' }} />)}
        </Typography>
      </Box>
      {shapes && <Typography sx={{ ...UNDER_SX, mt: 0.25 }}>{shapes}</Typography>}
      {/* Always there, so a screen reader hears that a city was changed for it. */}
      <Typography role="status" sx={{ ...UNDER_SX, mt: note ? 0.25 : 0 }}>
        {note}
      </Typography>
    </Box>
  );
}

export default Headline;
