// tests/unit/signed-body-limit.test.ts — the body of a signed call has an end too (mw-mr4xgrw.145): the door's own limit stops at the headers, so each body is read under door.withTimeout.
// A body that never ends here: /me and /messages make the pull and the send reject with the door's ApiTimeoutError, and a refusal ends in its fallback words.
import { PrivateKey, Utils } from '@bsv/sdk';
import { door } from 'bsv-kit/bsv';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POSTERN_DOOR } from '../../src/config';
import { db } from '../../src/data/db';
import { setCurrentLicence } from '../../src/services/licenceNow';
import { meOf, sendTimedGrist, timedDoor } from '../../src/services/mill';
import { pullStatuses } from '../../src/services/requestStatus';
import { makeFakePostern, MILL_KEY_HEX, type FakePostern } from '../support/fake-postern';
import { stalledFetch, watch } from '../support/stalled-fetch';
import { ASYNC_WAIT_MS } from '../support/timeouts';

const key = Uint8Array.from(Utils.toArray('00'.repeat(31) + '0d', 'hex'));
const mill = PrivateKey.fromHex(MILL_KEY_HEX).toPublicKey().toString();
let postern: FakePostern;
/** the call whose body never ends ('GET /me'), its status, and how often it has been made */
let stall: { call: string; status: number; made: number };

beforeEach(async () => {
  setCurrentLicence('licensed');
  postern = makeFakePostern();
  stall = { call: '', status: 200, made: 0 };
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    const call = `${init?.method ?? 'GET'} ${new URL(String(input), 'https://app.test').pathname.replace(/^.*\/api/, '')}`;
    if (call !== stall.call) return postern.fetch(input, init);
    stall.made++;
    return stalledFetch('the body never ends', null, stall.status);
  });
  await db.open();
  await Promise.all([db.settings.clear(), db.requests.clear()]);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
afterAll(() => db.close());

/** Waits (real time) until the stalled call has been made and its body is being read, then lets the door's limit pass. */
async function pastTheLimit(): Promise<void> {
  await vi.waitFor(() => expect(stall.made).toBeGreaterThan(0), { timeout: ASYNC_WAIT_MS });
  await new Promise((r) => setImmediate(r));
  await vi.advanceTimersByTimeAsync(door.API_TIMEOUT_MS);
  await new Promise((r) => setImmediate(r));
}

const signedDoor = () => timedDoor(new door.Door({ baseUrl: POSTERN_DOOR, key }));

describe.each(['GET /me', 'GET /messages'])('a %s body that never ends', (call) => {
  it('ends the pull of the requests with the door’s timeout', async () => {
    stall.call = call;
    const pull = watch(pullStatuses({ key }));
    await pastTheLimit();
    expect(pull.state).toBe('rejected');
    expect(pull.error).toBeInstanceOf(door.ApiTimeoutError);
  });
});

describe('the other signed bodies', () => {
  it('meOf rejects with the door’s timeout on a /me body that never ends', async () => {
    stall.call = 'GET /me';
    const me = watch(meOf(signedDoor(), new AbortController().signal));
    await pastTheLimit();
    expect(me.state).toBe('rejected');
    expect(me.error).toBeInstanceOf(door.ApiTimeoutError);
  });

  it.each([
    [500, door.BackendUnreachableError],
    [400, door.RefusedError],
  ])('a %i refusal whose body never ends gives the fallback words', async (status, kind) => {
    stall = { call: 'POST /messages', status, made: 0 };
    const send = watch(sendTimedGrist({ door: signedDoor(), key, mill, app: 'lampas', kind: 'bible-talk', v: '1', input: { question: 'Hi' }, files: [] }));
    await pastTheLimit();
    expect(send.state).toBe('rejected');
    expect(send.error).toBeInstanceOf(kind);
    expect((send.error as Error).message).toBe('The backend refused the grist.');
  });
});
