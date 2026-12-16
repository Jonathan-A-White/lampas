// Where each letter of cross-references stands in a verse (mw-fnvjof.17.429, src/xrefs/letters.ts; docs/design/cross-references.md 'The letters in the text', 'A verse, or a phrase'):
// pure, over the committed chapters (public/data), the Septuagint fixtures (tests/fixtures/data-lxx) and the committed book files (public/xrefs).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Verse } from '../../src/data/chapter';
import { cutChunk, groupsOf, lettersOf, septuagintGroups, type XrefLetterAt } from '../../src/xrefs/letters';
import type { XrefBookFile } from '../../src/xrefs/load';

const verseOf = (file: string, n: number): Verse => (JSON.parse(readFileSync(file, 'utf8')) as { verses: Verse[] }).verses.find((v) => v.n === n)!;
const book = (code: string): XrefBookFile => JSON.parse(readFileSync(`public/xrefs/${code}.json`, 'utf8')) as XrefBookFile;

const ezra = verseOf('public/data/ezr/3.json', 11);
const ezraGroups = groupsOf(book('ezr'), 3, 11);
const john = verseOf('public/data/jhn/3.json', 16);
const johnGroups = groupsOf(book('jhn'), 3, 16);

/** The English text a letter stands before: the rest of its chunk from the cut on. */
const englishAfter = (verse: Verse, letter: XrefLetterAt): string => {
  if (letter.at.kind !== 'chunk') throw new Error(`not at a chunk: ${letter.at.kind}`);
  return verse.e[letter.at.chunk].t.slice(letter.at.offset);
};

describe('Ezra 3:11 in English', () => {
  const letters = lettersOf(ezra, ezraGroups, 'english');

  it('gives a, b, c, d before "sang", "He", "great" and "foundation"', () => {
    expect(letters.map((l) => l.letter)).toEqual(['a', 'b', 'c', 'd']);
    expect(letters.map((l) => englishAfter(ezra, l).split(/\s+/)[0])).toEqual(['sang', 'He', 'great', 'foundation']);
    expect(letters.map((l) => l.groups)).toEqual([[0], [1], [2], [3]]);
  });

  it('names each letter by its phrase and its count of passages', () => {
    expect(letters[0].label).toBe('Cross-references: sang responsively, 5 passages');
    expect(letters[2].label).toBe('Cross-references: great shout of praise, 8 passages');
  });

  it('cuts the run "And they sang responsively" in two parts at "sang"', () => {
    expect(letters[0].at).toEqual({ kind: 'chunk', chunk: 0, offset: 9 });
    const parts = cutChunk(ezra.e[0], 9);
    expect(parts?.map((p) => p.t)).toEqual(['And they', 'sang responsively']);
    // both parts are of the one run: the Greek (Hebrew) words they render are the run's
    expect(parts?.map((p) => p.g)).toEqual([[0], [0]]);
  });

  it('starts "He is good" at its run, with no cut', () => {
    expect(letters[1].at).toEqual({ kind: 'chunk', chunk: 5, offset: 0 });
  });

  it('washes the phrase: from the cut to the end of the phrase, run by run', () => {
    expect(letters[0].wash).toEqual({ chunks: [{ chunk: 0, from: 9, to: 26 }] });
    // 'great shout of praise': the end of 'gave a great', then 'shout' and 'of praise'
    expect(letters[2].wash).toEqual({ chunks: [{ chunk: 13, from: 7, to: 12 }, { chunk: 14, from: 0, to: 5 }, { chunk: 15, from: 0, to: 9 }] });
  });
});

describe('Ezra 3:11 in Hebrew', () => {
  const letters = lettersOf(ezra, ezraGroups, 'greek');

  it('puts each letter before the first Hebrew word under its phrase, in the text’s order', () => {
    expect(letters.map((l) => l.letter)).toEqual(['a', 'b', 'c', 'd']);
    expect(letters.map((l) => l.at)).toEqual([
      { kind: 'word', word: 0 },
      { kind: 'word', word: 5 },
      { kind: 'word', word: 13 },
      { kind: 'word', word: 18 },
    ]);
    expect(ezra.g[letters[2].at.kind === 'word' ? letters[2].at.word : -1].t).toBe('הֵרִיעוּ֩');
  });

  it('washes the Hebrew words under the phrase', () => {
    expect(letters[2].wash).toEqual({ words: [13, 14, 15, 16] });
  });
});

