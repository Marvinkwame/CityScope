import { useEffect } from 'react';
import { comparisonInLink } from '../lib/shareState';
import { comparisonOf, useCompareStore } from '../store/compareStore';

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
    // The store forgets with a reload; the step's own link doesn't.
    let remembered = useCompareStore.getState().open;
    const unsubscribe = useCompareStore.subscribe(({ open }, before) => {
      if (open === before.open) return;
      remembered = true;
      if (open && !onComparisonStep()) window.history.pushState(STEP, '');
      if (!open && onComparisonStep()) window.history.back();
    });
    const follow = () => {
      const state = useCompareStore.getState();
      const comparing = onComparisonStep();
      if (comparing && !state.open) state.openWith((remembered ? null : comparisonInLink()) ?? comparisonOf(state));
      if (!comparing && state.open) state.close();
    };
    window.addEventListener('popstate', follow);
    return () => {
      unsubscribe();
      window.removeEventListener('popstate', follow);
    };
  }, []);
}
