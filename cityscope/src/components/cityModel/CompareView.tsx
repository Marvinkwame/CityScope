import { useId, useMemo, useState } from 'react';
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
import { clockHeadline, clockRoom, needsHeadline, needsRoom } from '../../lib/cityModel/headline';
import { canAnswerByClock } from '../../lib/cityModel/pairs';
import {
  clockPartnerFor,
  commonStops,
  coverageWords,
  hardestLine,
  replacedLine,
  replacedNote,
  shapesLine,
} from '../../lib/cityModel/words';
import { hoursCredit } from '../../lib/clock/copy';
import { PLAY_STEP_MS, dayAhead } from '../../lib/clock/model';
import { POPULATION_CREDIT } from '../../lib/reach/copy';
import { pickStop } from '../../lib/reach/model';
import type { NeedId, ReachMinutes, ReachPayload } from '../../lib/reach/model';
import { columnsFor, missingClasses, summarise } from '../../lib/reach/summary';
import type { ReachSummary } from '../../lib/reach/summary';
import { showOnMap } from '../../lib/showOnMap';
import type { City } from '../../store/cityStore';
import { comparisonOf, useCompareStore } from '../../store/compareStore';
import { useUIStore } from '../../store/uiStore';
import { INK, INK_1, QUIET_TEXT } from '../../theme';
import { VISUALLY_HIDDEN } from '../visuallyHidden';
import CityHalf from './CityHalf';
import type { WordsLayout } from './CityHalf';
import ClockAnswer from './ClockAnswer';
import ClockControls from './ClockControls';
import CompareControls from './CompareControls';
import Headline from './Headline';
import ModelStage from './ModelStage';
import NeedsAnswer from './NeedsAnswer';
import QuestionSwitch from './QuestionSwitch';
import WalkingTime from './WalkingTime';
import { NOTE_SX } from './halfStyles';
import { useClockAnswer } from './useClockAnswer';
import type { ClockAnswerData } from './useClockAnswer';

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

/** `hours` is what the figures say of opening hours, where they depend on them. */
function Credits({ hours }: { hours: string | null }) {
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
        contributors{hours && `. ${hours}`}
      </Typography>
    </Box>
  );
}

/**
 * Two cities side by side as models of their own blocks, at one scale, with
 * each one's answer to the question asked. Everything here has its own times
 * and needs: the map underneath stays as it was.
 */
