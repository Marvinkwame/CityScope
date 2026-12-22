import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import type { useCityReach } from '../../hooks/useCityReach';
import { coverageWords, hardestLine, reachSentence } from '../../lib/cityModel/words';
import { percent, switchCaption } from '../../lib/reach/copy';
import type { NeedId, ReachMinutes } from '../../lib/reach/model';
import type { ReachSummary } from '../../lib/reach/summary';
import { WAKING_WORDS } from '../../lib/serverStatus';
import { DISPLAY, MONO, ROLE } from '../../theme';

/** Longer than a city takes to arrive from a server that is awake. */
const ASLEEP_AFTER_MS = 4000;

const NOTE_SX = { fontSize: '0.78rem', lineHeight: 1.45, color: 'rgba(255,255,255,0.62)' } as const;

function Loading({ name }: { name: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), ASLEEP_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Box role="status" sx={{ maxWidth: 300 }}>
      <Typography sx={NOTE_SX}>Loading {name}…</Typography>
      {slow && <Typography sx={{ ...NOTE_SX, color: ROLE.answer }}>{WAKING_WORDS}</Typography>}
    </Box>
  );
}

interface CityHalfProps {
  pickerLabel: string;
  city: { id: string; name: string };
  choices: ReadonlyArray<{ id: string; name: string }>;
  onChoose: (id: string) => void;
  reach: ReturnType<typeof useCityReach>;
  /** Present once the city can be shown. */
  summary: ReachSummary | undefined;
  needs: readonly NeedId[];
  minutes: ReachMinutes;
  showHardest: boolean;
}

/** One city's words: which city, how much of it is covered, and the answer. */
function CityHalf({ pickerLabel, city, choices, onChoose, reach, summary, needs, minutes, showHardest }: CityHalfProps) {
  const { availability, data, refetch, isFetching } = reach;
  const hardest = summary && showHardest ? hardestLine(summary.perNeed, needs) : null;

  return (
    <Box
      component="section"
      aria-label={city.name}
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr) auto', sm: 'auto' },
        columnGap: 1.5,
        justifyItems: 'start',
      }}
    >
      <Box>
        <Select
          variant="standard"
          value={city.id}
          onChange={(event) => onChoose(event.target.value)}
          inputProps={{ 'aria-label': pickerLabel }}
          sx={{
            fontFamily: DISPLAY,
            fontWeight: 600,
            fontSize: { xs: '1.1rem', sm: '1.3rem' },
            '&::before': { borderBottomColor: alpha(ROLE.you, 0.55) },
            '& .MuiSelect-icon': { color: ROLE.you },
          }}
        >
          {choices.map(({ id, name }) => (
            <MenuItem key={id} value={id}>
              {name}
            </MenuItem>
          ))}
        </Select>
        {summary && data && <Typography sx={{ ...NOTE_SX, mt: 0.75 }}>{coverageWords(data.meta)}</Typography>}
      </Box>

      {/* The answer takes the answer colour, and is announced as it changes. */}
      <Box
        aria-live="polite"
        sx={{ mt: { xs: 0.25, sm: summary ? 1.5 : 1 }, textAlign: { xs: 'right', sm: 'left' }, maxWidth: { xs: 150, sm: 'none' } }}
      >
        {summary && (
          <>
            <Typography
              sx={{
                fontFamily: MONO,
                fontSize: { xs: '1.6rem', sm: '2.6rem' },
                fontWeight: 600,
                lineHeight: 1,
                letterSpacing: '-1px',
                color: ROLE.answer,
              }}
            >
              {percent(summary.share)}
            </Typography>
            <Typography sx={{ fontSize: { xs: '0.72rem', sm: '0.85rem' }, lineHeight: 1.35, color: 'rgba(255,255,255,0.9)', mt: { xs: 0.5, sm: 1 } }}>
              {reachSentence(needs, minutes)}
            </Typography>
          </>
        )}
        {availability === 'loading' && <Loading name={city.name} />}
        {availability === 'error' && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography sx={{ ...NOTE_SX, color: 'error.main' }}>Couldn&apos;t load Everyday reach</Typography>
            <Button
              size="small"
              onClick={() => void refetch()}
              disabled={isFetching}
              sx={{ color: ROLE.you, textTransform: 'none', minWidth: 0, '&:hover': { background: alpha(ROLE.you, 0.08) } }}
            >
              Retry
            </Button>
          </Box>
        )}
        {switchCaption(availability) && <Typography sx={NOTE_SX}>{switchCaption(availability)}</Typography>}
      </Box>

      {/* Its line stays when it has nothing to say, so the model doesn't jump. */}
      {summary && showHardest && <Typography sx={{ ...NOTE_SX, minHeight: '1.45em', mt: 0.25 }}>{hardest}</Typography>}
    </Box>
  );
}

export default CityHalf;
