// src/data/passage.ts — the passage under a section heading (mw-5r3p30.73): from a verse that has a heading (`h`) to the verse before the next
// heading, or the chapter's end. A tap on a heading opens the Verse view (src/VerseView.tsx) for it, and the view treats it as a verse that
// spans several: `passageVerse` is a Verse whose `n` is the first verse and `to` the last, with every verse's words in order, so the ask, the
// reading check and the reading aloud work on it as they do on one verse. Listen on a passage reads this span only
// (src/reader/useReadFrom.ts listenTo). Pure: no store, no fetch.
// `passagesOf` is one chapter's cut; `pericopeAt` is the book's: a pericope runs from its heading to the verse before the next heading in the book, across chapter ends (mw-fnvjof.17.383).
import type { Verse } from './chapter';

export interface Passage {
  /** the MSB's heading, in English */
  heading: string;
  first: number;
  last: number;
  verses: Verse[];
  /** the rest of a pericope that runs on past this chapter's end (Isaiah 3:16-4:1): the verses in each chapter after this one it touches, in order (withOnward); `last` and `verses` stay this chapter's part */
  onward?: { chapter: number; verses: Verse[] }[];
}

/** The chapter's passages, in order: one for each verse that has a heading. A chapter whose first verse has no heading has verses before its
 * first passage that belong to none. */
export function passagesOf(verses: Verse[]): Passage[] {
  const passages: Passage[] = [];
  for (const verse of verses) {
    if (verse.h) passages.push({ heading: verse.h, first: verse.n, last: verse.n, verses: [verse] });
    else {
      const open = passages[passages.length - 1];
      if (open) {
        open.verses.push(verse);
        open.last = verse.n;
      }
    }
  }
  return passages;
}

/** The passage that starts at verse `first`, or undefined when no heading starts there. */
export const passageAt = (verses: Verse[], first: number): Passage | undefined => passagesOf(verses).find((p) => p.first === first);

/**
 * Any run of verses of the chapter, from verse `from` to verse `to` (a lesson's range, src/approaches: '1 John 1:1-4'), as a Passage under `heading`; a verse the chapter
 * does not have is left out and `to` is cut to the chapter's last. Undefined when the range holds no verse.
 */
export function rangeOf(verses: Verse[], from: number, to: number, heading: string): Passage | undefined {
  const held = verses.filter((v) => v.n >= from && v.n <= to);
  return held.length === 0 || to < from ? undefined : { heading, first: held[0].n, last: held[held.length - 1].n, verses: held };
}

/** A place in a book: a verse of a chapter. */
export interface Place {
  chapter: number;
  verse: number;
}

/** A pericope of a book (mw-fnvjof.17.383): the run from a heading to the verse before the next heading in the book, across chapter ends. `parts` is the verses in each chapter it touches, in order. */
export interface Pericope {
  heading: string;
  from: Place;
  to: Place;
  parts: { chapter: number; verses: Verse[] }[];
}

/** The verses of chapter `n` of the book: undefined when not loaded (yet), null when the book has no such chapter. */
export type ChapterLookup = (chapter: number) => Verse[] | null | undefined;

/** What pericopeAt answers when it could not tell without chapter `need`. */
export interface NeedChapter {
  need: number;
}

/**
 * THE pericope of a verse, across chapter ends (mw-fnvjof.17.383, Mayor 1110: the Governor to confirm the rule): it runs from its heading to the verse before the next heading in the book, so Isaiah 3:16 and Isaiah 4:1 both
 * give Isaiah 3:16-4:1 (4:1 has no heading, 4:2 has one). A chapter's verses before its first heading belong to the previous chapter's last pericope; before the book's first heading, to none (undefined).
 * Copy, a Listen and the goal's examples all ask it. Pure: `get` hands over the chapters; a chapter it needs and has not (undefined) is answered `{ need }`, which loadPericope fetches.
 */
export function pericopeAt(get: ChapterLookup, chapter: number, verse: number): Pericope | NeedChapter | undefined {
  const here = get(chapter);
  if (here === undefined) return { need: chapter };
  if (!here || !here.some((v) => v.n <= verse && verse <= (v.to ?? v.n))) return undefined;
  // the heading it starts at: in this chapter, else back through the chapters before it
  let c = chapter;
  let list = here;
  let at = list.findLastIndex((v) => v.h && v.n <= verse);
  while (at < 0) {
    c -= 1;
    if (c < 1) return undefined;
    const before = get(c);
    if (before === undefined) return { need: c };
    if (!before || before.length === 0) return undefined;
    list = before;
    at = list.findLastIndex((v) => v.h);
  }
  const heading = list[at].h ?? '';
  const parts: Pericope['parts'] = [];
  let from = at;
  for (;;) {
    const next = list.findIndex((v, i) => i > from && v.h);
    parts.push({ chapter: c, verses: list.slice(from, next < 0 ? list.length : next) });
    if (next >= 0) break;
    // it ran to the chapter's end: it goes on into the next chapter until that has a heading
    const after = get(c + 1);
    if (after === undefined) return { need: c + 1 };
    if (!after || after.length === 0 || after[0].h) break;
    c += 1;
    list = after;
    from = 0;
  }
  const first = parts[0];
  const last = parts[parts.length - 1];
  return {
    heading,
    from: { chapter: first.chapter, verse: first.verses[0].n },
    to: { chapter: last.chapter, verse: last.verses[last.verses.length - 1].to ?? last.verses[last.verses.length - 1].n },
    parts,
  };
}

