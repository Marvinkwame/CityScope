type MediaMatcher = (query: string) => boolean;

const REDUCED_MOTION = 'prefers-reduced-motion: reduce';

/**
 * A wide screen. Reduced motion is on in every test, so the transitions that
 * respect it take no time (the reach panel's and the map cards'; the heatmap
 * key's does not).
 */
export const DESKTOP: MediaMatcher = (query) => query.includes(REDUCED_MOTION);

/** Below MUI's `sm` breakpoint. */
export const PHONE: MediaMatcher = (query) => query.includes('max-width:599.95px') || query.includes(REDUCED_MOTION);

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
