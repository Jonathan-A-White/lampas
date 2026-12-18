// src/xrefs/print.ts — a passage of a cross-reference group as the list prints it and as its card names it (mw-fnvjof.17.430; docs/design/cross-references.md 'The list').
// A chip says the passage in the source's short book names ('1 Chr 16:34', 'Ps 136:1-26', 'Matt 5:3': the same list as scripts/xrefs/refs.ts XREF_BOOKS, held equal by tests/unit/xrefs-print.test.ts),
// numbered as the Reader numbers (Settings > Reading > Verse numbers: Jewish prints an Old Testament verse by its Hebrew place, as copyReference does). The card the chip opens reads Lampas's own verses,
// so its heading and its place are Lampas's numbers whatever the chip says.
import { referenceName } from '../data/books';
import { CANON } from '../data/canon';
import { hebrewVerse, type VersePlace } from '../data/hebrewVerse';
import { lastVerseOf } from '../data/lastVerse';
import type { ReferenceCard } from '../markdown/verseLinks';
import type { VerseNumbers } from '../settings/definitions/verseNumbers';
import type { XrefPassage } from './load';

/** The source's book abbreviations, in CANON's order (a passage's book is its place in this list). */
export const shortBooks: readonly string[] = [
  'Gen', 'Exod', 'Lev', 'Num', 'Deut', 'Josh', 'Judg', 'Ruth', '1 Sam', '2 Sam', '1 Kgs', '2 Kgs', '1 Chr', '2 Chr', 'Ezra', 'Neh', 'Esth', 'Job', 'Ps', 'Prov',
  'Eccl', 'Song', 'Isa', 'Jer', 'Lam', 'Ezek', 'Dan', 'Hos', 'Joel', 'Amos', 'Obad', 'Jonah', 'Mic', 'Nah', 'Hab', 'Zeph', 'Hag', 'Zech', 'Mal',
  'Matt', 'Mark', 'Luke', 'John', 'Acts', 'Rom', '1 Cor', '2 Cor', 'Gal', 'Eph', 'Phil', 'Col', '1 Thess', '2 Thess', '1 Tim', '2 Tim', 'Titus', 'Phlm', 'Heb',
  'Jas', '1 Pet', '2 Pet', '1 John', '2 John', '3 John', 'Jude', 'Rev',
];

/** The passage's chapter and its first and last verse (a passage of one verse has the same first and last). */
const spanOf = (p: XrefPassage): { book: number; chapter: number; from: number; to: number } => ({ book: p[0], chapter: p[1], from: p[2], to: p.length === 4 ? p[3] : p[2] });

/** What names the passage and no other: the list's key for its chip. */
export const passageKey = (p: XrefPassage): string => p.join('.');

/** The passage a chip says: 'Ps 136:1-26'. With `numbering` 'jewish' an Old Testament verse is named by its Hebrew place ('Ps 51:3', 'Mal 3:19-21', 'Joel 2:27-3:1'); the New Testament is never renumbered. */
export function passageName(p: XrefPassage, numbering?: VerseNumbers): string {
  const { book, chapter, from, to } = spanOf(p);
  const name = shortBooks[book] ?? '';
  const code = CANON[book]?.code ?? '';
  const place = (verse: number): VersePlace => (numbering === 'jewish' && CANON[book]?.lang === 'hbo' ? hebrewVerse(code, chapter, verse) : { chapter, verse });
  const first = place(from);
  const last = place(to);
  if (first.chapter !== last.chapter) return `${name} ${first.chapter}:${first.verse}-${last.chapter}:${last.verse}`;
  return `${name} ${first.chapter}:${first.verse === last.verse ? first.verse : `${first.verse}-${last.verse}`}`;
}

/** The card a chip opens (ReferenceLink's `found`): the passage named in full, as the reference card heads it ('Psalm 136:1-26'), and where it is in Lampas's own verses; null for a book the canon does not hold. */
export function passageCard(p: XrefPassage): ReferenceCard | null {
  const { book, chapter, from, to } = spanOf(p);
  const canon = CANON[book];
  if (!canon) return null;
  const last = Math.max(from, Math.min(to, lastVerseOf(canon.code, chapter) || to));
  const name = referenceName(canon.name);
  return { heading: `${name} ${chapter}:${from}${last > from ? `-${last}` : ''}`, held: { book: canon.code, chapter, first: from, last } };
}
