// A choices row for a word that is no longer pending (the derivation settled it since, or its reference is not in the book) is dead weight: applyChoices only returns it as `unused`, and nothing else checked for it, so
// they piled up (story mw-u2w5klk.459: 137 rows in 22 books; its fold .460 asked for the guard). Every book that has a choices file is read here against its real derived pending words, and none has an unused row.
// The rows are the committed ones; when the pinned sources and the Morpheus cache are not on the disk (tests/support/lxx-real-data.ts) the real-data test is skipped and the gate's log says so.
// A second, plain test proves the guard itself: a row for a word that is not pending is named, a row for a pending word is not.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { applyChoices, readChoices, readChoiceDir, unusedChoiceLines } from '../../scripts/lxx/choices';
import { deriveBook, loadInput, train, type DeriveInput } from '../../scripts/lxx/derive';
import { readMorpheusCache } from '../../scripts/lxx/morpheus';
import { CHOICES_DIR } from '../../scripts/lxx/release';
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
      const result = deriveBook(input, book, undefined, trained, undefined, readMorpheusCache(real.morpheusDir, book));
      const { choices } = readChoiceDir(join(CHOICES_DIR), `${book}-`);
      unused.push(...unusedChoiceLines(applyChoices(result.pending, choices).unused, choices).map((l) => `${book}: ${l}`));
    }
    expect(unused).toEqual([]);
  }, 40 * HOOK_TIMEOUT_MS);
});
