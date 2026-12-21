import { screen } from '@testing-library/react';
import userEvent, { PointerEventsCheckLevel } from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { renderWithProviders } from '../test/render';
import { ROLE } from '../theme';
import LayerSwitchRow from './LayerSwitchRow';

const CAPTION = 'Not built for this city yet';

/**
 * Today's role. MUI gives a switch `role="switch"`, but passing its input
 * props of our own (the label and caption) replaces that, so screen readers
 * hear a checkbox here and a switch on the analysis tools.
 */
const SWITCH_ROLE = 'checkbox';

it('shows its label and caption, and reports a click with the new state', async () => {
  const onChange = vi.fn();
  const { user } = renderWithProviders(
    <LayerSwitchRow label="Everyday reach" colour={ROLE.answer} on={false} onChange={onChange} caption={CAPTION} />,
  );

  const layerSwitch = screen.getByRole(SWITCH_ROLE, { name: 'Everyday reach' });
  expect(screen.getByText('Everyday reach')).toBeVisible();
  expect(layerSwitch).not.toBeChecked();
  expect(layerSwitch).toHaveAccessibleDescription(CAPTION);

  await user.click(layerSwitch);
  expect(onChange).toHaveBeenCalledExactlyOnceWith(true);
});

it('cannot be clicked while disabled', async () => {
  const onChange = vi.fn();
  renderWithProviders(
    <LayerSwitchRow label="Everyday reach" colour={ROLE.answer} on={false} onChange={onChange} disabled />,
  );

  const layerSwitch = screen.getByRole(SWITCH_ROLE, { name: 'Everyday reach' });
  expect(layerSwitch).toBeDisabled();
  // MUI gives a disabled switch `pointer-events: none`, which user-event refuses to click unless told to.
  const user = userEvent.setup({ pointerEventsCheck: PointerEventsCheckLevel.Never });
  await user.click(layerSwitch);
  expect(onChange).not.toHaveBeenCalled();
});
