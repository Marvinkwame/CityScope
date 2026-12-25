import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import type { ReachMinutes } from '../../lib/reach/model';
import { ROLE } from '../../theme';

interface WalkingTimeProps {
  stops: readonly ReachMinutes[];
  minutes: ReachMinutes;
  onChange: (minutes: ReachMinutes) => void;
  label: (minutes: ReachMinutes) => string;
  /** Inside a sentence, no taller than its line. */
  inline?: boolean;
}

/** The walking time as a small menu, because the slider here is the time of the week. */
function WalkingTime({ stops, minutes, onChange, label, inline = false }: WalkingTimeProps) {
  return (
    <Select
      size="small"
      value={minutes}
      onChange={(event) => onChange(event.target.value)}
      inputProps={{ 'aria-label': 'Walking time' }}
      sx={{
        flex: 'none',
        fontSize: inline ? '0.8rem' : '0.75rem',
        color: ROLE.you,
        verticalAlign: 'baseline',
        '& .MuiSelect-select': { py: inline ? '1px' : 0.5, pl: 1.25 },
        '& .MuiSelect-icon': { color: ROLE.you },
      }}
    >
      {stops.map((stop) => (
        <MenuItem key={stop} value={stop}>
          {label(stop)}
        </MenuItem>
      ))}
    </Select>
  );
}

export default WalkingTime;
