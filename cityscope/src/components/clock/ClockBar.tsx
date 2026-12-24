import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloseIcon from '@mui/icons-material/Close';
import HexagonOutlinedIcon from '@mui/icons-material/HexagonOutlined';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import { alpha } from '@mui/material/styles';
import type { Theme } from '@mui/material/styles';
import { useRetryFailedCities } from '../../hooks/useCities';
import { useClock } from '../../hooks/useClock';
import type { Clock } from '../../hooks/useClock';
import { useLongWait } from '../../hooks/useLongWait';
import { usePlay } from '../../hooks/usePlay';
import { blockAt, blockHours } from '../../lib/clock/block';
import { atMostLine, dayName, slotWords, tooFewLine } from '../../lib/clock/copy';
import { DAY_SLOTS, SLOTS, dayAhead, slotNow, turnDay } from '../../lib/clock/model';
import type { EnoughHours } from '../../lib/clock/model';
import { weekShares } from '../../lib/clock/week';
import type { WeekShares } from '../../lib/clock/week';
import { focusClockSwitch } from '../../lib/panelFocus';
import { percent } from '../../lib/reach/copy';
import type { ReachPayload } from '../../lib/reach/model';
import { columnsFor } from '../../lib/reach/summary';
import { WAKING_WORDS } from '../../lib/serverStatus';
import { clearBlockViews } from '../../lib/viewExclusivity';
import { useClockStore } from '../../store/clockStore';
import { useReachStore } from '../../store/reachStore';
import { useUIStore } from '../../store/uiStore';
import { INK_1, MONO, QUIET_TEXT, ROLE } from '../../theme';
import { SIDEBAR_HANDLE_WIDTH, SIDEBAR_WIDTH } from '../Sidebar';
import { formatCount } from '../results/format';
import BlockRows from './BlockRows';
import { ShareAreas, WeekChart } from './WeekChart';

/** Playing a day: an hour each step. */
const PLAY_STEP_MS = 600;

/** Under 560 px of bar a whole week is too small to drag, so it shows a day at a time. */
const NARROW = { sidebar: '(max-width: 900px)', noSidebar: '(max-width: 604px)' } as const;
const SHORT = '(max-height: 499px)';

const DAYS = [0, 1, 2, 3, 4, 5, 6];

/**
 * `wide`: the whole week. `days`: seven days to pick from and the chosen one to
 * drag. `compact`: the chosen day with arrows, where a block's shops or a low
 * screen leave no room for the seven.
 */
type Layout = 'wide' | 'days' | 'compact';

const PANEL_SX = {
  pointerEvents: 'auto',
  background: alpha(INK_1, 0.94),
  backdropFilter: 'blur(16px)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: '12px',
  boxShadow: '0 8px 32px rgba(0,0,0,0.55)',
} as const;

const BUTTON_SX = {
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

const ARROW_SX = { ...BUTTON_SX, px: 0.5 } as const;

function CloseButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <IconButton size="small" onClick={onClick} aria-label={label} sx={{ color: QUIET_TEXT, flex: 'none', mr: -0.75 }}>
      <CloseIcon sx={{ fontSize: 16 }} />
    </IconButton>
  );
}

/** Its button goes with the bar, so the keyboard carries on at the switch that brings it back. */
function close() {
  clearBlockViews();
  focusClockSwitch();
}

const closeBar = <CloseButton label="Close open supermarkets" onClick={close} />;

