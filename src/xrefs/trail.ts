// src/xrefs/trail.ts — the way back to a verse left for a cross-reference (mw-fnvjof.17.431; docs/design/cross-references.md 'Go there, and the way back'): 'Open ›' on a passage's card in the list
// (src/xrefs/XrefSheet.tsx) leaves the verse with its list open on a group; Back to that entry opens the list again there (src/ui/sheetBack.ts leaveSheetToReturn), and the chip '‹ Ezra 3:11'
// (src/kit/peek/react.tsx TrailChip) is that same step on the screen. What a place is, and the list's reopening, are Lampas's; the trail itself is the kit's createTrail (src/kit/peek/trail.ts),
// counted in the running numbers of the history entries (src/nav/route.ts entryNumber). It is this page's memory: a reload forgets it, and Back still works.
import { useEffect, useSyncExternalStore } from 'react';
import { createTrail } from '../kit/peek/trail';
import { entryNumber, startEntryNumbers, watchAddress } from '../nav/route';

/** A verse left with its list open: the chapter, the verse, the group open and each group's letter as the text drew them, the list's scroll, and the verse as the list's heading names it. */
export interface XrefPlace {
  book: string;
  chapter: number;
  verse: number;
  group: number;
  names: readonly string[];
  /** the scrollTop of the list inside the sheet */
  listTop: number;
  /** 'Ezra 3:11' */
  label: string;
}

/** The verses left, at the numbers of the entries they were left from. */
export const xrefTrail = createTrail<XrefPlace>();

/** How long a Reader that has come back may take to draw the list again (it loads its chapter and the book's references afresh, slowly on a loaded phone) before the list's entry is let go: the entry is only taken while he is still on it, so a long wait does no harm. */
export const XREF_RETURN_MS = 10_000;

let returning: { place: XrefPlace; at: number } | null = null;
const returnWatchers = new Set<(place: XrefPlace) => void>();

/** Back has reached the entry of a list left for a passage: the Reader of its chapter opens it again (one already open is told; one that opens finds it, for a moment). */
export function reopenXrefs(place: XrefPlace): void {
  returning = { place, at: Date.now() };
  returnWatchers.forEach((watch) => watch(place));
}

/** The list waiting to open again on this chapter, if one is. */
export function pendingXrefReturn(book: string, chapter: number): XrefPlace | undefined {
  return returning && returning.place.book === book && returning.place.chapter === chapter && Date.now() - returning.at < XREF_RETURN_MS ? returning.place : undefined;
}

/** Marks a return as met. */
export function takeXrefReturn(place: XrefPlace): void {
  if (returning?.place === place) returning = null;
}

/** Tells `watch` of each list to open again; the function returned stops it. */
export function watchXrefReturn(watch: (place: XrefPlace) => void): () => void {
  returnWatchers.add(watch);
  return () => void returnWatchers.delete(watch);
}

/** Keeps `place`, left from the entry he is on now (the card's, over the list): Back from where he goes reaches it. False when the entry has no number (nothing is counted). */
export function leaveXrefPlace(place: XrefPlace): boolean {
  const at = entryNumber();
  if (at === null) return false;
  xrefTrail.leave(place, at);
  return true;
}

/** The number of the entry he is on, while the Reader is mounted: it numbers the entries (src/nav/route.ts startEntryNumbers), and each move lets go of the places no longer behind him. */
export function useTrailNow(): number | null {
  useEffect(() => startEntryNumbers(), []);
  const now = useSyncExternalStore(watchAddress, entryNumber);
  useEffect(() => {
    if (now !== null) xrefTrail.arrive(now);
  }, [now]);
  return now;
}

/** Forgets every place and any list waiting to open (tests: a page's life). */
export function forgetXrefTrail(): void {
  xrefTrail.arrive(-Infinity);
  returning = null;
}
