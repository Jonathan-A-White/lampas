// src/copy/useCopyHold.ts — a hold on a verse number, a section heading or the place line copies the verse, its passage or the chapter at once (mw-9txn0x1.2): the
// text When you copy gives (src/copy/format.ts) in the view the Reader is in, put on the clipboard, and 'Copied Colossians 3:1' said for a moment (`said`).
// A hold on a verse number says it in a row (`row`, src/copy/HoldRow.tsx, mw-5r3p30.1074) for ROW_MS from the last touch: Verse, Paragraph, Pericope and Chapter re-copy from the
// held verse to that end (src/copy/holdEnds.ts) and Share sends whatever range is held. The question mark, tapped while the row is up, asks the tutor about that range (`held`).
// A pericope runs from its heading to the verse before the next heading in the book, across chapter ends (src/data/passage.ts pericopeAt, mw-fnvjof.17.383): a hold on the heading of Isaiah 3:16 copies
// 3:16-4:1, and the row's Pericope end from a verse of it goes on into 4:1, the next chapter loaded for it (the chapter shown stays the one chapter).
// A phone that refuses the clipboard opens the Verse view for the same verse, passage or chapter with its text shown selected to copy by hand (askByHand, taken
// by the view as it opens), never nothing.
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
  unit: EndUnit;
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
  const [held, setHeld] = useState<{ n: number; last: number; lastChapter: number; reference: string; share: RangeCopy['share']; pericope?: Place | null; note?: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const rowTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const alive = useRef(true);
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
    rowTimer.current = setTimeout(() => setHeld(null), ROW_MS);
  }, []);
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
  /** Copies from verse `n` to verse `last` (of chapter `lastChapter`) and shows the row on it; `pericope` is the end of the held verse's pericope when known. */
  const reachTo = useCallback(
    (n: number, last: number, lastChapter: number, pericope?: Place | null) => {
      if (!chapter) return;
      const refused = () => {
        const here = readerOf(window.location.hash);
        // the Verse view is of one chapter: a copy that ran on into the next is shown to copy by hand as far as this chapter's end
        const to = lastChapter === chapter.chapter ? last : (verses?.[verses.length - 1]?.n ?? n);
        if (to === n) openVerse(n);
        else openVerseRange({ book: chapter.code, chapter: chapter.chapter, from: n, to, view: here.view, weave: here.weave });
      };
      void copyOf({ chapter: chapter.chapter, verse: n }, { chapter: lastChapter, verse: last }).then((made) => {
        if (!made || !alive.current) return;
        put(made, refused, () => {
          setSaid(null);
          setHeld({ n, last, lastChapter, reference: made.name, share: made.share, pericope });
          touch();
        });
      });
    },
    [chapter, verses, copyOf, put, touch],
  );
  const heldEnds = held ? endsOf(held.n, held.pericope) : [];
  const heldUnit: EndUnit = heldEnds.find((e) => e.last === held?.last && (e.chapter ?? chapter?.chapter) === held.lastChapter)?.unit ?? 'verse';
  return {
    said,
    row: held ? { said: `Copied ${held.reference}${held.note ? `. ${held.note}` : ''}`, ends: heldEnds.length > 1 ? heldEnds : [], unit: heldUnit } : null,
    // the tutor's range: a copy that ran on into a later chapter is this chapter's part (`last` its last verse) and where it ends (`across`, as a passage's Verse says it), asked about whole
    held: held
      ? held.lastChapter === chapter?.chapter
        ? { first: held.n, last: held.last }
        : { first: held.n, last: verses?.[verses.length - 1]?.n ?? held.last, across: { chapter: held.lastChapter, to: held.last } }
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
