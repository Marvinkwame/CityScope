import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode, RefObject } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { alpha } from '@mui/material/styles';
import { toModelCity } from '../../lib/cityModel/blocks';
import { freeArea, scaleBar } from '../../lib/cityModel/framing';
import type { Rect } from '../../lib/cityModel/framing';
import { createCityScene } from '../../lib/cityModel/scene';
import type { CityScene, HalfLayout } from '../../lib/cityModel/scene';
import { canShow3D } from '../../lib/cityModel/support';
import type { ReachPayload } from '../../lib/reach/model';
import { INK, ROLE } from '../../theme';
import type { WordsLayout } from './CityHalf';

type Pair<T> = readonly [T, T];

/** Room for the words and a model worth looking at. A screen without it scrolls. */
const LEAST_HEIGHT: Readonly<Record<WordsLayout, number>> = { corner: 320, strip: 340, column: 220 };

const TURN_STEP = 0.1;
const ZOOM_STEP = 1.2;

/** What each key does, the way the map's own keys do it. */
const KEYS: Readonly<Record<string, (scene: CityScene) => void>> = {
  ArrowLeft: (scene) => scene.turn(TURN_STEP, 0),
  ArrowRight: (scene) => scene.turn(-TURN_STEP, 0),
  ArrowUp: (scene) => scene.turn(0, TURN_STEP),
  ArrowDown: (scene) => scene.turn(0, -TURN_STEP),
  '+': (scene) => scene.zoom(ZOOM_STEP),
  '=': (scene) => scene.zoom(ZOOM_STEP),
  '-': (scene) => scene.zoom(1 / ZOOM_STEP),
  _: (scene) => scene.zoom(1 / ZOOM_STEP),
};

/** Behind words that a zoomed-in model may pass under. The same as the ground, so it can't be seen until one does. */
const OVER_MODEL = { background: alpha(INK, 0.82), pointerEvents: 'auto' } as const;

/** Keeps one half of the scene showing its city, in its colours. */
function useHalf(
  scene: CityScene | null,
  half: 0 | 1,
  payload: ReachPayload | undefined,
  classes: Uint8Array | undefined,
): void {
  useEffect(() => {
    scene?.setCity(half, payload ? toModelCity(payload) : null);
  }, [scene, half, payload]);

  // After the city, whose blocks these colour.
  useEffect(() => {
    if (classes) scene?.setClasses(half, classes);
  }, [scene, half, payload, classes]);
}

interface ModelStageProps {
  names: Pair<string>;
  payloads: Pair<ReachPayload | undefined>;
  classes: Pair<Uint8Array | undefined>;
  words: Pair<ReactNode>;
  /** Null where they are shown elsewhere. */
  credits: ReactNode;
  layout: WordsLayout;
}

