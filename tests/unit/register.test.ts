import { door } from 'bsv-kit/bsv';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BACKEND_MESSAGES, confirmRegistration, listDevices, RegisterError, removeDevice, renameDevice, startRegistration } from '../../src/services/register';
import { DEVICE_KEY_STORAGE_KEY } from '../../src/config';
import { helpPageById } from '../../src/help';
import { chapterWait } from '../../src/data/chapterWait';
import { cutResponse, stalledFetch, watch, type Stall } from '../support/stalled-fetch';
import { ASYNC_WAIT_MS as timeout } from '../support/timeouts';

const KEY = '0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';

function reply(status: number, body: unknown): typeof fetch {
  return vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })) as unknown as typeof fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe('startRegistration', () => {
  it('posts the email, phone and this phone’s key to the backend and answers the registration id', async () => {
    const fetcher = reply(200, { registrationId: 'abc' });
    const id = await startRegistration({ email: 'a@b.co', phone: '+14155550101', deviceKey: KEY }, { baseUrl: 'https://door.test', fetch: fetcher });
    expect(id).toBe('abc');
    const [url, init] = vi.mocked(fetcher).mock.calls[0];
    expect(url).toBe('https://door.test/api/register/start');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ email: 'a@b.co', phone: '+14155550101', deviceKey: KEY });
  });

  it('throws the backend’s own words with its status', async () => {
    const error = await startRegistration({ email: 'a@b.co', phone: '+1', deviceKey: KEY }, { fetch: reply(503, { error: 'registration closed' }) }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RegisterError);
    expect((error as RegisterError).message).toBe('registration closed');
    expect((error as RegisterError).status).toBe(503);
  });

  it('says it cannot reach the server when the network fails', async () => {
    const down = vi.fn(async () => { throw new TypeError('Failed to fetch'); }) as unknown as typeof fetch;
    const error = (await startRegistration({ email: 'a@b.co', phone: '+1', deviceKey: KEY }, { fetch: down }).catch((e: unknown) => e)) as RegisterError;
    expect(error.message).toBe('Can’t reach Lampas’s server. Check the connection and try again.');
    expect(error.status).toBe(0);
  });

  it('says the server is not answering for a proxy’s page that is not JSON', async () => {
    const error = (await startRegistration({ email: 'a@b.co', phone: '+1', deviceKey: KEY }, { fetch: reply(502, '<html>Bad gateway</html>') }).catch((e: unknown) => e)) as RegisterError;
    expect(error.message).toBe('Lampas’s server isn’t answering. Try again in a few minutes.');
  });
});

describe('confirmRegistration', () => {
  it('posts the id and the two codes and answers the person’s devices', async () => {
    const fetcher = reply(200, { personId: 'p1', devices: [{ key: KEY, name: 'Pixel', addedAt: '2026-10-18T00:00:00Z' }], issued: true });
    const result = await confirmRegistration({ registrationId: 'abc', emailCode: '123456', phoneCode: '654321' }, { baseUrl: 'https://door.test', fetch: fetcher });
    expect(result.personId).toBe('p1');
    expect(result.devices).toHaveLength(1);
    const [url, init] = vi.mocked(fetcher).mock.calls[0];
    expect(url).toBe('https://door.test/api/register/confirm');
    expect(JSON.parse(String(init?.body))).toEqual({ registrationId: 'abc', emailCode: '123456', phoneCode: '654321' });
  });

  it('says how many tries are left after a wrong code', async () => {
    const error = (await confirmRegistration({ registrationId: 'abc', emailCode: '1', phoneCode: '2' }, { fetch: reply(400, { error: 'that code is not right', triesLeft: 3 }) }).catch((e: unknown) => e)) as RegisterError;
    expect(error.message).toBe('that code is not right (3 tries left)');
    expect(error.startOver).toBe(false);
  });

  it('says 1 try, and starts over when none are left or the registration is gone', async () => {
    const one = (await confirmRegistration({ registrationId: 'abc', emailCode: '1', phoneCode: '2' }, { fetch: reply(400, { error: 'that code is not right', triesLeft: 1 }) }).catch((e: unknown) => e)) as RegisterError;
    expect(one.message).toBe('that code is not right (1 try left)');
    const none = (await confirmRegistration({ registrationId: 'abc', emailCode: '1', phoneCode: '2' }, { fetch: reply(400, { error: 'that code is not right', triesLeft: 0 }) }).catch((e: unknown) => e)) as RegisterError;
    expect(none.message).toBe('that code is not right; those codes are used up. Send new ones.');
    expect(none.startOver).toBe(true);
    const gone = (await confirmRegistration({ registrationId: 'abc', emailCode: '1', phoneCode: '2' }, { fetch: reply(410, { error: 'this registration has expired; start again' }) }).catch((e: unknown) => e)) as RegisterError;
    expect(gone.startOver).toBe(true);
  });

  it('keeps the licence-by-hand and the 3-device refusals verbatim', async () => {
    const full = (await confirmRegistration({ registrationId: 'abc', emailCode: '1', phoneCode: '2' }, { fetch: reply(409, { error: 'This licence already has 5 devices. Remove one first.' }) }).catch((e: unknown) => e)) as RegisterError;
    expect(full.message).toBe('This licence already has 5 devices. Remove one first.');
    expect(full.startOver).toBe(false);
  });
});

