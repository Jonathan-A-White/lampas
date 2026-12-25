import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { healPrecache, isGuardedAsset, serveAsset, typeFits } from '../../src/precacheGuard';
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
    expect(store.has(CSS)).toBe(false);
    expect(store.get(JS)?.headers.get('Content-Type')).toBe('text/javascript');
  });

  it('serves the whole file when the headers came in time, however slow the body is', async () => {
    vi.stubGlobal('fetch', vi.fn(async (_: unknown, init?: RequestInit) => slowBody('body{color:#eee}', 120_000, init)));
    const answer = await serveAsset(new Request(CSS), fakePrecache({}).storage);
    const text = expect(answer.text()).resolves.toBe('body{color:#eee}');

    await vi.advanceTimersByTimeAsync(120_000);
    await text;
  });
});
