import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { dayName } from '../../lib/clock/copy';
import { DAY_SLOTS } from '../../lib/clock/model';
import { MONO, ROLE } from '../../theme';

const DAYS = [0, 1, 2, 3, 4, 5, 6];

const LABEL_SX = { color: 'rgba(255,255,255,0.62)' } as const;

/** The days under a whole week's chart, the chosen one in gold. `tight` where every pixel of height counts. */
export function DayLabels({ slot, tight = false }: { slot: number; tight?: boolean }) {
  return (
    <Box
      aria-hidden
      sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', mt: tight ? 0 : 0.75, textAlign: 'center' }}
    >
      {DAYS.map((day) => (
        <Typography
          key={day}
          component="span"
          sx={{ ...LABEL_SX, fontWeight: 500, fontSize: '0.72rem', ...(day === Math.floor(slot / DAY_SLOTS) && { color: ROLE.you }) }}
        >
          {dayName(day, 'short')}
        </Typography>
      ))}
    </Box>
  );
}

/** The hours under one day's chart. */
export function HourLabels() {
  return (
    <Box aria-hidden sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
      {['0:00', '6:00', '12:00', '18:00', '24:00'].map((time) => (
        <Typography key={time} component="span" sx={{ ...LABEL_SX, fontFamily: MONO, fontSize: '0.6rem' }}>
          {time}
        </Typography>
      ))}
    </Box>
  );
}
