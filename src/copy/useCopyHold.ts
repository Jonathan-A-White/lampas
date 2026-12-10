// src/copy/useCopyHold.ts — a hold on a verse number, a section heading or the place line copies the verse, its passage or the chapter at once (mw-9txn0x1.2): the
// text When you copy gives (src/copy/format.ts) in the view the Reader is in, put on the clipboard, and 'Copied Colossians 3:1' said for a moment (`said`).
// A hold on a verse number says it in a row (`row`, src/copy/HoldRow.tsx, mw-5r3p30.1074) for ROW_MS from the last touch: Verse, Paragraph, Pericope and Chapter re-copy from the
// held verse to that end (src/copy/holdEnds.ts) and Share sends whatever range is held. The question mark, tapped while the row is up, asks the tutor about that range (`held`).
// A pericope runs from its heading to the verse before the next heading in the book, across chapter ends (src/data/passage.ts pericopeAt, mw-fnvjof.17.383): a hold on the heading of Isaiah 3:16 copies
// 3:16-4:1, and the row's Pericope end from a verse of it goes on into 4:1, the next chapter loaded for it (the chapter shown stays the one chapter).
// A phone that refuses the clipboard opens the Verse view for the same verse, passage or chapter with its text shown selected to copy by hand (askByHand, taken
// by the view as it opens), never nothing.
// Drag to copy (mw-fnvjof.17.418, docs/design/drag-to-copy.md): the held verse is one end of a range and the verse his finger is dragged to the other (src/copy/useCopyDrag.ts binds the
// gesture, src/kit/drag-select). `range` copies it as an end of the row does, `nameOf` names it while the finger is still down, and `press` keeps the row from timing out under a finger
// that is down. `extend` is the way without dragging: a tap on another verse's number while the row is up.
import { useCallback, useEffect, useRef, useState } from 'react';
import { loadChapter, type Chapter } from '../data/chapter';
import { loadPericope, pericopeAt, type Pericope, type Place } from '../data/passage';
import { blocksOf, type ReadingLayout } from '../layout/layouts';
import { openPassage, openVerse, openVerseRange, readerOf } from '../nav/route';
import { copy } from '../ui/clipboard';
import { COPY_DEFAULTS, copyRange, copyUnitOf, type RangeCopy, type ReadView } from './format';
import { holdEnds, type EndUnit, type HoldEnd } from './holdEnds';
import { readerReadOf } from './rangeText';
import { useCopyFormat } from './useCopyFormat';

/** How long 'Copied Colossians 3:1' stays. */
export const COPIED_MS = 2500;

/** How long the row of a hold on a verse number stays, counted from the last touch of it (mw-5r3p30.1074, provisional: 3 s). */
export const ROW_MS = 3000;

/** What the row says when the phone has no share. */
export const NO_SHARE_NOTE = 'This phone cannot share.';

// The Verse view opened by a refused copy shows the text to copy by hand: this is said as it opens and taken once by the view (a module flag, as the address cannot carry it).
let byHand = false;
export const askByHand = (): void => {
  byHand = true;
};
export const takeByHand = (): boolean => {
  const was = byHand;
  byHand = false;
  return was;
};

/** The row a hold on a verse number draws. */
export interface HoldRowState {
  /** what it says: 'Copied Colossians 3:1-4' (and, after a Share the phone could not make, that it cannot) */
  said: string;
  /** the ends that differ, nearest first; the current one is `unit` */
  ends: HoldEnd[];
  /** the end the copy stands at; null when the range is his own (a drag, a tap on another verse) and no end of the row */
  unit: EndUnit | null;
}

