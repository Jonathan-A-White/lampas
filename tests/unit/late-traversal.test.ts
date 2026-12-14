// tests/unit/late-traversal.test.ts — the late history traversal of a step file lands before the app's own fallback does (mw-fnvjof.17.325).
// afterSheetEntryGone (src/ui/sheetBack.ts) runs its `then` on the popstate of the sheet's traversal or, at the latest, 400 ms after it was asked. A fake that lands the traversal
// a fixed 150 ms after history.go was CALLED loses that race when a loaded host calls go late (the commit that closes the sheet is slow): the screen the fallback opened is then popped
// back to the Reader by the late traversal, and a step looking for Settings finds the Reader (reading-plan.steps.tsx failed 1 run in 20 under load).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { afterSheetEntryGone } from '../../src/ui/sheetBack';
import { landTraversalsLate } from '../support/late-traversal';
import { untilTurns } from '../support/turns';

/** Holds the thread for `ms`, as a starved host does between the go and its landing. */
function busy(ms: number): void {
  const until = performance.now() + ms;
  while (performance.now() < until) { /* a starved host */ }
}

describe('the late traversal of a step file', () => {
  let restore: (() => void) | undefined;
  afterEach(() => {
    restore?.();
    vi.useRealTimers();
  });

  it('lands before the app gives up waiting for it, though the go was asked late', async () => {
    // The app's 400 ms fallback runs on a fake clock that moves only when the test moves it: a host starved between the ask and the landing cannot let it run first
    // (a real 400 ms timer against a real busy-wait failed 1 run in 20 under load, mw-dlec0x0). The turns the traversal lands in are the real task queue's.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    restore = landTraversalsLate();
    window.history.pushState({ sheet: 1 }, '', window.location.href);
    let by: 'popstate' | 'fallback' | null = null;
    window.addEventListener('popstate', () => (by ??= 'popstate'), { once: true });
    afterSheetEntryGone(() => (by ??= 'fallback'));
    vi.advanceTimersByTime(300); // the sheet's close commit is slow: go is asked 300 ms after the fallback timer started
    window.history.go(-1);
    busy(150); // and the host is starved between the ask and the landing: it must not matter
    // jsdom lands a traversal from its own window.setTimeout(0), which is the fake clock too: the clock moves 1 ms a turn until the popstate, a few ms in all against the 100 ms the fallback has left
    let landed = false;
    window.addEventListener('popstate', () => (landed = true), { once: true });
    await untilTurns(() => {
      vi.advanceTimersByTime(1); // a 0 ms timer of the fake clock is due 1 ms on: the traversal's own task, and the one it queues for the popstate
      return landed;
    });
    // the traversal of the app's `then` listener ran too; wait for whichever the app took
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(by).toBe('popstate');
  });
});
