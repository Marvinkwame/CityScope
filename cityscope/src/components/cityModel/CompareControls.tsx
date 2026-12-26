import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import { alpha } from '@mui/material/styles';
import { reachLegend } from '../../lib/reach/expressions';
import type { NeedId, ReachMinutes } from '../../lib/reach/model';
import { INK_1, ROLE } from '../../theme';
import NeedToggles from '../reach/NeedToggles';
import ReachTimeControl from '../reach/ReachTimeControl';
import ModelKey from './ModelKey';

interface CompareControlsProps {
  stops: readonly ReachMinutes[];
  minutes: ReachMinutes;
  onMinutes: (minutes: ReachMinutes) => void;
  playing: boolean;
  onPlay: () => void;
  needs: readonly NeedId[];
  onToggleNeed: (id: NeedId) => void;
  /** A phone, or little height. */
  compact: boolean;
  /** Last, where there is no room for them beside the models. */
  credits: ReactNode;
}

/** The question asked of both cities, and what the models' colours mean. */
function CompareControls({
  stops,
  minutes,
  onMinutes,
  playing,
  onPlay,
  needs,
  onToggleNeed,
  compact,
  credits,
}: CompareControlsProps) {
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

      <ModelKey entries={reachLegend(needs.length)} brief={compact} />

      {credits}
    </Box>
  );
}

export default CompareControls;
