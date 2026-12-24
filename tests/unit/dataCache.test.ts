import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DATA_CACHE, dropOldDataCaches, isVersionedChapter, isVersionedList, isVersionedSermons, serveChapter } from '../../src/dataCache';
import { silence, slowBody } from '../support/precache-fakes';

function fakeCaches(names: string[]) {
  const held = new Set(names);
  return {
    held,
    keys: async () => [...held],
    delete: async (name: string) => held.delete(name),
  };
}

describe('dropOldDataCaches', () => {
  it('deletes the older chapter-data caches, keeps the current one and the others', async () => {
    const caches = fakeCaches(['lampas-data', 'lampas-data-v1', DATA_CACHE, 'workbox-precache-v2-x']);
    expect(await dropOldDataCaches(caches)).toEqual(['lampas-data', 'lampas-data-v1']);
    expect([...caches.held]).toEqual([DATA_CACHE, 'workbox-precache-v2-x']);
  });

  it('names a version other than the unversioned cache the first builds used', () => {
    expect(DATA_CACHE).not.toBe('lampas-data');
  });
});

// A kept chapter lives under /data/<book>/<n>.json?v=<fingerprint> (mw-5r3p30.276): an update that leaves a chapter's fingerprint alone
// serves the kept copy with no fetch, and one that changes it fetches the chapter once and replaces the old copy.
class FakeCache {
  entries = new Map<string, string>();
  match = async (request: Request) => {
    const body = this.entries.get(request.url);
    return body === undefined ? undefined : new Response(body);
  };
  put = async (request: Request, response: Response) => void this.entries.set(request.url, await response.text());
  /** what each keys() call was given: serveChapter must always name the chapter (mw-lcv9z3g.8), never list the whole cache */
  keysCalls: Array<{ request?: Request; options?: CacheQueryOptions }> = [];
  keys = async (request?: Request, options?: CacheQueryOptions) => {
    this.keysCalls.push({ request, options });
    const all = [...this.entries.keys()];
    const urls = request ? all.filter((url) => (options?.ignoreSearch ? new URL(url).pathname === new URL(request.url).pathname : url === request.url)) : all;
    return urls.map((url) => new Request(url));
  };
  delete = async (request: Request) => this.entries.delete(request.url);
}

function setup(served: Record<string, string> = {}) {
  const cache = new FakeCache();
  const caches = { open: async () => cache as unknown as Cache };
  const fetched: string[] = [];
  let offline = false;
  const fetcher = (async (input: Request) => {
    fetched.push(input.url);
    if (offline) throw new TypeError('Failed to fetch');
    const path = new URL(input.url).pathname;
    return path in served ? new Response(served[path]) : new Response('not found', { status: 404 });
  }) as typeof fetch;
  const ask = (path: string) => serveChapter(new Request(`http://localhost${path}`), caches, fetcher);
  return { cache, fetched, ask, goOffline: () => (offline = true), served };
}

const A = '/data/jhn/1.json?v=aaaaaaaaaaaa';
const B = '/data/jhn/1.json?v=bbbbbbbbbbbb';

describe('isVersionedChapter', () => {
  it('is a chapter address with a 12-hex ?v=, and nothing else', () => {
    const is = (path: string) => isVersionedChapter(new URL(path, 'http://localhost'));
    expect(is(A)).toBe(true);
    expect(is('/data/1co/13.json?v=0123456789ab')).toBe(true);
    expect(is('/data/jhn/1.json')).toBe(false);
    expect(is('/data/jhn/1.json?v=xyz')).toBe(false);
    expect(is('/data/index.json?v=aaaaaaaaaaaa')).toBe(false);
    expect(is('/data/ladder/el.json?v=aaaaaaaaaaaa')).toBe(false);
  });
});

describe('isVersionedSermons', () => {
  it('is a sermon book file with a 12-hex ?v=, and nothing else', () => {
    const is = (path: string) => isVersionedSermons(new URL(path, 'http://localhost'));
    expect(is('/sermons/spurgeon-ccel/rom.json?v=0123456789ab')).toBe(true);
    expect(is('/sermons/spurgeon-ccel/1co.json?v=0123456789ab')).toBe(true);
    expect(is('/sermons/spurgeon-ccel/rom.json')).toBe(false);
    expect(is('/sermons/spurgeon-ccel/rom.json?v=xyz')).toBe(false);
    expect(is('/sermons/index.json?v=0123456789ab')).toBe(false);
    expect(is('/data/jhn/1.json?v=0123456789ab')).toBe(false);
  });
});

