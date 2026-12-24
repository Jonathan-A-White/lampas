// The worker answers /data/ requests cache-first, so a chapter once read stays offline; only index.json
// and rom/8.json are in the precache (pwa-precache.ts), every other chapter comes through this route.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { injectManifestOptions } from '../../pwa-precache';

const registered: Array<{ match: (ctx: { url: URL; request: Request }) => boolean; handler: unknown }> = [];
class CacheFirst {
  options: { cacheName?: string };
  constructor(options: { cacheName?: string }) {
    this.options = options;
  }
}

const precacheAndRoute = vi.fn();
vi.mock('workbox-precaching', () => ({ addPlugins: vi.fn(), precacheAndRoute, createHandlerBoundToURL: vi.fn() }));
vi.mock('workbox-routing', () => ({
  NavigationRoute: class {},
  registerRoute: (match: (ctx: { url: URL; request: Request }) => boolean, handler: unknown) => registered.push({ match, handler }),
}));
vi.mock('workbox-strategies', () => ({ CacheFirst, NetworkFirst: class {} }));

beforeAll(async () => {
  Object.assign(window, { skipWaiting: vi.fn(), clients: { claim: vi.fn() }, __WB_MANIFEST: [] });
  Object.defineProperty(window, 'caches', { configurable: true, value: { keys: async () => [], open: vi.fn() } });
  await import('../../src/sw');
});

const ctx = (path: string, method = 'GET') => ({ url: new URL(path, 'http://localhost'), request: new Request(`http://localhost${path}`, { method }) });

describe('the /data/ runtime route', () => {
  it('matches a chapter and the index, and nothing else', () => {
    const route = registered.find((r) => r.handler instanceof CacheFirst);
    expect(route).toBeDefined();
    expect(route?.match(ctx('/data/jhn/1.json'))).toBe(true);
    expect(route?.match(ctx('/data/1co/13.json'))).toBe(true);
    expect(route?.match(ctx('/data/index.json'))).toBe(true);
    expect(route?.match(ctx('/assets/index-abc.js'))).toBe(false);
    expect(route?.match(ctx('/'))).toBe(false);
    expect(route?.match(ctx('/data/jhn/1.json', 'POST'))).toBe(false);
  });
});

describe('the chapter route (mw-5r3p30.276)', () => {
  it('takes a chapter asked for by its fingerprint, apart from the cache-first route, and not an unversioned address', () => {
    const route = registered.find((r) => typeof r.match === 'function' && !(r.handler instanceof CacheFirst) && r.match(ctx('/data/jhn/1.json?v=0123456789ab')));
    expect(route).toBeDefined();
    expect(route?.match(ctx('/data/1co/13.json?v=0123456789ab'))).toBe(true);
    expect(route?.match(ctx('/data/jhn/1.json'))).toBe(false);
    expect(route?.match(ctx('/data/index.json?v=0123456789ab'))).toBe(false);
    expect(route?.match(ctx('/data/jhn/1.json?v=0123456789ab', 'POST'))).toBe(false);
  });

  it('lets the precached Romans 8 answer for its fingerprinted address', () => {
    const options = precacheAndRoute.mock.calls[0][1] as { ignoreURLParametersMatching: RegExp[] };
    expect(options.ignoreURLParametersMatching.some((re) => re.test('v'))).toBe(true);
  });
});

