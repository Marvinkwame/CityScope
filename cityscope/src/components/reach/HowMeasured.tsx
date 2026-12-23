import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Collapse from '@mui/material/Collapse';
import useMediaQuery from '@mui/material/useMediaQuery';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { ACTION_SX } from './panelStyles';

/** "How this is measured", which opens a panel's method note. */
function HowMeasured({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const noteId = useId();
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  return (
    <Box>
      <Button
        size="small"
        onClick={() => setOpen((was) => !was)}
        aria-expanded={open}
        aria-controls={noteId}
        endIcon={open ? <ExpandLessIcon /> : <ExpandMoreIcon />}
        sx={{ ...ACTION_SX, ml: -0.75 }}
      >
        How this is measured
      </Button>
      <Collapse id={noteId} in={open} timeout={reduceMotion ? 0 : undefined}>
        {children}
      </Collapse>
    </Box>
  );
}

export default HowMeasured;
