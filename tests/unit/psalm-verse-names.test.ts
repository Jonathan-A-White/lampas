// tests/unit/psalm-verse-names.test.ts — one psalm's verse is named 'Psalm 23:1', never 'Psalms 23:1' (mw-fnvjof.17.477): the spoken place of a hands-free command
// and the not-held notice of a link, both through the one helper referenceName (src/data/books.ts, mw-fnvjof.17.472).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { BookIndex } from '../../src/data/chapter';
import { DEFAULT_CHAPTER } from '../../src/data/readerChapter';
import { nameOfPlace } from '../../src/handsFree/commands';
import { resolveReference } from '../../src/nav/links';

const index = JSON.parse(readFileSync('public/data/index.json', 'utf8')) as BookIndex;

describe('the spoken place name of a hands-free command', () => {
  it('names one psalm and its verse in the singular', () => {
    expect(nameOfPlace('psa', 23, 1)).toBe('Psalm 23, verse 1');
  });
  it('leaves every other book as it was', () => {
    expect(nameOfPlace('jhn', 3, 16)).toBe('John 3, verse 16');
    expect(nameOfPlace('1jn', 1, undefined)).toBe('1 John 1');
  });
});

describe('the not-held notice of a link', () => {
  it('names the nearest verse of one psalm as Psalm 23:6', () => {
    const opened = resolveReference('Psalm 23:99', index, DEFAULT_CHAPTER);
    expect(opened.notice).toBe('“Psalm 23:99” is not in Lampas; showing Psalm 23:6.');
  });
  it('leaves another book as it was', () => {
    const last = resolveReference('Rom.8.99', index, DEFAULT_CHAPTER).verse;
    expect(resolveReference('Romans 8:99', index, DEFAULT_CHAPTER).notice).toBe(`“Romans 8:99” is not in Lampas; showing Romans 8:${last}.`);
  });
});