describe('the sermon files route (mw-qtu3zvz.1)', () => {
  it('takes a sermon book file asked for by its fingerprint, as a chapter is kept, and not an unversioned address', () => {
    const route = registered.find((r) => typeof r.match === 'function' && !(r.handler instanceof CacheFirst) && r.match(ctx('/sermons/spurgeon-ccel/rom.json?v=0123456789ab')));
    expect(route).toBeDefined();
    expect(route?.match(ctx('/sermons/spurgeon-ccel/rom.json'))).toBe(false);
    expect(route?.match(ctx('/data/jhn/1.json?v=0123456789ab'))).toBe(false);
    expect(route?.match(ctx('/sermons/spurgeon-ccel/rom.json?v=0123456789ab', 'POST'))).toBe(false);
  });

  it('takes a theme book file (public/themes, mw-qtu3zvz.4) the same way: by its fingerprint only', () => {
    const route = registered.find((r) => typeof r.match === 'function' && !(r.handler instanceof CacheFirst) && r.match(ctx('/themes/themes-torrey/rom.json?v=0123456789ab')));
    expect(route).toBeDefined();
    expect(route?.match(ctx('/themes/themes-torrey/rom.json'))).toBe(false);
    expect(route?.match(ctx('/themes/index.json?v=0123456789ab'))).toBe(false);
  });
});

describe('the precache', () => {
  it('lists data/index.json and data/rom/8.json, and no glob that would take another chapter', () => {
    expect(injectManifestOptions.globPatterns).toContain('data/index.json');
    expect(injectManifestOptions.globPatterns).toContain('data/lexicon.json');
    expect(injectManifestOptions.globPatterns).toContain('data/frequency.json');
    expect(injectManifestOptions.globPatterns).toContain('data/rom/8.json');
    for (const pattern of injectManifestOptions.globPatterns) {
      if (pattern.includes('data')) expect(pattern).not.toContain('*');
      else expect(pattern).not.toMatch(/json/);
    }
    // the sermon index (public/sermons) is loaded on first use, as the maps' data files are, and kept by the offline copy; the theme index (public/themes) on first use
    for (const pattern of injectManifestOptions.globPatterns) expect(pattern).not.toContain('sermons');
    for (const pattern of injectManifestOptions.globPatterns) expect(pattern).not.toContain('themes');
  });
});

describe('the cross-references route (mw-fnvjof.17.429)', () => {
  const xrefsRoute = () => registered.find((r) => typeof r.match === 'function' && !(r.handler instanceof CacheFirst) && r.match(ctx('/xrefs/ezr.json?v=b5438ecba59c')));

  it('takes a book’s file asked for by its fingerprint, and not an unversioned address, the index or another method', () => {
    const route = xrefsRoute();
    expect(route).toBeDefined();
    expect(route?.match(ctx('/xrefs/1co.json?v=0123456789ab'))).toBe(true);
    expect(route?.match(ctx('/xrefs/ezr.json'))).toBe(false);
    expect(route?.match(ctx('/xrefs/index.json?v=0123456789ab'))).toBe(false);
    expect(route?.match(ctx('/xrefs/ezr.json?v=0123456789ab', 'POST'))).toBe(false);
  });

  it('is answered by serveChapter from the data cache: a kept copy is served with no fetch', async () => {
    const { DATA_CACHE } = await import('../../src/dataCache');
    const kept = new Response('{"3":{}}');
    const opened: string[] = [];
    const cache = { match: vi.fn(async () => kept), keys: vi.fn(async () => []), put: vi.fn(), delete: vi.fn() };
    const open = vi.fn(async (name: string) => {
      opened.push(name);
      return cache;
    });
    Object.defineProperty(window, 'caches', { configurable: true, value: { keys: async () => [], open } });
    const fetcher = vi.spyOn(globalThis, 'fetch');
    const handler = xrefsRoute()?.handler as (ctx: { request: Request }) => Promise<Response>;
    const answer = await handler({ request: ctx('/xrefs/ezr.json?v=b5438ecba59c').request });
    expect(answer).toBe(kept);
    expect(opened).toEqual([DATA_CACHE]);
    expect(fetcher).not.toHaveBeenCalled();
    fetcher.mockRestore();
  });

  it('no precache pattern names xrefs: a book’s file is fetched only while Cross-references is On', () => {
    for (const pattern of injectManifestOptions.globPatterns) expect(pattern).not.toContain('xrefs');
  });
});
