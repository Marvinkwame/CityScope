import Box from '@mui/material/Box';
import ToggleButton from '@mui/material/ToggleButton';
import Typography from '@mui/material/Typography';
import { REACH_NEEDS } from '../../lib/reach/model';
import type { NeedId } from '../../lib/reach/model';
import { BODY, MONO, QUIET_TEXT } from '../../theme';
import CategoryIcon from '../results/CategoryIcon';

const THREE_ACROSS = { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 0.5 } as const;

const GROUP_SX = {
  grid: THREE_ACROSS,
  row: { ...THREE_ACROSS, display: { xs: 'grid', sm: 'flex' } },
} as const;

const BUTTON_SX = {
  grid: { flexDirection: 'column', gap: 0.25, px: 0.5, py: 0.6, fontSize: '0.66rem' },
  row: { px: 1.1, py: 0.75, fontSize: '0.75rem', whiteSpace: 'nowrap' },
} as const;

interface NeedTogglesProps {
  needs: readonly NeedId[];
  onToggle: (id: NeedId) => void;
  /** Two rows of three with icons, or one row of words (still three across on a phone). */
  layout: 'grid' | 'row';
}

/** The six needs as toggles. The last chosen one can't be turned off. */
function NeedToggles({ needs, onToggle, layout }: NeedTogglesProps) {
  return (
    <Box>
      <Box role="group" aria-label="Everyday needs" sx={GROUP_SX[layout]}>
        {REACH_NEEDS.map(({ id, label, iconCategory }) => {
          const selected = needs.includes(id);
          return (
            <ToggleButton
              key={id}
              value={id}
              size="small"
              selected={selected}
              disabled={selected && needs.length === 1}
              onChange={() => onToggle(id)}
              sx={{
                ...BUTTON_SX[layout],
                borderRadius: '6px',
                fontFamily: BODY,
                lineHeight: 1.2,
                textTransform: 'none',
                // The icon takes the button's colour: gold when chosen.
                '& .MuiSvgIcon-root': { color: 'inherit' },
              }}
            >
              {layout === 'grid' && <CategoryIcon category={iconCategory} size={16} />}
              {label}
            </ToggleButton>
          );
        })}
      </Box>
      {needs.length === 1 && (
        <Typography sx={{ fontFamily: MONO, fontSize: '0.56rem', color: QUIET_TEXT, mt: 0.75 }}>
          At least one need stays chosen
        </Typography>
      )}
    </Box>
  );
}

export default NeedToggles;
