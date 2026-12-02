// src/data/hebrewVerse.ts — which Hebrew (Masoretic) verse an English-numbered Old Testament verse is (mw-fnvjof.17.374, Jewish verse numbers part 1).
// Lampas numbers the Old Testament the English way; hebrewVerseMap.json (written by scripts/data/hebrewVerseMap.ts from STEPBible's TVTMS, CC BY 4.0) holds only the verses whose Hebrew number differs,
// as runs per English chapter: `"mal 4": [[1, 3, 3, 19], ...]` is English Malachi 4:1-3 as Hebrew 3:19-21 (first English verse, last, Hebrew chapter, Hebrew verse of the first).
// A pure lookup: a verse the map does not hold (the same number, a New Testament verse, a book it does not name) is itself.
import data from './hebrewVerseMap.json' with { type: 'json' };

/** [first English verse, last English verse, Hebrew chapter, Hebrew verse of the first]. */
export type HebrewRun = readonly [from: number, to: number, chapter: number, verse: number];
export type HebrewVerseTable = Readonly<Record<string, readonly HebrewRun[]>>;
export interface VersePlace {
  chapter: number;
  verse: number;
}

/** The Hebrew place of an English verse in a table: `book` is Lampas's code (`mal`); the same place when the table does not hold it. */
export function hebrewVerseIn(table: HebrewVerseTable, book: string, chapter: number, verse: number): VersePlace {
  const run = table[`${book} ${chapter}`]?.find(([from, to]) => verse >= from && verse <= to);
  return run ? { chapter: run[2], verse: run[3] + (verse - run[0]) } : { chapter, verse };
}

/** The Hebrew place of an English-numbered Old Testament verse (`hebrewVerse('mal', 4, 1)` is 3:19); the same place when its number is the same. */
export function hebrewVerse(book: string, chapter: number, verse: number): VersePlace {
  return hebrewVerseIn(data as unknown as HebrewVerseTable, book, chapter, verse);
}

/** The English place of a Hebrew-numbered verse in a table, the other way round (`englishVerseIn(table, 'mal', 3, 19)` is 4:1); the same place when no run of the table makes it. */
export function englishVerseIn(table: HebrewVerseTable, book: string, chapter: number, verse: number): VersePlace {
  for (const [key, runs] of Object.entries(table)) {
    if (!key.startsWith(`${book} `)) continue;
    for (const [from, to, hebrewChapter, hebrewVerse] of runs) {
      if (hebrewChapter === chapter && verse >= hebrewVerse && verse <= hebrewVerse + (to - from)) return { chapter: Number(key.slice(book.length + 1)), verse: from + (verse - hebrewVerse) };
    }
  }
  return { chapter, verse };
}

/** The English (Lampas's) place of a Hebrew-numbered Old Testament verse (`englishVerse('mal', 3, 19)` is 4:1); the same place when its number is the same: what he types in Hebrew numbers, read as Lampas numbers it. */
export function englishVerse(book: string, chapter: number, verse: number): VersePlace {
  return englishVerseIn(data as unknown as HebrewVerseTable, book, chapter, verse);
}
