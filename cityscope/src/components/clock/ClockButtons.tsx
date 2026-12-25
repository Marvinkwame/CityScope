import Button from '@mui/material/Button';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import { turnDay } from '../../lib/clock/model';
import { BUTTON_SX } from './buttonStyles';

/** Plays the next 24 hours, or stops them. */
export function PlayDayButton({ playing, onToggle, brief }: { playing: boolean; onToggle: () => void; brief: boolean }) {
  return (
    <Button
      size="small"
      variant="outlined"
      startIcon={playing ? <StopIcon /> : <PlayArrowIcon />}
      onClick={onToggle}
      aria-label={playing ? 'Stop' : 'Next 24 hours'}
      sx={{ ...BUTTON_SX, minWidth: brief ? 72 : 132 }}
    >
      {playing ? 'Stop' : brief ? '24 h' : 'Next 24 hours'}
    </Button>
  );
}

/** The same time of day, a day earlier or later. */
export function TurnDayButton({ slot, by, onPick }: { slot: number; by: 1 | -1; onPick: (slot: number) => void }) {
  const Icon = by === 1 ? ChevronRightIcon : ChevronLeftIcon;
  return (
    <Button
      size="small"
      variant="outlined"
      onClick={() => onPick(turnDay(slot, by))}
      aria-label={by === 1 ? 'Next day' : 'Previous day'}
      sx={{ ...BUTTON_SX, px: 0.5 }}
    >
      <Icon sx={{ fontSize: 18 }} />
    </Button>
  );
}
