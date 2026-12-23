import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { BlockView, TimedShopView } from '../../lib/clock/block';
import { noneOpenLine } from '../../lib/clock/copy';
import { MONO, ROLE } from '../../theme';

const NAME_SX = { fontWeight: 600, fontSize: '0.78rem', lineHeight: 1.35, overflowWrap: 'anywhere' } as const;
const NOTE_SX = { fontSize: '0.72rem', lineHeight: 1.4, color: 'rgba(255,255,255,0.62)' } as const;

/**
 * `card` puts what is known under each name; `lines` puts it beside, where room
 * is short; `line` shows only the nearest open shop, or that there is none.
 */
export type RowsLayout = 'card' | 'lines' | 'line';

function Row({ children }: { children: ReactNode }) {
  return (
    <Box
      component="li"
      sx={{
        display: 'flex',
        alignItems: 'baseline',
        gap: 1.25,
        py: 0.625,
        borderTop: '1px solid rgba(255,255,255,0.06)',
        '&:only-child': { borderTop: 'none' },
      }}
    >
      {children}
    </Box>
  );
}

function ShopRow({ name, note, minutes, open, layout }: { name: string; note: string; minutes: number; open: boolean; layout: RowsLayout }) {
  const inline = layout !== 'card';
  return (
    <Row>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          component="span"
          sx={{ ...NAME_SX, display: inline ? 'inline' : 'block', color: open ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.75)' }}
        >
          {name}
        </Typography>
        <Typography
          component="span"
          sx={{ ...NOTE_SX, display: inline ? 'inline' : 'block', ml: inline ? 0.75 : 0, ...(open && { color: ROLE.answer }) }}
        >
          {note}
        </Typography>
      </Box>
      <Typography
        component="span"
        sx={{ flex: 'none', fontFamily: MONO, fontWeight: 600, fontSize: '0.72rem', color: open ? ROLE.answer : 'rgba(255,255,255,0.75)' }}
      >
        {minutes} min
      </Typography>
    </Row>
  );
}

function timedRow(shop: TimedShopView | null, open: boolean, layout: RowsLayout) {
  return shop && <ShopRow name={shop.name} note={shop.note} minutes={shop.minutes} open={open} layout={layout} />;
}

/** A block's supermarkets at the chosen time: the nearest open one, a nearer shut one, and one whose hours nobody has listed. */
function BlockRows({ view, minutes, layout }: { view: BlockView; minutes: number; layout: RowsLayout }) {
  const none = noneOpenLine(view, minutes);
  const { unlisted } = view;
  return (
    <Box
      component="ul"
      // Safari/VoiceOver drop list semantics when list-style is none.
      role="list"
      aria-label="Supermarkets within reach"
      sx={{ listStyle: 'none', m: 0, p: 0 }}
    >
      {none && (
        <Row>
          <Typography sx={{ ...NOTE_SX, fontSize: '0.75rem', color: 'rgba(255,255,255,0.82)' }}>{none}</Typography>
        </Row>
      )}
      {timedRow(view.open, true, layout)}
      {layout !== 'line' && timedRow(view.closed, false, layout)}
      {layout === 'lines' && unlisted && (
        <ShopRow name={unlisted.name} note="Hours not listed" minutes={unlisted.minutes} open={false} layout={layout} />
      )}
      {layout === 'card' && unlisted && (
        <Row>
          <Typography sx={NOTE_SX}>
            {unlisted.name}, {unlisted.minutes} min, doesn&apos;t list its hours
          </Typography>
        </Row>
      )}
    </Box>
  );
}

export default BlockRows;
