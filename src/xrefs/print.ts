// src/xrefs/print.ts — how the list of cross-references names a passage and a verse (mw-fnvjof.17.430; docs/design/cross-references.md 'The list'). A chip is in the source's own short book names ('1 Chr',
// 'Ps', 'Matt'), numbered as the Reader numbers (Settings > Reading > Verse numbers, as the copy row does); the card it opens is headed in full, in Lampas's numbers, as every reference card is.
import { CANON } from '../data/canon';
import { hebrewVerse, type VersePlace } from '../data/hebrewVerse';
import type { ReferenceCard } from '../markdown/verseLinks';
import type { VerseNumbers } from '../settings/definitions/verseNumbers';
import type { XrefPassage } from './load';

/** The source's book abbreviations, in CANON's order (the build's own list is scripts/xrefs/refs.ts XREF_BOOKS; tests/unit/xrefs-print.test.ts holds the two the same). */
export const XREF_BOOK_NAMES: readonly string[] = [
  'Gen', 'Exod', 'Lev', 'Num', 'Deut', 'Josh', 'Judg', 'Ruth', '1 Sam', '2 Sam', '1 Kgs', '2 Kgs', '1 Chr', '2 Chr', 'Ezra', 'Neh', 'Esth', 'Job', 'Ps', 'Prov',
  'Eccl', 'Song', 'Isa', 'Jer', 'Lam', 'Ezek', 'Dan', 'Hos', 'Joel', 'Amos', 'Obad', 'Jonah', 'Mic', 'Nah', 'Hab', 'Zeph', 'Hag', 'Zech', 'Mal',
  'Matt', 'Mark', 'Luke', 'John', 'Acts', 'Rom', '1 Cor', '2 Cor', 'Gal', 'Eph', 'Phil', 'Col', '1 Thess', '2 Thess', '1 Tim', '2 Tim', 'Titus', 'Phlm', 'Heb',
  'Jas', '1 Pet', '2 Pet', '1 John', '2 John', '3 John', 'Jude', 'Rev',
];

/** Where verse `verse` of `code` stands in the numbering chosen: Lampas's own place, or the Hebrew Bible's for an Old Testament verse of Verse numbers: Jewish. */
function placeIn(code: string, lang: string, chapter: number, verse: number, numbering: VerseNumbers): VersePlace {
  return numbering === 'jewish' && lang === 'hbo' ? hebrewVerse(code, chapter, verse) : { chapter, verse };
}

/** A passage as a chip prints it: 'Ps 106:1', 'Ps 136:1-26', and, where the Hebrew numbers put its ends in two chapters, 'Joel 2:27-3:1'. */
export function printPassage(passage: XrefPassage, numbering: VerseNumbers): string {
  const [book, chapter, first] = passage;
  const { code, lang } = CANON[book];
  const from = placeIn(code, lang, chapter, first, numbering);
  const to = placeIn(code, lang, chapter, passage[3] ?? first, numbering);
  const start = `${XREF_BOOK_NAMES[book]} ${from.chapter}:${from.verse}`;
  if (to.chapter !== from.chapter) return `${start}-${to.chapter}:${to.verse}`;
  return to.verse === from.verse ? start : `${start}-${to.verse}`;
}

/** A book's name as a reference heads it: 'Psalm 106:1', not 'Psalms 106:1'. */
const headName = (name: string): string => (name === 'Psalms' ? 'Psalm' : name);

/** The reference card a passage's chip opens (src/markdown/ReferenceCard.tsx, its `found`). */
export function passageCard(passage: XrefPassage): ReferenceCard {
  const [book, chapter, first] = passage;
  const { code, name } = CANON[book];
  const last = passage[3] ?? first;
  return { heading: `${headName(name)} ${chapter}:${first}${last > first ? `-${last}` : ''}`, held: { book: code, chapter, first, last } };
}

/** The verse a list is of, as the Reader names it: 'Ezra 3:11'; with Verse numbers: Jewish, Malachi 4:1 is 'Malachi 3:19'. */
export function verseReference(code: string, chapter: number, verse: number, numbering: VerseNumbers): string {
  const book = CANON.find((b) => b.code === code);
  const place = placeIn(code, book?.lang ?? 'grc', chapter, verse, numbering);
  return `${headName(book?.name ?? code)} ${place.chapter}:${place.verse}`;
}
