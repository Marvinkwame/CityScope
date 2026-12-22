import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { legendNote } from '../../lib/reach/copy';
import { reachLegend } from '../../lib/reach/expressions';
import { QUIET_TEXT, REACH_FILL_OPACITY, SURFACE } from '../../theme';
import SectionLabel from '../results/SectionLabel';
import BlockSwatch from './BlockSwatch';

function Entry({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box component="li" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      {children}
      <Typography sx={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.78)' }}>{label}</Typography>
    </Box>
  );
}

interface ReachLegendProps {
  needCount: number;
  is3D: boolean;
  buildingsOn: boolean;
}

/**
 * The map's classes, each named in words beside its swatch. The swatches sit
 * on the basemap's land tint at the fill's opacity, so they look like the map.
 * In 3D it also says what height means and, where real buildings take the
 * colours, what a grey one is.
 */
function ReachLegend({ needCount, is3D, buildingsOn }: ReachLegendProps) {
  const title = 'Blocks on the map';
  const note = legendNote({ is3D, buildingsOn });
  return (
    <Box>
      <SectionLabel>{title}</SectionLabel>
      <Box
        component="ul"
        aria-label={title}
        sx={{
          listStyle: 'none',
          m: 0,
          px: 1.25,
          py: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 0.75,
          background: SURFACE.land,
          border: '1px solid rgba(255,255,255,0.06)',
          borderRadius: '6px',
        }}
      >
        {reachLegend(needCount).map(({ cls, label, colour }) => (
          <Entry key={cls} label={label}>
            <BlockSwatch colour={colour} opacity={REACH_FILL_OPACITY} />
          </Entry>
        ))}
        {is3D && buildingsOn && (
          // Square, as it is only ever a building and never a block.
          <Entry label="No residents counted">
            <svg width={16} height={14} viewBox="0 0 16 14" aria-hidden focusable="false">
              <rect x={3} y={2} width={10} height={10} fill={SURFACE.uncounted} />
            </svg>
          </Entry>
        )}
      </Box>
      {note && (
        <Typography sx={{ fontSize: '0.66rem', lineHeight: 1.45, color: QUIET_TEXT, mt: 0.75 }}>{note}</Typography>
      )}
    </Box>
  );
}

export default ReachLegend;
