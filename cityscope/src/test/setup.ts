import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { DESKTOP, installMatchMedia, setMediaMatcher } from './media';
import { resetStores } from './stores';

installMatchMedia();

// `stubApi` replaces this for one test. Without it, a test that forgot would
// reach a server running on this machine, and pass here but not in CI.
globalThis.fetch = (input) =>
  Promise.reject(new Error(`No answer for ${input instanceof Request ? input.url : input}: use stubApi`));

// How long `findBy…` and `waitFor` keep looking. The default second is too
// short on a busy machine; a passing test never waits this long.
configure({ asyncUtilTimeout: 5000 });

afterEach(() => {
  // First, so a component's own cleanup runs before the stores change under it.
  cleanup();
  resetStores();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  setMediaMatcher(DESKTOP);
  history.replaceState(null, '', '/');
});