/** The answer: the share known to be able to shop now, and how much higher it could be. */
function Figure({ low, high, minutes, short, quiet }: { low: number; high: number; minutes: number; short: boolean; quiet: boolean }) {
  const line = atMostLine(low, high);
  // Announced as it changes, unless the chart says the same or a day is playing.
  const live = quiet ? 'off' : 'polite';

  if (short) {
    return (
      <Typography aria-live={live} sx={{ flex: 1, minWidth: 0, fontSize: '0.75rem', lineHeight: 1.35, color: 'rgba(255,255,255,0.88)' }}>
        At least{' '}
        <Box component="span" sx={{ fontFamily: MONO, fontWeight: 600, fontSize: '1.15rem', lineHeight: 1, color: ROLE.answer }}>
          {percent(low)}
        </Box>{' '}
        have an open supermarket within {minutes} minutes{line && `, at most ${percent(high)}`}
      </Typography>
    );
  }

  return (
    <Box aria-live={live} sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 1.75 }}>
      <Box sx={{ flex: 'none' }}>
        <Typography sx={{ fontSize: '0.75rem', lineHeight: 1.3, color: 'rgba(255,255,255,0.88)' }}>At least</Typography>
        <Typography
          sx={{ fontFamily: MONO, fontWeight: 600, fontSize: { xs: '1.6rem', sm: '2rem' }, lineHeight: 1.1, color: ROLE.answer }}
        >
          {percent(low)}
        </Typography>
      </Box>
      {/* On phones both sentences wrap. The space for all four lines is kept, so the bar doesn't jump as the second comes and goes. */}
      <Box sx={{ minWidth: 0, minHeight: { xs: 70, sm: 0 }, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <Typography sx={{ fontSize: '0.8rem', lineHeight: 1.4, color: 'rgba(255,255,255,0.88)' }}>
          can walk to an open supermarket within {minutes} minutes
        </Typography>
        {line && <Typography sx={{ fontSize: '0.72rem', lineHeight: 1.45, color: 'rgba(255,255,255,0.62)' }}>{line}</Typography>}
      </Box>
    </Box>
  );
}

/** Seven small charts, one per day, each a button that keeps the time of day. */
function DayButtons({ shares, slot, onPick }: { shares: WeekShares; slot: number; onPick: (slot: number) => void }) {
  const chosen = Math.floor(slot / DAY_SLOTS);
  return (
    <Box role="group" aria-label="Day" sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 0.5 }}>
      {DAYS.map((day) => {
        const on = day === chosen;
        return (
          <ButtonBase
            key={day}
            aria-label={dayName(day, 'long')}
            aria-pressed={on}
            onClick={() => onPick(day * DAY_SLOTS + (slot % DAY_SLOTS))}
            sx={{
              display: 'block',
              px: 0.5,
              pt: 0.5,
              pb: 0.5,
              borderRadius: '6px',
              border: '1px solid',
              borderColor: on ? alpha(ROLE.you, 0.45) : 'transparent',
              background: on ? alpha(ROLE.you, 0.12) : 'rgba(255,255,255,0.03)',
              '&.Mui-focusVisible': { outline: `2px solid ${ROLE.you}` },
            }}
          >
            <Typography
              component="span"
              sx={{ display: 'block', mb: 0.25, fontWeight: 500, fontSize: '0.7rem', lineHeight: 1.4, color: on ? ROLE.you : 'rgba(255,255,255,0.75)' }}
            >
              {dayName(day, 'short')}
            </Typography>
            <ShareAreas shares={shares} from={day * DAY_SLOTS} to={(day + 1) * DAY_SLOTS} height={16} />
          </ButtonBase>
        );
      })}
    </Box>
  );
}

const LABEL_SX = { color: 'rgba(255,255,255,0.62)' } as const;

function DayLabels({ slot }: { slot: number }) {
  return (
    <Box aria-hidden sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', mt: 0.75, textAlign: 'center' }}>
      {DAYS.map((day) => (
        <Typography
          key={day}
          component="span"
          sx={{ ...LABEL_SX, fontWeight: 500, fontSize: '0.72rem', ...(day === Math.floor(slot / DAY_SLOTS) && { color: ROLE.you }) }}
        >
          {dayName(day, 'short')}
        </Typography>
      ))}
    </Box>
  );
}

