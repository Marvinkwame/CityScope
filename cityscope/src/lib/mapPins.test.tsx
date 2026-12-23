import { expect, it } from 'vitest';
import { alpha } from '@mui/material/styles';
import { INK_2, ROLE } from '../theme';
import { createCategoryPin } from './mapPins';

/** A colour as the DOM writes it back. */
function written(colour: string): string {
  const el = document.createElement('div');
  el.style.background = colour;
  return el.style.background;
}

it('names a pin by its category, on the answer colour', () => {
  const { element, dispose } = createCategoryPin('supermarket');
  expect(element.getAttribute('aria-label')).toBe('Supermarket');
  expect(element.style.background).toBe(written(ROLE.answer));
  dispose();
});

it('names a pin by its own label, and greys one that is no answer', () => {
  const { element, dispose } = createCategoryPin('supermarket', { label: 'Corner Market, closed', muted: true });
  expect(element.getAttribute('aria-label')).toBe('Corner Market, closed');
  expect(element.style.background).toBe(written(INK_2));
  expect(element.style.borderColor).toBe(written(alpha(ROLE.context, 0.6)));
  dispose();
});
