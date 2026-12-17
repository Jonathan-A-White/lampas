// tests/unit/psalm-one-helper.test.ts — mw-fnvjof.17.472: one helper (referenceName, src/data/books.ts) names one psalm 'Psalm' wherever a verse is named; a chapter title with no verse keeps 'Psalms' (mw-fnvjof.17.474).
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { referenceName } from '../../src/data/books';
import { titleOfOne } from '../../src/data/passage';
import type { Chapter } from '../../src/data/chapter';
import { placeName } from '../../src/maps/placeName';
import { refText } from '../../src/sermons/forTutor';
import { fetchOutcome } from '../../src/services/talkFetch';
import { copyReference } from '../../src/copy/format';
import { stubChapterFetch } from '../support/chapter-fetch';

const psa23 = JSON.parse(readFileSync('public/data/psa/23.json', 'utf8')) as Chapter;

beforeEach(() => {
  stubChapterFetch();
});

describe('the one helper', () => {
  it("names a psalm 'Psalm' with or without its chapter, and leaves every other book as it was", () => {
    expect(referenceName('Psalms 23')).toBe('Psalm 23');
    expect(referenceName('Psalms')).toBe('Psalm');
    expect(referenceName('Romans 8')).toBe('Romans 8');
    expect(referenceName('1 John 1')).toBe('1 John 1');
    expect(titleOfOne('Psalms 23')).toBe('Psalm 23');
  });
});

describe('a verse of a psalm is named Psalm wherever it is named', () => {
  it("a map's place: 'Psalm 23:1', 'Psalm 23:1-3'; the chapter alone keeps the book's name", () => {
    expect(placeName({ book: 'psa', chapter: 23, from: 1 })).toBe('Psalm 23:1');
    expect(placeName({ book: 'psa', chapter: 23, from: 1, to: 3 })).toBe('Psalm 23:1-3');
    expect(placeName({ book: 'psa', chapter: 23 })).toBe('Psalms 23');
    expect(placeName({ book: 'rom', chapter: 8, from: 1 })).toBe('Romans 8:1');
  });

  it("a sermon's preaching text: 'Psalm 23:1'", () => {
    expect(refText({ book: 'psa', chapter: 23, from: 1, to: 1 })).toBe('Psalm 23:1');
    expect(refText({ book: 'psa', chapter: 23, from: 1, to: 6 })).toBe('Psalm 23:1-6');
    expect(refText({ book: 'rom', chapter: 5, from: 6, to: 11 })).toBe('Romans 5:6-11');
  });

  it("a tutor fetch of 'Psalm 23:1' is held as 'Psalm 23:1' and reported read", async () => {
    const outcome = await fetchOutcome(['Psalm 23:1']);
    expect(outcome.read.map((p) => p.reference)).toEqual(['Psalm 23:1']);
    expect(outcome.unread).toEqual([]);
  });

  it("Copy names several units of one psalm 'Psalm 23:1-…'", () => {
    const unit = { kind: 'verse' as const, book: psa23.book, chapter: 23, verses: [psa23.verses[0]] };
    expect(copyReference(unit as never)).toBe('Psalm 23:1');
  });
});
