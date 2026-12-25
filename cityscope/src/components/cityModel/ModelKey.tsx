import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { SHAPES_BRIEF } from '../../lib/cityModel/words';
import BlockSwatch from '../reach/BlockSwatch';

const KEY_SX = { fontSize: '0.74rem', color: 'rgba(255,255,255,0.76)', whiteSpace: 'nowrap' } as const;

interface ModelKeyProps {
  entries: readonly { label: string; colour: string }[];
  /** Where there is no room above the models to say what a column is. */
  brief: boolean;
}

/** What the models' colours mean, and on a phone their shapes too. */
function ModelKey({ entries, brief }: ModelKeyProps) {
  return (
    <Box sx={{ ml: { sm: 'auto' }, display: 'flex', flexWrap: 'wrap', columnGap: 1.75, rowGap: 0.25 }}>
      {/* `contents`, so the words after the colours can share their last line. */}
      <Box component="ul" role="list" aria-label="Block colours" sx={{ listStyle: 'none', display: 'contents' }}>
        {entries.map(({ label, colour }) => (
          <Box component="li" key={label} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <BlockSwatch colour={colour} />
            <Typography sx={KEY_SX}>{label}</Typography>
          </Box>
        ))}
      </Box>
      {brief && <Typography sx={KEY_SX}>{SHAPES_BRIEF}</Typography>}
    </Box>
  );
}

export default ModelKey;
