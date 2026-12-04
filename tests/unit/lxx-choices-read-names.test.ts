// Σίν (Σείν, Σεὶν in Swete) and Μεμφιβόσθε are read by the name rules now (formNameLemma rules 5 and 6; story mw-u2w5klk.524), so the listing offers their reading as a candidate and a row for them is a choice, not a guess
// (story mw-u2w5klk.548: 21 Μεμφιβόσθε rows and 10 Σίν rows stayed marked guess, 0.40, from before the rules). The first test reads only the committed rows; the second reads each of those rows
// against the real derived pending word of its book, and is skipped, with a line in the gate's log, when the pinned sources and the Morpheus cache are not on the disk (tests/support/lxx-real-data.ts).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { applyChoices, readChoiceFiles } from '../../scripts/lxx/choices';
import { deriveBook, loadInput, type DeriveInput } from '../../scripts/lxx/derive';
import { readMorpheusCache } from '../../scripts/lxx/morpheus';
import { lxxRealData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();
const CHOICES_DIR = join('data', 'lxx', 'choices');
/** the names the listing reads: the lemma a row of them names (Σίν is the name the model wrote for Swete's Σείν; the listing's lemma is the form's own, as for Jos.15:1#18) */
const READ_NAMES = ['Σίν', 'Σείν', 'Μεμφιβόσθε'];

const rowsOf = (): Array<{ file: string; ref: string; parsing: string; lemma: string; mark: string; confidence: string }> =>
  readdirSync(CHOICES_DIR)
    .filter((f) => f.endsWith('.tsv'))
    .sort()
    .flatMap((file) =>
      readFileSync(join(CHOICES_DIR, file), 'utf8')
        .split('\n')
        .slice(1)
        .filter(Boolean)
        .map((l) => l.split('\t'))
        .map(([ref, parsing, lemma, mark, confidence]) => ({ file, ref, parsing, lemma, mark, confidence })),
    );

describe('a name the listing reads is a choice, not a guess', () => {
  it('has no guess row naming Σίν, Σείν or Μεμφιβόσθε', () => {
    const guesses = rowsOf().filter((r) => READ_NAMES.includes(r.lemma) && r.mark === 'guess');
    expect(guesses.map((r) => `${r.file} ${r.ref} ${r.lemma}`)).toEqual([]);
  });

  it('writes the rows of Σείν under the lemma the form spells, never Σίν', () => {
    expect(rowsOf().filter((r) => r.lemma === 'Σίν').map((r) => `${r.file} ${r.ref}`)).toEqual([]);
  });
});

describe.skipIf(!real.run)('the rows of Σείν and Μεμφιβόσθε are candidates of their words', () => {
  let input: DeriveInput;
  beforeAll(async () => {
    input = await loadInput(real.rawDir);
  }, 20 * HOOK_TIMEOUT_MS);

  it('settles each as chosen (0.80), none refused, none left a guess', () => {
    const rows = rowsOf().filter((r) => READ_NAMES.includes(r.lemma));
    const books = [...new Set(rows.map((r) => r.ref.split('.')[0]))].sort();
    const wrong: string[] = [];
    for (const book of books) {
      const result = deriveBook(input, book, undefined, undefined, undefined, readMorpheusCache(real.morpheusDir, book));
      const files = readdirSync(CHOICES_DIR)
        .filter((f) => f.startsWith(`${book.toLowerCase()}-`) && f.endsWith('.tsv'))
        .map((f) => ({ path: f, text: readFileSync(join(CHOICES_DIR, f), 'utf8') }));
      const got = applyChoices(result.pending, readChoiceFiles(files));
      const mine = new Set(rows.filter((r) => r.ref.startsWith(`${book}.`)).map((r) => r.ref));
      wrong.push(...got.refused.filter((r) => mine.has(r.ref)).map((r) => `${r.ref} refused: ${r.why}`));
      wrong.push(...got.chosen.filter((w) => mine.has(w.ref) && w.confidence !== 0.8).map((w) => `${w.ref} confidence ${w.confidence}: ${w.notes.at(-1)}`));
      const seen = new Set([...got.chosen.map((w) => w.ref), ...got.refused.map((r) => r.ref)]);
      wrong.push(...[...mine].filter((ref) => !seen.has(ref)).map((ref) => `${ref} is not pending`));
    }
    expect(wrong).toEqual([]);
  }, 20 * HOOK_TIMEOUT_MS);
});
