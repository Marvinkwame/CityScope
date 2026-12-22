import { vi } from 'vitest';

export interface StubCall {
  path: string;
  cache: RequestCache | undefined;
}

export interface StubAnswer {
  status: number;
  body?: unknown;
}

type StubRoute = (call: StubCall) => StubAnswer | Promise<StubAnswer>;

/**
 * Replaces `fetch` with these answers, keyed by URL path (the API's host comes
 * from a git-ignored file). Returns every request made, in order, including
 * any to a path with no answer, which fails.
 */
export function stubApi(routes: Record<string, StubRoute>): StubCall[] {
  const calls: StubCall[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    const call: StubCall = { path: new URL(url).pathname, cache: init?.cache };
    calls.push(call);
    const route = routes[call.path];
    if (!route) throw new Error(`stubApi: no route for ${call.path}`);
    const { status, body = {} } = await route(call);
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  });
  return calls;
}

/** An answer the test holds back: return `answer` from a route, and `release` it when the page should get it. */
export function heldAnswer(): { answer: Promise<StubAnswer>; release: (answer: StubAnswer) => void } {
  let release: (answer: StubAnswer) => void = () => {};
  const answer = new Promise<StubAnswer>((resolve) => {
    release = resolve;
  });
  return { answer, release };
}
