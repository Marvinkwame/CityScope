import { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';
import MapIcon from '@mui/icons-material/Map';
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

const ACTION_SX = {
  color: ROLE.you,
  textTransform: 'none',
  fontSize: '0.75rem',
  px: 0.75,
  minWidth: 0,
  '&:hover': { background: alpha(ROLE.you, 0.08) },
} as const;

/** Wide enough for the longest name and its button. */
const COLUMN_WIDTH = 145;

const ANSWER_SX = {
  corner: { mt: 1.5 },
  strip: { mt: 0.25, maxWidth: 150, textAlign: 'right', textWrap: 'balance' },
  column: { mt: 0.75, maxWidth: COLUMN_WIDTH, textWrap: 'balance' },
} as const;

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

/**
 * In the corner of its half; along the top of it, with the figure on the right;
 * or in a narrow column, with the model beside it. The last two leave out the
 * hardest need and shorten the button to an icon.
 */
export type WordsLayout = 'corner' | 'strip' | 'column';

interface CityHalfProps {
  pickerLabel: string;
  city: { id: string; name: string };
  choices: ReadonlyArray<{ id: string; name: string }>;
  onChoose: (id: string) => void;
  /** Missing while the map doesn't know the city. */
  onShowOnMap: (() => void) | undefined;
  reach: ReturnType<typeof useCityReach>;
  /** Present once the city can be shown. */
  summary: ReachSummary | undefined;
  needs: readonly NeedId[];
  minutes: ReachMinutes;
  layout: WordsLayout;
}

/** One city's words: which city, how much of it is covered, and the answer. */
function CityHalf({
  pickerLabel,
  city,
  choices,
  onChoose,
  onShowOnMap,
  reach,
  summary,
  needs,
  minutes,
  layout,
}: CityHalfProps) {
  const { availability, data, refetch, isFetching } = reach;
  const mapLabel = `Show on the map: ${city.name}`;
  const compact = layout !== 'corner';
  const noteSx = { ...NOTE_SX, mt: 0.75, textWrap: 'balance', maxWidth: layout === 'column' ? COLUMN_WIDTH : undefined } as const;
  const section = useRef<HTMLElement>(null);

  return (
    <Box
      component="section"
      ref={section}
      tabIndex={-1}
      aria-label={city.name}
      sx={{
        display: 'grid',
        outline: 'none',
        gridTemplateColumns: layout === 'strip' ? 'minmax(0, 1fr) auto' : 'auto',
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
            fontSize: compact ? '1.1rem' : '1.3rem',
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
        {summary && onShowOnMap && compact && (
          <IconButton size="small" onClick={onShowOnMap} aria-label={mapLabel} sx={{ color: ROLE.you, ml: 0.75 }}>
            <MapIcon fontSize="small" />
          </IconButton>
        )}
        {summary && data && <Typography sx={noteSx}>{coverageWords(data.meta)}</Typography>}
      </Box>

      {/* The answer takes the answer colour, and is announced as it changes. */}
      <Box
        aria-live="polite"
        sx={ANSWER_SX[layout]}
      >
        {summary && (
          <>
            <Typography
              sx={{
                fontFamily: MONO,
                fontSize: compact ? '1.6rem' : '2.6rem',
                fontWeight: 600,
                lineHeight: 1,
                letterSpacing: '-1px',
                color: ROLE.answer,
              }}
            >
              {percent(summary.share)}
            </Typography>
            <Typography
              sx={{
                fontSize: compact ? '0.72rem' : '0.85rem',
                lineHeight: 1.35,
                color: 'rgba(255,255,255,0.9)',
                mt: compact ? 0.5 : 1,
              }}
            >
              {reachSentence(needs, minutes)}
            </Typography>
          </>
        )}
        {availability === 'loading' && <Loading key={city.id} name={city.name} />}
        {availability === 'error' && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography sx={{ ...NOTE_SX, color: 'error.main' }}>Couldn&apos;t load Everyday reach</Typography>
            <Button
              size="small"
              onClick={() => {
                // This button is about to go, and would take the keyboard's place on the page with it.
                section.current?.focus();
                void refetch();
              }}
              disabled={isFetching}
              sx={ACTION_SX}
            >
              Retry
            </Button>
          </Box>
        )}
        {switchCaption(availability) && <Typography sx={NOTE_SX}>{switchCaption(availability)}</Typography>}
      </Box>

      {summary && !compact && (
        <>
          {/* The line stays when it has nothing to say, so the model doesn't jump. */}
          <Typography sx={{ ...NOTE_SX, minHeight: '1.45em', mt: 0.25 }}>{hardestLine(summary.perNeed, needs)}</Typography>
          {onShowOnMap && (
            <Button size="small" onClick={onShowOnMap} aria-label={mapLabel} sx={{ ...ACTION_SX, ml: -0.75, mt: 0.5 }}>
              Show on the map
            </Button>
          )}
        </>
      )}
    </Box>
  );
}

export default CityHalf;
