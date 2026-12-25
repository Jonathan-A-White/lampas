// tests/support/hold-timers.ts — what a copy says ("Copied ..." on a status, a chip or a toast) goes by itself after COPIED_MS, or ROW_MS for a verse number's
// row, on the real clock, and a loaded host takes longer than that between two steps (mw-06ggew.70, mw-06ggew.84). The app's other short messages (the toasts of
// src/reader/ReaderHeader.tsx, the chips of src/TutorLinks.tsx, src/talk/CopyTalk.tsx) last the same COPIED_MS, so they are held with it. A timer of either delay
// is never started; every other delay keeps the real timer. It holds by the delay alone, so a scenario that needs another 2.5 or 3 s timer to fire
// (src/reader/lastPlace.ts, src/ui/sheetBack.ts) does not call it. A plain stub, not a spy: the hold helper (tests/support/long-press.ts) spies on setTimeout and
// restores to this. Call it after vi.unstubAllGlobals(), which drops it.
import { vi } from 'vitest';
import { COPIED_MS, ROW_MS } from '../../src/copy/useCopyHold';

export function holdCopiedTimers(): void {
  const realSet = globalThis.setTimeout; // clock: only a timer set for COPIED_MS or ROW_MS is held back
  vi.stubGlobal('setTimeout', ((fn: TimerHandler, ms?: number, ...args: unknown[]) => // clock: the held copy timers' step
    ms === COPIED_MS || ms === ROW_MS ? 0 : realSet(fn, ms, ...args)) as unknown as typeof setTimeout); // clock: the type of the stub
}