function CompareView() {
  const comparison = useCompareStore();
  const { a, b, minutes: chosenMinutes, needs, question, slot, replaced } = comparison;
  const { ask, close, setCity, setMinutes, setSlot, toggleNeed } = comparison;
  const byClock = question === 'clock';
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
  const clockA = useClockAnswer(a, byClock, payloadA, minutes, slot);
  const clockB = useClockAnswer(b, byClock, payloadB, minutes, slot);
  const timesPlay = usePlay(stops, setMinutes);
  const dayPlay = usePlay(dayAhead(slot), setSlot, PLAY_STEP_MS);
  const [onChart, setOnChart] = useState(false);

  const onMapA = cities?.find((city) => city.id === a);
  const onMapB = cities?.find((city) => city.id === b);
  const nameA = onMapA?.name ?? payloadA?.meta.cityName ?? a;
  const nameB = onMapB?.name ?? payloadB?.meta.cityName ?? b;
  const choicesBeside = (other: string, shown: { id: string; name: string }) =>
    (cities?.filter((city) => city.id !== other) ?? [shown]).map(({ id, name }) => ({
      id,
      name,
      remark: byClock && !canAnswerByClock(id) ? 'too few hours listed' : undefined,
    }));
  const nameOf = (id: string) => cities?.find((city) => city.id === id)?.name ?? id;
  const swaps = [
    { from: replaced.a, to: nameA },
    { from: replaced.b, to: nameB },
  ].flatMap(({ from, to }) => (from ? [{ from: nameOf(from), to }] : []));

  const half = (
    which: 0 | 1,
    city: { id: string; name: string },
    other: string,
    onMap: City | undefined,
    reach: typeof reachA,
    summary: ReachSummary | undefined,
    clock: ClockAnswerData,
  ): ReactNode => {
    const instead = cities?.find(({ id }) => id === clockPartnerFor(other) && id !== city.id);
    const covered = byClock ? clock.blocks : summary && reach.data;
    const replacedHere = which === 0 ? replaced.a : replaced.b;
    return (
      <CityHalf
        pickerLabel={which === 0 ? 'First city' : 'Second city'}
        city={city}
        choices={choicesBeside(other, city)}
        onChoose={(id) => setCity(which, id)}
        onShowOnMap={
          onMap && (byClock ? clock.shares : summary)
            ? () => {
                showOnMap(onMap, { ...comparisonOf(comparison), minutes });
                // The side panel this was opened from would cover a phone's map.
                if (phone) useUIStore.getState().setSidebarOpen(false);
              }
            : undefined
        }
        coverage={covered && coverageWords(covered.meta)}
        note={layout === 'corner' && replacedHere ? replacedNote(nameOf(replacedHere)) : undefined}
        layout={layout}
        // Only the figures: the chart says those itself, but not why a city has none.
        quiet={byClock && clock.shares !== null && (dayPlay.playing || onChart)}
        below={
          // The line stays when it has nothing to say, so the model doesn't jump.
          !byClock &&
          summary && (
            <Typography sx={{ ...NOTE_SX, minHeight: '1.45em', mt: 0.25 }}>{hardestLine(summary.perNeed, needs)}</Typography>
          )
        }
      >
        {byClock ? (
          <ClockAnswer
            key={city.id}
            name={city.name}
            clock={clock}
            reach={reach}
            slot={slot}
            layout={layout}
            instead={instead ? { name: instead.name, onShow: () => setCity(which, instead.id) } : null}
          />
        ) : (
          <NeedsAnswer
            key={city.id}
            name={city.name}
            reach={reach}
            summary={summary}
            compact={layout !== 'corner'}
          />
        )}
      </CityHalf>
    );
  };

  const askedByClock = {
    slot,
    // On its side, a phone has little height, and the menu below says this.
    minutes: layout === 'column' ? null : minutes,
    cities: [
      { name: nameA, clock: clockA },
      { name: nameB, clock: clockB },
    ].map(({ name, clock: { shares, availability } }) => ({
      name,
      share: shares && shares.low[slot],
      tooFew: availability === 'too-few',
    })),
    brief: layout !== 'corner',
  };
  const askedOfNeeds = {
    needs,
    minutes,
    cities: [
      { name: nameA, share: answerA?.summary.share ?? null },
      { name: nameB, share: answerB?.summary.share ?? null },
    ],
  };

  const hoursAsOf = (clockA.hours ?? clockB.hours)?.hoursAsOf ?? null;
  const credits = <Credits hours={byClock ? hoursCredit(hoursAsOf) : null} />;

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
          gap: 3,
          pl: { xs: 2, sm: 2.75 },
          pr: 1,
          background: INK_1,
          borderBottom: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        {/* On phones the switch takes its place. */}
        <Typography id={titleId} component="h2" variant="h6" sx={phone ? VISUALLY_HIDDEN : { fontSize: '0.95rem' }}>
          Compare two cities
        </Typography>
        <QuestionSwitch
          question={question}
          onAsk={(next) => {
            timesPlay.stop();
            dayPlay.stop();
            ask(next);
          }}
        />
        <IconButton onClick={close} aria-label="Close" sx={{ ml: 'auto', color: 'rgba(255,255,255,0.72)' }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      <Headline
        parts={byClock ? clockHeadline(askedByClock) : needsHeadline(askedOfNeeds)}
        room={byClock ? clockRoom(askedByClock) : needsRoom(askedOfNeeds)}
        shapes={layout === 'corner' ? shapesLine(question) : null}
        note={layout === 'corner' ? null : replacedLine(swaps)}
        compact={layout !== 'corner'}
        minutesMenu={
          byClock && phone ? (
            <WalkingTime stops={stops} minutes={minutes} onChange={setMinutes} label={(stop) => `${stop} minutes`} inline />
          ) : undefined
        }
      />

      <ModelStage
        names={[nameA, nameB]}
        payloads={byClock ? [clockA.blocks, clockB.blocks] : [payloadA, payloadB]}
        classes={byClock ? [clockA.classes, clockB.classes] : [answerA?.classes, answerB?.classes]}
        words={[
          half(0, { id: a, name: nameA }, b, onMapA, reachA, answerA?.summary, clockA),
          half(1, { id: b, name: nameB }, a, onMapB, reachB, answerB?.summary, clockB),
        ]}
        credits={layout === 'corner' ? credits : null}
        layout={layout}
      />

      {byClock ? (
        <ClockControls
          cities={[
            { name: nameA, clock: clockA },
            { name: nameB, clock: clockB },
          ]}
          slot={slot}
          onPick={(next) => {
            dayPlay.stop();
            setSlot(next);
          }}
          playing={dayPlay.playing}
          onPlay={dayPlay.toggle}
          onChartFocus={setOnChart}
          stops={stops}
          minutes={minutes}
          onMinutes={setMinutes}
          phone={phone}
          short={short}
          credits={layout === 'corner' ? null : credits}
        />
      ) : (
        <CompareControls
          stops={stops}
          minutes={minutes}
          onMinutes={(next) => {
            timesPlay.stop();
            setMinutes(next);
          }}
          playing={timesPlay.playing}
          onPlay={timesPlay.toggle}
          needs={needs}
          onToggleNeed={toggleNeed}
          compact={layout !== 'corner'}
          credits={layout === 'corner' ? null : credits}
        />
      )}
    </Dialog>
  );
}

export default CompareView;