export interface CopyHold {
  /** what the last hold on a heading or the place line copied, 'Copied Colossians 3:1', for COPIED_MS; null the rest of the time */
  said: string | null;
  /** the row of the last hold on a verse number, for ROW_MS from the last touch; null the rest of the time */
  row: HoldRowState | null;
  /** the range the row holds, while it is up: what the question mark asks about */
  held: { first: number; last: number; across?: { chapter: number; to: number } } | null;
  /** a tap on an end of the row: copy from the held verse to that end */
  reach: (unit: EndUnit) => void;
  /** a tap on Share: hand the phone's share the range held; the row goes when the sheet opens */
  share: () => void;
  /** the row was touched: its time starts again */
  touch: () => void;
  /** the row goes now */
  closeRow: () => void;
  verse: (n: number) => void;
  /** a drag let go: copy from verse `first` of the chapter shown to `last` (which may be in a later chapter); `n` is the verse that was held, one of the two ends or `first` */
  range: (n: number, first: number, last: Place) => void;
  /** the reference a copy from `first` to `last` would be said with ('Ezra 7:25-8:3'), for the label of a drag still going on; null when a chapter of it cannot be had */
  nameOf: (first: Place, last: Place) => Promise<string | null>;
  /** a finger went down in a hold (true) or lifted (false): while it is down the row does not time out, and its time starts when the finger lifts */
  press: (down: boolean) => void;
  /** while the row is up, a tap on another verse's number: the copy runs from the held verse to that one, either way. False when no row is up (the tap is then the Verse view's). */
  extend: (n: number) => boolean;
  /** the passage a section heading starts at verse `first` */
  passage: (first: number) => void;
  /** the whole chapter, as the place line holds it */
  chapter: () => void;
}

/** `read` is the view the Reader is in, with the variants it shows, for Text 'As you read it'; `openChapter` opens the Verse view on the whole chapter (the place line's tap) for a phone that refuses the clipboard;
 * `layout` is the Reader's, for the Paragraph end (Verse by verse has none). */
