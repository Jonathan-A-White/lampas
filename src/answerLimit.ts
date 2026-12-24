// src/answerLimit.ts — how long the service worker waits for the network to BEGIN an answer (its headers) before it gives the
// request up. A half-dead mobile connection neither answers nor fails; an open request keeps the worker busy, and a new one waits
// for it (mw-mr4xgrw.118, mw-mr4xgrw.129). The limit ends with the headers and never touches the body: a big file on a slow line
// must still finish. Every trip to the network the worker makes goes through fetchAnswer or, for a workbox strategy, answerLimit.
import type { WorkboxPlugin } from 'workbox-core/types.js';

export const ANSWER_LIMIT_MS = 30_000;

function startLimit() {
  const giveUp = new AbortController();
  const timer = setTimeout(() => giveUp.abort(), ANSWER_LIMIT_MS);
  return { signal: giveUp.signal, stop: () => clearTimeout(timer) };
}

/** `fetch`, failing as a failed fetch does when no answer has begun within ANSWER_LIMIT_MS. */
export async function fetchAnswer(input: Request | string, init?: RequestInit, fetcher: typeof fetch = fetch): Promise<Response> {
  const limit = startLimit();
  try {
    return await fetcher(input, { ...init, signal: limit.signal });
  } finally {
    limit.stop();
  }
}

/** The same limit on a workbox strategy's own fetch (CacheFirst, NetworkFirst, the precache). */
export const answerLimit: WorkboxPlugin = {
  requestWillFetch: async ({ request, state }) => {
    const limit = startLimit();
    if (state) state.stop = limit.stop;
    return new Request(request, { signal: limit.signal });
  },
  fetchDidSucceed: async ({ response, state }) => {
    state?.stop?.();
    return response;
  },
  fetchDidFail: async ({ state }) => {
    state?.stop?.();
  },
};
