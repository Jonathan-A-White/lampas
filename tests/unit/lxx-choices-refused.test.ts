// A choices or recheck row the listing no longer offers is refused by applyChoices, and its word stays pending (story mw-u2w5klk.502, a finding of .494: a deponent's perfect written
// `V-RMP-NPM ἐκπορεύομαι` or on an -ω lemma `ἐκπορεύω`, when the mapping offers a deponent perfect as N or P, voicesOf, and the lemma in -μαι). The rows of Judges, Numbers, Deuteronomy and Exodus are read against its
// real derived pending words; none is refused. When the pinned sources and the Morpheus cache are not on the disk (tests/support/lxx-real-data.ts) the test is skipped and the gate's log says so.
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { applyChoices, readChoiceDir, readRecheckDir } from '../../scripts/lxx/choices';
import { deriveBook, loadInput, train, type DeriveInput, type Trained } from '../../scripts/lxx/derive';
import { readMorpheusCache } from '../../scripts/lxx/morpheus';
import { lxxRealData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();
// the four books the finding named; a sweep of all 39 found no other book with a refused row (deriving every book takes over three minutes, too long for the gate)
const BOOKS = ['jdg', 'num', 'deu', 'exo'];

describe.skipIf(!real.run)('the choices and recheck rows of the books that held a deponent perfect are accepted', () => {
  let input: DeriveInput;
  let trained: Trained;
  beforeAll(async () => {
    input = await loadInput(real.rawDir);
    trained = train(input);
  }, 20 * HOOK_TIMEOUT_MS);

  it('refuses no row of Judges, Numbers, Deuteronomy or Exodus', () => {
    const refused: string[] = [];
    for (const book of BOOKS) {
      const result = deriveBook(input, book, undefined, trained, undefined, readMorpheusCache(real.morpheusDir, book));
      const choices = applyChoices(result.pending, readChoiceDir(join('data', 'lxx', 'choices'), `${book}-`).choices);
      const recheck = applyChoices(result.pending, readRecheckDir(join('data', 'lxx', 'recheck'), book).choices);
      refused.push(...choices.refused.map((r) => `${book} choices ${r.ref}: ${r.why}`), ...recheck.refused.map((r) => `${book} recheck ${r.ref}: ${r.why}`));
    }
    expect(refused).toEqual([]);
  }, 20 * HOOK_TIMEOUT_MS);
});
