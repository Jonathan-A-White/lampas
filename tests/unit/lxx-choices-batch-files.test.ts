// A choices file holds the words of its own batch (data/lxx/choices/<book>-<nn>.tsv; story mw-u2w5klk.537). When the batch cut moves (a word settled, a rule added), a chapter goes from one batch to the
// next, and the file written before still holds its rows: Psalms 51 sat in psa-05.tsv after batch 4 took it in, so lxx:choose --batch 4 refused 47 words 'no choice for this word' and
// --batch 5 refused 'not in this batch'. applyChoices reads every file of a book as one, so the ship never noticed. The pure test proves the check; the real-data one reads each book's committed files
// against the batches its own derivation (with its Morpheus cache) cuts now. The other way round (story mw-u2w5klk.538): a file holds a row for every word its batch lists, as amo-01.tsv (chapters 1-8) lacked
// chapter 9, which the Laptop's cut put in batch 1, so lxx:choose --batch 1 refused 89 words; a file fed its own rows (as model lines) comes back accepted.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { batchesOf } from '../../scripts/lxx/batches';
import { checkChoices, parseModelLines, readCommittedRows, rowsOutsideBatch, type ChoiceRow } from '../../scripts/lxx/choose';
import { CHOICES_DIR } from '../../scripts/lxx/release';
import { deriveBook, loadInput, train, type DeriveInput } from '../../scripts/lxx/derive';
import { readMorpheusCache } from '../../scripts/lxx/morpheus';
import { lxxRealData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();

const row = (ref: string): ChoiceRow => ({ ref, parsing: 'N-NSM', lemma: 'x', mark: '', confidence: 0.8, note: '' });

describe('a choices row outside its file\'s batch is named', () => {
  const batch4 = { n: 4, firstChapter: 39, lastChapter: 51 };
  const batch5 = { n: 5, firstChapter: 52, lastChapter: 66 };

  it('names the Psalms 51 rows left in psa-05 after batch 4 took the chapter in', () => {
    const got = rowsOutsideBatch(batch5, [row('Psa.51:1#2'), row('Psa.51:3#1'), row('Psa.52:1#1'), row('Psa.66:20#3')], 'psa-05.tsv');
    expect(got).toEqual(['psa-05.tsv: Psa.51:1#2 is in chapter 51, outside batch 5 (chapters 52-66)', 'psa-05.tsv: Psa.51:3#1 is in chapter 51, outside batch 5 (chapters 52-66)']);
  });

  it('names nothing when every row is a chapter of the batch', () => {
    expect(rowsOutsideBatch(batch4, [row('Psa.39:1#1'), row('Psa.51:3#1')], 'psa-04.tsv')).toEqual([]);
  });

  it('says a single chapter batch as one chapter', () => {
    expect(rowsOutsideBatch({ n: 7, firstChapter: 24, lastChapter: 24 }, [row('2Sa.23:1#1')], '2sa-07.tsv')).toEqual(['2sa-07.tsv: 2Sa.23:1#1 is in chapter 23, outside batch 7 (chapter 24)']);
  });
});

describe.skipIf(!real.run)('every choices file holds only the chapters of its batch', () => {
  let input: DeriveInput;
  beforeAll(async () => {
    input = await loadInput(real.rawDir);
  }, 20 * HOOK_TIMEOUT_MS);

  it('has no row in a file whose batch does not cut that chapter, in any book with a Morpheus cache', () => {
    const files = readdirSync(CHOICES_DIR).filter((f) => /^\w+-\d+\.tsv$/.test(f));
    const books = [...new Set(files.map((f) => f.split('-')[0]))].sort();
    const trained = train(input);
    const outside: string[] = [];
    for (const book of books) {
      // the cut is the Laptop's: a book derived without its cache cuts elsewhere (Daniel), so it is not judged here
      const cache = readMorpheusCache(real.morpheusDir, book);
      if (!cache) continue;
      const batches = batchesOf(book, deriveBook(input, book, undefined, trained, undefined, cache).pending);
      for (const file of files.filter((f) => f.startsWith(`${book}-`)).sort()) {
        const n = Number(/-(\d+)\.tsv$/.exec(file)![1]);
        const batch = batches[n - 1];
        const rows = [...readCommittedRows(join(CHOICES_DIR, file)).values()];
        if (!batch) outside.push(`${file}: the book has ${batches.length} batches, not ${n}`);
        else outside.push(...rowsOutsideBatch(batch, rows, file));
      }
    }
    expect(outside).toEqual([]);
  }, 40 * HOOK_TIMEOUT_MS);

  it('has a row for every word its batch lists: a file fed its own rows is accepted, in any book with a Morpheus cache', () => {
    const files = readdirSync(CHOICES_DIR).filter((f) => /^\w+-\d+\.tsv$/.test(f));
    const books = [...new Set(files.map((f) => f.split('-')[0]))].sort();
    const trained = train(input);
    const refused: string[] = [];
    for (const book of books) {
      const cache = readMorpheusCache(real.morpheusDir, book);
      if (!cache) continue;
      const batches = batchesOf(book, deriveBook(input, book, undefined, trained, undefined, cache).pending);
      for (const file of files.filter((f) => f.startsWith(`${book}-`)).sort()) {
        const batch = batches[Number(/-(\d+)\.tsv$/.exec(file)![1]) - 1];
        if (!batch) continue;
        const committed = readCommittedRows(join(CHOICES_DIR, file));
        const text = [...committed.values()].map((r) => [r.ref, r.parsing, r.lemma, r.mark === 'unsure' ? '?' : r.mark].filter(Boolean).join(' ')).join('\n');
        const { lines } = parseModelLines(text);
        refused.push(...checkChoices(batch.words, lines, 'this batch', committed).offences.map((o) => `${file}: ${o}`));
      }
    }
    expect(refused).toEqual([]);
  }, 40 * HOOK_TIMEOUT_MS);
});
