import { act, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useClockStore } from '../store/clockStore';
import { useUIStore } from '../store/uiStore';
import { stubApi } from '../test/fetchStub';
import { renderWithProviders } from '../test/render';
import ServerStatusPill from './ServerStatusPill';

it('says when the server is out of reach, but leaves that to the open supermarkets bar while it is there', async () => {
  stubApi({ '/api/cities': () => ({ status: 500 }) });
  useUIStore.setState({ welcomeOpen: false });
  renderWithProviders(<ServerStatusPill />);
  await screen.findByText("Couldn't reach the server");

  act(() => useClockStore.getState().open());
  expect(screen.queryByRole('status')).toBeNull();

  act(() => useClockStore.getState().close());
  expect(screen.getByRole('status')).toBeInTheDocument();
});
