// tests/unit/share-psalm-name.test.ts — mw-fnvjof.17.471: Share to Lampas's talk label, the exchange's reference and the talk's scope title name one psalm in the
// singular ('Psalm 23:1', as the Verse view's heading does, mw-fnvjof.17.463); a whole chapter of the book keeps 'Psalms 23', and any other book keeps its name.
import { describe, expect, it } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { exchangeReference } from '../../src/share/exchange';
import { bibleScope } from '../../src/share/talkScope';
import { talkLabel } from '../../src/share/talkPlace';
import { scopeTitle } from '../../src/services/talk';

const chapter = { verses: [{ n: 1, g: [], e: [] }, { n: 2, g: [], e: [] }] } as unknown as Chapter;
const scopeOf = (ref: string, book: string, number: number, unit: string | null) =>
  bibleScope({ kind: 'bible', book, chapter: number, unit, quiz: ref.endsWith(':quiz') }, chapter, []);

describe('a psalm verse is named in the singular', () => {
  it('the talk label of Psalm 23 verse 1 reads "Psalm 23:1"', () => {
    expect(talkLabel('psa.23.1')).toBe('Psalm 23:1');
    expect(talkLabel('psa.23.1-2')).toBe('Psalm 23:1-2');
    expect(talkLabel('psa.23.1-2:quiz')).toBe('Quiz on Psalm 23:1-2');
  });

  it('the talk scope of Psalm 23 verse 1 is titled so that scopeTitle reads "Psalm 23:1"', () => {
    const scope = scopeOf('psa.23.1', 'psa', 23, '1');
    expect(scope && scopeTitle(scope)).toBe('Psalm 23:1');
  });

  it('a whole psalm and another book keep their names', () => {
    expect(talkLabel('psa.23')).toBe('Psalms 23');
    expect(talkLabel('rom.8.28')).toBe('Romans 8:28');
    expect(exchangeReference('rom.8.28').label).toBe('Romans 8:28');
    expect(scopeOf('psa.23', 'psa', 23, null)?.title).toBe('Psalms 23');
  });
});
