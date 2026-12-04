// A choices row belongs to the file of the batch that lists its word (story mw-u2w5klk.537). When a derive change moved the batch cut, Psalms 51 went into batch 4 while its 48 rows stayed in
// psa-05.tsv, so lxx:choose --batch 4 refused 'no choice for this word of this batch' for them and --batch 5 kept them as rows it did not list. The pure check (choose.ts misfiledRows) is proved on a
// small cut; the real one reads Psalms' pending words from the pinned raw sources alone (the same listing on every host: Psalms' cut does not depend on the Morpheus cache) and names any row of a
// psa-NN.tsv that another batch lists. The other books were swept the same way with the story: Daniel's files follow the Laptop's cut (with its cache), so the check is not run on a host without it.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { batchesOf } from '../../scripts/lxx/batches';
import { misfiledRows } from '../../scripts/lxx/choose';
import { deriveBook, loadInput, type DeriveInput } from '../../scripts/lxx/derive';
import { lxxRawData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const raw = lxxRawData();
const CHOICES_DIR = join('data', 'lxx', 'choices');

/** The refs a choices file has rows for. */
const refsOf = (text: string): string[] =>
  text
    .split('\n')
    .slice(1)
    .map((line) => line.split('\t')[0])
    .filter(Boolean);

describe('a row sits in the file of the batch that lists its word', () => {
  const batches = [
    { name: 'tst-01', words: [{ ref: 'Tst.50:1#1' }, { ref: 'Tst.51:1#1' }, { ref: 'Tst.51:1#2' }] },
    { name: 'tst-02', words: [{ ref: 'Tst.52:1#1' }] },
  ];

  it('names a file holding rows of the batch the cut moved them to, and how many', () => {
    const files = new Map([
      ['tst-01', ['Tst.50:1#1']],
      ['tst-02', ['Tst.51:1#1', 'Tst.51:1#2', 'Tst.52:1#1']],
    ]);
    expect(misfiledRows(batches, files)).toEqual(['tst-02: 2 rows belong to tst-01 (Tst.51:1#1 first)']);
  });

  it('names nothing when each file holds the rows of its own batch, and leaves a row no batch lists where it is', () => {
    const files = new Map([
      ['tst-01', ['Tst.50:1#1', 'Tst.51:1#1', 'Tst.51:1#2', 'Tst.99:9#9']],
      ['tst-02', ['Tst.52:1#1']],
    ]);
    expect(misfiledRows(batches, files)).toEqual([]);
  });
});

describe.skipIf(!raw.run)("Psalms' choices files hold each row in the file of the batch that lists it", () => {
  let input: DeriveInput;
  beforeAll(async () => {
    input = await loadInput(raw.rawDir);
  }, 20 * HOOK_TIMEOUT_MS);

  it('has no row in psa-NN.tsv that another batch lists', () => {
    const batches = batchesOf('psa', deriveBook(input, 'psa').pending);
    const files = new Map(
      readdirSync(CHOICES_DIR)
        .filter((f) => /^psa-\d+\.tsv$/.test(f))
        .map((f) => [f.replace('.tsv', ''), refsOf(readFileSync(join(CHOICES_DIR, f), 'utf8'))] as const),
    );
    expect(misfiledRows(batches, files)).toEqual([]);
  }, 20 * HOOK_TIMEOUT_MS);
});
