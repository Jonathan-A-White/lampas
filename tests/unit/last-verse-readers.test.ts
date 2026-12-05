// tests/unit/last-verse-readers.test.ts — the readers of a chapter's end that were not moved onto src/data/lastVerse.ts by mw-u2w5klk.567 take Nehemiah 7:73 (mw-u2w5klk.592).
// Nehemiah 7 has 72 verses and no 7:68, so it ends at 7:73; Luke 17 (no 17:36), Acts 8 (no 8:37), 15 (no 15:34) and 24 (no 24:7) are the same: the index's count is one short of the last number.
// Every reader below was asserted to take the count as the last verse before; each also holds a chapter whose count IS its last number, so a reader cannot pass by taking everything.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { BookIndex, Chapter } from '../../src/data/chapter';
import { parseGoal } from '../../src/data/goal';
import { hasVerse, lastVerseOf } from '../../src/data/lastVerse';
import { referencesTyped } from '../../src/lists/editRefs';
import { resolveReference } from '../../src/nav/links';
import { findReferences, referenceSpans } from '../../src/nav/refsInText';
import { placeOf } from '../../src/resources/tutorLinks';
import { parseOsisRef } from '../../src/sermons/osis';
import { versesNamed } from '../../src/services/talkVerses';
import { tagReferences } from '../../src/reftagger/tagger';

const index = JSON.parse(readFileSync('public/data/index.json', 'utf8')) as BookIndex;
const counts = (code: string): readonly number[] | undefined => index.books.find((b) => b.code === code)?.verses;
const chapterFile = (book: string, n: number) => JSON.parse(readFileSync(`public/data/${book}/${n}.json`, 'utf8')) as Chapter;

describe('the chapters whose last verse number is past the index count', () => {
  it('lastVerseOf agrees with every chapter file, for each chapter the files leave a verse out of', () => {
    for (const [book, chapter] of [['neh', 7], ['luk', 17], ['act', 8], ['act', 15], ['act', 24]] as const) {
      const numbers = chapterFile(book, chapter).verses.map((v) => v.n);
      expect(lastVerseOf(book, chapter)).toBe(Math.max(...numbers));
      for (let n = 1; n <= lastVerseOf(book, chapter); n++) expect(hasVerse(book, chapter, n)).toBe(numbers.includes(n));
    }
  });
});

describe("Nehemiah 7:73 is taken by the readers outside the last-verse pattern", () => {
  it('src/lists/editRefs.ts: typed text naming it is a reference to 7:73', () => {
    expect(referencesTyped('Nehemiah 7:73')).toMatchObject([{ book: 'neh', chapter: 7, verse: 73 }]);
  });

  it('src/nav/refsInText.ts: the text names it, a range to it and a list ending at it', () => {
    expect(findReferences('see Nehemiah 7:73')).toMatchObject([{ book: 'neh', chapter: 7, verse: 73 }]);
    expect(findReferences('see Nehemiah 7:70-73')).toMatchObject([{ book: 'neh', chapter: 7, verse: 70, lastVerse: 73 }]);
    expect(referenceSpans('see Nehemiah 7:73')).toHaveLength(1);
  });

  it('src/services/talkVerses.ts: a talk on Nehemiah 7 names 7:73 and the range to it', () => {
    const neh7 = chapterFile('neh', 7);
    expect([...new Set(versesNamed(neh7, 'What does Nehemiah 7:73 say?'))]).toEqual([73]);
    expect([...new Set(versesNamed(neh7, 'Read Neh 7:71-73'))]).toEqual([71, 72, 73]);
    expect(versesNamed(chapterFile('neh', 6), 'Neh 7:73')).toEqual([]);
  });

  it('src/reftagger/tagger.ts: the blog link for 7:73 is made', () => {
    const root = document.createElement('div');
    root.textContent = 'He wrote in Nehemiah 7:73 that';
    expect(tagReferences(root)).toBe(1);
    expect(root.querySelector('a')?.href).toContain('Neh.7.73');
  });

  it('src/sermons/osis.ts: Neh.7.73 and a range to it are held, and 7.74 is refused', () => {
    expect(parseOsisRef('Neh.7.73', counts)).toMatchObject({ ok: true, parts: [{ book: 'neh', from: 73 }] });
    expect(parseOsisRef('Neh.7.70-Neh.7.73', counts)).toMatchObject({ ok: true });
    expect(parseOsisRef('Neh.7', counts)).toMatchObject({ ok: true, parts: [{ to: 73 }] });
    expect(parseOsisRef('Neh.7.74', counts)).toMatchObject({ ok: false });
  });
});

describe('the readers that took the index count as the last verse, still outside the five (the sweep of .verses[)', () => {
  it('src/nav/links.ts: a link to Nehemiah 7:73 opens 7:73, to 7:74 the last verse with a notice', () => {
    const fallback = { book: 'jhn', chapter: 1, title: 'John 1' };
    expect(resolveReference('Nehemiah 7:73', index, fallback)).toMatchObject({ book: 'neh', chapter: 7, verse: 73, notice: null });
    expect(resolveReference('Nehemiah 7:70-73', index, fallback)).toMatchObject({ verse: 70, to: 73, notice: null });
    expect(resolveReference('Nehemiah 7:74', index, fallback)).toMatchObject({ verse: 73 });
    expect(resolveReference('Luke 17:37', index, fallback)).toMatchObject({ book: 'luk', chapter: 17, verse: 37, notice: null });
  });

  it('src/data/goal.ts: a goal of Nehemiah 7:73 is held, and 7:74 is not', () => {
    expect(parseGoal('Nehemiah 7:73', index)).toEqual({ book: 'neh', chapter: 7, verse: 73 });
    expect(parseGoal('Nehemiah 7:74', index)).toBeUndefined();
    expect(parseGoal('Acts 8:40', index)).toEqual({ book: 'act', chapter: 8, verse: 40 });
  });

  it('src/resources/tutorLinks.ts: the tutor place of Luke 17:37 and Acts 8:40 is held, 17:38 is not', () => {
    expect(placeOf('Luke 17:37')).toMatchObject({ book: 'luk', chapter: 17, verse: 37 });
    expect(placeOf('Acts 8:40')).toMatchObject({ book: 'act', chapter: 8, verse: 40 });
    expect(placeOf('Luke 17:38')).toBeNull();
  });
});
