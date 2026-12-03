// A choices row for a word that is no longer pending (the derivation settled it since, or its reference is not in the book) is dead weight: applyChoices only returns it as `unused`, and nothing else checked for it, so
// they piled up (story mw-u2w5klk.459: 137 rows in 22 books; its fold .460 asked for the guard). Every book that has a choices file is read here against its real derived pending words, with its Morpheus cache and
// without it (40 of the 137 settle a word on a host with no cache, and are kept), and none has a row unused both ways.
// The rows are the committed ones; when the pinned sources and the Morpheus cache are not on the disk (tests/support/lxx-real-data.ts) the real-data test is skipped and the gate's log says so.
// A second, plain test proves the guard itself: a row for a word that is not pending is named, a row for a pending word is not.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { applyChoices, readChoices, readChoiceDir, unusedChoiceLines } from '../../scripts/lxx/choices';
import { deriveBook, loadInput, train, type DeriveInput } from '../../scripts/lxx/derive';
import { readMorpheusCache } from '../../scripts/lxx/morpheus';
import { CHOICES_DIR, keptChoiceLines, keptChoices, parseArgs, unusedChoices } from '../../scripts/lxx/release';
import { lxxRealData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();

describe('the unused rows of a choices file are named', () => {
  const pending = [{ ref: 'Tst.1:1#1', candidates: [], notes: [] }];

  it('names a row whose word is not pending, and only that row', () => {
    const rows = readChoices('Tst.1:1#1\tN-NSM\tΔαυείδ\tguess\nTst.1:1#2\tN-ASM\tΔαυείδ\t\n', 'tst-01.tsv');
    const got = applyChoices(pending as never, rows);
    expect(got.unused).toEqual(['Tst.1:1#2']);
    expect(unusedChoiceLines(got.unused, rows)).toEqual(['unused choice Tst.1:1#2 (N-ASM Δαυείδ): its word is not pending']);
  });

  it('keeps a row the cache settles when the book without the cache still needs it, and names it when neither does', () => {
    const rows = readChoices('Tst.1:1#1\tN-NSM\tΔαυείδ\tguess\nTst.1:1#2\tN-ASM\tΔαυείδ\t\n', 'tst-01.tsv');
    const withCache = { pending: [] } as never;
    const bareNeeds = { pending: [{ ref: 'Tst.1:1#1', candidates: [], notes: [] }] } as never;
    expect(unusedChoices(withCache, bareNeeds, rows)).toEqual(['Tst.1:1#2']);
    expect(unusedChoices(withCache, { pending: [] } as never, rows)).toEqual(['Tst.1:1#1', 'Tst.1:1#2']);
    expect(unusedChoices(withCache, undefined, rows)).toEqual(['Tst.1:1#1', 'Tst.1:1#2']);
  });

  it('lists the kept rows (the cache settles the word, a host without one needs the row) under a heading, only with --list-kept', () => {
    const rows = readChoices('Tst.1:1#1\tN-NSM\tΔαυείδ\tguess\nTst.1:1#2\tN-ASM\tΔαυείδ\t\n', 'tst-01.tsv');
    const withCache = { pending: [] } as never;
    const bareNeeds = { pending: [{ ref: 'Tst.1:1#1', candidates: [], notes: [] }] } as never;
    expect(keptChoices(withCache, bareNeeds, rows)).toEqual(['Tst.1:1#1']);
    expect(keptChoices(withCache, { pending: [] } as never, rows)).toEqual([]);
    expect(keptChoices(withCache, undefined, rows)).toEqual([]);
    expect(keptChoiceLines(['Tst.1:1#1'], rows)).toEqual([
      'kept choices (1: the Morpheus cache settles the word, a host with no cache needs the row):',
      '  kept choice Tst.1:1#1 (N-NSM Δαυείδ)',
    ]);
    expect(keptChoiceLines([], rows)).toEqual(['kept choices: none']);
    expect(parseArgs(['--book', 'jos', '--list-kept'])).toMatchObject({ book: 'jos', listKept: true });
    expect(parseArgs(['--book', 'jos'])).toMatchObject({ book: 'jos', listKept: false });
  });

  it('names nothing when every row has its pending word', () => {
    const rows = readChoices('Tst.1:1#1\tN-NSM\tΔαυείδ\tguess\n', 'tst-01.tsv');
    expect(unusedChoiceLines(applyChoices(pending as never, rows).unused, rows)).toEqual([]);
  });
});

describe.skipIf(!real.run)('every choices row of every book has its word pending', () => {
  let input: DeriveInput;
  beforeAll(async () => {
    input = await loadInput(real.rawDir);
  }, 20 * HOOK_TIMEOUT_MS);

  it('leaves no row unused in any book that has a choices file', () => {
    const books = [...new Set(readdirSync(CHOICES_DIR).filter((f) => f.endsWith('.tsv')).map((f) => f.split('-')[0]))].sort();
    const trained = train(input);
    const unused: string[] = [];
    for (const book of books) {
      const cache = readMorpheusCache(real.morpheusDir, book);
      const result = deriveBook(input, book, undefined, trained, undefined, cache);
      const { choices } = readChoiceDir(join(CHOICES_DIR), `${book}-`);
      // a row the cache settles is still needed on a host without it (Joshua ships there): unused only when the book derived with no cache leaves it unused too
      const bare = cache ? deriveBook(input, book, undefined, trained) : undefined;
      unused.push(...unusedChoiceLines(unusedChoices(result, bare, choices), choices).map((l) => `${book}: ${l}`));
    }
    expect(unused).toEqual([]);
  }, 40 * HOOK_TIMEOUT_MS);
});
