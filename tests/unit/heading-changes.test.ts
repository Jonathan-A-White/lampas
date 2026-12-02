// The heading changes (mw-fnvjof.17.382): the Old Testament's section headings are the Berean Standard Bible tables' (column 13), and data/headings/changes.tsv is the one file of
// where we change one, each row with its why. The build applies the file after the table's column is read (scripts/data/bereanTable.ts applyHeadingChanges, scripts/data-build-ot.ts).
// The table is not in a checkout, so the shipped files are checked against the rows, and the build's own handling on the Genesis slice.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyHeadingChanges, parseHeadingChanges, type HeadingChange, type TableVerse } from '../../scripts/data/bereanTable';
import { buildOt, otLexicon } from '../../scripts/data-build-ot';
import type { BookInfo, Chapter } from '../../src/data/chapter';

const FILE = 'data/headings/changes.tsv';
const HEADER = 'ref\tchange\tfrom\tto\twhy';
const rows = (...lines: string[]): string => [HEADER, ...lines].join('\n');
const verse = (n: number, heading = ''): TableVerse => ({ book: 'Isaiah', chapter: 4, n, words: [], heading });
const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;

describe('parseHeadingChanges', () => {
  it('reads a row into its reference, change, from, to and why, and skips comment and blank lines', () => {
    const got = parseHeadingChanges(['# a comment', '', HEADER, 'Isaiah 4:1\tmove\tA Remnant in Zion\tIsaiah 4:2\tBecause it fits.', ''].join('\n'), 'x.tsv');
    expect(got).toEqual<HeadingChange[]>([{ ref: 'Isaiah 4:1', change: 'move', from: 'A Remnant in Zion', to: 'Isaiah 4:2', why: 'Because it fits.', where: 'x.tsv line 4' }]);
  });

  it('refuses a row with no why, an unknown change, a bad reference or a header that is not the file\'s', () => {
    expect(() => parseHeadingChanges(rows('Isaiah 4:1\tmove\tA\tIsaiah 4:2\t'), 'x.tsv')).toThrow(/x\.tsv line 2.*why/);
    expect(() => parseHeadingChanges(rows('Isaiah 4:1\tshuffle\tA\tB\tbecause'), 'x.tsv')).toThrow(/x\.tsv line 2.*shuffle/);
    expect(() => parseHeadingChanges(rows('Isaiah four\tmove\tA\tIsaiah 4:2\tbecause'), 'x.tsv')).toThrow(/x\.tsv line 2.*reference/);
    expect(() => parseHeadingChanges('ref\tchange\n', 'x.tsv')).toThrow(/header/);
  });
});

describe('applyHeadingChanges', () => {
  const move: HeadingChange = { ref: 'Isaiah 4:1', change: 'move', from: 'A Remnant in Zion', to: 'Isaiah 4:2', why: 'because', where: 'x.tsv line 2' };

  it('moves a heading from one verse to the next', () => {
    const verses = [verse(1, 'A Remnant in Zion'), verse(2), verse(3)];
    expect(applyHeadingChanges([move], 'Isaiah', 4, verses)).toBe(1);
    expect(verses.map((v) => v.heading)).toEqual(['', 'A Remnant in Zion', '']);
  });

  it('fails, naming the row, when the stock heading is not the row\'s from', () => {
    const verses = [verse(1, 'A Remnant in Judah'), verse(2)];
    expect(() => applyHeadingChanges([move], 'Isaiah', 4, verses)).toThrow(/x\.tsv line 2.*Isaiah 4:1.*A Remnant in Zion.*A Remnant in Judah/);
    expect(() => applyHeadingChanges([move], 'Isaiah', 4, [verse(1), verse(2)])).toThrow(/x\.tsv line 2.*Isaiah 4:1/);
  });

  it('fails when a move would land on a verse that has a heading, or on a verse the chapter lacks', () => {
    expect(() => applyHeadingChanges([move], 'Isaiah', 4, [verse(1, 'A Remnant in Zion'), verse(2, 'Another')])).toThrow(/x\.tsv line 2.*Isaiah 4:2/);
    expect(() => applyHeadingChanges([move], 'Isaiah', 4, [verse(1, 'A Remnant in Zion')])).toThrow(/x\.tsv line 2.*Isaiah 4:2/);
    expect(() => applyHeadingChanges([{ ...move, to: 'Isaiah 5:1' }], 'Isaiah', 4, [verse(1, 'A Remnant in Zion')])).toThrow(/x\.tsv line 2.*chapter/);
  });

  it('renames, adds and removes', () => {
    const verses = [verse(1, 'Old'), verse(2), verse(3, 'Gone')];
    const n = applyHeadingChanges(
      [
        { ref: 'Isaiah 4:1', change: 'rename', from: 'Old', to: 'New', why: 'w', where: 'a line 2' },
        { ref: 'Isaiah 4:2', change: 'add', from: '', to: 'Added', why: 'w', where: 'a line 3' },
        { ref: 'Isaiah 4:3', change: 'remove', from: 'Gone', to: '', why: 'w', where: 'a line 4' },
      ],
      'Isaiah',
      4,
      verses,
    );
    expect(n).toBe(3);
    expect(verses.map((v) => v.heading)).toEqual(['New', 'Added', '']);
  });

  it('leaves alone the rows of other chapters', () => {
    const verses = [verse(1, 'A Remnant in Zion'), verse(2)];
    expect(applyHeadingChanges([{ ...move, ref: 'Isaiah 5:1', to: 'Isaiah 5:2' }], 'Isaiah', 4, verses)).toBe(0);
    expect(verses.map((v) => v.heading)).toEqual(['A Remnant in Zion', '']);
  });
});

