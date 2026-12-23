import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import { alpha } from '@mui/material/styles';
import { reachLegend } from '../../lib/reach/expressions';
import type { NeedId, ReachMinutes } from '../../lib/reach/model';
import { INK_1, ROLE } from '../../theme';
import BlockSwatch from '../reach/BlockSwatch';
import NeedToggles from '../reach/NeedToggles';
import ReachTimeControl from '../reach/ReachTimeControl';

const KEY_SX = { fontSize: '0.74rem', color: 'rgba(255,255,255,0.76)', whiteSpace: 'nowrap' } as const;

interface CompareControlsProps {
  stops: readonly ReachMinutes[];
  minutes: ReachMinutes;
  onMinutes: (minutes: ReachMinutes) => void;
  playing: boolean;
  onPlay: () => void;
  needs: readonly NeedId[];
  onToggleNeed: (id: NeedId) => void;
  /** Last, where there is no room for them beside the models. */
  credits: ReactNode;
}

/** The question asked of both cities, and what the models' colours and heights mean. */
function CompareControls({ stops, minutes, onMinutes, playing, onPlay, needs, onToggleNeed, credits }: CompareControlsProps) {
  return (
    <Box
      sx={{
        flex: 'none',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 3,
        rowGap: 1,
        px: { xs: 1.75, sm: 2.75 },
        py: 1.25,
        background: INK_1,
        borderTop: '1px solid rgba(255,255,255,0.06)',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, width: { xs: '100%', sm: 340 } }}>
        {stops.length > 1 && (
          <IconButton
            onClick={onPlay}
            aria-label={playing ? 'Stop' : 'Play'}
            sx={{ color: ROLE.you, border: `1px solid ${alpha(ROLE.you, 0.6)}`, '&:hover': { background: alpha(ROLE.you, 0.08) } }}
          >
            {playing ? <StopIcon fontSize="small" /> : <PlayArrowIcon fontSize="small" />}
          </IconButton>
        )}
        <Box sx={{ flex: 1 }}>
          {/* Two cities recolour well within a frame or two, so dragging shows each time as it passes. */}
          <ReachTimeControl stops={stops} value={minutes} onPreview={onMinutes} onCommit={onMinutes} />
        </Box>
      </Box>

      <Box sx={{ width: { xs: '100%', sm: 'auto' } }}>
        <NeedToggles needs={needs} onToggle={onToggleNeed} layout="row" />
      </Box>

      <Box sx={{ ml: { sm: 'auto' }, display: 'flex', flexWrap: 'wrap', columnGap: 1.75, rowGap: 0.25 }}>
        <Box
          component="ul"
          aria-label="Block colours"
          sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: 'wrap', columnGap: 1.75, rowGap: 0.25 }}
        >
          {reachLegend(needs.length).map(({ cls, label, colour }) => (
            <Box component="li" key={cls} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <BlockSwatch colour={colour} />
              <Typography sx={KEY_SX}>{label}</Typography>
            </Box>
          ))}
        </Box>
        <Typography sx={KEY_SX}>Height shows residents</Typography>
      </Box>

      {credits}
    </Box>
  );
}

export default CompareControls;
