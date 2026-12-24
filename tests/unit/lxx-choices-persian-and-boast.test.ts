// Nehemiah 12 and Psalm 105 were held back from the Greek Old Testament by one word each (story mw-u2w5klk.349.441): the row of data/lxx/choices named a lemma the listing no longer offers
// (Πέρσος for Πέρσου, which is Πέρσης; Morpheus's hyphenated ἐν-καυχάομαι for the New Testament's ἐγκαυχάομαι), so applyChoices refused it and the word stayed pending. When the pinned sources and the
// Morpheus cache are not on the disk (tests/support/lxx-real-data.ts) the tests are skipped and the gate's log says so.
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { applyChoices, candidateOf, readChoiceDir } from '../../scripts/lxx/choices';
import { deriveBook, loadInput, train, type DeriveInput, type Trained } from '../../scripts/lxx/derive';
import { readMorpheusCache } from '../../scripts/lxx/morpheus';
import { lxxRealData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();

describe.skipIf(!real.run)('the rows that held back Nehemiah 12 and Psalm 105 are readings the listing offers', () => {
  let input: DeriveInput;
  let trained: Trained;
  beforeAll(async () => {
    input = await loadInput(real.rawDir);
    trained = train(input);
  }, 20 * HOOK_TIMEOUT_MS);

  /** The word as derived, and what its row of data/lxx/choices makes of it. */
  const settled = (book: string, ref: string) => {
    const result = deriveBook(input, book, undefined, trained, undefined, readMorpheusCache(real.morpheusDir, book));
    const word = result.pending.find((w) => w.ref === ref)!;
    const choices = readChoiceDir(join('data', 'lxx', 'choices'), `${book}-`).choices;
    const row = choices.get(ref)!;
    const made = applyChoices([word], new Map([[ref, row]]));
    return { offered: candidateOf(word, row), refused: made.refused, chosen: made.chosen[0] };
  };

  it('reads Neh.12:22#23 Πέρσου, Darius the Persian, as the genitive of Πέρσης', () => {
    const { offered, refused, chosen } = settled('neh', 'Neh.12:22#23');
    expect(refused).toEqual([]);
    expect(offered).toMatchObject({ lemma: 'Πέρσης', morph: 'N-GSM' });
    expect(chosen).toMatchObject({ lemma: 'Πέρσης', morph: 'N-GSM' });
  }, 20 * HOOK_TIMEOUT_MS);

  it("reads Psa.105:47#21 ἐνκαυχᾶσθαι as the infinitive of ἐγκαυχάομαι, the New Testament's own verb", () => {
    const { offered, refused, chosen } = settled('psa', 'Psa.105:47#21');
    expect(refused).toEqual([]);
    expect(offered).toMatchObject({ lemma: 'ἐγκαυχάομαι', morph: 'V-PNN' });
    expect(chosen).toMatchObject({ lemma: 'ἐγκαυχάομαι', morph: 'V-PNN' });
  }, 20 * HOOK_TIMEOUT_MS);
});