// mw-cvwm1u.4 sweep: every string Postern's register and site-issue code can answer has a shown form (the backend's own words, verbatim).
describe('every message the backend can answer', () => {
  it('is shown as the backend sent it', async () => {
    for (const message of BACKEND_MESSAGES) {
      const error = (await startRegistration({ email: 'a@b.co', phone: '+1', deviceKey: KEY }, { fetch: reply(400, { error: message }) }).catch((e: unknown) => e)) as RegisterError;
      expect(error.message).toBe(message);
    }
  });

  it('lists the strings of register.go, issue.go, twilio.go and the handlers', () => {
    expect(BACKEND_MESSAGES).toEqual(
      expect.arrayContaining([
        'registration closed',
        'that email is already registered',
        'This licence already has 5 devices. Remove one first.',
        'this device already belongs to another licence',
        'registration is busy; try again in a few minutes',
        'the verification service could not be reached; try again',
        'that email or phone could not be sent a code',
        'licensed by hand: ask the Governor',
        'the licence could not be issued just now; try again in a minute',
        'too many tries; wait a while and try again',
        'this registration has expired; start again',
        'that does not look like an email address',
        'type the phone with its country code, like +14155550101',
      ]),
    );
  });
});

// mw-cvwm1u.5: My devices. The calls are signed by this phone's own key (Postern2) through bsv-kit's Door: a challenge, then the request with its Authorization.
describe('the signed calls of My devices', () => {
  const NONCE = 'cd'.repeat(32);
  const SECOND = '03' + 'c6047f9441ed7d6d3045406e95c07cd85c778e4b8cef3ca7abac09b95c709ee5';

  function backend(status: number, body: unknown) {
    const calls: { url: string; init?: RequestInit }[] = [];
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/challenge')) return new Response(JSON.stringify({ nonce: NONCE }), { status: 200 });
      calls.push({ url, init });
      return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
    }) as unknown as typeof fetch;
    return { fetcher, calls };
  }

  afterEach(() => window.localStorage.removeItem(DEVICE_KEY_STORAGE_KEY));

  it('asks for the person with a Postern2 proof by this phone’s key and answers its devices', async () => {
    const { fetcher, calls } = backend(200, {
      known: true,
      personId: 'p1',
      keys: [KEY, SECOND],
      devices: [
        { key: KEY, name: 'Pixel', addedAt: '2026-10-10T12:00:00Z', lastSeen: '2026-10-18T12:00:00Z' },
        { key: SECOND, name: 'Old tablet', addedAt: '2026-10-12T12:00:00Z' },
      ],
    });
    const mine = await listDevices(KEY, { baseUrl: 'https://door.test', fetch: fetcher });
    expect(mine.personId).toBe('p1');
    expect(mine.devices.map((d) => d.name)).toEqual(['Pixel', 'Old tablet']);
    expect(calls[0].url).toBe(`https://door.test/api/register/person?key=${KEY}`);
    expect(new Headers(calls[0].init?.headers).get('Authorization')).toMatch(new RegExp(`^Postern2 [0-9a-f]{66}:${NONCE}:[0-9a-f]+$`));
  });

  it('names the keys it is given when the backend answers keys only', async () => {
    const { fetcher } = backend(200, { known: true, personId: 'p1', keys: [KEY, SECOND], dailyLimit: 50 });
    const mine = await listDevices(KEY, { fetch: fetcher });
    expect(mine.devices.map((d) => [d.key, d.name])).toEqual([[KEY, 'Device 1'], [SECOND, 'Device 2']]);
  });

  it('says so when the backend does not know the key', async () => {
    const { fetcher } = backend(200, { known: false });
    const error = (await listDevices(KEY, { fetch: fetcher }).catch((e: unknown) => e)) as RegisterError;
    expect(error).toBeInstanceOf(RegisterError);
    expect(error.message).toBe('This phone is not on a registered licence.');
  });

  it('renames with PATCH {deviceKey, name} and removes with DELETE {deviceKey, personId}', async () => {
    const { fetcher, calls } = backend(200, { personId: 'p1', devices: [] });
    await renameDevice(SECOND, 'Kitchen tablet', { baseUrl: 'https://door.test', fetch: fetcher });
    await removeDevice('p1', SECOND, { baseUrl: 'https://door.test', fetch: fetcher });
    expect(calls.map((c) => [c.init?.method, c.url])).toEqual([
      ['PATCH', 'https://door.test/api/register/device'],
      ['DELETE', 'https://door.test/api/register/device'],
    ]);
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ deviceKey: SECOND, name: 'Kitchen tablet' });
    expect(JSON.parse(String(calls[1].init?.body))).toEqual({ deviceKey: SECOND, personId: 'p1' });
  });

  it('shows the backend’s own words for every refusal these calls can meet', async () => {
    for (const message of [
      'only the mill, or a device of that person, may ask after a key',
      'only a device on this licence can remove one of its devices',
      'that device is not on this licence',
      'licensed by hand: ask the Governor',
      'the licence could not be revoked just now; try again in a minute',
      'too many requests; try again in a minute',
      'the request body is not the JSON this expects',
      'registration failed',
    ]) {
      expect(BACKEND_MESSAGES).toContain(message);
      const { fetcher } = backend(403, { error: message });
      const listed = (await listDevices(KEY, { fetch: fetcher }).catch((e: unknown) => e)) as RegisterError;
      const removed = (await removeDevice('p1', SECOND, { fetch: fetcher }).catch((e: unknown) => e)) as RegisterError;
      expect([listed.message, removed.message]).toEqual([message, message]);
    }
  });

  it('says the door’s own words when the proof is not accepted, and that the server cannot rename on a 405', async () => {
    const proof = backend(401, { error: 'signature does not verify', reason: 'signature' });
    const refused = (await listDevices(KEY, { fetch: proof.fetcher }).catch((e: unknown) => e)) as RegisterError;
    expect(refused.message).toBe("The backend did not accept this phone's proof of who it is. Try again.");
    const noRoute = backend(405, 'Method Not Allowed');
    const cannot = (await renameDevice(SECOND, 'x', { fetch: noRoute.fetcher }).catch((e: unknown) => e)) as RegisterError;
    expect(cannot.message).toBe('Lampas’s server can’t rename a device yet.');
    const down = (await removeDevice('p1', SECOND, { fetch: backend(502, '<html>Bad gateway</html>').fetcher }).catch((e: unknown) => e)) as RegisterError;
    expect(down.message).toBe('Lampas’s server isn’t answering. Try again in a few minutes.');
  });

  it('says the door’s words when the network fails', async () => {
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    const error = (await listDevices(KEY, { fetch: offline }).catch((e: unknown) => e)) as RegisterError;
    expect(error).toBeInstanceOf(RegisterError);
    expect(error.message).toBe('The backend could not be reached. Try again in a moment.');
  });
});

