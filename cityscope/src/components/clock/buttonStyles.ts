import { alpha } from '@mui/material/styles';
import { ROLE } from '../../theme';

/** The outlined buttons beside a week's chart. */
export const BUTTON_SX = {
  color: ROLE.you,
  borderColor: alpha(ROLE.you, 0.35),
  textTransform: 'none',
  fontSize: '0.75rem',
  whiteSpace: 'nowrap',
  minWidth: 0,
  minHeight: 30,
  px: 1.25,
  py: 0.25,
  '&:hover': { borderColor: alpha(ROLE.you, 0.7), background: alpha(ROLE.you, 0.08) },
  '& .MuiButton-startIcon': { mr: 0.25, ml: -0.5 },
} as const;
