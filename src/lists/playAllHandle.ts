// src/lists/playAllHandle.ts — the way a reference sheet finds the Play all that is going (mw-zbgo4ep.73): the bar (PlayAllBar.tsx) registers a handle while it is mounted, and a sheet of one of
// that list's references (src/markdown/ReferenceCard.tsx) asks it to move Play all to that reference instead of starting a second reading. Plain functions, apart from the bar so that the file
// holds no component (react-refresh).
import { getPassagePlayer } from '../speech/passagePlayer';

export interface PlayAllHandle {
  /** Play all is going (playing or paused) on the references this screen started */
  going(): boolean;
  /** where the reference headed `heading` stands in the whole list, or -1 */
  indexOf(heading: string): number;
  /** moves Play all to reference `index` of the list, at `verse` of it (the reading's plan number, as the kept place has it) or its start */
  move(index: number, verse?: number): void;
}

let handle: PlayAllHandle | null = null;

/** Registers the Play all this screen draws; returns the way to take it away. Only one list is on screen at a time: a later one takes the place of an earlier. */
export function registerPlayAll(next: PlayAllHandle): () => void {
  handle = next;
  return () => {
    if (handle === next) handle = null;
  };
}

/** Where the reference headed `heading` stands in the Play all that is going, or -1 when none is going or the reference is not in its list. */
export function playAllIndexOf(heading: string): number {
  if (!handle || getPassagePlayer().state === 'idle' || !handle.going()) return -1;
  return handle.indexOf(heading);
}

/** Moves the Play all that is going to the reference headed `heading` (at `verse` of it, or its start); false, and nothing moved, when none is going or the reference is not in its list. */
export function movePlayAllTo(heading: string, verse?: number): boolean {
  const index = playAllIndexOf(heading);
  if (!handle || index < 0) return false;
  handle.move(index, verse);
  return true;
}
