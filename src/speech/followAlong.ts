// src/speech/followAlong.ts — Play all's 'Follow along' (mw-zbgo4ep.72): whether he wants the Reader taken to the reference a list is reading, and on to the next one by itself. Off until he turns it on;
// kept on this device (localStorage), so it is still on the next sitting. One app-wide choice, read by the passage player (passagePlayer.ts) at each reference and shown on Play all's bar (lists/PlayAllBar.tsx).
import { useSyncExternalStore } from 'react';

const STORE = 'lampas.followAlong';
const listeners = new Set<() => void>();

/** Whether Follow along is on: off until he has turned it on. */
export function getFollow(): boolean {
  try {
    return localStorage.getItem(STORE) === 'on';
  } catch {
    return false;
  }
}

let refused: boolean | null = null;

/** Keeps the choice (for this visit only when the storage refuses it) and tells whoever is listening. */
export function setFollow(on: boolean): void {
  try {
    localStorage.setItem(STORE, on ? 'on' : 'off');
    refused = null;
  } catch {
    refused = on;
  }
  [...listeners].forEach((l) => l());
}

const now = (): boolean => refused ?? getFollow();

/** Tells `listener` each time the choice changes; returns the way to stop telling. */
export function subscribeFollow(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The choice, for a component. */
export const useFollow = (): boolean => useSyncExternalStore(subscribeFollow, now, () => false);

/** The choice as the player reads it. */
export const followIsOn = (): boolean => now();
