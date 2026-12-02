// mw-fnvjof.17.374: Jewish verse numbers, part 1. scripts/data/hebrewVerseMap.ts reads TVTMS's Hebrew column against its English one (the KJV's numbers, which
// Lampas's Old Testament follows) and keeps only the verses whose number differs; src/data/hebrewVerse.ts answers 'which Hebrew verse is this English one' from the file it writes.
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildHebrewVerseMap, hebrewMapText } from '../../scripts/data/hebrewVerseMap';
import { parseTvtms } from '../../scripts/data/tvtms';
import { hebrewVerse, hebrewVerseIn } from '../../src/data/hebrewVerse';
import committed from '../../src/data/hebrewVerseMap.json' with { type: 'json' };

const slice = readFileSync('tests/fixtures/lxx/tvtms-hebrew-slice.txt', 'utf8');
const built = buildHebrewVerseMap(parseTvtms(slice));

// English reference -> the Hebrew one, as the story's acceptance criteria give them
const CASES: Array<[book: string, from: [number, number], to: [number, number]]> = [
  ['mal', [4, 1], [3, 19]],
  ['mal', [4, 6], [3, 24]],
  ['jol', [2, 28], [3, 1]],
  ['jol', [2, 32], [3, 5]],
  ['jol', [3, 1], [4, 1]],
  ['psa', [3, 1], [3, 2]],
  ['psa', [3, 8], [3, 9]],
  ['psa', [51, 1], [51, 3]],
  ['deu', [12, 32], [13, 1]],
  ['deu', [13, 1], [13, 2]],
  ['gen', [31, 55], [32, 1]],
  ['gen', [32, 1], [32, 2]],
];

describe('the Hebrew verse map built from TVTMS', () => {
  it.each(CASES)('%s %j is %j in the Hebrew numbering (the slice)', (book, [chapter, verse], [hChapter, hVerse]) => {
    expect(hebrewVerseIn(built.map, book, chapter, verse)).toEqual({ chapter: hChapter, verse: hVerse });
  });

  it('holds nothing for a verse whose Hebrew number is the same', () => {
    expect(hebrewVerseIn(built.map, 'gen', 1, 1)).toEqual({ chapter: 1, verse: 1 });
    expect(hebrewVerseIn(built.map, 'mal', 3, 18)).toEqual({ chapter: 3, verse: 18 });
    expect(built.map).not.toHaveProperty('gen 1');
    // Joel 2:1-27 are the same in both numberings: only the runs from 2:28 are kept
    expect(built.map['jol 2']).toEqual([[28, 32, 3, 1]]);
  });

  it('sweep: a verse that is merged into another or that has two Hebrew places gets the first Hebrew verse that holds it', () => {
    // Num 26:1 is Hebrew 25:19 and 26:1; Neh 7:68 (English only) stands in Hebrew 7:69 beside English 7:69's Hebrew 7:68
    expect(hebrewVerseIn(built.map, 'num', 26, 1)).toEqual({ chapter: 25, verse: 19 });
    expect(hebrewVerseIn(built.map, 'neh', 7, 68)).toEqual({ chapter: 7, verse: 69 });
    expect(hebrewVerseIn(built.map, 'neh', 7, 69)).toEqual({ chapter: 7, verse: 68 });
    // Isa 64:1 is the second half of Hebrew 63:19
    expect(hebrewVerseIn(built.map, 'isa', 64, 1)).toEqual({ chapter: 63, verse: 19 });
    expect(hebrewVerseIn(built.map, 'isa', 64, 2)).toEqual({ chapter: 64, verse: 1 });
    // 1 Sam 20:42 holds Hebrew 20:42 and 21:1: its first place is its own number, so it is not in the map
    expect(hebrewVerseIn(built.map, '1sa', 20, 42)).toEqual({ chapter: 20, verse: 42 });
    const notes = built.notes.join('\n');
    expect(notes).toContain('num 26:1');
    expect(notes).toContain('neh 7:68');
    expect(notes).toContain('1sa 20:42');
  });

  it('keeps the file small and the same on a second run', () => {
    expect(hebrewMapText(buildHebrewVerseMap(parseTvtms(slice)).map)).toBe(hebrewMapText(built.map));
    expect(hebrewMapText(built.map).endsWith('\n')).toBe(true);
  });
});

describe('the committed map (src/data/hebrewVerseMap.json) and the lookup', () => {
  it.each(CASES)('hebrewVerse(%s, %j) is %j', (book, [chapter, verse], [hChapter, hVerse]) => {
    expect(hebrewVerse(book, chapter, verse)).toEqual({ chapter: hChapter, verse: hVerse });
  });

  it('gives the same place for a verse the map does not hold, a book it does not name and a New Testament verse', () => {
    expect(hebrewVerse('gen', 1, 1)).toEqual({ chapter: 1, verse: 1 });
    // Psalm 23's short title is inside Hebrew verse 1, not a verse of its own: no shift (Psalm 4's, a verse of its own, shifts)
    expect(hebrewVerse('psa', 23, 1)).toEqual({ chapter: 23, verse: 1 });
    expect(hebrewVerse('psa', 4, 1)).toEqual({ chapter: 4, verse: 2 });
    expect(hebrewVerse('jhn', 3, 16)).toEqual({ chapter: 3, verse: 16 });
    expect(hebrewVerse('jol', 2, 27)).toEqual({ chapter: 2, verse: 27 });
    expect(hebrewVerse('jol', 4, 1)).toEqual({ chapter: 4, verse: 1 });
  });

  it('is under 50 KB, names only Old Testament chapters and keeps no run that changes nothing', () => {
    expect(statSync('src/data/hebrewVerseMap.json').size).toBeLessThan(50 * 1024);
    for (const [key, runs] of Object.entries(committed as Record<string, number[][]>)) {
      expect(key).toMatch(/^[a-z0-9]{3} \d+$/);
      const english = Number(key.split(' ')[1]);
      for (const [from, to, chapter, verse] of runs) {
        expect(to).toBeGreaterThanOrEqual(from);
        expect(chapter === english && verse === from).toBe(false);
      }
    }
  });
});
