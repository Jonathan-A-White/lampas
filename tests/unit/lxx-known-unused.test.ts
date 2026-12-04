// A row of a known-answer choices file (data/lxx/known/<book>-<chapter>.tsv) for a word that is not pending is dead weight, the same as a choices or a recheck row (story mw-u2w5klk.533, a finding of
// mw-u2w5klk.521): scripts/lxx/known.ts counted such rows (choices.notPending, 'for words not pending') but only printed the count and no test failed on it. Every chapter that has a file is run here
// as the known-answer run runs it, and none may have a row for a word that is not pending.
// When the pinned sources are not on the disk (tests/support/lxx-real-data.ts) the real-data test is skipped and the gate's log says so.
import { readdirSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadInput, type DeriveInput } from '../../scripts/lxx/derive';
import { KNOWN_DIR, knownChoices, knownRun, knownScores, parseChapter } from '../../scripts/lxx/known';
import { lxxRawData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRawData();

/** The chapters that have a file: 'jhn-1.tsv' -> 'Jhn.1' (TAGNT's book code is capitalised, the file's is not). */
const chaptersWithFile = (): string[] =>
  readdirSync(KNOWN_DIR)
    .filter((f) => f.endsWith('.tsv'))
    .map((f) => /^(.+)-(\d+)\.tsv$/.exec(f)!)
    .map((m) => `${m[1][0].toUpperCase()}${m[1].slice(1)}.${m[2]}`)
    .sort();

describe('the known-answer files', () => {
  it('names each chapter a file is for, and each file is found by that name', () => {
    const chapters = chaptersWithFile();
    expect(chapters.length).toBeGreaterThan(0);
    for (const chapter of chapters) {
      parseChapter(chapter);
      expect(knownChoices(chapter).file, chapter).toBeDefined();
    }
  });
});

describe.skipIf(!real.run)('every known-answer row has its word pending', () => {
  let input: DeriveInput;
  beforeAll(async () => {
    input = await loadInput(real.rawDir);
  }, 20 * HOOK_TIMEOUT_MS);

  it('counts no row for a word that is not pending in any chapter that has a file', () => {
    const scores = knownScores(input, chaptersWithFile());
    expect(scores.map((s) => `${s.chapter}: ${s.choices.notPending}`)).toEqual(scores.map((s) => `${s.chapter}: 0`));
  }, 40 * HOOK_TIMEOUT_MS);

  it('counts a row for a word that is not pending when the file has one (the check can fail)', () => {
    const [chapter] = chaptersWithFile();
    const { choices } = knownChoices(chapter);
    const [first] = [...choices.values()];
    const stray = new Map(choices).set(`${chapter}:1#9999`, { ...first, ref: `${chapter}:1#9999` });
    expect(knownRun(chapter, input, stray).choices.notPending).toBe(knownRun(chapter, input, choices).choices.notPending + 1);
  }, 40 * HOOK_TIMEOUT_MS);
});
