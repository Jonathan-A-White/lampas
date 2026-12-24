// src/reader/split/splitSettings.ts — the split's two settings read and saved (src/settings/definitions/split.ts): whether the dock is open, and the share of the box it takes.
import { useSyncExternalStore } from 'react';
import { getSetting, setSetting, useSetting } from '../../settings/store';
import { readerSplitSetting, splitHistorySetting, splitLinkSetting, splitMapSetting, splitSizeSetting, splitTextSetting, splitTimelineSetting } from '../../settings/definitions/split';
import { decodeSplitMap } from '../../maps/splitMap';
import { fractionOf } from './splitSize';
import { splitTextOf, type SplitTextKey } from './splitTexts';

/** Whether the dock is open, following every change; false until the setting has been read. */
export const useSplitOpen = (): boolean => useSetting(readerSplitSetting) === 'on';

/** The kept share of the box, following every change; undefined until it has been read. */
export const useSplitFraction = (): number | undefined => useSetting(splitSizeSetting);

export const openSplit = (): Promise<void> => setSetting(readerSplitSetting, 'on');
export const closeSplit = (): Promise<void> => {
  joinDock();
  return setSetting(readerSplitSetting, 'off');
};
/** Keeps the dock's size (px) in a box of `box` px as the share of it. */
export const keepSplitSize = (size: number, box: number): Promise<void> => setSetting(splitSizeSetting, fractionOf(size, box));

/** The map the dock holds, as src/maps/splitMap.ts writes it ('' for none); undefined until the setting has been read. */
export const useSplitMap = (): string | undefined => useSetting(splitMapSetting);
/** Opens the dock with a map in it (the map is kept first, and any text the dock held is let go, so the dock never draws a moment with the old one). */
export const openSplitWithMap = async (map: string): Promise<void> => {
  // a map docked from the chapter a parted dock holds (the sheet 'Beside Genesis 14' while the passage has moved on) stays in that chapter; any other map follows the passage
  const at = decodeSplitMap(map);
  if (held && at && held.book === at.book && held.chapter === at.chapter) {
    held = { book: held.book, chapter: held.chapter, verse: null, map: true };
    heldChanged();
  } else joinDock();
  await setSetting(splitMapSetting, map);
  await setSetting(splitTextSetting, '');
  await letTimelineGo();
  await letHistoryGo();
  await openSplit();
};

/** The text the dock holds, following every change; null while it holds none or the setting has not been read yet. */
export const useSplitText = (): SplitTextKey | null => splitTextOf(useSetting(splitTextSetting) ?? '');
/** Opens the dock with a text beside the passage (kept first, as the map is), or swaps the text of a dock already open. */
export const openSplitWithText = async (key: SplitTextKey): Promise<void> => {
  if (held?.map) joinDock();
  await setSetting(splitTextSetting, key);
  await letTimelineGo();
  await letHistoryGo();
  await openSplit();
};

/** Whether the dock holds the timeline (mw-fnvjof.17.317.2), following every change; false until the setting has been read. While it does, the dock shows the strip, whatever text or map it held before. */
export const useSplitTimeline = (): boolean => useSetting(splitTimelineSetting) === 'on';
/** Opens the dock with the timeline in it, or puts the timeline in a dock already open. The text or map it held is kept under it, and is let go when another is chosen. */
export const openSplitWithTimeline = async (): Promise<void> => {
  joinDock();
  await setSetting(splitTimelineSetting, 'on');
  await letHistoryGo();
  await openSplit();
};
/** A text or a map takes the timeline's place: written after the new one is kept, so the dock never draws a moment with a third thing; nothing is written while the dock holds no timeline. */
async function letTimelineGo(): Promise<void> {
  if ((await getSetting(splitTimelineSetting)) === 'on') await setSetting(splitTimelineSetting, 'off');
}

/** Which face of History the dock holds (mw-fi2wq9i.10), following every change; null while it holds none or the setting has not been read yet. While it holds one, the dock shows it, whatever timeline, text or map is kept under it. */
export const useSplitHistory = (): 'thread' | 'shelf' | null => {
  const kept = useSetting(splitHistorySetting);
  return kept === 'thread' || kept === 'shelf' ? kept : null;
};
/** Opens the dock with History in it, at the face it already shows, else the thread. */
export const openSplitWithHistory = async (): Promise<void> => {
  joinDock();
  if ((await getSetting(splitHistorySetting)) === 'off') await setSetting(splitHistorySetting, 'thread');
  await openSplit();
};
/** The thread or the Shelf, in the dock that holds History. */
export const keepSplitHistory = (face: 'thread' | 'shelf'): Promise<void> => setSetting(splitHistorySetting, face);
/** A timeline, a text or a map takes History's place, written after the new one is kept, as the timeline's going is. */
async function letHistoryGo(): Promise<void> {
  if ((await getSetting(splitHistorySetting)) !== 'off') await setSetting(splitHistorySetting, 'off');
}