describe('the build applies the changes after reading the table', () => {
  const table = readFileSync('tests/fixtures/data/bsb_tables_slice.tsv', 'utf8').split(/\r?\n/);
  const lex = otLexicon(readFileSync('tests/fixtures/data/tbesh_slice.txt', 'utf8'));
  const build = async (changes: HeadingChange[]) => {
    const chapters: { path: string; chapter: Chapter }[] = [];
    await buildOt(table, lex, (c) => void chapters.push(c), { headingChanges: changes });
    return chapters;
  };
  const heads = (chapters: { path: string; chapter: Chapter }[], path: string) => chapters.find((c) => c.path === path)!.chapter.verses.map((v) => v.h ?? '');

  it('puts Genesis 1:3\'s heading on 1:4 when a row says so', async () => {
    const stock = heads(await build([]), 'gen/1.json');
    expect(stock.slice(0, 5)).toEqual(['The Creation', '', 'The First Day', '', '']);
    const changed = heads(await build([{ ref: 'Genesis 1:3', change: 'move', from: 'The First Day', to: 'Genesis 1:4', why: 'test', where: 't line 2' }]), 'gen/1.json');
    expect(changed.slice(0, 5)).toEqual(['The Creation', '', '', 'The First Day', '']);
  });

  it('stops, naming the row, when the table\'s heading is not the row\'s from', async () => {
    await expect(build([{ ref: 'Genesis 1:3', change: 'move', from: 'The Second Day', to: 'Genesis 1:4', why: 'test', where: 't line 2' }])).rejects.toThrow(/t line 2.*Genesis 1:3.*The Second Day.*The First Day/);
  });
});

describe(FILE, () => {
  const changes = parseHeadingChanges(readFileSync(FILE, 'utf8'), FILE);

  it('holds Isaiah 4\'s move, with a why that says what 4:1 closes', () => {
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ ref: 'Isaiah 4:1', change: 'move', from: 'A Remnant in Zion', to: 'Isaiah 4:2' });
    expect(changes[0].why).toMatch(/3:16/);
  });

  it('is what public/data/isa/4.json shows: the heading on verse 2 and none on verse 1', () => {
    const isa4 = readJson<Chapter>('public/data/isa/4.json');
    expect(isa4.verses.map((v) => v.h ?? '')).toEqual(['', 'A Remnant in Zion', '', '', '', '']);
    const isa3 = readJson<Chapter>('public/data/isa/3.json');
    expect(isa3.verses.find((v) => v.n === 16)?.h).toBe('A Warning to the Daughters of Zion');
    expect(isa3.verses.filter((v) => v.h).map((v) => v.n)).toEqual([1, 16]);
  });

  it('has its chapter\'s fingerprint in index.json: the phone fetches the chapter again', () => {
    const index = readJson<{ books: BookInfo[] }>('public/data/index.json');
    const isa = index.books.find((b) => b.code === 'isa')!;
    const bytes = readFileSync('public/data/isa/4.json', 'utf8');
    // the fingerprint is the first 12 hex of the SHA-256 of JSON.stringify(chapter), which is the file's own text
    expect(isa.fingerprints[3]).toBe(createHash('sha256').update(JSON.stringify(JSON.parse(bytes))).digest('hex').slice(0, 12));
  });
});
