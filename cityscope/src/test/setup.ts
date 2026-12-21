import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { DESKTOP, installMatchMedia, setMediaMatcher } from './media';
import { resetStores } from './stores';

installMatchMedia();

afterEach(() => {
  // First, so a component's own cleanup runs before the stores change under it.
  cleanup();
  resetStores();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  setMediaMatcher(DESKTOP);
  history.replaceState(null, '', '/');
});
