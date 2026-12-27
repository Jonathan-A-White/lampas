// tests/unit/quiet-info.test.ts — tests/support/quiet-info.ts (mw-rl10piw.83): a case that fails prints the app's console.info lines, which say how far it got;
// a case that passes prints nothing. `it.fails` is a case that fails: vitest runs its failure hooks before it turns the result over.
import { format } from 'node:util';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { quietInfo } from '../support/quiet-info';

const printed: string[] = [];
/** What reached the console.info that was there before quietInfo: the terminal's. */
const shown: unknown[][] = [];
const real = { log: console.log, info: console.info };
let info: ReturnType<typeof quietInfo>;

beforeAll(() => {
  // assigned, not spied: they must still be here after the afterEach below, as the failure hooks run after it
  console.log = (...args: unknown[]) => void printed.push(format(...args));
  console.info = (...args: unknown[]) => void shown.push(args);
});
afterAll(() => {
  Object.assign(console, real);
});

describe('quietInfo', () => {
  beforeEach(() => {
    printed.length = 0;
    info = quietInfo();
  });
  // what the Hands-free tests do: the spy is gone, and its calls with it, before the failure hooks run
  afterEach(() => vi.restoreAllMocks());

  it.fails('a case that fails', () => {
    console.info('Hands-free: the wake is starting');
    console.info('Hands-free: listening on "%s"', 'Phone microphone');
    expect('listening').toBe('not listening');
  });

  // reads what the case above left, so it does not clear it first
  describe('after it', () => {
    let left: string[] = [];
    beforeAll(() => {
      left = [...printed];
    });

    it('its lines were printed, in their order, formatted as console.info would', () => {
      const lines = left.join('\n');
      expect(lines).toContain('Hands-free: the wake is starting\n');
      expect(lines).toContain('Hands-free: listening on "Phone microphone"');
    });
  });

  it('a case that passes: the lines are kept from the console, and a test can read them from the spy', () => {
    console.info('Hands-free: heard');
    expect(info.mock.calls).toEqual([['Hands-free: heard']]);
  });

  describe('after that one', () => {
    let left: string[] = [];
    beforeAll(() => {
      left = [...printed];
    });

    it('nothing was printed', () => expect(left).toEqual([]));
  });

  // the wake logs that it stopped a tick after the teardown, which by then has restored the spy
  it('a line logged after the spy is restored is quiet too', () => {
    vi.restoreAllMocks();
    console.info('Hands-free: stopped listening');
    expect(shown).toEqual([]);
  });
});