export function useCopyHold(chapter: Chapter | null, read: ReadView | undefined, openChapter: () => void, layout?: ReadingLayout): CopyHold {
  const format = useCopyFormat() ?? COPY_DEFAULTS;
  const [said, setSaid] = useState<string | null>(null);
  // the row: the verse held, the last verse copied (and its chapter, a later one when the copy ran on across a chapter end), the reference said, what Share sends, the end of the held verse's pericope
  // (undefined while the chapter it may run into is being fetched, null when it has none), and a note when the phone could not share
  // `first` is the first verse copied: the held verse, or an earlier verse of the chapter when he dragged up from it
  const [held, setHeld] = useState<{ n: number; first: number; last: number; lastChapter: number; reference: string; share: RangeCopy['share']; pericope?: Place | null; note?: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const rowTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const alive = useRef(true);
  // a finger is down in a hold: the row's time does not run
  const pressed = useRef(false);
  // the copies asked for, counted: an older one that comes back after a newer one says nothing
  const asked = useRef(0);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
      clearTimeout(rowTimer.current);
    };
  }, []);
  const closeRow = useCallback(() => {
    clearTimeout(rowTimer.current);
    setHeld(null);
  }, []);
  const touch = useCallback(() => {
    clearTimeout(rowTimer.current);
    if (!pressed.current) rowTimer.current = setTimeout(() => setHeld(null), ROW_MS);
  }, []);
  const press = useCallback(
    (down: boolean) => {
      pressed.current = down;
      touch();
    },
    [touch],
  );
  /** Copies `made`; once on the clipboard `done` says it (the toast, or the row); a refusal opens the Verse view for it to copy by hand. */
  const put = useCallback(
    (made: RangeCopy, refused: () => void, done?: () => void) => {
      void copy(made.text).then((copied) => {
        if (!alive.current) return;
        if (!copied) {
          askByHand();
          refused();
          return;
        }
        if (done) {
          done();
          return;
        }
        closeRow();
        setSaid(`Copied ${made.name}`);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setSaid(null), COPIED_MS);
      });
    },
    [closeRow],
  );
  const verses = chapter?.verses;
  const readView = read?.view;
  const readWoven = read?.woven;
  const readVariants = read?.variants;
  /** The text of the run from `first` to `last`, which may go on into a later chapter (loaded for it): in the view the Reader is in, in the format When you copy gives. Null when a chapter of it cannot be had. */
  const copyOf = useCallback(
    async (first: Place, last: Place): Promise<RangeCopy | null> => {
      if (!chapter) return null;
      const here = readView ? { view: readView, woven: readWoven ?? null, variants: readVariants } : undefined;
      const others = last.chapter === first.chapter ? undefined : await readerReadOf().catch(() => undefined);
      const units = [];
      for (let c = first.chapter; c <= last.chapter; c++) {
        const shown = c === chapter.chapter ? chapter : await loadChapter(chapter.code, c).catch(() => null);
        if (!shown || shown.verses.length === 0) return null;
        const from = c === first.chapter ? first.verse : shown.verses[0].n;
        const upto = c === last.chapter ? last.verse : shown.verses[shown.verses.length - 1].n;
        units.push(copyUnitOf(shown, { n: from, to: upto === from ? undefined : upto }, c === chapter.chapter ? here : others?.(shown)));
      }
      return copyRange(units, format);
    },
    [chapter, readView, readWoven, readVariants, format],
  );
  // The pericope of verse `n` (src/data/passage.ts pericopeAt): from the chapter shown alone when that tells it, else with the chapters it runs into or out of, fetched
  const own = useCallback((c: number) => (chapter && c === chapter.chapter ? chapter.verses : undefined), [chapter]);
  const pericopeNear = useCallback((n: number) => (chapter ? pericopeAt(own, chapter.chapter, n) : undefined), [chapter, own]);
  const pericopeOf = useCallback(
    async (n: number): Promise<Pericope | undefined> => {
      if (!chapter) return undefined;
      const near = pericopeNear(n);
      if (!near || !('need' in near)) return near;
      return (await loadPericope((c) => (c === chapter.chapter ? Promise.resolve(chapter) : loadChapter(chapter.code, c)), chapter.chapter, n))?.pericope;
    },
    [chapter, pericopeNear],
  );
  const endsOf = useCallback(
    (n: number, pericope: Place | null | undefined): HoldEnd[] => {
      if (!chapter || chapter.verses.length === 0) return [];
      const all = chapter.verses;
      const block = layout === 'paragraph' ? blocksOf(all, layout).find((b) => b.some((v) => v.n === n)) : undefined;
      return holdEnds({
        verse: n,
        paragraphLast: block?.[block.length - 1].n,
        pericopeLast: pericope?.verse,
        ...(pericope && pericope.chapter !== chapter.chapter ? { pericopeChapter: pericope.chapter } : {}),
        chapterLast: all[all.length - 1].n,
      });
    },
    [chapter, layout],
  );
  // a pericope end still asked for (the chapter it runs into was not at hand when the verse was held) is settled for the verse still held
  const pendingN = held && held.pericope === undefined ? held.n : null;
  useEffect(() => {
    if (pendingN === null) return;
    let current = true;
    void pericopeOf(pendingN).then((found) => {
      if (current) setHeld((h) => (h && h.n === pendingN && h.pericope === undefined ? { ...h, pericope: found?.to ?? null } : h));
    });
    return () => {
      current = false;
    };
  }, [pendingN, pericopeOf]);
  /** Copies from verse `first` (the held verse `n` unless he dragged up from it) to verse `last` (of chapter `lastChapter`) and shows the row on it; `pericope` is the end of the held verse's pericope when known. */
  const reachTo = useCallback(
    (n: number, last: number, lastChapter: number, pericope?: Place | null, first: number = n) => {
      if (!chapter) return;
      const refused = () => {
        const here = readerOf(window.location.hash);
        // the Verse view is of one chapter: a copy that ran on into the next is shown to copy by hand as far as this chapter's end
        const to = lastChapter === chapter.chapter ? last : (verses?.[verses.length - 1]?.n ?? n);
        if (to === first) openVerse(first);
        else openVerseRange({ book: chapter.code, chapter: chapter.chapter, from: first, to, view: here.view, weave: here.weave });
      };
      const mine = ++asked.current;
      void copyOf({ chapter: chapter.chapter, verse: first }, { chapter: lastChapter, verse: last }).then((made) => {
        if (!made || !alive.current || mine !== asked.current) return;
        put(made, refused, () => {
          if (mine !== asked.current) return;
          setSaid(null);
          setHeld({ n, first, last, lastChapter, reference: made.name, share: made.share, pericope });
          touch();
        });
      });
    },
    [chapter, verses, copyOf, put, touch],
  );
  const heldEnds = held ? endsOf(held.n, held.pericope) : [];
  // a range of his own (dragged up from the held verse, or to a verse that is no end of the row) stands at no end
  const heldUnit: EndUnit | null = !held ? null : held.first !== held.n ? null : (heldEnds.find((e) => e.last === held.last && (e.chapter ?? chapter?.chapter) === held.lastChapter)?.unit ?? (heldEnds.length ? null : 'verse'));
  // the pericope end a later copy from the same held verse keeps: what the row already knows, else what the chapter shown tells
  const pericopeFor = (n: number): Place | null | undefined => {
    if (held && held.n === n) return held.pericope;
    const near = pericopeNear(n);
    return near && 'need' in near ? undefined : (near?.to ?? null);
  };
  return {
    said,
    row: held ? { said: `Copied ${held.reference}${held.note ? `. ${held.note}` : ''}`, ends: heldEnds.length > 1 ? heldEnds : [], unit: heldUnit } : null,
    // the tutor's range: a copy that ran on into a later chapter is this chapter's part (`last` its last verse) and where it ends (`across`, as a passage's Verse says it), asked about whole
    held: held
      ? held.lastChapter === chapter?.chapter
        ? { first: held.first, last: held.last }
        : { first: held.first, last: verses?.[verses.length - 1]?.n ?? held.last, across: { chapter: held.lastChapter, to: held.last } }
      : null,
    reach: (to) => {
      const end = held ? heldEnds.find((e) => e.unit === to) : undefined;
      if (held && end) reachTo(held.n, end.last, end.chapter ?? chapter?.chapter ?? 0, held.pericope);
    },
    share: () => {
      if (!held) return;
      const row = held;
      if (typeof navigator.share !== 'function') {
        setHeld({ ...row, note: NO_SHARE_NOTE });
        touch();
        return;
      }
      // the row goes when the sheet opens; a share the phone refuses (other than the sheet closed) leaves what was copied, said again
      closeRow();
      void navigator.share(row.share).catch((error: unknown) => {
        if (!alive.current || (error instanceof DOMException && error.name === 'AbortError')) return;
        setHeld({ ...row, note: NO_SHARE_NOTE });
        touch();
      });
    },
    touch,
    closeRow,
    range: (n, first, last) => reachTo(n, last.verse, last.chapter, pericopeFor(n), Math.min(first, n)),
    nameOf: (first, last) => copyOf(first, last).then((made) => made?.name ?? null),
    press,
    extend: (n) => {
      if (!held || !chapter) return false;
      reachTo(held.n, Math.max(held.n, n), chapter.chapter, held.pericope, Math.min(held.n, n));
      return true;
    },
    verse: (n) => {
      const near = pericopeNear(n);
      // a pericope that runs into a chapter not at hand is settled once that is fetched (pendingN), the copy not waiting for it
      reachTo(n, n, chapter?.chapter ?? 0, near && 'need' in near ? undefined : (near?.to ?? null));
    },
    passage: (first) => {
      if (!chapter) return;
      void pericopeOf(first).then((found) => {
        if (!found || !alive.current) return;
        void copyOf(found.from, found.to).then((made) => {
          if (made && alive.current) put(made, () => openPassage(first));
        });
      });
    },
    chapter: () => {
      if (!verses?.length || !chapter) return;
      void copyOf({ chapter: chapter.chapter, verse: verses[0].n }, { chapter: chapter.chapter, verse: verses[verses.length - 1].n }).then((made) => {
        if (made && alive.current) put(made, openChapter);
      });
    },
  };
}
