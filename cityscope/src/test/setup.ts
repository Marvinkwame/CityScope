import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { DESKTOP, installMatchMedia, setMediaMatcher } from './media';
import { resetStores } from './stores';

installMatchMedia();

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
