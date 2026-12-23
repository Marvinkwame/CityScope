type MediaMatcher = (query: string) => boolean;

const REDUCED_MOTION = 'prefers-reduced-motion: reduce';

/**
 * A screen of this size. Reduced motion is on in every test, so the
 * transitions that respect it take no time (the reach panel's and the map
 * cards'; the heatmap key's does not).
 */
function sized(width: number, height: number): MediaMatcher {
  const fits = (bound: string, side: string, px: number) => {
    const size = side === 'width' ? width : height;
    return bound === 'min' ? size >= px : size <= px;
  };
  return (query) =>
    query.includes(REDUCED_MOTION) ||
    query.split(',').some((part) => {
      const conditions = [...part.matchAll(/(min|max)-(width|height):\s*([\d.]+)px/g)];
      return conditions.length > 0 && conditions.every(([, bound, side, px]) => fits(bound, side, Number(px)));
    });
}

export const DESKTOP = sized(1280, 800);
/** Wide enough for the map and its bar, but not beside the open sidebar. */
export const TABLET = sized(768, 1024);
/** Below MUI's `sm` breakpoint. */
export const PHONE = sized(375, 812);
export const SIDEWAYS_PHONE = sized(812, 375);

let matcher: MediaMatcher = DESKTOP;

/** Which media queries match. Call it before rendering: nothing announces a later change. */
export function setMediaMatcher(matches: MediaMatcher): void {
  matcher = matches;
}

/** jsdom has no `matchMedia`, which MUI's `useMediaQuery` needs. */
export function installMatchMedia(): void {
  window.matchMedia = (media) => ({
    matches: matcher(media),
    media,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  });
}