/** The two models with each city's words over its half, and the scale they share. */
function ModelStage({ names, payloads, classes, words, credits, layout }: ModelStageProps) {
  const [can3D] = useState(canShow3D);
  const [scene, setScene] = useState<CityScene | null>(null);
  const [view, setView] = useState<{ metresPerPixel: number; moved: boolean } | null>(null);
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');

  const stage = useRef<HTMLDivElement>(null);
  const halfA = useRef<HTMLDivElement>(null);
  const halfB = useRef<HTMLDivElement>(null);
  const wordsA = useRef<HTMLDivElement>(null);
  const wordsB = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const parts = [stage, halfA, halfB, wordsA, wordsB, strip].map((ref: RefObject<HTMLDivElement | null>) => ref.current);
    const [stageEl, halfAEl, halfBEl, wordsAEl, wordsBEl, stripEl] = parts;
    if (!can3D || !host.current || !stageEl || !halfAEl || !halfBEl || !wordsAEl || !wordsBEl || !stripEl) return;

    const created = createCityScene(host.current, {
      still,
      onView: (next) =>
        setView((shown) =>
          shown && shown.moved === next.moved && shown.metresPerPixel === next.metresPerPixel ? shown : next,
        ),
    });

    const measure = () => {
      const origin = stageEl.getBoundingClientRect();
      const within = (el: Element): Rect => {
        const { left, top, width, height } = el.getBoundingClientRect();
        return { x: left - origin.left, y: top - origin.top, width, height };
      };
      // One camera draws both, so both halves leave the same space: what the taller words and the strip don't take.
      const [boxA, boxB] = [within(wordsAEl), within(wordsBEl)];
      const widest = { width: Math.max(boxA.width, boxB.width), height: Math.max(boxA.height, boxB.height) };
      const first = within(halfAEl);
      const covered = Math.max(0, first.y + first.height - within(stripEl).y);
      const layoutOf = (half: Rect): HalfLayout => ({
        half,
        free: freeArea({ ...half, height: half.height - covered }, widest),
      });
      created.setLayout(origin.width, origin.height, [layoutOf(first), layoutOf(within(halfBEl))]);
    };
    const observer = new ResizeObserver(measure);
    for (const el of [stageEl, wordsAEl, wordsBEl, stripEl]) observer.observe(el);
    measure();
    setScene(created);

    return () => {
      observer.disconnect();
      created.dispose();
      setScene(null);
    };
  }, [can3D, still]);

  useHalf(scene, 0, payloads[0], classes[0]);
  useHalf(scene, 1, payloads[1], classes[1]);

  const onKeyDown = (event: KeyboardEvent) => {
    const act = KEYS[event.key];
    if (!scene || !act || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    act(scene);
  };

  const scale = view && scaleBar(view.metresPerPixel);
  const wordsSx = {
    ...OVER_MODEL,
    justifySelf: layout === 'strip' ? 'stretch' : 'start',
    alignSelf: 'start',
    px: layout === 'column' ? 1.5 : { xs: 2, sm: 2.75 },
    py: layout === 'corner' ? 2 : 1,
  } as const;

  return (
    <Box ref={stage} sx={{ position: 'relative', flex: 1, minHeight: LEAST_HEIGHT[layout], overflow: 'hidden' }}>
      {can3D && (
        <Box
          ref={host}
          tabIndex={0}
          role="group"
          aria-label={`3D model of ${names[0]} and ${names[1]}. Arrow keys turn it, plus and minus zoom.`}
          onKeyDown={onKeyDown}
          sx={{
            position: 'absolute',
            inset: 0,
            cursor: 'grab',
            '&:active': { cursor: 'grabbing' },
            '&:focus-visible': { outline: `1px solid ${alpha(ROLE.you, 0.6)}`, outlineOffset: -2 },
          }}
        />
      )}

      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
          gridTemplateRows: { xs: 'minmax(0, 1fr) auto minmax(0, 1fr)', sm: 'minmax(0, 1fr)' },
        }}
      >
        <Box ref={halfA} sx={{ display: 'grid' }}>
          <Box ref={wordsA} sx={wordsSx}>
            {words[0]}
          </Box>
        </Box>
        {/* On a phone it lies between the halves; otherwise along the bottom of both. */}
        <Box
          ref={strip}
          sx={{
            position: { sm: 'absolute' },
            inset: { sm: 'auto 0 0' },
            zIndex: 1,
            minHeight: 40,
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
            alignItems: 'end',
            px: { xs: 2, sm: 2.75 },
            pb: { xs: 0.5, sm: 1.25 },
            borderBottom: { xs: '1px solid rgba(255,255,255,0.08)', sm: 'none' },
          }}
        >
          <Box sx={{ gridRow: 1, gridColumn: { xs: 3, sm: 1 }, justifySelf: { xs: 'end', sm: 'start' } }}>
            {view?.moved && (
              <Button
                size="small"
                onClick={() => {
                  scene?.resetView();
                  // This button is about to go, so the keyboard moves on to the model it reset.
                  host.current?.focus({ preventScroll: true });
                }}
                sx={{ ...OVER_MODEL, color: ROLE.you, textTransform: 'none', '&:hover': { background: INK } }}
              >
                Reset view
              </Button>
            )}
          </Box>
          <Box sx={{ ...OVER_MODEL, gridRow: 1, gridColumn: 2, px: 1.25, textAlign: 'center' }}>
            {!can3D && (
              <Typography sx={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.72)' }}>
                This browser can&apos;t show the 3D model
              </Typography>
            )}
            {scale && (
              <>
                <Box
                  aria-hidden
                  sx={{
                    width: scale.pixels,
                    height: 5,
                    mx: 'auto',
                    mb: 0.5,
                    border: `1px solid ${alpha(ROLE.context, 0.75)}`,
                    borderTop: 0,
                  }}
                />
                <Typography sx={{ fontSize: '0.74rem', lineHeight: 1.3, color: alpha(ROLE.context, 0.82) }}>
                  {scale.label}, same scale for both
                </Typography>
              </>
            )}
          </Box>
          {credits && <Box sx={{ ...OVER_MODEL, gridRow: 1, gridColumn: 3, justifySelf: 'end', textAlign: 'right' }}>{credits}</Box>}
        </Box>
        <Box ref={halfB} sx={{ display: 'grid', borderLeft: { sm: '1px solid rgba(255,255,255,0.08)' } }}>
          <Box ref={wordsB} sx={wordsSx}>
            {words[1]}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

export default ModelStage;
