// src/history/means.ts — how a way into the Reader says how he got there (mw-fi2wq9i.3). An opener (src/nav/route.ts, src/nav/readerRequest.ts) says it around its move and History's recorder
// (src/history/recorder.ts) reads it as it hears that move; a move that changes no address (bringVerse on the chapter he is on) is told to it here.
import type { HistoryPlace } from '../data/db';
import type { Means } from './journey';

export interface Said {
  /** he jumped, and this is how: a new stop, even to the chapter beside */
  means?: Means;
  /** the voice running on: not a jump, another visit of the stop he is on, wherever it goes */
  running?: boolean;
  /** the verse he left from, when the opener knows it better than the address does (a cross-reference's) */
  from?: HistoryPlace;
  /** the verse he went to, when the address does not name it */
  verse?: number;
}

let now: Said | undefined;

/** Runs `move` with `said` as what is being said about it; a move made inside it says only its own. */
export function saying(said: Said | undefined, move: () => void): void {
  const before = now;
  now = said;
  try {
    move();
  } finally {
    now = before;
  }
}

/** What is being said about the move being made now. */
export const saidNow = (): Said | undefined => now;

type InPlace = (place: HistoryPlace, said: Said) => void;
const inPlace = new Set<InPlace>();

/** Calls `listener` on each jump that changes no address; the function returned stops it. */
export function watchJumpsInPlace(listener: InPlace): () => void {
  inPlace.add(listener);
  return () => void inPlace.delete(listener);
}

/** He jumped to `place` on the chapter on screen. */
export function jumpedInPlace(place: HistoryPlace, said: Said): void {
  inPlace.forEach((listener) => listener(place, said));
}