describe('John 3:16 in Greek', () => {
  it('puts each letter before the first Greek word under its phrase, in the text’s order', () => {
    const letters = lettersOf(john, johnGroups, 'greek');
    expect(letters.map((l) => l.letter)).toEqual(['a', 'b', 'c']);
    expect(letters.map((l) => (l.at.kind === 'word' ? john.g[l.at.word].t : l.at.kind))).toEqual(['Οὕτως', 'υἱὸν', 'πᾶς']);
  });

  it('in English cuts "He gave" at "gave"', () => {
    const letters = lettersOf(john, johnGroups, 'english');
    expect(letters.map((l) => englishAfter(john, l).split(/\s+/)[0])).toEqual(['God', 'gave', 'everyone']);
    expect(letters[1].at).toEqual({ kind: 'chunk', chunk: 7, offset: 3 });
  });
});

describe('the Weave', () => {
  it('places the letters as English does', () => {
    expect(lettersOf(ezra, ezraGroups, 'weave')).toEqual(lettersOf(ezra, ezraGroups, 'english'));
    expect(lettersOf(john, johnGroups, 'weave')).toEqual(lettersOf(john, johnGroups, 'english'));
  });
});

describe('the groups of a verse that have no place', () => {
  const placed = ezraGroups.slice(0, 2);
  const groups = [
    { p: 'a phrase the English words otherwise', r: [[19, 100, 5] as [number, number, number]] },
    { r: [[18, 1, 1] as [number, number, number], [18, 2, 1] as [number, number, number]] },
    ...placed,
  ];

  it('share one letter straight after the verse number, the first, in every view', () => {
    for (const view of ['english', 'weave', 'greek'] as const) {
      const letters = lettersOf(ezra, groups, view);
      expect(letters.map((l) => l.letter), view).toEqual(['a', 'b', 'c']);
      expect(letters[0].at, view).toEqual({ kind: 'number' });
      expect(letters[0].groups, view).toEqual([0, 1]);
      expect(letters[0].wash, view).toBeNull();
      expect(letters[0].label).toBe('Cross-references: a phrase the English words otherwise, 3 passages');
    }
  });

  it('a phrase not found in the verse (a place past its English) joins them', () => {
    const lost = [{ p: 'not here', at: [40, 0, 8] as [number, number, number], r: [[1, 1, 1] as [number, number, number]] }, ...placed];
    const letters = lettersOf(ezra, lost, 'english');
    expect(letters.map((l) => l.at.kind)).toEqual(['number', 'chunk', 'chunk']);
    expect(letters[0].groups).toEqual([0]);
  });
});

describe('a Septuagint chapter', () => {
  const psalms = book('psa');
  const fileOf = (code: string) => (code === 'psa' ? psalms : undefined);

  it('gives one letter a verse, found by the Lampas verse it answers', () => {
    // Greek Psalm 9:22 is Lampas's Psalm 10:1
    const verse = verseOf('tests/fixtures/data-lxx/psa/9.json', 22);
    expect(verse.ref).toEqual({ book: 'psa', chapter: 10, verse: 1 });
    const groups = septuagintGroups(verse, fileOf);
    expect(groups).toEqual(groupsOf(psalms, 10, 1));
    expect(groups.length).toBe(2);
    for (const view of ['english', 'greek'] as const) {
      const letters = lettersOf(verse, groups, view, { septuagint: true });
      expect(letters.length, view).toBe(1);
      expect(letters[0]).toMatchObject({ letter: 'a', groups: [0, 1], at: { kind: 'number' }, wash: null });
      expect(letters[0].label).toBe('Cross-references: stand far off; You hide, 11 passages');
    }
  });

  it('Greek Psalm 22:1 has the letter of Psalm 23:1, and a verse Lampas has none for has none', () => {
    const verse = verseOf('tests/fixtures/data-lxx/psa/22.json', 1);
    expect(septuagintGroups(verse, fileOf)).toEqual(groupsOf(psalms, 23, 1));
    expect(lettersOf({ ...verse, ref: 'none' }, septuagintGroups({ ...verse, ref: 'none' }, fileOf), 'english', { septuagint: true })).toEqual([]);
  });
});

describe('a verse with no groups', () => {
  it('has no letter', () => {
    expect(lettersOf(ezra, [], 'english')).toEqual([]);
    expect(groupsOf(book('ezr'), 3, 6)).toEqual([]);
  });
});
