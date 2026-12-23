import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useReachPayload } from '../../hooks/useReachPayload';
import { useReachSummary } from '../../hooks/useReachSummary';
import { partnerFor } from '../../lib/cityModel/words';
import { useCityStore } from '../../store/cityStore';
import { useCompareStore } from '../../store/compareStore';
import { useLayerStore } from '../../store/layerStore';
import { useMapStore } from '../../store/mapStore';
import { useReachStore } from '../../store/reachStore';
import { coverageLine, headlineSentence, needBarRows, percent, rangeExplanation, rangeLine } from '../../lib/reach/copy';
import { reachLegend } from '../../lib/reach/expressions';
import { pickStop } from '../../lib/reach/model';
import type { ReachMinutes } from '../../lib/reach/model';
import { MONO, QUIET_TEXT, ROLE } from '../../theme';
import BarRows from '../results/BarRows';
import HowMeasured from './HowMeasured';
import NeedToggles from './NeedToggles';
import ReachLegend from './ReachLegend';
import ReachMethodNote from './ReachMethodNote';
import ReachTimeControl from './ReachTimeControl';
import { ACTION_SX, PANEL_SX } from './panelStyles';

/**
 * Everyday reach for the city: who lives within the chosen time of the chosen
 * needs, the controls that change it, the map's key, and how it is measured.
 */
function ReachPanel() {
  const { availability, data, refetch, isFetching } = useReachPayload();
  const minutes = useReachStore((s) => s.minutes);
  const needs = useReachStore((s) => s.needs);
  const setEnabled = useReachStore((s) => s.setEnabled);
  const setMinutes = useReachStore((s) => s.setMinutes);
  const toggleNeed = useReachStore((s) => s.toggleNeed);
  const cityId = useCityStore((s) => s.selectedCity.id);
  const compareWith = useCompareStore((s) => s.openWith);
  const is3D = useMapStore((s) => s.is3D);
  const buildingsOn = useLayerStore((s) => s.layers.buildings);

  // The time under the slider while it is dragged, before it is committed.
  const [preview, setPreview] = useState<ReachMinutes | null>(null);
  const reach = useReachSummary(preview ?? undefined);
  const meta = data?.meta;

  // A city with no data, or one that failed the bar, can't keep the layer on.
  useEffect(() => {
    if (availability === 'not-built' || availability === 'not-reliable') setEnabled(false);
  }, [availability, setEnabled]);

  // Keep the time on a stop this city offers (a link may carry one it doesn't).
  useEffect(() => {
    if (!meta) return;
    const stop = pickStop(meta.stops, minutes);
    if (stop !== null && stop !== minutes) setMinutes(stop);
  }, [meta, minutes, setMinutes]);

  if (availability === 'error') {
    return (
      <Box sx={{ ...PANEL_SX, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography sx={{ fontFamily: MONO, fontSize: '0.64rem', color: 'error.main' }}>
          Couldn&apos;t load Everyday reach
        </Typography>
        <Button size="small" onClick={() => void refetch()} disabled={isFetching} sx={ACTION_SX}>
          Retry
        </Button>
      </Box>
    );
  }

  // Loading shows on the switch; the other states turn the switch off.
  if (availability !== 'ready' || !reach) return null;

  const { meta: m, summary } = reach;
  const shownMinutes = preview ?? minutes;

  return (
    <Box sx={{ ...PANEL_SX, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography sx={{ fontFamily: MONO, fontSize: '0.62rem', lineHeight: 1.5, color: 'rgba(255,255,255,0.58)' }}>
        {coverageLine(m)}
      </Typography>

      {/* The headline is the answer, so it takes the answer colour and is announced as it changes. */}
      <Box aria-live="polite" sx={{ borderLeft: `2px solid ${ROLE.answer}`, pl: 1.25 }}>
        <Typography sx={{ fontFamily: MONO, fontSize: '2rem', fontWeight: 600, lineHeight: 1.05, color: ROLE.answer }}>
          {percent(summary.share)}
        </Typography>
        <Typography sx={{ fontSize: '0.8rem', lineHeight: 1.4, color: 'rgba(255,255,255,0.88)', mt: 0.5 }}>
          {headlineSentence(needs, shownMinutes)}
        </Typography>
        <Typography sx={{ fontFamily: MONO, fontSize: '0.64rem', color: 'rgba(255,255,255,0.66)', mt: 0.75 }}>
          {rangeLine(summary.low, summary.high)}
        </Typography>
        <Typography sx={{ fontSize: '0.66rem', lineHeight: 1.45, color: QUIET_TEXT, mt: 0.25 }}>
          {rangeExplanation(m.kLow, m.kHigh, m.method)}
        </Typography>
      </Box>

      <Box>
        <ReachTimeControl
          stops={m.stops}
          value={shownMinutes}
          onPreview={setPreview}
          onCommit={(next) => {
            setPreview(null);
            setMinutes(next);
          }}
        />
        <NeedToggles needs={needs} onToggle={toggleNeed} layout="grid" />
        <Button
          size="small"
          onClick={() => compareWith({ a: cityId, b: partnerFor(cityId), minutes, needs })}
          sx={{ ...ACTION_SX, ml: -0.75, mt: 1 }}
        >
          Compare with another city
        </Button>
      </Box>

      <Box>
        <BarRows title="Within the limit, by need" rows={needBarRows(summary.perNeed, needs)} />
      </Box>

      <ReachLegend entries={reachLegend(needs.length)} is3D={is3D} buildingsOn={buildingsOn} />

      <HowMeasured>
        <ReachMethodNote meta={m} />
      </HowMeasured>
    </Box>
  );
}

export default ReachPanel;
