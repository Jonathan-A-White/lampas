// src/history/arrows.ts — where the arrows of the Reader's foot row go now (mw-fi2wq9i.4): the recorder (src/history/recorder.ts), which holds the journey, writes it here and answers a step or a hold
// (all the way, mw-fi2wq9i.6); the screen
// reads it (src/history/useJourney.ts). With no recorder running there is nowhere to go.
import type { HistoryPlace } from '../data/db';

/** One arrow's place: the stop it goes to and where he left it (the verse is named when he left from one). */
export interface ArrowPlace {
  stop: string;
  place: HistoryPlace;
  /** the number of the history entry a step of Back lands on (src/nav/route.ts entryNumber), when that stop is still behind him in the browser */
  entry?: number;
}

export interface Arrows {
  back?: ArrowPlace;
  forward?: ArrowPlace;
}

export type Way = keyof Arrows;

const NOWHERE: Arrows = {};
let now: Arrows = NOWHERE;
let answer: ((way: Way) => void) | undefined;
let answerHold: ((way: Way) => void) | undefined;
const watchers = new Set<() => void>();

export const arrowsNow = (): Arrows => now;

export function watchArrows(watcher: () => void): () => void {
  watchers.add(watcher);
  return () => void watchers.delete(watcher);
}

/** The recorder says where the arrows go, and takes the step when one is tapped (`hold`: all the way, when one is held). The same places again tell nobody. */
export function setArrows(next: Arrows, step: (way: Way) => void, hold?: (way: Way) => void): void {
  answer = step;
  answerHold = hold;
  if (JSON.stringify(next) === JSON.stringify(now)) return;
  now = next;
  watchers.forEach((w) => w());
}

/** The recorder whose step this is has stopped. */
export function clearArrows(step: (way: Way) => void): void {
  if (answer !== step) return;
  setArrows(NOWHERE, step);
  answer = undefined;
  answerHold = undefined;
}

/** He tapped an arrow. */
export const stepAlong = (way: Way): void => answer?.(way);
/** He held an arrow. */
export const holdAlong = (way: Way): void => answerHold?.(way);