/** pericopeAt with the chapters fetched as it asks for them (`load` is the book's, e.g. loadChapter with the book bound); a chapter that cannot be had is taken as the book's end. Also gives
 * each chapter the pericope touches, as `load` gave it. Undefined when the verse has no pericope. */
export async function loadPericope<C extends { verses: Verse[] }>(
  load: (chapter: number) => Promise<C>,
  chapter: number,
  verse: number,
): Promise<{ pericope: Pericope; chapters: Map<number, C> } | undefined> {
  const loaded = new Map<number, C | null>();
  for (;;) {
    const found = pericopeAt((n) => (loaded.has(n) ? (loaded.get(n)?.verses ?? null) : undefined), chapter, verse);
    if (!found) return undefined;
    if ('need' in found) {
      loaded.set(found.need, await load(found.need).catch(() => null));
      continue;
    }
    const chapters = new Map<number, C>();
    for (const part of found.parts) chapters.set(part.chapter, loaded.get(part.chapter)!);
    return { pericope: found, chapters };
  }
}

/** The passage with the rest of its pericope after the chapter's end (`parts` are the pericope's parts after the first, Pericope['parts'].slice(1)); the passage itself when there is none. */
export function withOnward(passage: Passage, parts: Pericope['parts']): Passage {
  const onward = parts.filter((part) => part.verses.length > 0);
  return onward.length === 0 ? passage : { ...passage, onward };
}

/**
 * The passage as one Verse: `n` the first verse, `to` the last, `h` the heading, and the Greek words and English chunks of every verse in order. A passage that runs on past its chapter (`onward`)
 * has the words of those verses too, after its own, and `across` says where it ends (Isaiah 3:16-4:1: `to` 26, `across` {chapter 4, to 1}).
 */
export function passageVerse(passage: Passage): Verse {
  const all = [...passage.verses, ...(passage.onward ?? []).flatMap((part) => part.verses)];
  const end = passage.onward?.at(-1);
  const lastOnward = end?.verses.at(-1);
  return {
    n: passage.first,
    to: passage.last,
    h: passage.heading,
    g: all.flatMap((v) => v.g),
    e: all.flatMap((v) => v.e),
    ...(end && lastOnward ? { across: { chapter: end.chapter, to: lastOnward.to ?? lastOnward.n } } : {}),
  };
}

/** The key of a verse or a passage in a state keyed by it: '11', '1-11', and for a passage that runs into a later chapter '16-4:1' (Isaiah 3:16-4:1). */
export const unitId = (unit: Pick<Verse, 'n' | 'to' | 'across'>): string =>
  unit.across ? `${unit.n}-${unit.across.chapter}:${unit.across.to}` : unit.to === undefined || unit.to === unit.n ? String(unit.n) : `${unit.n}-${unit.to}`;

/** True when the unit is one verse (no `to`, or a `to` that is its own number): a sentence diagram is of one verse (mw-5r3p30.895). */
export const isOneVerse = (unit: Pick<Verse, 'n' | 'to' | 'across'>): boolean => unit.across === undefined && (unit.to === undefined || unit.to === unit.n);

/** 'verse 11' or 'verses 1-11': how the view's words name what it shows. */
export const unitName = (unit: Pick<Verse, 'n' | 'to' | 'across'>): string => (unit.across || (unit.to !== undefined && unit.to !== unit.n) ? `verses ${unitId(unit)}` : `verse ${unit.n}`);

/** A chapter's title as it names one verse or passage of it: 'Psalms 23' is 'Psalm 23' there (one psalm is not the book), any other title is as it was (mw-fnvjof.17.463). */
export const titleOfOne = (title: string): string => title.replace(/^Psalms(?= \d)/, 'Psalm');

/** 'Romans 8:11' or 'Romans 8:1-11'. */
export const unitReference = (title: string, unit: Pick<Verse, 'n' | 'to' | 'across'>): string => `${title}:${unitId(unit)}`;
