// src/maps/openMaps.ts — the one way to open the Maps sheet (mw-zbjgn3r.2): openMaps(ref) from a door, and from the tutor (a later story). The sheet itself is drawn by <MapsHost />
// (src/maps/MapsSheet.tsx, mounted once in App), which reads the place held here; closing takes it away again.
import { useSyncExternalStore } from 'react';
import type { MapRef } from './types';

let current: MapRef | null = null;
/** The map to open over the sheet, by card id (the tutor's map link, mw-zbjgn3r.4); null for the sheet alone. */
let card: string | null = null;
/** What the sheet's title does when it is a button: the split chooser's 'A map' row hands the way back to the chooser (mw-fnvjof.17.521); null from every other door, and the title is plain. */
let toChooser: (() => void) | null = null;
const listeners = new Set<() => void>();
const tell = (): void => listeners.forEach((l) => l());

/** Opens the Maps sheet for a place (a verse, a passage or a chapter); with `backToChooser` (the split chooser's 'A map' row) the sheet's title is a button that closes it and calls that, to open the chooser again; with `cardId`, the map of that card is opened over it (once the place's maps are read), and a card the place lacks leaves the sheet alone, and so does a card that opens elsewhere (`open`, a link-only source's row: MapView is never opened for it, the tutor's chip for it is a link, src/TutorLinks.tsx, and the sheet draws it as its own link row). */
export function openMaps(ref: MapRef, cardId?: string, backToChooser?: () => void): void {
  current = ref;
  card = cardId ?? null;
  toChooser = backToChooser ?? null;
  tell();
}

export function closeMaps(): void {
  if (current === null) return;
  current = null;
  card = null;
  toChooser = null;
  tell();
}

/** The place whose sheet is open, or null. */
export function useOpenMaps(): MapRef | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => current,
  );
}

/** The way back to the split chooser when the sheet was opened from its 'A map' row, else null. */
export function useOpenMapsToChooser(): (() => void) | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => toChooser,
  );
}

/** The id of the card openMaps was asked to open, or null. */
export function useOpenMapCard(): string | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => card,
  );
}
