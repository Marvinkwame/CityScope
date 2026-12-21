import type { ReactElement, ReactNode } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, renderHook } from '@testing-library/react';
import type { RenderHookResult, RenderResult } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import theme from '../theme';

interface ProviderOptions {
  queryClient?: QueryClient;
}

/**
 * No retries by default. The reach hooks ask for their own two, which a client
 * default can't turn off, so the delay before each is zero.
 */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } } });
}

function providersFor(queryClient: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </QueryClientProvider>
  );
}

/** Renders with the app's theme and a fresh query cache, and a `user` to click and type with. */
export function renderWithProviders(
  ui: ReactElement,
  { queryClient = createTestQueryClient() }: ProviderOptions = {},
): RenderResult & { queryClient: QueryClient; user: UserEvent } {
  const user = userEvent.setup();
  const view: RenderResult = render(ui, { wrapper: providersFor(queryClient) });
  return { ...view, queryClient, user };
}

export function renderHookWithProviders<T>(
  hook: () => T,
  { queryClient = createTestQueryClient() }: ProviderOptions = {},
): RenderHookResult<T, unknown> & { queryClient: QueryClient } {
  return { ...renderHook(hook, { wrapper: providersFor(queryClient) }), queryClient };
}