function HourLabels() {
  return (
    <Box aria-hidden sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
      {['0:00', '6:00', '12:00', '18:00', '24:00'].map((time) => (
        <Typography key={time} component="span" sx={{ ...LABEL_SX, fontFamily: MONO, fontSize: '0.6rem' }}>
          {time}
        </Typography>
      ))}
    </Box>
  );
}

function useLayout(blockSelected: boolean): { layout: Layout; short: boolean } {
  const sidebarOpen = useUIStore((s) => s.sidebarOpen);
  const narrow = useMediaQuery(sidebarOpen ? NARROW.sidebar : NARROW.noSidebar);
  const short = useMediaQuery(SHORT);
  if (short || (narrow && blockSelected)) return { layout: 'compact', short };
  return { layout: narrow ? 'days' : 'wide', short };
}

interface ReadyProps {
  hours: EnoughHours;
  payload: ReachPayload;
  minutes: number;
}

function ReadyBar({ hours, payload, minutes }: ReadyProps) {
  const slot = useClockStore((s) => s.slot);
  const setSlot = useClockStore((s) => s.setSlot);
  const preview = useClockStore((s) => s.preview);
  const settle = useClockStore((s) => s.settle);
  const selectedCell = useReachStore((s) => s.selectedCell);
  const phone = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'));
  const chart = useRef<HTMLDivElement>(null);
  const [onChart, setOnChart] = useState(false);

  // It opens at the city's own time, before anything is painted.
  useLayoutEffect(() => {
    if (slot === null) setSlot(slotNow(hours.timeZone));
  }, [slot, setSlot, hours]);

  const { playing, toggle, stop } = usePlay(dayAhead(slot ?? 0), setSlot, PLAY_STEP_MS);

  const k = payload.meta.metresPerMinute;
  const shares = useMemo(() => weekShares(hours, columnsFor(payload.features), minutes, k), [hours, payload, minutes, k]);
  const block = useMemo(
    () => (selectedCell === null ? -1 : payload.features.findIndex((f) => f.properties.h === selectedCell)),
    [payload, selectedCell],
  );
  const openHours = useMemo(() => (block === -1 ? null : blockHours(hours, block, minutes, k)), [hours, block, minutes, k]);
  const { layout, short } = useLayout(block !== -1);

  if (slot === null) return null;

  const view = block === -1 ? null : blockAt(hours, block, minutes, k, slot);
  const [low, high] = [shares.low[slot], shares.high[slot]];
  const day = Math.floor(slot / DAY_SLOTS);
  const wide = layout === 'wide';
  const [from, to] = wide ? [0, SLOTS] : [day * DAY_SLOTS, (day + 1) * DAY_SLOTS];

  const pick = (next: number) => {
    stop();
    setSlot(next);
  };
  // Its button goes with the block, so the keyboard carries on at the chart.
  const clearBlock = () => {
    chart.current?.focus();
    useReachStore.getState().selectCell(null);
  };

  const figure = <Figure low={low} high={high} minutes={minutes} short={short} quiet={playing || onChart} />;

  let top: ReactNode = figure;
  if (view && short) {
    top = (
      <>
        <IconButton size="small" onClick={clearBlock} aria-label="Back to the city" sx={{ color: ROLE.you, ml: -0.75 }}>
          <ArrowBackIcon sx={{ fontSize: 16 }} />
        </IconButton>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <BlockRows view={view} minutes={minutes} layout="line" />
        </Box>
      </>
    );
  } else if (view && layout === 'compact') {
    top = (
      <Button
        size="small"
        startIcon={<ArrowBackIcon />}
        onClick={clearBlock}
        sx={{ color: ROLE.you, textTransform: 'none', fontSize: '0.75rem', ml: -0.75, mr: 'auto', '&:hover': { background: alpha(ROLE.you, 0.08) } }}
      >
        Back to the city
      </Button>
    );
  }

  const time = (
    <Typography
      sx={{
        fontFamily: MONO,
        fontWeight: 600,
        fontSize: wide ? '0.9rem' : '0.8rem',
        color: ROLE.you,
        whiteSpace: 'nowrap',
        // Room for the longest time, so the arrow beside it stays under the finger.
        ...(layout === 'compact' && { minWidth: '9ch', textAlign: 'center' }),
      }}
    >
      {slotWords(slot, wide ? 'long' : 'short')}
    </Typography>
  );
  const actions = (
    <>
      <Button size="small" variant="outlined" onClick={() => pick(slotNow(hours.timeZone))} sx={BUTTON_SX}>
        Now
      </Button>
      <Button
        size="small"
        variant="outlined"
        startIcon={playing ? <StopIcon /> : <PlayArrowIcon />}
        onClick={toggle}
        aria-label={playing ? 'Stop' : 'Next 24 hours'}
        sx={{ ...BUTTON_SX, minWidth: wide ? 132 : 72 }}
      >
        {playing ? 'Stop' : wide ? 'Next 24 hours' : '24 h'}
      </Button>
    </>
  );

  return (
    <>
      {view && wide && (
        <Box
          component="section"
          aria-label="This block"
          sx={{ ...PANEL_SX, position: 'absolute', left: -1, bottom: 'calc(100% + 10px)', width: 292, px: 1.5, pt: 0.75, pb: 0.5 }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            {/* Gold, as the block's outline on the map is. */}
            <HexagonOutlinedIcon aria-hidden sx={{ fontSize: 14, color: ROLE.you }} />
            <Typography sx={{ flex: 1, fontWeight: 700, fontSize: 12, color: 'rgba(255,255,255,0.92)' }}>
              This block · about {formatCount(payload.features[block].properties.r)} residents
            </Typography>
            <CloseButton label="Close block card" onClick={clearBlock} />
          </Box>
          <BlockRows view={view} minutes={minutes} layout="card" />
        </Box>
      )}

      <Box sx={{ px: wide ? 2.25 : 1.5, pt: short ? 0.75 : 1.25, pb: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: wide || layout === 'compact' ? 'center' : 'flex-start', gap: wide ? 2.5 : 1 }}>
          {top}
          {wide && (
            <>
              {time}
              <Box sx={{ display: 'flex', gap: 1 }}>{actions}</Box>
            </>
          )}
          {closeBar}
        </Box>

        {view && layout === 'compact' && !short && <BlockRows view={view} minutes={minutes} layout="lines" />}

        {!wide && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75, mt: short ? 0.5 : 1 }}>
            {layout === 'compact' && (
              <Button size="small" variant="outlined" onClick={() => pick(turnDay(slot, -1))} aria-label="Previous day" sx={ARROW_SX}>
                <ChevronLeftIcon sx={{ fontSize: 18 }} />
              </Button>
            )}
            {time}
            {layout === 'compact' && (
              <Button size="small" variant="outlined" onClick={() => pick(turnDay(slot, 1))} aria-label="Next day" sx={ARROW_SX}>
                <ChevronRightIcon sx={{ fontSize: 18 }} />
              </Button>
            )}
            <Box sx={{ flex: 1 }} />
            {actions}
            {layout === 'days' && phone && (
              <Button size="small" variant="outlined" onClick={() => useUIStore.getState().setSidebarOpen(true)} sx={BUTTON_SX}>
                Adjust
              </Button>
            )}
          </Box>
        )}

        {layout === 'days' && (
          <Box sx={{ mt: 1.25 }}>
            <DayButtons shares={shares} slot={slot} onPick={pick} />
          </Box>
        )}

        <Box onFocus={() => setOnChart(true)} onBlur={() => setOnChart(false)} sx={{ mt: 0.75 }}>
          <WeekChart
            ref={chart}
            shares={shares}
            from={from}
            to={to}
            height={short ? 30 : layout === 'compact' ? 44 : 58}
            slot={slot}
            blockHours={openHours}
            onPreview={(next) => {
              stop();
              preview(next);
            }}
            onSettle={settle}
          />
        </Box>
        {wide && <DayLabels slot={slot} />}
        {layout === 'days' && <HourLabels />}
      </Box>
    </>
  );
}