// mw-mr4xgrw.197: a server that never answers, or a body that stops half way, ends; and the words say no more than the phone knows.
describe('a server that does not answer', () => {
  const NOT_ANSWERING = 'Lampas’s server isn’t answering. Try again in a few minutes.';
  const UNKNOWN = 'Lampas’s server didn’t answer, so we can’t tell whether this phone was licensed. Tap Check again below. If it finds no licence, tap Confirm again.';
  const START = { email: 'a@b.co', phone: '+14155550101', deviceKey: KEY };
  const CODES = { registrationId: 'abc', emailCode: '123456', phoneCode: '654321' };

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    window.localStorage.removeItem(DEVICE_KEY_STORAGE_KEY);
  });

  /** Stalls the first call (never the signed calls' challenge) and answers `body` after it; `sent` settles when the stalled one has gone out. */
  function stallsOnce(stall: Stall, body: object) {
    let gone: () => void = () => undefined;
    const sent = new Promise<void>((resolve) => (gone = resolve));
    let stalled = false;
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/api/challenge')) return new Response(JSON.stringify({ nonce: 'cd'.repeat(32) }), { status: 200 });
      if (!stalled) {
        stalled = true;
        gone();
        return stalledFetch(stall, init?.signal);
      }
      return new Response(JSON.stringify(body), { status: 200 });
    }) as unknown as typeof fetch;
    return { fetcher, sent };
  }

  /** Once the stalled call has gone out: it is still waited for just short of the limit, and is over at it. The signed calls sign before they send, so the clock may not move before then. */
  async function passTheLimit(work: ReturnType<typeof watch>, ms: number, sent: Promise<void>) {
    await sent;
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(ms - 1);
    expect(work.state).toBe('pending');
    await vi.advanceTimersByTimeAsync(1);
    await vi.waitFor(() => expect(work.state).not.toBe('pending'), { timeout });
  }

  it.each(['the network never answers', 'the body never ends'] as const)('startRegistration gives up when %s, and a second try works', async (stall) => {
    const { fetcher, sent } = stallsOnce(stall, { registrationId: 'abc' });
    const first = watch(startRegistration(START, { fetch: fetcher }));
    await passTheLimit(first, chapterWait.giveUpMs, sent);
    expect(first.state).toBe('rejected');
    expect(first.error).toBeInstanceOf(RegisterError);
    expect(first.error).toMatchObject({ message: NOT_ANSWERING, startOver: false });
    await expect(startRegistration(START, { fetch: fetcher })).resolves.toBe('abc');
  });

  it('confirmRegistration gives up without saying it failed, and a second try works', async () => {
    const { fetcher, sent } = stallsOnce('the network never answers', { personId: 'p1', devices: [], issued: true });
    const first = watch(confirmRegistration(CODES, { fetch: fetcher }));
    await passTheLimit(first, chapterWait.giveUpMs, sent);
    expect(first.error).toBeInstanceOf(RegisterError);
    expect(first.error).toMatchObject({ message: UNKNOWN, startOver: false });
    await expect(confirmRegistration(CODES, { fetch: fetcher })).resolves.toMatchObject({ personId: 'p1', issued: true });
  });

  it('confirmRegistration with a 200 whose body never ends is a licence: the backend answers 200 only when it has issued one', async () => {
    const { fetcher, sent } = stallsOnce('the body never ends', {});
    const first = watch(confirmRegistration(CODES, { fetch: fetcher }));
    await passTheLimit(first, chapterWait.giveUpMs, sent);
    expect(first.state).toBe('resolved');
  });

  it('listDevices gives up on a body that never ends, and a second try works', async () => {
    const { fetcher, sent } = stallsOnce('the body never ends', { known: true, personId: 'p1', keys: [KEY] });
    const first = watch(listDevices(KEY, { fetch: fetcher }));
    await passTheLimit(first, door.API_TIMEOUT_MS, sent);
    expect(first.error).toBeInstanceOf(RegisterError);
    expect(first.error).toMatchObject({ message: NOT_ANSWERING });
    await expect(listDevices(KEY, { fetch: fetcher })).resolves.toMatchObject({ personId: 'p1' });
  });

  it('listDevices does not call a phone unregistered when the answer was cut off', async () => {
    vi.useRealTimers();
    const fetcher = vi.fn(async (input: RequestInfo | URL) =>
      String(input).endsWith('/api/challenge') ? new Response(JSON.stringify({ nonce: 'cd'.repeat(32) }), { status: 200 }) : cutResponse(),
    ) as unknown as typeof fetch;
    const error = await listDevices(KEY, { fetch: fetcher }).catch((e: unknown) => e);
    expect(error).toMatchObject({ message: NOT_ANSWERING });
  });

  // mw-mr4xgrw.218: the time limit on a change that was sent ends it the same way a drop does
  it('renameDevice unanswered at the time limit does not say the server cannot be reached', async () => {
    const { fetcher, sent } = stallsOnce('the network never answers', {});
    const first = watch(renameDevice(KEY, 'Kitchen tablet', { fetch: fetcher }));
    await passTheLimit(first, door.API_TIMEOUT_MS, sent);
    expect(first.error).toMatchObject({ message: 'Lampas’s server didn’t answer, so we can’t tell whether the device was renamed. Look at My devices again.' });
  });

  // a 401 is refused before the backend acts, so one whose body never arrives has changed nothing
  it('removeDevice keeps the can’t-reach words when a 401’s reason never arrives', async () => {
    let gone: () => void = () => undefined;
    const sent = new Promise<void>((resolve) => (gone = resolve));
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/api/challenge')) return new Response(JSON.stringify({ nonce: 'cd'.repeat(32) }), { status: 200 });
      gone();
      return stalledFetch('the body never ends', init?.signal, 401);
    }) as unknown as typeof fetch;
    const first = watch(removeDevice('p1', KEY, { fetch: fetcher }));
    await passTheLimit(first, door.API_TIMEOUT_MS, sent);
    expect(first.error).toMatchObject({ message: 'Can’t reach Lampas’s server. Check the connection and try again.' });
  });

  it('removeDevice ends on a 200 whose body never ends: the backend had done it', async () => {
    const { fetcher, sent } = stallsOnce('the body never ends', {});
    const first = watch(removeDevice('p1', KEY, { fetch: fetcher }));
    await passTheLimit(first, door.API_TIMEOUT_MS, sent);
    expect(first.state).toBe('resolved');
  });
});

