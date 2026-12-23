import { useEffect } from 'react';
import { useCompareStore } from '../store/compareStore';

/** Marks the comparison's step in the browser's history. It survives a reload, so the restored comparison adds no second one. */
const STEP = { comparing: true } as const;

function onComparisonStep(): boolean {
  const state: unknown = window.history.state;
  return typeof state === 'object' && state !== null && 'comparing' in state;
}

/**
 * Gives the full-screen comparison a step of its own in the browser's history,
 * so Back closes it, as people expect on a phone, rather than leaving the site.
 * It follows the store instead of an effect on `open`, because React runs
 * effects twice in development and going back takes the browser a moment.
 */
export function useCompareHistory(): void {
  useEffect(() => {
    const unsubscribe = useCompareStore.subscribe(({ open }, before) => {
      if (open === before.open) return;
      if (open && !onComparisonStep()) window.history.pushState(STEP, '');
      if (!open && onComparisonStep()) window.history.back();
    });
    const follow = () => {
      const { open, openWith, close, a, b, minutes, needs } = useCompareStore.getState();
      const comparing = onComparisonStep();
      if (comparing && !open) openWith({ a, b, minutes, needs });
      if (!comparing && open) close();
    };
    window.addEventListener('popstate', follow);
    return () => {
      unsubscribe();
      window.removeEventListener('popstate', follow);
    };
  }, []);
}