describe('serveChapter', () => {
  it('fetches a chapter the phone does not hold once, keeps it, and serves it from the phone the next time with no fetch', async () => {
    const t = setup({ '/data/jhn/1.json': 'v1 text' });
    expect(await (await t.ask(A)).text()).toBe('v1 text');
    expect(t.fetched).toHaveLength(1);
    expect([...t.cache.entries.keys()]).toEqual([`http://localhost${A}`]);
    expect(await (await t.ask(A)).text()).toBe('v1 text');
    expect(t.fetched).toHaveLength(1);
  });

  it('serves a chapter whose fingerprint is unchanged after an update from the phone, with no fetch', async () => {
    const t = setup();
    t.cache.entries.set(`http://localhost${A}`, 'kept text');
    expect(await (await t.ask(A)).text()).toBe('kept text');
    expect(t.fetched).toEqual([]);
  });

  it('fetches a chapter whose fingerprint changed once and removes the old copy', async () => {
    const t = setup({ '/data/jhn/1.json': 'v2 text' });
    t.cache.entries.set(`http://localhost${A}`, 'v1 text');
    t.cache.entries.set('http://localhost/data/jhn/2.json?v=cccccccccccc', 'another chapter');
    expect(await (await t.ask(B)).text()).toBe('v2 text');
    expect(t.fetched).toEqual([`http://localhost${B}`]);
    expect([...t.cache.entries.keys()].sort()).toEqual([`http://localhost${B}`, 'http://localhost/data/jhn/2.json?v=cccccccccccc']);
    await t.ask(B);
    expect(t.fetched).toHaveLength(1);
  });

  it('finds an older fingerprint of the chapter by asking for that chapter, never by listing the whole cache (mw-lcv9z3g.8)', async () => {
    const t = setup({ '/data/jhn/1.json': 'v2 text' });
    for (let n = 2; n <= 40; n++) t.cache.entries.set(`http://localhost/data/jhn/${n}.json?v=cccccccccccc`, `chapter ${n}`);
    t.cache.entries.set(`http://localhost${A}`, 'v1 text');
    await t.ask(B);
    expect(t.cache.keysCalls.length).toBeGreaterThan(0);
    for (const call of t.cache.keysCalls) {
      expect(call.request).toBeDefined();
      expect(call.options?.ignoreSearch).toBe(true);
    }
    expect(t.cache.entries.has(`http://localhost${A}`)).toBe(false);
    expect(t.cache.entries.has(`http://localhost${B}`)).toBe(true);
    // offline: the older copy is still served in the new one's place, found the same way
    const off = setup();
    off.cache.entries.set(`http://localhost${A}`, 'v1 text');
    off.cache.entries.set('http://localhost/data/jhn/2.json?v=cccccccccccc', 'another');
    off.goOffline();
    expect(await (await off.ask(B)).text()).toBe('v1 text');
    for (const call of off.cache.keysCalls) expect(call.request).toBeDefined();
  });

  it('keeps the old copy when the new one cannot be fetched, and reads from it offline', async () => {
    const t = setup();
    t.cache.entries.set(`http://localhost${A}`, 'v1 text');
    t.goOffline();
    expect(await (await t.ask(B)).text()).toBe('v1 text');
    expect([...t.cache.entries.keys()]).toEqual([`http://localhost${A}`]);
    const none = setup();
    none.goOffline();
    await expect(none.ask(B)).rejects.toThrow();
  });

  it('keeps nothing and removes nothing when the server refuses the chapter', async () => {
    const t = setup();
    t.cache.entries.set(`http://localhost${A}`, 'v1 text');
    expect((await t.ask(B)).status).toBe(404);
    expect([...t.cache.entries.keys()]).toEqual([`http://localhost${A}`]);
  });
});

// A half-dead mobile connection neither answers nor fails; an open request keeps the worker busy and a new version waits for it.
describe('serveChapter and a network that never answers (mw-mr4xgrw.129)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }); // clock: the answer's time limit
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const silent = ((_: Request, init?: RequestInit) => silence(init)) as typeof fetch;
  const askSilent = (cache: FakeCache) => {
    const seen = { outcome: 'waiting', body: '' };
    void serveChapter(new Request(`http://localhost${B}`), { open: async () => cache as unknown as Cache }, silent).then(
      async (response) => Object.assign(seen, { body: await response.text(), outcome: 'answered' }),
      () => (seen.outcome = 'failed'),
    );
    return seen;
  };

  it('gives the request up after 30 s, as with no network', async () => {
    const seen = askSilent(new FakeCache());
    await vi.advanceTimersByTimeAsync(29_999);
    expect(seen.outcome).toBe('waiting');
    await vi.advanceTimersByTimeAsync(1);
    expect(seen.outcome).toBe('failed');
  });

  it('reads the older copy when the new one never begins to arrive', async () => {
    const cache = new FakeCache();
    cache.entries.set(`http://localhost${A}`, 'v1 text');
    const seen = askSilent(cache);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(seen).toEqual({ outcome: 'answered', body: 'v1 text' });
    expect([...cache.entries.keys()]).toEqual([`http://localhost${A}`]);
  });

  it('keeps the whole chapter when the headers came in time, however slow the body is', async () => {
    const cache = new FakeCache();
    const slow = (async (_: Request, init?: RequestInit) => slowBody('v2 text', 120_000, init)) as typeof fetch;
    const answer = serveChapter(new Request(`http://localhost${B}`), { open: async () => cache as unknown as Cache }, slow);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(await (await answer).text()).toBe('v2 text');
    expect(cache.entries.get(`http://localhost${B}`)).toBe('v2 text');
  });
});

describe('isVersionedList', () => {
  it('is a Hebrew word list with a 12-hex ?v=, and nothing else (mw-fnvjof.17.41)', () => {
    const is = (path: string) => isVersionedList(new URL(path, 'http://localhost'));
    expect(is('/data/lexicon-hbo.json?v=0123456789ab')).toBe(true);
    expect(is('/data/frequency-hbo.json?v=0123456789ab')).toBe(true);
    expect(is('/data/lexicon-hbo.json')).toBe(false);
    expect(is('/data/lexicon-hbo.json?v=xyz')).toBe(false);
    expect(is('/data/lexicon.json?v=0123456789ab')).toBe(false);
    expect(is('/data/jhn/1.json?v=0123456789ab')).toBe(false);
  });
});
