import { alpha } from '@mui/material/styles';
import { BODY, ROLE } from '../../theme';

/** The box a view's panel sits in, under its switch. */
export const PANEL_SX = {
  mt: 0.5,
  mb: 1,
  p: 1.5,
  borderRadius: '8px',
  border: '1px solid rgba(255,255,255,0.06)',
  background: 'rgba(255,255,255,0.02)',
} as const;

/** A text button in the you colour, as the other panels' actions are. */
export const ACTION_SX = {
  color: ROLE.you,
  textTransform: 'none',
  fontSize: '0.75rem',
  px: 0.75,
  minWidth: 0,
  '&:hover': { background: alpha(ROLE.you, 0.08) },
} as const;

/** A sentence of a method note. */
export const METHOD_TEXT_SX = {
  fontFamily: BODY,
  fontSize: '0.7rem',
  lineHeight: 1.5,
  color: 'rgba(255,255,255,0.66)',
} as const;