// mw-mr4xgrw.218: a connection that drops after a change was sent leaves it unknown whether it was done; the words say so.
describe('a connection that drops', () => {
  const CANT_REACH = 'Can’t reach Lampas’s server. Check the connection and try again.';
  const UNKNOWN = 'Lampas’s server didn’t answer, so we can’t tell whether this phone was licensed. Tap Check again below. If it finds no licence, tap Confirm again.';
  const CODES = { registrationId: 'abc', emailCode: '123456', phoneCode: '654321' };
  const CHANGES = [
    ['renameDevice', 'renamed', (options: { fetch: typeof fetch }) => renameDevice(KEY, 'Kitchen tablet', options)],
    ['removeDevice', 'removed', (options: { fetch: typeof fetch }) => removeDevice('p1', KEY, options)],
  ] as const;

  const drops = () =>
    vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
  /** The sign-in code of a signed call is answered or dropped; the call itself always drops. */
  const signedDrops = (challenge: 'answers' | 'drops') =>
    vi.fn(async (input: RequestInfo | URL) => {
      if (challenge === 'answers' && String(input).endsWith('/api/challenge')) return new Response(JSON.stringify({ nonce: 'cd'.repeat(32) }), { status: 200 });
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
  const phoneIsOffline = () => vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
  const failure = (work: Promise<unknown>) => work.then(() => undefined, (e: unknown) => e as RegisterError);

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.removeItem(DEVICE_KEY_STORAGE_KEY);
  });

  it('confirmRegistration says it cannot tell when online, and that it cannot reach the server when the phone was offline', async () => {
    expect(await failure(confirmRegistration(CODES, { fetch: drops() }))).toMatchObject({ message: UNKNOWN, status: 0, startOver: false });
    phoneIsOffline();
    expect(await failure(confirmRegistration(CODES, { fetch: drops() }))).toMatchObject({ message: CANT_REACH });
  });

  it('startRegistration keeps its words for the drop that makes Confirm say it cannot tell', async () => {
    expect(await failure(startRegistration({ email: 'a@b.co', phone: '+1', deviceKey: KEY }, { fetch: drops() }))).toMatchObject({ message: CANT_REACH });
    expect(await failure(confirmRegistration(CODES, { fetch: drops() }))).toMatchObject({ message: UNKNOWN });
  });

  it.each(CHANGES)('%s dropped after it was sent says it cannot tell whether the device was %s; before that it keeps its words', async (_name, done, change) => {
    const error = await failure(change({ fetch: signedDrops('answers') }));
    expect(error).toMatchObject({ message: `Lampas’s server didn’t answer, so we can’t tell whether the device was ${done}. Look at My devices again.`, status: 0 });
    // the sign-in code never came, so the change was never sent
    expect(await failure(change({ fetch: signedDrops('drops') }))).toMatchObject({ message: 'The backend could not be reached. Try again in a moment.' });
    phoneIsOffline();
    expect(await failure(change({ fetch: signedDrops('drops') }))).toMatchObject({ message: CANT_REACH });
  });
});

// mw-cvwm1u.19: a licence covers up to five devices.
describe('the Help page on the licence', () => {
  it('says a licence covers up to five devices', () => {
    const licence = helpPageById('licence')?.body.join(' ');
    expect(licence).toContain('A licence covers up to five devices');
    expect(licence).not.toContain('up to three devices');
  });
});
