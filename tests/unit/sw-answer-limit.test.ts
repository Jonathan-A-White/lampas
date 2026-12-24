// Every route of src/sw.ts that goes to the network gives the request up when no answer begins within 30 s (mw-mr4xgrw.129): a
// half-dead mobile connection neither answers nor fails, and an open request holds a new worker back. The routes src/sw.ts
// registers are run through workbox's own strategies over an empty cache, with a fetch that never answers; only the router is mocked.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrecacheStrategy } from 'workbox-precaching/PrecacheStrategy.js';
import type { WorkboxPlugin } from 'workbox-core/types.js';
import { silence, slowBody } from '../support/precache-fakes';

type Handler = ((ctx: { request: Request; event: unknown }) => Promise<Response>) | { handle: (ctx: { request: Request; event: unknown }) => Promise<Response> };
type Route = { match: (ctx: { url: URL; request: Request }) => boolean; handler: Handler };
const registered: Route[] = [];
const precachePlugins: WorkboxPlugin[] = [];

vi.mock('workbox-precaching', () => ({
  precacheAndRoute: vi.fn(),
  createHandlerBoundToURL: vi.fn(),
  addPlugins: (plugins: WorkboxPlugin[]) => precachePlugins.push(...plugins),
}));
vi.mock('workbox-routing', () => ({
  NavigationRoute: class {},
  registerRoute: (match: Route['match'], handler: Handler) => registered.push({ match, handler }),
}));

const emptyCache = { match: async () => undefined, keys: async () => [], put: async () => undefined, delete: async () => false };
const emptyCaches = { keys: async () => [], open: async () => emptyCache, match: async () => undefined, delete: async () => false };

beforeAll(async () => {
  Object.assign(window, { skipWaiting: vi.fn(), clients: { claim: vi.fn() }, __WB_MANIFEST: [] });
  Object.defineProperty(window, 'caches', { configurable: true, value: emptyCaches });
  vi.stubGlobal('caches', emptyCaches);
  // workbox's strategies ask what kind of event they are handed; jsdom has neither class
  vi.stubGlobal('FetchEvent', class {});
  vi.stubGlobal('ExtendableEvent', FakeExtendableEvent);
  await import('../../src/sw');
});
afterAll(() => vi.unstubAllGlobals());

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); // clock: the answer's time limit
});
afterEach(() => {
  vi.useRealTimers();
});

const signalOf = (input: Request, init?: RequestInit): RequestInit => ({ signal: init?.signal ?? input.signal });
class FakeExtendableEvent {
  waitUntil = (done: Promise<unknown>) => void done.catch(() => undefined);
}
const event = () => new FakeExtendableEvent();

/** Asks the route that takes `path` for it and says how the request stands. */
function ask(path: string) {
  const url = new URL(path, window.location.origin);
  const request = new Request(url);
  const route = registered.find((r) => typeof r.match === 'function' && r.match({ url, request }));
  if (!route) throw new Error(`no route takes ${path}`);
  const context = { request, event: event() };
  const seen = { outcome: 'waiting', answer: undefined as Response | undefined };
  const handled = typeof route.handler === 'function' ? route.handler(context) : route.handler.handle(context);
  void handled.then(
    (answer) => Object.assign(seen, { outcome: 'answered', answer }),
    () => (seen.outcome = 'failed'),
  );
  return seen;
}

const ROUTES = [
  '/data/jhn/1.json?v=0123456789ab',
  '/data/ladder/el.json?v=0123456789ab',
  '/data/lexicon-hbo.json?v=0123456789ab',
  '/sermons/spurgeon-ccel/rom.json?v=0123456789ab',
  '/xrefs/ezr.json?v=0123456789ab',
  '/data-lxx/gen/1.json?v=0123456789ab',
  '/data-lxx/index.json',
  '/data/audio/msb-david/index.json',
  '/data/anything.json',
  '/lemma-forms/logos.json?v=1',
  '/assets/hey-lampas-abc123.json',
];

describe('a request the network never begins to answer (mw-mr4xgrw.129)', () => {
  it('has a path here for every route src/sw.ts registers but the navigation', () => {
    const takers = registered.filter((r) => typeof r.match === 'function');
    for (const route of takers) {
      const takes = (path: string) => route.match({ url: new URL(path, window.location.origin), request: new Request(new URL(path, window.location.origin)) });
      expect(ROUTES.some(takes)).toBe(true);
    }
  });

  it.each(ROUTES)('%s is given up after 30 s, as a failed fetch', async (path) => {
    vi.stubGlobal('fetch', vi.fn((input: Request, init?: RequestInit) => silence(signalOf(input, init))));
    const seen = ask(path);
    await vi.advanceTimersByTimeAsync(29_999);
    expect(seen.outcome).toBe('waiting');
    await vi.advanceTimersByTimeAsync(1);
    expect(seen.outcome).toBe('failed');
  });

  it.each(['/data-lxx/index.json', '/data/anything.json'])('%s is served whole when the headers came in time, however slow the body is', async (path) => {
    vi.stubGlobal('fetch', vi.fn(async (input: Request, init?: RequestInit) => slowBody('whole', 120_000, signalOf(input, init))));
    const seen = ask(path);
    await vi.advanceTimersByTimeAsync(0);
    expect(seen.outcome).toBe('answered');
    const text = expect(seen.answer?.text()).resolves.toBe('whole');
    await vi.advanceTimersByTimeAsync(120_000);
    await text;
  });

  it('gives up the precache’s own trip to the network for a page it does not hold', async () => {
    vi.stubGlobal('fetch', vi.fn((input: Request, init?: RequestInit) => silence(signalOf(input, init))));
    const strategy = new PrecacheStrategy({ plugins: precachePlugins });
    let outcome = 'waiting';
    void strategy.handle({ request: new Request(new URL('/index.html', window.location.origin)), event: event() as unknown as ExtendableEvent }).then(
      () => (outcome = 'answered'),
      () => (outcome = 'failed'),
    );
    await vi.advanceTimersByTimeAsync(29_999);
    expect(outcome).toBe('waiting');
    await vi.advanceTimersByTimeAsync(1);
    expect(outcome).toBe('failed');
  });
});