const MESSAGE_SX = { flex: 1, minWidth: 0, fontSize: '0.8rem', lineHeight: 1.45, color: 'rgba(255,255,255,0.82)' } as const;

function Loading() {
  const asleep = useLongWait();
  return (
    <Box role="status" sx={{ flex: 1, minWidth: 0 }}>
      <Typography sx={MESSAGE_SX}>Loading opening hours…</Typography>
      {asleep && <Typography sx={{ ...MESSAGE_SX, fontSize: '0.72rem', color: ROLE.answer }}>{WAKING_WORDS}</Typography>}
    </Box>
  );
}

/** Why there is no chart: still loading, failed, or a city without enough hours to answer. */
function Message({ clock, onRetry }: { clock: Clock; onRetry: () => void }) {
  const { availability, hours } = clock;
  if (availability === 'loading') return <Loading />;
  if (availability === 'error') {
    return (
      <>
        <Typography role="status" sx={{ ...MESSAGE_SX, color: 'error.main' }}>
          Couldn&apos;t load opening hours
        </Typography>
        <Button size="small" variant="outlined" onClick={onRetry} sx={BUTTON_SX}>
          Retry
        </Button>
      </>
    );
  }
  return (
    <Typography role="status" sx={MESSAGE_SX}>
      {availability === 'too-few' && hours ? tooFewLine(hours) : 'No opening hours for this city yet'}
    </Typography>
  );
}

