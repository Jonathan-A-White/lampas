// tests/support/held-clock.ts — "within N seconds" counted on the APP's time, not the host's (mw-rl10piw.81). A claim that compared Date.now() differences measured the
// host too: on a loaded desktop 'the wake is running within 3 s' took 7.7 s and refused another story's landing. Here the app's timers, Date and performance.now (the fake microphone's time too) are fake, so its time
// moves only as the test moves it: a slow host adds nothing to it, and an app that itself waits longer than the limit (a timer of 5 s) still fails.
import { act } from '@testing-library/react';
import { vi } from 'vitest';
import { ASYNC_WAIT_MS } from './timeouts';

/** How far the app's clock moves at a time. */
const STEP_MS = 50;
/** How many turns of the event loop the host is given to finish what it is doing (promises, fake-indexeddb, React) before the app's clock moves on. */
const TURNS = 20;

/** Holds the app's clock from here on: nothing it sets a timer for happens until the test moves the time. Call it before what sets those timers; the test calls
 * vi.useRealTimers() when it has done. Under it use vi.waitFor (which moves the held clock as it polls), not Testing Library's waitFor. */
export function holdTheClock(): void {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'] }); // clock: the held clock a limit is counted on
}

/** One turn of the host's event loop (setImmediate is not faked), with React's updates flushed; the app's clock does not move. */
const hostTurn = (): Promise<void> => act(() => new Promise<void>((done) => setImmediate(done)));

/**
 * Moves the held clock on until `done()` is true, by no more than `ms` in all, and returns whether it became true. What needs no timer (a read of the database, a
 * fetch stub, React drawing) is waited for on the host's time, as long as the suite waits for anything: once the `ms` are spent the clock stands still, so what a
 * later timer would do never happens.
 */
export async function withinOnTheHeldClock(ms: number, done: () => boolean): Promise<boolean> {
  if (!vi.isFakeTimers()) throw new Error('withinOnTheHeldClock needs holdTheClock() first');
  let moved = 0;
  while (moved < ms) {
    for (let turn = 0; turn < TURNS && !done(); turn++) await hostTurn();
    if (done()) return true;
    const step = Math.min(STEP_MS, ms - moved);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(step);
    });
    moved += step;
  }
  const giveUpAt = process.hrtime.bigint() + BigInt(ASYNC_WAIT_MS) * 1_000_000n; // the host's own clock, not faked: how long the suite waits
  while (!done() && process.hrtime.bigint() < giveUpAt) await hostTurn();
  return done();
}
