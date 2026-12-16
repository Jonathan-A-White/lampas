// scripts/xrefs/refs.ts — the references of CrossReferences.org's tsv/crossreferences_bsb.tsv and the verse names of OpenBible.info's cross_references.txt,
// read into passages over CANON (mw-fnvjof.17.427; docs/data.md 'Cross-references').

/** The source's book abbreviations, in CANON's order (index = the book's place in CANON). OpenBible.info writes the same names with no space. */
export const XREF_BOOKS: readonly string[] = [
  'Gen', 'Exod', 'Lev', 'Num', 'Deut', 'Josh', 'Judg', 'Ruth', '1 Sam', '2 Sam', '1 Kgs', '2 Kgs', '1 Chr', '2 Chr', 'Ezra', 'Neh', 'Esth', 'Job', 'Ps', 'Prov',
  'Eccl', 'Song', 'Isa', 'Jer', 'Lam', 'Ezek', 'Dan', 'Hos', 'Joel', 'Amos', 'Obad', 'Jonah', 'Mic', 'Nah', 'Hab', 'Zeph', 'Hag', 'Zech', 'Mal',
  'Matt', 'Mark', 'Luke', 'John', 'Acts', 'Rom', '1 Cor', '2 Cor', 'Gal', 'Eph', 'Phil', 'Col', '1 Thess', '2 Thess', '1 Tim', '2 Tim', 'Titus', 'Phlm', 'Heb',
  'Jas', '1 Pet', '2 Pet', '1 John', '2 John', '3 John', 'Jude', 'Rev',
];

const BOOK_OF = new Map(XREF_BOOKS.map((name, i) => [name, i]));

/** The book's place in CANON for the source's abbreviation ('1 Chr' is 12); an unknown name stops the build. */
export function bookIndex(name: string): number {
  const i = BOOK_OF.get(name);
  if (i === undefined) throw new Error(`cross-references: '${name}' is not a book the build knows (scripts/xrefs/refs.ts XREF_BOOKS)`);
  return i;
}

/** A run of verses in one chapter: `book` is the place in CANON. */
export interface Passage {
  book: number;
  chapter: number;
  from: number;
  to: number;
}

/**
 * One reference of the source as the passages it names, a run of verses each: 'Ps 33:6,9' is Ps 33:6 and Ps 33:9, 'Jer 10:10,12-13' is 10:10 and
 * 10:12-13, 'Rev 12:17; Rev 13:1' is Rev 12:17 and Rev 13:1. Anything else stops the build, naming it.
 */
export function parseReference(text: string): Passage[] {
  const out: Passage[] = [];
  for (const part of text.split(';')) {
    const m = /^\s*(.+?) (\d+):(\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*)\s*$/.exec(part);
    if (!m) throw new Error(`cross-references: cannot read the reference '${text}'`);
    const book = bookIndex(m[1]);
    const chapter = Number(m[2]);
    for (const run of m[3].split(',')) {
      const [from, to = from] = run.split('-').map(Number);
      if (to < from) throw new Error(`cross-references: '${text}' runs backwards`);
      out.push({ book, chapter, from, to });
    }
  }
  return out;
}

/** OpenBible.info's name for a verse of the source's numbering: 'Gen.1.1', '1Chr.16.34'. */
export const openBibleVerse = (book: number, chapter: number, verse: number): string => `${XREF_BOOKS[book].replace(/ /g, '')}.${chapter}.${verse}`;

/** OpenBible.info's file as votes by verse and the first verse referred to ('Gen.1.1>Ps.33.6'), and the date of its first line. */
export function parseVotes(text: string): { votes: Map<string, number>; date: string | null } {
  const lines = text.split('\n');
  const date = /(\d{4}-\d{2}-\d{2})\s*$/.exec(lines[0] ?? '')?.[1] ?? null;
  const votes = new Map<string, number>();
  for (const line of lines.slice(1)) {
    if (line.trim() === '') continue;
    const [from, to, count] = line.split('\t');
    if (!from || !to || count === undefined || !/^-?\d+$/.test(count.trim())) throw new Error(`cross_references.txt: cannot read the line '${line}'`);
    votes.set(`${from}>${to.split('-')[0]}`, Number(count));
  }
  return { votes, date };
}
