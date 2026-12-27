// src/reader/drawn.ts — whether the Reader on screen has drawn its chapter, for what must be done only after it (History's writes, src/history/recorder.ts, mw-u2w5klk.349.452). The verses wait for more
// than the chapter's data (the Reader's settings are read afresh for each chapter), so no count of frames says they are there: a Reader holds from its first draw until it has drawn its verses, or
// the card that says it cannot, or has gone away.
let holds = 0;
const waiting: Array<() => void> = [];

/** A Reader has yet to draw its chapter; it calls the returned function once it has, or as it goes away. */
export function holdDrawn(): () => void {
  holds += 1;
  return () => {
    holds -= 1;
    if (holds === 0) waiting.splice(0).forEach((resolve) => resolve());
  };
}

/** Resolves once no Reader has a chapter yet to draw: at once on a screen with no Reader. */
export const chapterDrawn = (): Promise<void> => (holds === 0 ? Promise.resolve() : new Promise((resolve) => waiting.push(resolve)));
