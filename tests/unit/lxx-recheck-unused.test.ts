// A recheck row (data/lxx/recheck/<book>.tsv, the second pass lxx:choose --recheck writes) for a word that is no longer pending is dead weight, the same as a choices row (story mw-u2w5klk.521, a finding of
// mw-u2w5klk.459, whose guard, tests/unit/lxx-choices-unused.test.ts, read only data/lxx/choices): applyChoices only returns it as `unused`. Every book that has a recheck file is read here against its real
// derived pending words, with its Morpheus cache and without it (a row the cache settles may be the row a host with no cache needs), and none has a row unused both ways.
// When the pinned sources and the Morpheus cache are not on the disk (tests/support/lxx-real-data.ts) the real-data test is skipped and the gate's log says so.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { checkChoices, parseModelLines } from '../../scripts/lxx/choose';
import { CONFIDENCE_GUESS, NOTE_GUESS_NO_CANDIDATE, applyChoices, readChoiceDir, readRecheckDir, unusedChoiceLines } from '../../scripts/lxx/choices';
import { deriveBook, loadInput, train, type DeriveInput, type PendingWord } from '../../scripts/lxx/derive';
import { readMorpheusCache } from '../../scripts/lxx/morpheus';
import { CHOICES_DIR, RECHECK_DIR, unusedChoices } from '../../scripts/lxx/release';
import { lxxRealData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();

describe('the recheck files of a book are read as the second pass', () => {
  it('reads <book>.tsv and <book>-*.tsv and no other book', () => {
    const books = readdirSync(RECHECK_DIR).filter((f) => f.endsWith('.tsv'));
    expect(books.length).toBeGreaterThan(0);
    for (const file of books) expect(readRecheckDir(RECHECK_DIR, file.replace(/\.tsv$/, '').split('-')[0]).files).toContain(file);
  });

  it('names a recheck row whose word is not pending', () => {
    const { choices } = readRecheckDir(RECHECK_DIR, 'gen');
    const first = [...choices.keys()][0];
    expect(first).toBeDefined();
    const got = applyChoices([], choices);
    expect(unusedChoiceLines(got.unused, choices)[0]).toContain(`unused choice ${first}`);
  });
});

describe('a recheck row is not left a guess for a word the first pass chose', () => {
  // mw-u2w5klk.563: Psa.76:21#9 kept the guess 'Μωϋσῆς' (0.40) after the listing offered 'Μωϋσῆς, Μωσῆς' and the first pass chose it
  it('reads Psa.76:21#9 as the first pass does, unmarked', () => {
    const two = readRecheckDir(RECHECK_DIR, 'psa').choices.get('Psa.76:21#9');
    const one = readChoiceDir(CHOICES_DIR, 'psa').choices.get('Psa.76:21#9');
    expect(one?.mark).toBe('');
    expect(two?.mark).toBe('');
    expect(two?.lemma).toBe(one?.lemma);
  });
});

describe('no recheck row is left a guess for a word the first pass chose unmarked', () => {
  // mw-u2w5klk.596: the sweep of mw-u2w5klk.563's finding: 1Sa, Deu, Exo, Gen, Jos, Num and Psa kept guess rows (0.40) for words whose first-pass row is a plain choice,
  // some with the model's own spelling (Μωυσῆς, Φινεές, Καδής) or a parsing the listing does not offer (Gen.3:12#10); a row set to the first pass's reading is no guess.
  it('lists no guess row whose first-pass row of the same ref is unmarked', () => {
    const books = [...new Set(readdirSync(RECHECK_DIR).filter((f) => f.endsWith('.tsv')).map((f) => f.replace(/\.tsv$/, '').split('-')[0]))].sort();
    const left: string[] = [];
    for (const book of books) {
      const first = readChoiceDir(CHOICES_DIR, book).choices;
      for (const [ref, two] of readRecheckDir(RECHECK_DIR, book).choices) {
        const one = first.get(ref);
        if (two.mark === 'guess' && one && one.mark === '') left.push(`${ref} ${two.lemma} (first pass ${one.lemma})`);
      }
    }
    expect(left).toEqual([]);
  });
});

describe('a recheck row whose second pass had no candidates keeps its guess mark', () => {
  // mw-u2w5klk.597 (Mayor 1138): the reading is the model's alone, not one the listing offers, so 'guess' is true of it; the one exception is a row the first pass chose unmarked (mw-u2w5klk.596)
  it('checkChoices writes a guess, 0.40, with the no-candidates note, for a word with no candidate', () => {
    const word: PendingWord = { ref: 'Psa.15:10#3', candidates: [], notes: [] };
    const got = checkChoices([word], parseModelLines('Psa.15:10#3 V-FAI-2S ἐγκαταλείπω guess').lines, 'the recheck sample');
    expect(got.offences).toEqual([]);
    expect(got.rows).toEqual([{ ref: word.ref, parsing: 'V-FAI-2S', lemma: 'ἐγκαταλείπω', mark: 'guess', confidence: CONFIDENCE_GUESS, note: NOTE_GUESS_NO_CANDIDATE }]);
  });

  it('checkChoices refuses such a word with no guess mark, so the mark cannot be dropped', () => {
    const word: PendingWord = { ref: 'Psa.15:10#3', candidates: [], notes: [] };
    const got = checkChoices([word], parseModelLines('Psa.15:10#3 V-FAI-2S ἐγκαταλείπω').lines, 'the recheck sample');
    expect(got.rows).toEqual([]);
    expect(got.offences[0]).toContain('must say guess');
  });

  it('every committed recheck row noted as answered with no candidates is marked guess', () => {
    const wrong: string[] = [];
    for (const f of readdirSync(RECHECK_DIR).filter((n) => n.endsWith('.tsv'))) {
      for (const line of readFileSync(join(RECHECK_DIR, f), 'utf8').split(/\r?\n/)) {
        const c = line.split('\t');
        if (c[5] === NOTE_GUESS_NO_CANDIDATE && c[3] !== 'guess') wrong.push(`${f}: ${c[0]}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe.skipIf(!real.run)('every recheck row of every book has its word pending', () => {
  let input: DeriveInput;
  beforeAll(async () => {
    input = await loadInput(real.rawDir);
  }, 20 * HOOK_TIMEOUT_MS);

  it('leaves no row unused in any book that has a recheck file', () => {
    const books = [...new Set(readdirSync(RECHECK_DIR).filter((f) => f.endsWith('.tsv')).map((f) => f.replace(/\.tsv$/, '').split('-')[0]))].sort();
    const trained = train(input);
    const unused: string[] = [];
    for (const book of books) {
      const cache = readMorpheusCache(real.morpheusDir, book);
      const result = deriveBook(input, book, undefined, trained, undefined, cache);
      const { choices } = readRecheckDir(RECHECK_DIR, book);
      // a row the cache settles is still needed on a host without it: unused only when the book derived with no cache leaves it unused too
      const bare = cache ? deriveBook(input, book, undefined, trained) : undefined;
      unused.push(...unusedChoiceLines(unusedChoices(result, bare, choices), choices).map((l) => `${book} recheck: ${l}`));
    }
    expect(unused).toEqual([]);
  }, 40 * HOOK_TIMEOUT_MS);
});
