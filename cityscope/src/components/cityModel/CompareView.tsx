import { useId, useMemo } from 'react';
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import CloseIcon from '@mui/icons-material/Close';
import type { Theme } from '@mui/material/styles';
import { useCities } from '../../hooks/useCities';
import { useCityReach } from '../../hooks/useCityReach';
import { usePlay } from '../../hooks/usePlay';
import { commonStops, coverageWords, hardestLine } from '../../lib/cityModel/words';
import { POPULATION_CREDIT } from '../../lib/reach/copy';
import { pickStop } from '../../lib/reach/model';
import type { NeedId, ReachMinutes, ReachPayload } from '../../lib/reach/model';
import { columnsFor, missingClasses, summarise } from '../../lib/reach/summary';
import type { ReachSummary } from '../../lib/reach/summary';
import { showOnMap } from '../../lib/showOnMap';
import type { City } from '../../store/cityStore';
import { useCompareStore } from '../../store/compareStore';
import { useUIStore } from '../../store/uiStore';
import { INK, INK_1, QUIET_TEXT } from '../../theme';
import CityHalf from './CityHalf';
import type { WordsLayout } from './CityHalf';
import CompareControls from './CompareControls';
import ModelStage from './ModelStage';
import NeedsAnswer from './NeedsAnswer';
import { NOTE_SX } from './halfStyles';

/** A city's figures and block colours, from the same functions the map uses. */
function useAnswer(
  payload: ReachPayload | undefined,
  needs: readonly NeedId[],
  minutes: ReachMinutes,
): { summary: ReachSummary; classes: Uint8Array } | null {
  return useMemo(() => {
    if (!payload) return null;
    const { metresPerMinute: k, kLow, kHigh } = payload.meta;
    const columns = columnsFor(payload.features);
    return {
      summary: summarise(columns, needs, minutes, { k, kLow, kHigh }),
      classes: missingClasses(columns, needs, minutes, k),
    };
  }, [payload, needs, minutes]);
}

/** A phone on its side, or a small window: too little height for a model below the full words. */
const SHORT = '(max-height:500px), (max-height:620px) and (max-width:900px)';

const CREDIT_SX = { fontSize: '0.68rem', lineHeight: 1.45, color: QUIET_TEXT } as const;

function Credits() {
  return (
    <Box>
      <Typography sx={{ ...CREDIT_SX, color: 'rgba(255,255,255,0.72)' }}>
        Not a ranking: each city covers a different area
      </Typography>
      <Typography sx={CREDIT_SX}>
        {POPULATION_CREDIT}. Places and streets: ©{' '}
        <Link
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener"
          color="inherit"
          sx={{ textDecorationColor: 'currentcolor' }}
        >
          OpenStreetMap
        </Link>{' '}
        contributors
      </Typography>
    </Box>
  );
}

/**
 * Two cities side by side as models of their own blocks, at one scale, with
 * each one's figures. Everything here has its own time and needs: the map
 * underneath stays as it was.
 */
function CompareView() {
  const { a, b, minutes: chosenMinutes, needs, close, setCity, setMinutes, toggleNeed } = useCompareStore();
  const { data: cities } = useCities();
  const reachA = useCityReach(a);
  const reachB = useCityReach(b);
  const phone = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'));
  const short = useMediaQuery(SHORT);
  let layout: WordsLayout = short ? 'column' : 'corner';
  if (phone) layout = 'strip';
  const titleId = useId();

  const payloadA = reachA.availability === 'ready' ? reachA.data : undefined;
  const payloadB = reachB.availability === 'ready' ? reachB.data : undefined;
  const stops = commonStops(payloadA?.meta.stops, payloadB?.meta.stops);
  // Worked out here and never written back, so the choice survives a city that doesn't offer it.
  const minutes = pickStop(stops, chosenMinutes) ?? chosenMinutes;
  const answerA = useAnswer(payloadA, needs, minutes);
  const answerB = useAnswer(payloadB, needs, minutes);
  const { playing, toggle, stop } = usePlay(stops, setMinutes);

  const onMapA = cities?.find((city) => city.id === a);
  const onMapB = cities?.find((city) => city.id === b);
  const nameA = onMapA?.name ?? payloadA?.meta.cityName ?? a;
  const nameB = onMapB?.name ?? payloadB?.meta.cityName ?? b;
  const choicesBeside = (other: string, shown: { id: string; name: string }) =>
    cities?.filter((city) => city.id !== other) ?? [shown];

  const half = (
    which: 0 | 1,
    city: { id: string; name: string },
    other: string,
    onMap: City | undefined,
    reach: typeof reachA,
    summary: ReachSummary | undefined,
  ): ReactNode => (
    <CityHalf
      pickerLabel={which === 0 ? 'First city' : 'Second city'}
      city={city}
      choices={choicesBeside(other, city)}
      onChoose={(id) => setCity(which, id)}
      onShowOnMap={
        onMap && summary
          ? () => {
              showOnMap(onMap, { minutes, needs });
              // The side panel this was opened from would cover a phone's map.
              if (phone) useUIStore.getState().setSidebarOpen(false);
            }
          : undefined
      }
      coverage={summary && reach.data && coverageWords(reach.data.meta)}
      layout={layout}
      below={
        // The line stays when it has nothing to say, so the model doesn't jump.
        summary && <Typography sx={{ ...NOTE_SX, minHeight: '1.45em', mt: 0.25 }}>{hardestLine(summary.perNeed, needs)}</Typography>
      }
    >
      <NeedsAnswer
        key={city.id}
        name={city.name}
        reach={reach}
        summary={summary}
        needs={needs}
        minutes={minutes}
        compact={layout !== 'corner'}
      />
    </CityHalf>
  );

  const credits = <Credits />;

  return (
    <Dialog
      open
      fullScreen
      onClose={close}
      aria-labelledby={titleId}
      slotProps={{ paper: { sx: { background: INK, backgroundImage: 'none', overflowX: 'hidden' } } }}
    >
      <Box
        component="header"
        sx={{
          flex: 'none',
          height: short ? 40 : 48,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          pl: { xs: 2, sm: 2.75 },
          pr: 1,
          background: INK_1,
          borderBottom: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <Typography id={titleId} component="h2" variant="h6" sx={{ fontSize: '0.95rem' }}>
          Compare two cities
        </Typography>
        <IconButton onClick={close} aria-label="Close" sx={{ color: 'rgba(255,255,255,0.72)' }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      <ModelStage
        names={[nameA, nameB]}
        payloads={[payloadA, payloadB]}
        classes={[answerA?.classes, answerB?.classes]}
        words={[
          half(0, { id: a, name: nameA }, b, onMapA, reachA, answerA?.summary),
          half(1, { id: b, name: nameB }, a, onMapB, reachB, answerB?.summary),
        ]}
        credits={layout === 'corner' ? credits : null}
        layout={layout}
      />

      <CompareControls
        stops={stops}
        minutes={minutes}
        onMinutes={(next) => {
          stop();
          setMinutes(next);
        }}
        playing={playing}
        onPlay={toggle}
        needs={needs}
        onToggleNeed={toggleNeed}
        credits={layout === 'corner' ? null : credits}
      />
    </Dialog>
  );
}

export default CompareView;
