// src/nav/parseReference.ts — the one reader of a place he types (mw-5r3p30.622): 'John 18:36', 'jn18', '1 Jn 2:1', 'Ps 23', 'Song 2:4', 'John 18:36-38'. It is
// parseTypedReference (src/nav/links.ts, the one table of book names, never a second: it takes a unique start of a name too, 'ep 4:15') plus the checks a field needs: a book's name alone is not a place (the field
// filters its list as before), and a chapter the book does not have says how many it has. Pure. A field that takes a book or a place (the Reader's Choose a book
// search, the reading plan's pick) reads what he typed with `readPlace` and nothing else; tests/unit/parse-reference.test.ts fails on a second table of names.
import { apocryphaBookOf } from '../data/apocrypha';
import { BOOKS, ntBookOf, otBookOf } from '../data/books';
import { englishVerse } from '../data/hebrewVerse';
import type { VerseNumbers } from '../settings/definitions/verseNumbers';
import { matchingExactly, slipsAway } from '../ui/listFilter';
import { parseTypedReference } from './links';

/** What a field makes of what he typed. */
export type PlaceRead =
  /** not a reference: a book's name alone, a word, nothing (the field filters its list) */
  | { kind: 'none' }
  /** a reference to a book and chapter Lampas names; `testament` 'ap' (the Apocrypha) has no text in Lampas, and no list: only a place to open in his Apocrypha Bible in Logos */
  | { kind: 'place'; testament: 'nt' | 'ot' | 'ap'; book: string; chapter: number; verse?: number; to?: number; hebrew?: HebrewTyped }
  /** a reference whose chapter the book does not have: `message` says so ('John has 21 chapters') */
  | { kind: 'bad'; message: string };

/** The place as he typed it in the Hebrew numbers (Verse numbers: Jewish, mw-fnvjof.17.375), where the place above is Lampas's own: the Go to row names it as he wrote it. */
export interface HebrewTyped {
  chapter: number;
  verse?: number;
}

/** 'John has 21 chapters', and 'Jude has 1 chapter'. */
const hasChapters = (name: string, chapters: number): string => `${name} has ${chapters} ${chapters === 1 ? 'chapter' : 'chapters'}`;

const BOOK_ITEMS = BOOKS.map((b) => ({ id: b.code, name: b.name }));

/** A place whose book part is one slip from a book's name ('mwt 5' for Matthew 5, mw-fnvjof.17.8), read as that place when exactly one book is closest; the same
 *  fallback as the list's (ui/listFilter.ts slipsAway), and only for a name no book's name holds (the list's letters-in-order match is no reason to refuse a place: 'gensis 1'). Two books equally close read nothing: the list shows both. */
function slippedPlace(text: string): ReturnType<typeof parseTypedReference> {
  const named = /^((?:[1-3]\s*)?[a-z][a-z .]*?)\s*(\d.*)$/i.exec(text.trim());
  if (!named || matchingExactly(BOOK_ITEMS, named[1]).length > 0) return null;
  const near = slipsAway(BOOK_ITEMS, named[1]);
  return near.length > 0 && (near.length === 1 || near[1].cost > near[0].cost) ? parseTypedReference(`${near[0].item.name} ${named[2]}`) : null;
}

export function readPlace(text: string, numbers: VerseNumbers = 'christian'): PlaceRead {
  const found = parseTypedReference(text) ?? slippedPlace(text);
  if (!found || found.chapter === undefined) return { kind: 'none' };
  const { testament, book } = found;
  const held = testament === 'nt' ? ntBookOf(book) : testament === 'ot' ? otBookOf(book) : apocryphaBookOf(book);
  if (!held) return { kind: 'none' };
  let { chapter, verse, to } = found;
  // Verse numbers: Jewish reads an Old Testament place in the Hebrew Bible's numbers (Malachi 3:19, Joel 4:1) and opens Lampas's verse it is (Malachi 4:1, Joel 3:1)
  let hebrew: HebrewTyped | undefined;
  if (numbers === 'jewish' && testament === 'ot') {
    hebrew = { chapter, ...(verse === undefined ? {} : { verse }) };
    const first = englishVerse(book, chapter, verse ?? 1);
    const last = to === undefined ? undefined : englishVerse(book, chapter, to);
    chapter = first.chapter;
    // a chapter alone opens at its top, unless the Hebrew chapter begins part way into another (Joel 3 is Joel 2:28 on)
    verse = verse === undefined && first.verse === 1 ? undefined : first.verse;
    to = last !== undefined && last.chapter === first.chapter ? last.verse : undefined;
  }
  if (chapter < 1 || chapter > held.chapters) return { kind: 'bad', message: hasChapters(held.name, held.chapters) };
  return { kind: 'place', testament, book, chapter, ...(verse === undefined ? {} : { verse }), ...(to === undefined ? {} : { to }), ...(hebrew ? { hebrew } : {}) };
}

/** The name in what he typed when a chapter or verse follows it ('J 3' -> 'J', 'jn18' -> 'jn', 'ph 1:2' -> 'ph'), for the list to filter by when what he typed is not a
 *  place (a start that fits more than one book guesses nothing, and the list shows every book it fits). Text with no letters, or no number after them, is kept whole. */
export function bookPart(text: string): string {
  const named = /^(\s*(?:[1-3]\s*)?[a-z][a-z .]*?)\s*\d[\d\s.:\-–]*$/i.exec(text);
  return named ? named[1].trim() : text;
}
