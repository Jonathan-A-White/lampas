// tests/support/stalled-fetch.ts — a fetch that never ends (mw-mr4xgrw.145), in the two shapes a phone meets: the network never answers, or the headers arrive and the body stops half way.
// As a real fetch does, the pending call and the body both reject when the signal the caller gave is aborted; a caller that gave none waits for ever.

export type Stall = 'the network never answers' | 'the body never ends';
export const STALLS: readonly Stall[] = ['the network never answers', 'the body never ends'];

const aborted = (): DOMException => new DOMException('The operation was aborted.', 'AbortError');

export function stalledFetch(stall: Stall, signal?: AbortSignal | null, status = 200): Promise<Response> {
  if (stall === 'the network never answers') return new Promise<Response>((_, reject) => signal?.addEventListener('abort', () => reject(aborted())));
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{'));
      signal?.addEventListener('abort', () => controller.error(aborted()));
    },
  });
  return Promise.resolve(new Response(body, { status, headers: { 'Content-Type': 'application/json' } }));
}

/** An answer whose body stops as a dropped connection stops it: the headers arrive, then reading the body rejects with a TypeError (mw-mr4xgrw.197). */
export function cutResponse(status = 200): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.error(new TypeError('network error'));
    },
  });
  return new Response(body, { status, headers: { 'Content-Type': 'application/json' } });
}

/** What has become of a promise, read without awaiting it (a test of one that must not hang). */
export function watch<T>(work: Promise<T>): { state: 'pending' | 'resolved' | 'rejected'; value?: T; error?: unknown } {
  const seen: { state: 'pending' | 'resolved' | 'rejected'; value?: T; error?: unknown } = { state: 'pending' };
  work.then(
    (value) => Object.assign(seen, { state: 'resolved', value }),
    (error: unknown) => Object.assign(seen, { state: 'rejected', error }),
  );
  return seen;
}