/**
 * Who can walk to an open supermarket, over the bottom of the map: the figure
 * for the chosen time, the week's chart that chooses it, and the selected
 * block's shops.
 */
function ClockBar() {
  const clock = useClock();
  const openings = useClockStore((s) => s.openings);
  const sidebarOpen = useUIStore((s) => s.sidebarOpen);
  const retryFailedCities = useRetryFailedCities();
  const bar = useRef<HTMLElement>(null);
  if (clock.availability === 'off') return null;

  const { hours, payload, minutes } = clock;
  const ready = clock.availability === 'ready' && hours?.enough && payload;

  return (
    <Box
      sx={{
        position: 'absolute',
        zIndex: 10,
        bottom: { xs: 40, sm: 32 },
        // Beside the open sidebar, and always clear of its edge handle. On
        // phones the open sidebar covers the bar, as it covers the map.
        left: {
          xs: SIDEBAR_HANDLE_WIDTH + 8,
          sm: (sidebarOpen ? SIDEBAR_WIDTH : 0) + SIDEBAR_HANDLE_WIDTH + 12,
        },
        right: { xs: 8, sm: 12 },
        transition: 'left 0.24s cubic-bezier(0.4,0,0.2,1)',
        // The map beside a block's card still takes clicks.
        pointerEvents: 'none',
      }}
    >
      {/* One element whatever it holds, so it can keep the keyboard's place. */}
      <Box
        component="section"
        aria-label="Open supermarkets"
        ref={bar}
        tabIndex={-1}
        sx={{ ...PANEL_SX, position: 'relative', outline: 'none', maxWidth: '100%', width: ready ? 'auto' : 'fit-content' }}
      >
        {ready ? (
          <ReadyBar key={openings} hours={hours} payload={payload} minutes={minutes} />
        ) : (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1.75, py: 1 }}>
            <Message
              clock={clock}
              onRetry={() => {
                // The button goes while it tries again.
                bar.current?.focus();
                clock.retry();
                // While this shows, the page says nothing of a city list that failed too.
                retryFailedCities();
              }}
            />
            {closeBar}
          </Box>
        )}
      </Box>
    </Box>
  );
}

export default ClockBar;
