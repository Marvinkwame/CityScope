import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import type { ReachMinutes } from '../../lib/reach/model';
import { ROLE } from '../../theme';

interface WalkingTimeProps {
  stops: readonly ReachMinutes[];
  minutes: ReachMinutes;
  onChange: (minutes: ReachMinutes) => void;
  label: (minutes: ReachMinutes) => string;
}

/** The walking time as a small menu, because the slider here is the time of the week. */
function WalkingTime({ stops, minutes, onChange, label }: WalkingTimeProps) {
  return (
    <Select
      size="small"
      value={minutes}
      onChange={(event) => onChange(event.target.value)}
      inputProps={{ 'aria-label': 'Walking time' }}
      sx={{
        flex: 'none',
        fontSize: '0.75rem',
        color: ROLE.you,
        '& .MuiSelect-select': { py: 0.5, pl: 1.25 },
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
