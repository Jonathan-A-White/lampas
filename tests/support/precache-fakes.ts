// A precache and a network for pwa-kit/worker-guard: the cache is a Map by address, and the fakes of
// fetch behave as the real one does with a signal, or a test of a time limit could not fail.

export const PRECACHE = 'workbox-precache-v2-https://lampas.allmymind.org/';

export function fakePrecache(entries: Record<string, Response>) {
  const store = new Map(Object.entries(entries));
  const addressOf = (key: Request | string) => (typeof key === 'string' ? key : key.url);
  const withoutSearch = (url: string) => url.split('?')[0];
  const cache = {
    // As the real one: every key, or only the request's own (ignoreSearch: whatever its query).
    keys: async (request?: Request, options?: CacheQueryOptions) =>
      [...store.keys()]
        .filter((url) => !request || (options?.ignoreSearch ? withoutSearch(url) === withoutSearch(request.url) : url === request.url))
        .map((url) => new Request(url)),
    match: async (key: Request | string) => store.get(addressOf(key))?.clone(),
    put: async (key: Request | string, response: Response) => void store.set(addressOf(key), response),
    delete: async (key: Request | string) => store.delete(addressOf(key)),
  };
  const storage = { keys: async () => [PRECACHE], open: async () => cache } as unknown as CacheStorage;
  return { store, storage };
}

const aborted = () => new DOMException('aborted', 'AbortError');

/** A fetch whose answer never begins: like the real one, it settles only when its signal is aborted. */
export const silence = (init?: RequestInit) =>
  new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(aborted())));

/** A stylesheet whose headers are here at once and whose body takes `ms`; aborting the fetch breaks the body, as it does in a browser. */
export function slowBody(text: string, ms: number, init?: RequestInit): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const timer = setTimeout(() => { // clock: the slow body's arrival
        controller.enqueue(new TextEncoder().encode(text));
        controller.close();
      }, ms);
      init?.signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        controller.error(aborted());
      });
    },
  });
  return new Response(body, { headers: { 'Content-Type': 'text/css' } });
}
