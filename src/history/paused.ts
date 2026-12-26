// src/history/paused.ts — whether History is paused (mw-fi2wq9i.12): the recorder keeps nothing while it is, and History says so with a way to go on. Kept in the phone's local storage, so it is read
// at once as the app opens, lasts until he goes on, and reaches another tab by its storage event.
import { useSyncExternalStore } from 'react';

const KEY = 'lampas.historyPaused';
const watchers = new Set<() => void>();

export function historyPaused(): boolean {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/** Whether it is paused, to a screen, which is drawn again when that changes. */
export const useHistoryPaused = (): boolean => useSyncExternalStore(watchPaused, historyPaused);

export function setHistoryPaused(paused: boolean): void {
  try {
    if (paused) window.localStorage.setItem(KEY, '1');
    else window.localStorage.removeItem(KEY);
  } catch {
    /* a phone that refuses storage keeps History going */
  }
  watchers.forEach((w) => w());
}

export function watchPaused(watcher: () => void): () => void {
  watchers.add(watcher);
  const elsewhere = (event: StorageEvent): void => {
    if (event.key === KEY || event.key === null) watcher();
  };
  window.addEventListener('storage', elsewhere);
  return () => {
    watchers.delete(watcher);
    window.removeEventListener('storage', elsewhere);
  };
}
