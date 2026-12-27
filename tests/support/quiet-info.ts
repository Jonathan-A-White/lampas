// tests/support/quiet-info.ts — console.info, quiet, without losing what a failed case needs (mw-rl10piw.83): the app's 'Hands-free:' lines say how far the
// wake's start got, so they are kept, and printed only when the case fails. Proof: tests/unit/quiet-info.test.ts.
import { onTestFailed, vi } from 'vitest';

/** The lines logged since the case began, each as the arguments it was logged with. */
let kept: unknown[][] = [];

const keep = (...args: unknown[]): void => void kept.push(args);

/**
 * Called in a `beforeEach`: console.info prints nothing, and the case's lines are printed if it fails. Returns a spy on it, for a test that reads the calls.
 * console.info stays quiet when the spy is restored, to the end of the test file (each file has its own), since the wake logs that it stopped a tick after the
 * teardown.
 */
export function quietInfo() {
  kept = [];
  console.info = keep;
  // failure hooks run after the afterEach, which may have restored the spy and emptied its calls: the lines are kept here, not read from it
  onTestFailed(() => {
    for (const args of kept) console.log(...args);
  });
  return vi.spyOn(console, 'info');
}
