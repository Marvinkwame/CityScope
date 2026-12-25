import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useClock } from '../../hooks/useClock';
import { clockPartnerFor } from '../../lib/cityModel/words';
import { CLOCK_KEY, coveredLine } from '../../lib/clock/copy';
import { slotNow } from '../../lib/clock/model';
import { useCityStore } from '../../store/cityStore';
import { useClockStore } from '../../store/clockStore';
import { useCompareStore } from '../../store/compareStore';
import { useLayerStore } from '../../store/layerStore';
import { useMapStore } from '../../store/mapStore';
import { useReachStore } from '../../store/reachStore';
import { MONO } from '../../theme';
import HowMeasured from '../reach/HowMeasured';
import ReachLegend from '../reach/ReachLegend';
import ReachTimeControl from '../reach/ReachTimeControl';
import { ACTION_SX, PANEL_SX } from '../reach/panelStyles';
import ClockMethodNote from './ClockMethodNote';

/**
 * What the open supermarkets bar has no room for: what is covered, the walking
 * time, the map's key and how it is measured. Whatever keeps the bar from
 * showing a chart it says itself, so this stays away until there is one.
 */
function ClockPanel() {
  const { availability, hours, payload, minutes } = useClock();
  const setMinutes = useReachStore((s) => s.setMinutes);
  const is3D = useMapStore((s) => s.is3D);
  const buildingsOn = useLayerStore((s) => s.layers.buildings);
  if (availability !== 'ready' || !hours?.enough || !payload) return null;

  const compare = () => {
    const a = useCityStore.getState().selectedCity.id;
    const { needs, openWith } = useCompareStore.getState();
    const slot = useClockStore.getState().slot ?? slotNow(hours.timeZone);
    openWith({ a, b: clockPartnerFor(a), minutes, needs, slot });
  };

  return (
    <Box sx={{ ...PANEL_SX, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography sx={{ fontFamily: MONO, fontSize: '0.62rem', lineHeight: 1.5, color: 'rgba(255,255,255,0.58)' }}>
        {coveredLine(payload.meta, hours.listedShare)}
      </Typography>
      <Box>
        <ReachTimeControl stops={payload.meta.stops} value={minutes} onPreview={setMinutes} onCommit={setMinutes} ending="minutes" />
        <Button size="small" onClick={compare} sx={{ ...ACTION_SX, ml: -0.75, mt: 1 }}>
          Compare with another city
        </Button>
      </Box>
      <ReachLegend entries={CLOCK_KEY} is3D={is3D} buildingsOn={buildingsOn} />
      <Typography sx={{ fontSize: '0.72rem', lineHeight: 1.5, color: 'rgba(255,255,255,0.66)' }}>
        An ordinary week: public holidays aren&apos;t included. Only supermarkets count, not kiosks or corner shops.
      </Typography>
      <HowMeasured>
        <ClockMethodNote hours={hours} />
      </HowMeasured>
    </Box>
  );
}

export default ClockPanel;
