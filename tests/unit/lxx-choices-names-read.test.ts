// A name the parser reads now is a plain choice, not a guess (story mw-u2w5klk.548, a finding of .524): Σίν (the form is Σείν, formNameLemma rule 6) and Μεμφιβόσθε (rule 5) had no reading when their rows were chosen
// (2 Samuel, Exodus, Numbers, Deuteronomy: 31 rows; three more name the form's own Σείν, Numbers 27:14 and Joshua 15:1), so each was written `guess`; the listing offers both now, and a row that names a reading of it settles its word unmarked.
// The rows are the committed ones, read against the real derived pending words of the five books; when the pinned sources and the Morpheus cache are not on the disk (tests/support/lxx-real-data.ts) the test is skipped
// and the gate's log says so. The sweep of the other guess names is the story's closing comment, not this test: 1,777 guess rows across 22 books name a reading that the listing now offers.
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { applyChoices, CONFIDENCE_CHOSEN, isGuess, readChoiceDir } from '../../scripts/lxx/choices';
import { deriveBook, loadInput, train, type DeriveInput, type Trained } from '../../scripts/lxx/derive';
import { readMorpheusCache } from '../../scripts/lxx/morpheus';
import { lxxRealData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();
// the books that hold the names: 2 Samuel (Μεμφιβόσθε), Exodus, Numbers, Deuteronomy and Joshua (Σίν, Σείν)
const BOOKS = ['2sa', 'exo', 'num', 'deu', 'jos'];
// Σίν is the spelling a row used; the form, and so the lemma the parser reads, is Σείν
const NAMES = new Set(['Σίν', 'Σείν', 'Μεμφιβόσθε'].map((n) => n.normalize('NFC')));

describe.skipIf(!real.run)('the rows of Σίν and Μεμφιβόσθε are plain choices', () => {
  let input: DeriveInput;
  let trained: Trained;
  beforeAll(async () => {
    input = await loadInput(real.rawDir);
    trained = train(input);
  }, 20 * HOOK_TIMEOUT_MS);

  it('marks no row of either name a guess, and ships each at the chosen confidence with the parser\'s lemma', () => {
    const rows: string[] = [];
    const shipped: string[] = [];
    const problems: string[] = [];
    for (const book of BOOKS) {
      const result = deriveBook(input, book, undefined, trained, undefined, readMorpheusCache(real.morpheusDir, book));
      const { choices } = readChoiceDir(join('data', 'lxx', 'choices'), `${book}-`);
      const named = new Map([...choices].filter(([, c]) => NAMES.has(c.lemma.normalize('NFC'))));
      rows.push(...named.keys());
      for (const [ref, c] of named) if (c.mark === 'guess') problems.push(`${ref} ${c.parsing} ${c.lemma} is marked guess`);
      const got = applyChoices(result.pending, choices);
      problems.push(...got.refused.filter((r) => named.has(r.ref)).map((r) => `${r.ref} refused: ${r.why}`));
      for (const w of got.chosen.filter((x) => named.has(x.ref))) {
        shipped.push(w.ref);
        if (isGuess(w) || w.confidence !== CONFIDENCE_CHOSEN) problems.push(`${w.ref} ships as a guess (${w.confidence})`);
        if (!NAMES.has(w.lemma.normalize('NFC')) || w.lemma.normalize('NFC') === 'Σίν') problems.push(`${w.ref} ships the lemma ${w.lemma}`);
      }
      expect(got.refused.filter((r) => named.has(r.ref))).toEqual([]);
    }
    expect(rows.length).toBeGreaterThanOrEqual(34);
    expect(shipped.sort()).toEqual(rows.sort());
    expect(problems).toEqual([]);
  }, 20 * HOOK_TIMEOUT_MS);
});
