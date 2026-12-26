import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';
import MapIcon from '@mui/icons-material/Map';
import { alpha } from '@mui/material/styles';
import { DISPLAY, ROLE } from '../../theme';
import { VISUALLY_HIDDEN } from '../visuallyHidden';
import { ACTION_SX } from '../reach/panelStyles';
import { NOTE_SX } from './halfStyles';

/** Wide enough for the longest name and its button. */
const COLUMN_WIDTH = 145;

const ANSWER_SX = {
  corner: { mt: 1.5 },
  strip: { mt: 0.25, maxWidth: 150, textAlign: 'right', textWrap: 'balance' },
  column: { mt: 0.75, maxWidth: COLUMN_WIDTH, textWrap: 'balance' },
} as const;

/**
 * In the corner of its half; along the top of it, with the figure on the right;
 * or in a narrow column, with the model beside it. The last two leave out
 * what comes below the answer and shorten the button to an icon.
 */
export type WordsLayout = 'corner' | 'strip' | 'column';

interface CityHalfProps {
  pickerLabel: string;
  city: { id: string; name: string };
  /** `remark` is what to know of a city before choosing it. */
  choices: ReadonlyArray<{ id: string; name: string; remark?: string }>;
  onChoose: (id: string) => void;
  /** Missing while there is no answer to show there, or the map doesn't know the city. */
  onShowOnMap: (() => void) | undefined;
  /** How much of the city is covered, once it is known. */
  coverage: string | undefined;
  /** Why this city is here, when the visitor didn't choose it. */
  note?: string;
  layout: WordsLayout;
  /** The answer isn't announced as it changes, because something else is saying it. */
  quiet?: boolean;
  /** The answer. */
  children: ReactNode;
  /** A line under the answer that is never announced. */
  below?: ReactNode;
}

/** One city's words: which city, how much of it is covered, and the answer. */
function CityHalf({
  pickerLabel,
  city,
  choices,
  onChoose,
  onShowOnMap,
  coverage,
  note,
  layout,
  quiet = false,
  children,
  below,
}: CityHalfProps) {
  const mapLabel = `Show on the map: ${city.name}`;
  const compact = layout !== 'corner';
  const noteSx = { ...NOTE_SX, mt: 0.75, textWrap: 'balance', maxWidth: layout === 'column' ? COLUMN_WIDTH : undefined } as const;

  return (
    <Box
      component="section"
      // It holds the keyboard's place when one of its buttons goes.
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
          // Without its remark, which its half says in full.
          renderValue={() => city.name}
          inputProps={{ 'aria-label': pickerLabel }}
          sx={{
            fontFamily: DISPLAY,
            fontWeight: 600,
            fontSize: compact ? '1.1rem' : '1.3rem',
            '&::before': { borderBottomColor: alpha(ROLE.you, 0.55) },
            '& .MuiSelect-icon': { color: ROLE.you },
          }}
        >
          {choices.map(({ id, name, remark }) => (
            <MenuItem key={id} value={id}>
              {name}
              {remark && (
                <>
                  {' '}
                  <Typography component="span" sx={{ ml: 1.5, fontSize: '0.74rem', color: 'rgba(255,255,255,0.62)' }}>
                    {remark}
                  </Typography>
                </>
              )}
            </MenuItem>
          ))}
        </Select>
        {onShowOnMap && compact && (
          <IconButton size="small" onClick={onShowOnMap} aria-label={mapLabel} sx={{ color: ROLE.you, ml: 0.75 }}>
            <MapIcon fontSize="small" />
          </IconButton>
        )}
        {coverage && <Typography sx={noteSx}>{coverage}</Typography>}
        {/* Always there, so a screen reader hears that the city was changed for it. */}
        <Typography role="status" sx={{ ...noteSx, mt: note ? 0.25 : 0, maxWidth: 330, color: 'rgba(255,255,255,0.86)' }}>
          {note}
        </Typography>
      </Box>

      {/* The answer takes the answer colour, and is announced as it changes, with whose it is. */}
      <Box aria-live={quiet ? 'off' : 'polite'} aria-atomic sx={ANSWER_SX[layout]}>
        <Box component="span" sx={VISUALLY_HIDDEN}>{`${city.name}: `}</Box>
        {children}
      </Box>

      {!compact && below}
      {!compact && onShowOnMap && (
        <Button size="small" onClick={onShowOnMap} aria-label={mapLabel} sx={{ ...ACTION_SX, ml: -0.75, mt: 0.5 }}>
          Show on the map
        </Button>
      )}
    </Box>
  );
}

export default CityHalf;
