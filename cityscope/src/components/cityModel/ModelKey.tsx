import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import BlockSwatch from '../reach/BlockSwatch';

const KEY_SX = { fontSize: '0.74rem', color: 'rgba(255,255,255,0.76)', whiteSpace: 'nowrap' } as const;

/** What the models' colours and heights mean. */
function ModelKey({ entries }: { entries: readonly { label: string; colour: string }[] }) {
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
      <Typography sx={KEY_SX}>Height shows residents</Typography>
    </Box>
  );
}

export default ModelKey;
