// tests/unit/teach-sheet-psalm.test.tsx — the new-words teach sheet names its verse the way the app names one psalm's verse: 'Psalm 23:1', never 'Psalms 23:1' (mw-fnvjof.17.488).
import { cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import type { Candidate } from '../../src/data/frontier';
import { TeachSheet } from '../../src/TeachSheet';

afterEach(cleanup);

describe('the teach sheet’s reference (mw-fnvjof.17.488)', () => {
  const psalm = JSON.parse(readFileSync('public/data/psa/23.json', 'utf8')) as Chapter;
  const first = psalm.verses[0].g[0];
  const candidate: Candidate = { strongs: first.s, lemma: first.l.normalize('NFC'), gloss: 'psalm', count: 1, verses: [psalm.verses[0].n] };

  it('reads "Psalm 23:1" for a psalm, though the chapter’s title is "Psalms 23"', async () => {
    render(<TeachSheet chapter={psalm} title="Psalms 23" candidates={[candidate]} solid={new Set()} onClose={() => undefined} onShowVerse={() => undefined} />);
    expect((await screen.findByTestId('teach-verse-link')).textContent).toBe('Psalm 23:1');
  });

  it('keeps every other book’s name: "Romans 8:9"', async () => {
    const romans = JSON.parse(readFileSync('public/data/rom/8.json', 'utf8')) as Chapter;
    const word = romans.verses.find((v) => v.n === 9)!.g.find((w) => w.l.normalize('NFC') === 'αὐτός')!;
    const one: Candidate = { strongs: word.s, lemma: 'αὐτός', gloss: 'it', count: 5000, verses: [9] };
    render(<TeachSheet chapter={romans} title="Romans 8" candidates={[one]} solid={new Set()} onClose={() => undefined} onShowVerse={() => undefined} />);
    expect((await screen.findByTestId('teach-verse-link')).textContent).toMatch(/^Romans 8:\d+$/);
  });
});
