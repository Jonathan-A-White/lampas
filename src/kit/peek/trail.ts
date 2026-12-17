// src/kit/peek/trail.ts — the places left behind (docs/design/cross-references.md 'Lego pieces', mw-fnvjof.17.431): each is kept with the number of the history entry it was left from, so the one
// nearest behind the entry he is on now, and how many steps back it is, can be named. The app numbers its entries (one more for each entry pushed); this knows nothing of history, of verses or of
// React. Pure: a trail lives as long as the page does, so a reload forgets it.

export interface Trail<P> {
  /** Keeps `place`, left from the entry numbered `at` (the entry that Back from the place it goes to will reach). A place already kept at `at` is replaced. */
  leave(place: P, at: number): void;
  /** The place nearest behind the entry numbered `now`, and how many steps back it is; null when none is behind. A place left at `now` or above is never named. */
  nearest(now: number): { place: P; steps: number } | null;
  /** He is on the entry numbered `now`: every place left at `now` or above is no longer behind him, and is dropped. */
  arrive(now: number): void;
}

export function createTrail<P>(): Trail<P> {
  /** The places kept, by the number they were left at, lowest first. */
  let kept: { place: P; at: number }[] = [];
  return {
    leave(place, at) {
      kept = [...kept.filter((k) => k.at !== at), { place, at }].sort((a, b) => a.at - b.at);
    },
    nearest(now) {
      for (let i = kept.length - 1; i >= 0; i--) {
        const { place, at } = kept[i];
        if (at < now) return { place, steps: now - at };
      }
      return null;
    },
    arrive(now) {
      kept = kept.filter((k) => k.at < now);
    },
  };
}