/** What the dock's door on the chapter line brings back (mw-fnvjof.17.414): History, the timeline, a text, a map, or the sheet 'Beside <chapter>' when the dock has never held anything. */
export type DockDoorOpens = { opens: 'history' } | { opens: 'timeline' } | { opens: 'text'; key: SplitTextKey } | { opens: 'map'; map: string } | { opens: 'sheet' };

/** The split's kept settings as the store gives them: a value not read yet, or never kept, is undefined. */
export interface DockKept {
  splitHistory?: string | undefined;
  splitTimeline: string | undefined;
  splitText: string | undefined;
  splitMap: string | undefined;
}

/** Which of the four the door opens, from what the split keeps: History while `splitHistory` is not off, else the timeline while `splitTimeline` is on, else the text, else the map, else the sheet. A text or a map it cannot read counts as none. Pure. */
export function dockDoorOpens(kept: DockKept): DockDoorOpens {
  if (kept.splitHistory === 'thread' || kept.splitHistory === 'shelf') return { opens: 'history' };
  if (kept.splitTimeline === 'on') return { opens: 'timeline' };
  const key = splitTextOf(kept.splitText ?? '');
  if (key !== null) return { opens: 'text', key };
  if (kept.splitMap && decodeSplitMap(kept.splitMap) !== null) return { opens: 'map', map: kept.splitMap };
  return { opens: 'sheet' };
}

/** What the door opens now, following every change. */
export function useDockDoorOpens(): DockDoorOpens {
  const splitTimeline = useSetting(splitTimelineSetting);
  const splitText = useSetting(splitTextSetting);
  const splitMap = useSetting(splitMapSetting);
  const splitHistory = useSetting(splitHistorySetting);
  return dockDoorOpens({ splitHistory, splitTimeline, splitText, splitMap });
}

/** Whether the Link is on, following every change; true until the setting has been read (it is on by default). */
export const useSplitLink = (): boolean => useSetting(splitLinkSetting) !== 'off';
/** Keeps the Link: pressing it on brings the dock back to the passage's place (the hold below is let go), as the passage leads at that moment. */
export const keepSplitLink = (on: boolean): Promise<void> => {
  if (on) joinDock();
  return setSetting(splitLinkSetting, on ? 'on' : 'off');
};

/**
 * Where the dock's text stands while the Link is off and the passage has moved on (mw-fnvjof.17.377, docs/design/reader-split.md 'The Link'): unlinked, the two panes are independent, so the dock stays in the book
 * and chapter it was in. The Reader is made again with each chapter, so the place is held here, in the page's memory and not in a setting: a reload opens the dock on the passage's place, with the Link still off.
 * `verse` is the dock's top verse (Lampas's number) as it was last seen, which the dock is brought back to when the Reader is made again.
 */
export interface DockHold {
  book: string;
  chapter: number;
  verse: number | null;
  /** the dock holds a map, kept in this chapter (a map has no Link: it goes with the passage again when a text, the timeline or nothing is docked) */
  map?: true;
}
let held: DockHold | null = null;
const heldListeners = new Set<() => void>();
const heldChanged = (): void => heldListeners.forEach((listener) => listener());
const heldSubscribe = (listener: () => void): (() => void) => {
  heldListeners.add(listener);
  return () => void heldListeners.delete(listener);
};
/** The place the dock was parted at, following every change; null while the dock goes with the passage. */
export const useDockHold = (): DockHold | null => useSyncExternalStore(heldSubscribe, () => held, () => null);
/** The dock stays where it is: pressed as the Link goes off, with the passage's own place (which is the dock's, until now) and the dock's top verse. */
export const partDock = (place: DockHold): void => {
  held = { ...place };
  heldChanged();
};
/** The dock goes with the passage again (the Link pressed on, the dock closed or given to a map or the timeline). */
export function joinDock(): void {
  if (held === null) return;
  held = null;
  heldChanged();
}
/** The dock's top verse as it is now, kept for the Reader that is made next; nothing is drawn from it, so nobody is told. */
export const noteDockVerse = (verse: number | null): void => {
  if (held) held.verse = verse;
};

/** The verse the dock is opened beside (Split on a map is pressed over that verse's Verse view): the passage keeps it in view as it shrinks. Asked for just before the dock opens; the Reader takes it once, and one nobody took in 5 s is let go. */
let besideVerse: { n: number; at: number } | null = null;
const BESIDE_MS = 5000;
export const keepVerseBeside = (n: number): void => {
  besideVerse = { n, at: Date.now() };
};
export function takeVerseBeside(): number | null {
  const asked = besideVerse;
  besideVerse = null;
  return asked && Date.now() - asked.at < BESIDE_MS ? asked.n : null;
}
