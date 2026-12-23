import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { listedOnLine, openShareLine } from '../../lib/clock/copy';
import type { EnoughHours } from '../../lib/clock/model';
import { useClockStore } from '../../store/clockStore';
import { METHOD_TEXT_SX } from '../reach/panelStyles';

/** What the figure and the colours can and can't say. */
function ClockMethodNote({ hours }: { hours: EnoughHours }) {
  const slot = useClockStore((s) => s.slot);
  const lines = [
    listedOnLine(hours.hoursAsOf),
    '"At least" counts only supermarkets whose listed hours say they are open. "At most" adds every nearby one that lists none.',
    slot === null ? null : openShareLine(hours.openShare[slot]),
    'Walks follow the same streets, at the same pace and with the same margin, as Everyday reach.',
    'A shop counts when it is open at that moment, even if it closes five minutes later.',
    'A few kiosks are mapped as supermarkets, and count.',
  ];
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, pt: 1 }}>
      {lines.map((line) => line && <Typography key={line} sx={METHOD_TEXT_SX}>{line}</Typography>)}
    </Box>
  );
}

export default ClockMethodNote;
