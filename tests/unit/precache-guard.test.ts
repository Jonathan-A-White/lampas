import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { healPrecache, isGuardedAsset, serveAsset, typeFits } from 'pwa-kit/worker-guard';
import { fakePrecache, silence, slowBody } from '../support/precache-fakes';

const reply = (type: string) => new Response('x', { headers: { 'Content-Type': type } });

describe('the precache guard', () => {
  it('watches scripts and stylesheets only', () => {
    expect(isGuardedAsset('/assets/index-abc.css')).toBe(true);
    expect(isGuardedAsset('/assets/index-abc.js')).toBe(true);
    expect(isGuardedAsset('/icon-192.png')).toBe(false);
  });

  it('refuses the app page standing in for a stylesheet or script', () => {
    expect(typeFits('https://lampas.allmymind.org/assets/a.css', reply('text/html'))).toBe(false);
    expect(typeFits('https://lampas.allmymind.org/assets/a.js', reply('text/html; charset=utf-8'))).toBe(false);
    expect(typeFits('https://lampas.allmymind.org/assets/a.css', reply('text/css; charset=utf-8'))).toBe(true);
    expect(typeFits('https://lampas.allmymind.org/assets/a.js', reply('text/javascript'))).toBe(true);
  });
});

const CSS = 'https://lampas.allmymind.org/assets/a.css';
const JS = 'https://lampas.allmymind.org/assets/b.js';

describe('a network answer that does not begin (mw-mr4xgrw.121)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('gives up a request for a stylesheet the precache does not hold after 30 s, as a failed fetch', async () => {
    vi.stubGlobal('fetch', vi.fn((_: unknown, init?: RequestInit) => silence(init)));
    let outcome = 'waiting';
    void serveAsset(new Request(CSS), fakePrecache({}).storage).then(
      () => (outcome = 'answered'),
      () => (outcome = 'failed'),
    );

    await vi.advanceTimersByTimeAsync(29_999);
    expect(outcome).toBe('waiting');
    await vi.advanceTimersByTimeAsync(1);
    expect(outcome).toBe('failed');
  });

  it('on activate gives up the file that never answers after 30 s and goes on to the next', async () => {
    const { store, storage } = fakePrecache({ [CSS]: reply('text/html'), [JS]: reply('text/html') });
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => (url === CSS ? silence(init) : reply('text/javascript'))));
    let healed = false;
    void healPrecache(storage).then(() => (healed = true));

    await vi.advanceTimersByTimeAsync(29_999);
    expect(healed).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(healed).toBe(true);
    expect(store.get(CSS)?.headers.get('Content-Type')).toBe('text/html');
    expect(store.get(JS)?.headers.get('Content-Type')).toBe('text/javascript');
  });

  it('keeps its record of a wrong stylesheet until a good one is in hand, so a later request is answered offline (mw-mr4xgrw.274)', async () => {
    const { store, storage } = fakePrecache({ [CSS]: reply('text/html') });
    const offline = async () => {
      throw new TypeError('Failed to fetch');
    };
    const network = vi.fn<() => Promise<Response>>(offline).mockImplementationOnce(offline).mockImplementationOnce(async () => new Response('body{}', { headers: { 'Content-Type': 'text/css' } }));
    vi.stubGlobal('fetch', network);

    await expect(serveAsset(new Request(CSS), storage)).rejects.toThrow('Failed to fetch');
    expect(await (await serveAsset(new Request(CSS), storage)).text()).toBe('body{}');
    expect(store.get(CSS)?.headers.get('Content-Type')).toBe('text/css');

    expect(await (await serveAsset(new Request(CSS), storage)).text()).toBe('body{}');
    expect(network).toHaveBeenCalledTimes(2);
  });

  it('ends the wait when the page itself gives up the request (mw-mr4xgrw.274)', async () => {
    vi.stubGlobal('fetch', vi.fn((_: unknown, init?: RequestInit) => silence(init)));
    const page = new AbortController();
    let outcome = 'waiting';
    void serveAsset(new Request(CSS, { signal: page.signal }), fakePrecache({}).storage).then(
      () => (outcome = 'answered'),
      () => (outcome = 'failed'),
    );
    await vi.advanceTimersByTimeAsync(0);
    page.abort();
    await vi.advanceTimersByTimeAsync(0);
    expect(outcome).toBe('failed');
  });

  it('serves the whole file when the headers came in time, however slow the body is', async () => {
    vi.stubGlobal('fetch', vi.fn(async (_: unknown, init?: RequestInit) => slowBody('body{color:#eee}', 120_000, init)));
    const answer = await serveAsset(new Request(CSS), fakePrecache({}).storage);
    const text = expect(answer.text()).resolves.toBe('body{color:#eee}');

    await vi.advanceTimersByTimeAsync(120_000);
    await text;
  });
});
