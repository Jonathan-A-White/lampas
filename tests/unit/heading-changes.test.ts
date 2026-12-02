// The headings' changes file (data/headings/changes.tsv, scripts/data/headingChanges.ts, mw-fnvjof.17.382): the stock headings are the Berean Standard Bible table's; every change we make is one row, with its why.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyHeadingChanges, parseHeadingChanges } from '../../scripts/data/headingChanges';
import { buildOt, otLexicon, type BuiltChapter } from '../../scripts/data-build-ot';
import type { TableVerse } from '../../scripts/data/bereanTable';
import type { Chapter } from '../../src/data/chapter';

const verse = (n: number, heading = ''): TableVerse => ({ book: 'Isaiah', chapter: 4, n, words: [], heading });
const isaiah4 = (): TableVerse[] => [verse(1, 'A Remnant in Zion'), verse(2), verse(3)];
const header = 'ref\tchange\tfrom\tto\twhy\n';
const move = 'Isaiah 4:1\tmove\tA Remnant in Zion\tIsaiah 4:2\t4:1 closes the judgement on the daughters of Zion begun at 3:16.\n';

describe('the headings\' changes file', () => {
  it('has the Isaiah 4 move, with its why', () => {
    const rows = parseHeadingChanges(readFileSync('data/headings/changes.tsv', 'utf8'));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ ref: 'Isaiah 4:1', change: 'move', from: 'A Remnant in Zion', to: 'Isaiah 4:2' });
    expect(rows[0].why).toMatch(/3:16/);
  });

  it('moves a heading to the verse the row names', () => {
    const verses = isaiah4();
    applyHeadingChanges(parseHeadingChanges(header + move), 'Isaiah', 4, verses);
    expect(verses.map((v) => v.heading)).toEqual(['', 'A Remnant in Zion', '']);
  });

  it('renames, adds and removes', () => {
    const verses = isaiah4();
    const rows = parseHeadingChanges(
      header + 'Isaiah 4:1\trename\tA Remnant in Zion\tThe Remnant\tbecause.\nIsaiah 4:3\tadd\t\tHoly\tbecause.\n',
    );
    applyHeadingChanges(rows, 'Isaiah', 4, verses);
    expect(verses.map((v) => v.heading)).toEqual(['The Remnant', '', 'Holy']);
    applyHeadingChanges(parseHeadingChanges(header + 'Isaiah 4:3\tremove\tHoly\t\tbecause.\n'), 'Isaiah', 4, verses);
    expect(verses.map((v) => v.heading)).toEqual(['The Remnant', '', '']);
  });

  it('fails, naming the row, when its from is no longer the stock heading', () => {
    const verses = [verse(1, 'The Remnant of Zion'), verse(2), verse(3)];
    expect(() => applyHeadingChanges(parseHeadingChanges(header + move), 'Isaiah', 4, verses)).toThrow(/Isaiah 4:1.*A Remnant in Zion.*The Remnant of Zion/);
  });

  it('fails on a row with no why, an unknown change or a move onto a verse that has a heading', () => {
    expect(() => parseHeadingChanges(header + 'Isaiah 4:1\tmove\tA Remnant in Zion\tIsaiah 4:2\t\n')).toThrow(/why/);
    expect(() => parseHeadingChanges(header + 'Isaiah 4:1\tshift\tx\ty\tz\n')).toThrow(/shift/);
    const verses = [verse(1, 'A Remnant in Zion'), verse(2, 'Other'), verse(3)];
    expect(() => applyHeadingChanges(parseHeadingChanges(header + move), 'Isaiah', 4, verses)).toThrow(/Isaiah 4:2.*Other/);
  });

  it('leaves a chapter no row names alone, and stops a row that names a New Testament book', () => {
    const verses = [verse(1, 'A'), verse(2)];
    applyHeadingChanges(parseHeadingChanges(header + move), 'Genesis', 1, verses);
    expect(verses.map((v) => v.heading)).toEqual(['A', '']);
    expect(() => parseHeadingChanges(header + 'John 1:1\tremove\tx\t\tbecause.\n', { books: ['Isaiah'] })).toThrow(/John/);
  });

  it('is applied by the Old Testament build: the move shows on the chapter the build writes', async () => {
    const table = readFileSync('tests/fixtures/data/bsb_tables_slice.tsv', 'utf8');
    const lex = otLexicon(readFileSync('tests/fixtures/data/tbesh_slice.txt', 'utf8'));
    const run = async (changes: string): Promise<Chapter> => {
      const chapters: BuiltChapter[] = [];
      await buildOt(table.split(/\r?\n/), lex, (c) => void chapters.push(c), { headingChanges: parseHeadingChanges(changes) });
      return chapters.find((c) => c.path === 'gen/1.json')!.chapter;
    };
    const stock = await run(header);
    expect(stock.verses[0].h).toBe('The Creation');
    const moved = await run(header + 'Genesis 1:1\tmove\tThe Creation\tGenesis 1:2\tfor the test.\n');
    expect(moved.verses[0].h).toBeUndefined();
    expect(moved.verses[1].h).toBe('The Creation');
    await expect(run(header + 'Genesis 1:1\tmove\tThe Making\tGenesis 1:2\tfor the test.\n')).rejects.toThrow(/Genesis 1:1/);
  });
});
