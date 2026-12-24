import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useLongWait } from '../../hooks/useLongWait';
import { WAKING_WORDS } from '../../lib/serverStatus';
import { ROLE } from '../../theme';
import { ACTION_SX } from '../reach/panelStyles';
import { NOTE_SX } from './halfStyles';

/** What a city's half is waiting for, and that the server may be asleep when it takes long. */
export function LoadingLine({ words }: { words: string }) {
  const slow = useLongWait();
  return (
    <Box role="status" sx={{ maxWidth: 300 }}>
      <Typography sx={NOTE_SX}>{words}</Typography>
      {slow && <Typography sx={{ ...NOTE_SX, color: ROLE.answer }}>{WAKING_WORDS}</Typography>}
    </Box>
  );
}

/** What a city's half couldn't load. */
export function RetryLine({ words, onRetry, busy = false }: { words: string; onRetry: () => void; busy?: boolean }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Typography sx={{ ...NOTE_SX, color: 'error.main' }}>{words}</Typography>
      <Button
        size="small"
        onClick={(event) => {
          // This button is about to go, and would take the keyboard's place on the page with it.
          event.currentTarget.closest('section')?.focus();
          onRetry();
        }}
        disabled={busy}
        sx={ACTION_SX}
      >
        Retry
      </Button>
    </Box>
  );
}
