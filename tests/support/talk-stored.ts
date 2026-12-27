// tests/support/talk-stored.ts — a step file's open() waits here before it clears the database (mw-fi2wq9i.67). A scenario can end once the mill has the grist,
// while src/useTalk.ts is still on its way to addTurn: that turn, stored late, would land in the next scenario's database. Call it after cleanup() (the unmount
// gives up a talk still waiting for its answer) and before window.localStorage.clear(), which drops the lines that say which talks were under way.
import { vi } from 'vitest';
import { isRunning, pendingAll } from '../../src/pending/pendingAsks';
import { sheetDepth } from './sheet-history';
import { ASYNC_WAIT_MS } from './timeouts';

const timeout = ASYNC_WAIT_MS;

/** Resolves once every talk under way has been stored or given up, and every closed sheet's history entry is gone. */
export async function talksStored(): Promise<void> {
  const keys = Object.keys(pendingAll());
  const stored = (): void => {
    const running = keys.filter(isRunning);
    if (running.length > 0) throw new Error(`still on its way to being stored: ${running.join(', ')}`);
    // the await lets a sheet closed by cleanup() ask for its step Back before the caller sets the next address: that step must land first, or it lands on top of the address
    if (sheetDepth() > 0) throw new Error('a closed sheet has not stepped history back yet');
  };
  await vi.waitFor(stored, { timeout, interval: 10 });
}
