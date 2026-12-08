// tests/unit/lxx-ship-swete-column-chapters.test.ts — the shipped chapters of the sections SWETE_COLUMN_SECTIONS fixes carry Swete's Greek at the verse of the same number (story mw-u2w5klk.611).
// mw-u2w5klk.581 moved Swete's Ezekiel 20:45-49 and 21:1-32 to the English verses of the same number (the table's Greek column, Rahlfs', ends Ezekiel 21 at 37 and has them at 21:1 and 21:6), but a Greek
// chapter is written by lxx:ship, so the data shipped before that story had the old map's verses. This ships the books with the map as it is and reads each shipped verse against Swete's own words, read
// from the raw file: Ezekiel 20:45-49 and 21 (32 verses, 21:1 'Καὶ ἐγένετο λόγος Κυρίου'), Genesis 2:24-3:1 (Greek2), Job 16 and Ecclesiastes 7 (Latin). Second Samuel 19 is the same kind of fix, but
// its choices stop at chapter 13, so it ships no chapter to read yet: add it to CASES when its chapters 18 and 19 ship.
// Needs the raw sources and the four books' Morpheus caches (tests/support/lxx-real-data.ts lxxRealData; Ezekiel 20-21 do not ship without the cache): skipped with the gate's line when they are not on the disk.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runShip } from '../../scripts/lxx/ship';
import { buildMaps, parseTvtms, TVTMS_RAW } from '../../scripts/data/tvtms';
import { lampasRefs, type LampasVerses } from '../../scripts/data/lxxChapter';
import { SWETE, SWETE_VERSIFICATION, SWETE_WORDS, readPinned } from '../../scripts/lxx/sources';
import { bareOf, sweteTokens } from '../../scripts/lxx/swete';
import { lxxRawFile, lxxRealData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';
import { morpheusCacheFile } from '../../scripts/lxx/morpheus';

const real = lxxRealData();

interface Case {
  /** Swete's book ('Eze'), the folder of the shipped book ('eze') and the sections' chapters with the verses to read ([chapter, first, last]) */
  book: string;
  title: string;
  verses: Array<[number, number, number]>;
}
const CASES: Case[] = [
  { book: 'Eze', title: 'Ezekiel 20:45-49 and 21', verses: [[20, 45, 49], [21, 1, 32]] },
  { book: 'Gen', title: 'Genesis 2 and 3:1', verses: [[2, 1, 24], [3, 1, 1]] },
  { book: 'Job', title: 'Job 16', verses: [[16, 1, 23]] },
  { book: 'Ecc', title: 'Ecclesiastes 7', verses: [[7, 1, 30]] },
];

/** a shipped chapter is a Swete chapter: a verse is his number `n`, with the Lampas verse `ref` it stands at */
interface ShippedVerse { n: number; ref: { book: string; chapter: number; verse: number }; g: Array<{ t: string }>; e: Array<{ t: string }> }

// the raw files this test reads itself, besides what the ship reads: a raw directory that lacks one skips it, not ENOENT (mw-fnvjof.17.403)
const TABLE = lxxRawFile(TVTMS_RAW);
const cached = real.run && !!TABLE && CASES.every((c) => existsSync(morpheusCacheFile(real.morpheusDir, c.book.toLowerCase())));

describe.skipIf(!cached)('the shipped chapters of the sections Swete numbers by another column', () => {
  const dirs: string[] = [];
  let out = '';
  let swete: Map<string, string[]>;
  let counts: LampasVerses;
  let maps: ReturnType<typeof buildMaps>;
  beforeAll(async () => {
    out = mkdtempSync(join(tmpdir(), 'lampas-lxx-swete-column-ship-'));
    dirs.push(out);
    await runShip(['--out', out], { rawDir: real.rawDir, morpheusDir: real.morpheusDir, alignDir: '', books: CASES.map((c) => [c.book, c.title] as const) });
    const tokens = sweteTokens(readPinned(real.rawDir, SWETE, SWETE_VERSIFICATION), readPinned(real.rawDir, SWETE, SWETE_WORDS));
    swete = new Map();
    for (const w of tokens.words) swete.set(w.verse, [...(swete.get(w.verse) ?? []), bareOf(w.form)]);
    maps = buildMaps(parseTvtms(readFileSync(TABLE!, 'utf8')));
    const index = JSON.parse(readFileSync(join('public', 'data', 'index.json'), 'utf8')) as { books: Array<{ code: string; lang: string; verses: number[] }> };
    counts = Object.fromEntries(index.books.filter((b) => b.lang === 'hbo').map((b) => [b.code, b.verses]));
  }, 10 * HOOK_TIMEOUT_MS);
  afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

  const shippedChapter = (book: string, chapter: number): ShippedVerse[] =>
    (JSON.parse(readFileSync(join(out, book.toLowerCase(), `${chapter}.json`), 'utf8')) as { verses: ShippedVerse[] }).verses;

  for (const { book, title, verses } of CASES) {
    it(`ships ${title} with each Swete verse's own words, at the Lampas verse the map gives it`, () => {
      for (const [chapter, first, last] of verses) {
        for (let v = first; v <= last; v++) {
          const words = swete.get(`${book}.${chapter}:${v}`) ?? [];
          expect(words.length, `Swete ${book}.${chapter}:${v} has words`).toBeGreaterThan(0);
          const refs = lampasRefs(book.toLowerCase(), chapter, v, maps, counts);
          expect(refs.length, `${book}.${chapter}:${v} has a Lampas verse`).toBeGreaterThan(0);
          const shipped = shippedChapter(book, chapter).find((s) => s.n === v);
          expect(shipped, `shipped ${book}.${chapter}:${v}`).toBeDefined();
          expect(shipped!.g.map((w) => bareOf(w.t)), `the Greek shipped at ${book}.${chapter}:${v}`).toEqual(words);
          expect(shipped!.ref, `the Lampas verse of ${book}.${chapter}:${v}`).toEqual({ book: refs[0].book, chapter: refs[0].chapter, verse: refs[0].verse });
        }
      }
    });
  }

  // the shipped Greek is keyed by Swete's own numbers whatever the map, so the map shows only in a verse's `ref` and in the English standing at it: both pinned here, not read from the map under test
  it("ships Ezekiel 21 as 32 verses, each the Greek of Swete's verse of the same number at the Lampas verse of that number, 21:1 beginning 'Καὶ ἐγένετο λόγος Κυρίου'", () => {
    const verses = shippedChapter('Eze', 21);
    expect(verses.map((v) => v.n)).toEqual(Array.from({ length: 32 }, (_, i) => i + 1));
    for (const v of verses) {
      expect(v.g.map((w) => bareOf(w.t)), `Ezekiel 21:${v.n}`).toEqual(swete.get(`Eze.21:${v.n}`));
      expect(v.ref, `the Lampas verse of Ezekiel 21:${v.n}`).toEqual({ book: 'ezk', chapter: 21, verse: v.n });
    }
    expect(verses[0].g.slice(0, 4).map((w) => w.t).join(' ')).toBe('Καὶ ἐγένετο λόγος Κυρίου');
    const english = (v: ShippedVerse): string => v.e.map((c) => c.t).join(' ');
    expect(english(verses[0])).toMatch(/^And the word of the Lord came to me/);
    expect(english(verses[1])).toMatch(/^Therefore prophesy, son of man/);
    expect(english(verses[31])).toMatch(/^You shall be fuel for fire/);
  });

  it('ships Ezekiel 20:45-49 at the Lampas verses of those numbers, 20:45 beginning the word of the Lord that is 21:1', () => {
    const twenty = shippedChapter('Eze', 20);
    expect(twenty.map((v) => v.n).slice(-5)).toEqual([45, 46, 47, 48, 49]);
    for (let v = 45; v <= 49; v++) expect(twenty[v - 1].ref, `the Lampas verse of Ezekiel 20:${v}`).toEqual({ book: 'ezk', chapter: 20, verse: v });
    expect(twenty[44].g.slice(0, 4).map((w) => w.t).join(' ')).toBe('Καὶ ἐγένετο λόγος Κυρίου');
    expect(twenty[45].e.map((c) => c.t).join(' ')).toMatch(/^Son of man, set your face against Thaeman/);
  });
});
