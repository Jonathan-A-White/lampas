// The Septuagint derivation's model-choice runner (scripts/lxx/batches.ts, pending.ts, choose.ts; docs/lxx-derivation.md 'A model session'; story mw-u2w5klk.5), on
// the fixtures of tests/unit/lxx-parser.test.ts (its header says how they were cut), never the network and never a paid API.
// tests/fixtures/lxx/choices-gen-1.txt is a choices file for Gen 1's pending words in the shape a model session writes (ref parsing [lemma] [?|guess]).
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';
import { BATCH_SIZE, batchName, batchesOf, chapterOf, cutBatches, nameRefs, runBatches } from '../../scripts/lxx/batches';
import { NOTE_NAME } from '../../scripts/lxx/agreement';
import { ChooseRefused, checkChoices, parseModelLines, runChoose, type ChoiceRow } from '../../scripts/lxx/choose';
import { CONFIDENCE_CHOSEN, CONFIDENCE_GUESS, CONFIDENCE_UNSURE, NOTE_GUESS_NO_CANDIDATE, NOTE_UNSURE, applyChoices, readChoiceDir, readChoices } from '../../scripts/lxx/choices';
import { completeReadings, type CompleteContext } from '../../scripts/lxx/complete';
import { NOTE_NO_CANDIDATE, deriveBook, type DeriveInput, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { mapAnalysis, morpheusCacheFile, parseAnalysis } from '../../scripts/lxx/morpheus';
import { readTbesg } from '../../scripts/lxx/tbesg';
import { STEP, pinnedPath } from '../../scripts/lxx/sources';
import { missingReadings, runTwins, twinGaps, twinSweep, type Reading } from '../../scripts/lxx/twins';
import { RECHECK_FRACTION, recheckSample, runPending } from '../../scripts/lxx/pending';
import { runReport } from '../../scripts/lxx/report';

const FIXTURES = 'tests/fixtures/lxx';
const fixture = (file: string): string => readFileSync(join(FIXTURES, file), 'utf8');
const tagnt = [fixture('tagnt-slice.tsv')];
const tbesg = fixture('tbesg-slice.txt');
function swete(file: string): DeriveInput {
  const [versification, words] = fixture(file).split('\n\n');
  return { versification, words, tagnt, tbesg };
}
const GEN_1 = swete('swete-gen-1.csv');
const CHOICES = fixture('choices-gen-1.txt');

/** Gen 1 and a copy of it as Gen 2 (the lines of the copy numbered 10,000 further on): two chapters with the same pending words. */
function twoChapters(): DeriveInput {
  const OFFSET = 10000;
  const shifted = (block: string, rename: (text: string) => string): string =>
    block
      .split('\n')
      .filter((l) => l.includes('\t'))
      .map((l) => {
        const tab = l.indexOf('\t');
        return `${Number(l.slice(0, tab)) + OFFSET}\t${rename(l.slice(tab + 1))}`;
      })
      .join('\n');
  return {
    ...GEN_1,
    versification: `${GEN_1.versification.trimEnd()}\n${shifted(GEN_1.versification, (t) => t.replace('Gen.1:', 'Gen.2:'))}\n`,
    words: `${GEN_1.words.trimEnd()}\n${shifted(GEN_1.words, (t) => t)}\n`,
  };
}

const tmpDirs: string[] = [];
const tmp = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'lampas-lxx-'));
  tmpDirs.push(dir);
  return dir;
};
afterAll(() => tmpDirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

const gen = deriveBook(GEN_1, 'gen');
const GREEK_LETTER = /[Ͱ-Ͽἀ-῿]/;

/** The choices file written to a temporary place: `edit` changes its lines first. */
function choicesFile(edit: (lines: string[]) => string[] = (l) => l): string {
  const path = join(tmp(), 'choices.txt');
  writeFileSync(path, edit(CHOICES.split('\n')).join('\n'));
  return path;
}
const without = (ref: string) => (lines: string[]): string[] => lines.filter((l) => !l.startsWith(`${ref} `));
const fileLines = (path: string): string[] => readFileSync(path, 'utf8').split('\n').filter((l) => l && !l.startsWith('#'));

const pending = (outDir: string, argv: string[] = ['--book', 'gen', '--batch', '1', '--no-morpheus']) => runPending(argv, { input: GEN_1, outDir });
const choose = (outDir: string, from: string, argv: string[] = ['--book', 'gen', '--batch', '1']) => runChoose([...argv, '--from', from], { input: GEN_1, outDir });

describe('lxx:pending and lxx:batches', () => {
  it('lists every pending word of the chapter under its verse, with its candidates, in the text’s order', async () => {
    const outDir = tmp();
    const lines: string[] = [];
    const out = await runPending(['--book', 'gen', '--batch', '1', '--no-morpheus'], { input: GEN_1, outDir, log: (l) => lines.push(l) });
    expect(out.words.map((w) => w.ref)).toEqual(gen.pending.map((p) => p.ref));
    expect(out.words).toHaveLength(168);
    // stdout and data/lxx/pending/gen-01.md carry the same listing
    expect(lines.join('\n')).toContain(out.text.trimEnd());
    expect(out.path).toBe(join(outDir, 'pending', 'gen-01.md'));
    expect(readFileSync(out.path, 'utf8')).toBe(out.text);
    // every pending word has a line of its own: ref, its form, its candidates (lemma, parsing, support)
    const text = out.text.split('\n');
    const at = (ref: string): string => text.find((l) => l.startsWith(`${ref} `))!;
    let from = -1;
    for (const p of gen.pending) {
      const line = at(p.ref);
      expect(line, p.ref).toBeTruthy();
      const index = text.indexOf(line);
      expect(index, `${p.ref} in the text's order`).toBeGreaterThan(from);
      from = index;
      // a reading the derivation hides (a made-up lemma, a parsing the form's ending cannot be) is a candidate for a shipped choice, not a line of the listing
      for (const c of p.candidates) {
        if (c.hidden) expect(line).not.toContain(`${c.lemma} ${c.morph} (`);
        else expect(line).toContain(`${c.lemma} ${c.morph} (${c.support})`);
      }
    }
    // a word with no candidate says so
    expect(at('Gen.1:14#5')).toContain('no candidate');
    expect(at('Gen.1:20#10')).toContain('no candidate');
    expect(at('Gen.1:2#9')).not.toContain('no candidate');
  });

  it('shows each verse once, the whole verse’s Greek with the pending words marked', async () => {
    const out = await pending(tmp());
    const verses = out.text.split('\n').filter((l) => /^Gen\.1:\d+ /.test(l));
    const withPending = new Set(gen.pending.map((p) => p.ref.split('#')[0]));
    expect(verses.map((l) => l.split(' ')[0])).toEqual([...withPending]);
    const verse2 = verses.find((l) => l.startsWith('Gen.1:2 '))!;
    const words2 = gen.words.filter((w) => w.verse === 'Gen.1:2');
    for (const w of words2) expect(verse2).toContain(w.display);
    // Gen.1:2#5 is pending, Gen.1:2#1 is not
    expect(verse2).toContain(`⟦${words2[4].display}⟧`);
    expect(verse2).not.toContain(`⟦${words2[0].display}⟧`);
    expect(verse2.match(/⟦/g)).toHaveLength(gen.pending.filter((p) => p.ref.startsWith('Gen.1:2#')).length);
  });

  it('cuts batches of about 700 pending words at a chapter boundary, and a chapter larger than a batch is a batch', () => {
    expect(BATCH_SIZE).toBe(700);
    const word = (chapter: number, i: number): PendingWord => ({ ref: `Gen.${chapter}:1#${i}`, candidates: [], notes: [] });
    const chapter = (n: number, count: number): PendingWord[] => Array.from({ length: count }, (_, i) => word(n, i + 1));
    const sizes = (chapters: number[], size = 700): number[][] => cutBatches(chapters.flatMap((count, i) => chapter(i + 1, count)), size).map((b) => [...new Set(b.map((w) => chapterOf(w.ref)))]);
    // the batch that would run past 700 by less than it falls short is taken whole; otherwise it is cut before the chapter that crosses
    expect(sizes([300, 300, 150, 200])).toEqual([[1, 2, 3], [4]]);
    expect(sizes([300, 300, 300, 200])).toEqual([[1, 2], [3, 4]]);
    expect(sizes([100, 1000, 100])).toEqual([[1], [2], [3]]);
    expect(sizes([50, 50])).toEqual([[1, 2]]);
    expect(sizes([])).toEqual([]);
    // no chapter is ever split, and the words stay in order
    const all = chapter(1, 400).concat(chapter(2, 400), chapter(3, 400));
    const cut = cutBatches(all, 700);
    expect(cut.flat()).toEqual(all);
    for (const b of cut) expect(new Set(b.map((w) => chapterOf(w.ref))).size).toBeLessThanOrEqual(2);
    expect(chapterOf('Psa.118:176#3')).toBe(118);
    expect(batchName('gen', 1)).toBe('gen-01');
    expect(batchName('psa', 12)).toBe('psa-12');
  });

  it('lxx:batches gives one batch for the fixture with the counts the listing has', async () => {
    const lines: string[] = [];
    const batches = await runBatches(['--book', 'gen'], { input: GEN_1, outDir: tmp(), log: (l) => lines.push(l) });
    expect(batches).toHaveLength(1);
    expect(batches[0]).toMatchObject({ n: 1, name: 'gen-01', firstChapter: 1, lastChapter: 1 });
    expect(batches[0].words).toHaveLength(168);
    expect(batches[0].noCandidate).toBe(2);
    const listing = await pending(tmp());
    expect(listing.words).toHaveLength(batches[0].words.length);
    expect(listing.text.match(/no candidate/g)!.length).toBeGreaterThanOrEqual(2);
    const text = lines.join('\n');
    expect(text).toMatch(/^batch\tchapters\tpending\tno candidate$/m);
    expect(text).toMatch(/^1\t1\t168\t2$/m);
    expect(text).toMatch(/^total\t\t168\t2$/m);
    expect(batchesOf('gen', gen.pending)[0].words).toEqual(gen.pending);
  });

  it('lxx:batches --all gives a row for each Old Testament book of the file: its words, its pending words, those with no candidate and how many of those are names', async () => {
    const lines: string[] = [];
    await runBatches(['--all'], { input: GEN_1, outDir: tmp(), log: (l) => lines.push(l) });
    expect(lines[0]).toBe(['book', 'words', 'pending', 'no candidate', 'no candidate % of words', 'of those, a name', 'a name from its form alone', 'both % of words'].join('\t'));
    // the cache is absent in the temporary outDir: a last line says so (story mw-u2w5klk.268)
    expect(lines).toHaveLength(4);
    expect(lines[3]).toMatch(/^warning: no Morpheus cache for 1 of 1 books \(gen\)/);
    expect(lines[1]).toBe(`gen\t${gen.words.length}\t168\t2\t${((100 * 2) / gen.words.length).toFixed(2)}%\t1\t0\t${((100 * 2) / gen.words.length).toFixed(2)}%`);
    expect(lines[2]).toBe(lines[1].replace('gen', 'total'));
    // the one capital among Gen 1's two words with no candidate is Γενηθήτωσαν, which opens what God says (Gen 1:14) and follows no mark: counted, so the count is an upper bound
    const w = (ref: string, display: string): { ref: string; verse: string; form: string; display: string } => ({ ref, verse: ref.split('#')[0], form: display.replace(/[.,·]/g, ''), display });
    const verse = [w('Gen.4:20#1', 'καὶ'), w('Gen.4:20#2', 'ἔτεκεν'), w('Gen.4:20#3', 'Ἀδὰ'), w('Gen.4:20#4', 'τὸν'), w('Gen.4:20#5', 'Ἰωβέλ·'), w('Gen.4:20#6', 'Οὗτος'), w('Gen.4:21#1', 'Ἰουβάλ')];
    expect([...nameRefs(verse)]).toEqual(['Gen.4:20#3', 'Gen.4:20#5']);
    await expect(runBatches(['--all', '--book', 'gen'], { input: GEN_1, outDir: tmp() })).rejects.toThrow(/usage/);
  });

  it('cuts a fixture of two chapters at the chapter boundary', async () => {
    const input = twoChapters();
    const two = deriveBook(input, 'gen');
    expect(two.pending.filter((p) => p.ref.startsWith('Gen.2:'))).toHaveLength(168);
    // a batch size the first chapter falls short of by less than the second would overshoot: two batches, one chapter each
    const cut = await runBatches(['--book', 'gen', '--size', '200'], { input, outDir: tmp() });
    expect(cut.map((b) => [b.firstChapter, b.lastChapter, b.words.length])).toEqual([
      [1, 1, 168],
      [2, 2, 168],
    ]);
    expect(cut[0].words.every((w) => chapterOf(w.ref) === 1)).toBe(true);
    // a size the second chapter overshoots by less than the first falls short: the two chapters are one batch
    const whole = await runBatches(['--book', 'gen', '--size', '300'], { input, outDir: tmp() });
    expect(whole.map((b) => [b.firstChapter, b.lastChapter, b.words.length])).toEqual([[1, 2, 336]]);
    // the listing of batch 2 holds chapter 2 and no word of chapter 1
    const out = await runPending(['--book', 'gen', '--batch', '2', '--size', '200', '--no-morpheus'], { input, outDir: tmp() });
    expect(out.words).toHaveLength(168);
    expect(out.words.every((w) => w.ref.startsWith('Gen.2:'))).toBe(true);
    expect(out.path.endsWith('gen-02.md')).toBe(true);
    await expect(runPending(['--book', 'gen', '--batch', '3', '--size', '200', '--no-morpheus'], { input, outDir: tmp() })).rejects.toThrow(/gen has 2 batches/);
  });

  it('names the batch and the book when they are wrong', async () => {
    await expect(runPending(['--book', 'gen', '--batch', '0'], { input: GEN_1, outDir: tmp() })).rejects.toThrow(/usage/);
    await expect(runPending(['--batch', '1'], { input: GEN_1, outDir: tmp() })).rejects.toThrow(/usage/);
    await expect(runPending(['--book', 'xyz', '--batch', '1', '--no-morpheus'], { input: GEN_1, outDir: tmp() })).rejects.toThrow(/no book 'xyz'/);
    await expect(runBatches([], { input: GEN_1, outDir: tmp() })).rejects.toThrow(/usage/);
  });
});

describe('lxx:choose', () => {
  it('reads a model session’s lines and writes data/lxx/choices/gen-01.tsv with confidences 0.8, 0.5 and 0.4', async () => {
    const outDir = tmp();
    const written = await choose(outDir, choicesFile());
    expect(written.path).toBe(join(outDir, 'choices', 'gen-01.tsv'));
    expect(written.rows).toHaveLength(168);
    const rows = fileLines(written.path).map((l) => l.split('\t'));
    expect(rows[0]).toEqual(['ref', 'parsing', 'lemma', 'mark', 'confidence', 'note']);
    const row = (ref: string): string[] => rows.find((r) => r[0] === ref)!;
    // a plain line: 0.8; the lemma is the candidate's
    expect(row('Gen.1:2#9')).toEqual(['Gen.1:2#9', 'N-ASN', 'σκότος', '', '0.80', '']);
    // a ? line: 0.5
    expect(row('Gen.1:2#16')).toEqual(['Gen.1:2#16', 'V-IPI-3S', 'ἐπιφέρω', 'unsure', '0.50', NOTE_UNSURE]);
    // a guess line: 0.4, whether the word has a candidate with that parsing or not
    expect(row('Gen.1:9#35').slice(3, 5)).toEqual(['guess', '0.40']);
    expect(row('Gen.1:14#5')).toEqual(['Gen.1:14#5', 'V-APM-3P', 'γίνομαι', 'guess', '0.40', NOTE_GUESS_NO_CANDIDATE]);
    // the confidence column agrees with the reader's own: choices.ts reads the file and gives each word the same confidence
    const choices = readChoices(readFileSync(written.path, 'utf8'), written.path);
    const applied = applyChoices(gen.pending, choices);
    expect(applied.refused).toEqual([]);
    expect(applied.left).toEqual([]);
    expect(applied.unused).toEqual([]);
    for (const w of applied.chosen) {
      const r = row(w.ref);
      expect(w.confidence.toFixed(2), w.ref).toBe(r[4]);
      expect([CONFIDENCE_CHOSEN, CONFIDENCE_UNSURE, CONFIDENCE_GUESS]).toContain(w.confidence);
    }
    expect(rows.slice(1).filter((r) => r[4] === '0.80').length + rows.slice(1).filter((r) => r[4] === '0.50').length + rows.slice(1).filter((r) => r[4] === '0.40').length).toBe(168);
    expect(rows.slice(1).filter((r) => r[4] === '0.40')).toHaveLength(4);
    // the batches’ files are found by the readers of release and report
    expect(readChoiceDir(join(outDir, 'choices'), 'gen-').files).toEqual(['gen-01.tsv']);
    // Swete’s Greek is not in the file: only the lemma is
    expect(readFileSync(written.path, 'utf8')).not.toMatch(/Γενηθήτωσαν|ζωσῶν/);
    expect(GREEK_LETTER.test(readFileSync(written.path, 'utf8'))).toBe(true);
    // a second run in the same place writes the same bytes
    const before = readFileSync(written.path);
    await choose(outDir, choicesFile());
    expect(Buffer.compare(readFileSync(written.path), before)).toBe(0);
  });

  /** The offences a refused file is told, each with its ref; nothing is written anywhere. */
  async function refused(edit: (lines: string[]) => string[]): Promise<string[]> {
    const outDir = tmp();
    const error = await choose(outDir, choicesFile(edit)).then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ChooseRefused);
    // no file of any kind
    expect(existsSync(join(outDir, 'choices')) ? readdirSync(join(outDir, 'choices')) : []).toEqual([]);
    expect(existsSync(join(outDir, 'recheck'))).toBe(false);
    return (error as ChooseRefused).offences;
  }

  it('refuses a line whose lemma and parsing are not a candidate and that does not say guess, naming the ref', async () => {
    // Gen.1:2#9 σκότος has N-ASN and N-NSN
    const offences = await refused((lines) => lines.map((l) => (l.startsWith('Gen.1:2#9 ') ? 'Gen.1:2#9 N-DSN' : l)));
    expect(offences).toHaveLength(1);
    expect(offences[0]).toContain('Gen.1:2#9');
    expect(offences[0]).toMatch(/not among the candidates/);
    // a lemma the candidates lack for that parsing is outside too
    const lemma = await refused((lines) => lines.map((l) => (l.startsWith('Gen.1:2#9 ') ? 'Gen.1:2#9 N-ASN φῶς' : l)));
    expect(lemma).toHaveLength(1);
    expect(lemma[0]).toContain('Gen.1:2#9');
    // the same line marked guess is taken, at 0.4
    const outDir = tmp();
    const done = await choose(outDir, choicesFile((lines) => lines.map((l) => (l.startsWith('Gen.1:2#9 ') ? 'Gen.1:2#9 N-DSN guess' : l)).filter((l) => l !== '')));
    const guess = readChoices(readFileSync(done.path, 'utf8')).get('Gen.1:2#9')!;
    expect(guess).toMatchObject({ parsing: 'N-DSN', mark: 'guess' });
    expect(done.rows.find((r) => r.ref === 'Gen.1:2#9')!.confidence).toBe(CONFIDENCE_GUESS);
  });

  it('refuses a plain line for a word with no candidate (it is a guess and says so), and a guess that names no lemma', async () => {
    const plain = await refused((lines) => lines.map((l) => (l.startsWith('Gen.1:14#5 ') ? 'Gen.1:14#5 V-APM-3P γίνομαι' : l)));
    expect(plain).toHaveLength(1);
    expect(plain[0]).toContain('Gen.1:14#5');
    expect(plain[0]).toMatch(/no candidate/);
    const nameless = await refused((lines) => lines.map((l) => (l.startsWith('Gen.1:14#5 ') ? 'Gen.1:14#5 V-APM-3P guess' : l)));
    expect(nameless).toHaveLength(1);
    expect(nameless[0]).toContain('Gen.1:14#5');
    expect(nameless[0]).toMatch(/lemma/);
  });

  it('refuses a ref outside the batch, a ref given twice, and a file missing a ref of the batch', async () => {
    const outside = await refused((lines) => [...lines, 'Gen.1:1#1 N-NSF']);
    expect(outside).toHaveLength(1);
    expect(outside[0]).toContain('Gen.1:1#1');
    expect(outside[0]).toMatch(/not in this batch/);
    const twice = await refused((lines) => [...lines, 'Gen.1:2#9 N-NSN']);
    expect(twice).toHaveLength(1);
    expect(twice[0]).toContain('Gen.1:2#9');
    expect(twice[0]).toMatch(/twice/);
    const missing = await refused(without('Gen.1:2#9'));
    expect(missing).toHaveLength(1);
    expect(missing[0]).toContain('Gen.1:2#9');
    expect(missing[0]).toMatch(/no choice/);
    // each offence is printed with its ref, all of them at once
    const all = await refused((lines) => without('Gen.1:2#9')(lines).concat(['Gen.1:1#1 N-NSF', 'Gen.1:2#5 A-NSM', 'Gen.1:4#5 T-DSN']));
    expect(all.map((o) => o.split(':')[0] + ':' + o.split(':')[1].split(' ')[0])).toHaveLength(4);
    for (const ref of ['Gen.1:2#9', 'Gen.1:1#1', 'Gen.1:2#5', 'Gen.1:4#5']) expect(all.some((o) => o.includes(ref)), ref).toBe(true);
    await expect(choose(tmp(), choicesFile(without('Gen.1:2#9')))).rejects.toThrow(/Gen\.1:2#9/);
  });

  // story mw-u2w5klk.525: deu-07 and jos-03 to jos-05 could not be fed their own rows (a row for a word the batch no longer lists, the merged lemma 'Μωϋσῆς, Μωσῆς' now three candidate lemmas) and,
  // forced, came back with other notes
  describe('a committed file fed its own rows (story mw-u2w5klk.525)', () => {
    /** A committed row turned back into a line of a model session's file: the lemma column and the mark. */
    const lineOf = (row: string[]): string => `${row[0]} ${row[1]} ${row[2]}${row[3] === 'unsure' ? ' ?' : row[3] === 'guess' ? ' guess' : ''}`;
    /** The file `choose` wrote, changed by `edit` on its rows (the header kept). */
    async function committed(edit: (rows: string[][]) => string[][]): Promise<{ outDir: string; path: string; text: string; from: () => string }> {
      const outDir = tmp();
      const first = await choose(outDir, choicesFile());
      const [header, ...rows] = readFileSync(first.path, 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t'));
      writeFileSync(first.path, [header, ...edit(rows)].map((r) => r.join('\t')).join('\n') + '\n');
      const text = readFileSync(first.path, 'utf8');
      const from = join(tmp(), 'own-rows.txt');
      writeFileSync(from, text.split('\n').slice(1).filter(Boolean).map((l) => lineOf(l.split('\t'))).join('\n') + '\n');
      return { outDir, path: first.path, text, from: () => from };
    }
    const at = (rows: string[][], ref: string): number => rows.findIndex((r) => r[0] === ref);

    it('writes the file again byte for byte: a row for a word the batch does not list, an old note and a lemma the candidates now split are kept as they were', async () => {
      const file = await committed((rows) => {
        // a word of the book that is not pending (the file of a host with no Morpheus cache holds such rows), in its place at the start
        rows.unshift(['Gen.1:1#1', 'N-NSF', 'ἀρχή', '', '0.80', '']);
        // a guess whose word has a candidate of that reading now: the file says the old note
        rows[at(rows, 'Gen.1:9#35')][5] = 'guess: the model chose outside the candidates';
        // a lemma the way an old listing wrote it, two lemmas in one
        rows[at(rows, 'Gen.1:2#9')][2] = 'σκότος, σκότον';
        return rows;
      });
      const written = await choose(file.outDir, file.from());
      expect(readFileSync(written.path, 'utf8')).toBe(file.text);
    });

    it('still takes a line that is not the file’s row: a changed line is checked and written fresh, and a line for a word the batch does not list and the file does not hold is refused', async () => {
      const file = await committed((rows) => {
        rows.unshift(['Gen.1:1#1', 'N-NSF', 'ἀρχή', '', '0.80', '']);
        return rows;
      });
      const lines = (edit: (l: string[]) => string[]): string => {
        const path = join(tmp(), 'edited.txt');
        writeFileSync(path, edit(readFileSync(file.from(), 'utf8').split('\n').filter(Boolean)).join('\n') + '\n');
        return path;
      };
      // Gen.1:2#16 was unsure; now it is chosen: the row is rewritten at 0.8 with no note
      const done = await choose(file.outDir, lines((l) => l.map((x) => (x.startsWith('Gen.1:2#16 ') ? x.replace(/ \?$/, '') : x))));
      expect(readFileSync(done.path, 'utf8').split('\n').find((l) => l.startsWith('Gen.1:2#16\t'))).toBe('Gen.1:2#16\tV-IPI-3S\tἐπιφέρω\t\t0.80\t');
      expect(readFileSync(done.path, 'utf8').split('\n')[1]).toMatch(/^Gen\.1:1#1\t/);
      // the word outside the batch, said another way than the file has it, is refused, and so is a plain line for a word the file never held
      await expect(choose(file.outDir, lines((l) => l.map((x) => (x.startsWith('Gen.1:1#1 ') ? 'Gen.1:1#1 N-ASF ἀρχή' : x))))).rejects.toThrow(/Gen\.1:1#1: not in this batch/);
      await expect(choose(file.outDir, lines((l) => [...l, 'Gen.1:1#3 V-AAI-3S ποιέω']))).rejects.toThrow(/Gen\.1:1#3: not in this batch/);
      // a line for a word that is not in the book at all is refused even if the file holds the row
      const alien = await committed((rows) => [['Gen.9:9#9', 'N-NSF', 'ἀρχή', '', '0.80', ''], ...rows]);
      await expect(choose(alien.outDir, alien.from())).rejects.toThrow(/Gen\.9:9#9/);
    });

    it('checkChoices keeps a row the file holds when the line is that row, whatever the candidates now say, and checks every other line', () => {
      const word: PendingWord = {
        ref: 'Deu.34:9#28',
        candidates: ['Μωυσῆς', 'Μωϋσῆς', 'Μωσῆς'].map((lemma) => ({ lemma: lemma.normalize('NFC'), morph: 'N-DSM', support: 1, share: 1 / 3 })),
        notes: [],
      };
      const held: ChoiceRow = { ref: word.ref, parsing: 'N-DSM', lemma: 'Μωϋσῆς, Μωσῆς'.normalize('NFC'), mark: '', confidence: CONFIDENCE_CHOSEN, note: '' };
      const own = checkChoices([word], parseModelLines('Deu.34:9#28 N-DSM Μωϋσῆς, Μωσῆς').lines, 'this batch', new Map([[word.ref, held]]));
      expect(own.offences).toEqual([]);
      expect(own.rows).toEqual([held]);
      // the same line with no row of the file behind it is the refusal it always was
      const none = checkChoices([word], parseModelLines('Deu.34:9#28 N-DSM Μωϋσῆς, Μωσῆς').lines);
      expect(none.offences).toHaveLength(1);
      expect(none.offences[0]).toMatch(/more than one lemma/);
      // a line that says the row as marked unsure is not the row
      const changed = checkChoices([word], parseModelLines('Deu.34:9#28 N-DSM Μωϋσῆς, Μωσῆς ?').lines, 'this batch', new Map([[word.ref, held]]));
      expect(changed.offences).toHaveLength(1);
    });
  });

  it('refuses a line that is not a reference and a parsing, naming the line', async () => {
    const offences = await refused((lines) => [...lines, 'cheese']);
    expect(offences).toHaveLength(1);
    expect(offences[0]).toMatch(/line \d+/);
    await expect(choose(tmp(), join(tmp(), 'nothing.txt'))).rejects.toThrow(/nothing\.txt/);
    await expect(runChoose(['--book', 'gen', '--batch', '1'], { input: GEN_1, outDir: tmp() })).rejects.toThrow(/usage/);
  });

  it('reads a lemma with a comma and a space, a trailing ? and guess, and comments', () => {
    const lines = parseModelLines(['# a comment', '', 'Gen.1:7#15 R-ASN ὅς, ἥ ?', 'Gen.1:9#35  V-API-3S   ὁράω  guess', 'Gen.1:2#5 A-NSM', 'Gen.1:2#6 A-NSM ? guess'].join('\n'));
    expect(lines.offences).toEqual([]);
    expect(lines.lines.map((l) => [l.ref, l.parsing, l.lemma, l.mark])).toEqual([
      ['Gen.1:7#15', 'R-ASN', 'ὅς, ἥ', 'unsure'],
      ['Gen.1:9#35', 'V-API-3S', 'ὁράω', 'guess'],
      ['Gen.1:2#5', 'A-NSM', '', ''],
      ['Gen.1:2#6', 'A-NSM', '', 'guess'],
    ]);
  });

  // Rut 3:10 #25: TAGNT's joined word 'CONJ + G5104' is one parsing of three whitespace-separated tokens; it read as parsing 'CONJ' with lemma '+ G5104' (story mw-u2w5klk.425)
  it('reads a compound parsing (a joined word, "CONJ + G5104") as one parsing, with or without a lemma and a mark', () => {
    const lines = parseModelLines(['Rut.3:10#25 CONJ + G5104', 'Rut.3:10#27 CONJ + G5104 εἴτε ?', 'Rut.3:10#28 P-1NS + G2532 ἐγώ guess', 'Rut.3:10#29 CONJ'].join('\n'));
    expect(lines.offences).toEqual([]);
    expect(lines.lines.map((l) => [l.ref, l.parsing, l.lemma, l.mark])).toEqual([
      ['Rut.3:10#25', 'CONJ + G5104', '', ''],
      ['Rut.3:10#27', 'CONJ + G5104', 'εἴτε', 'unsure'],
      ['Rut.3:10#28', 'P-1NS + G2532', 'ἐγώ', 'guess'],
      ['Rut.3:10#29', 'CONJ', '', ''],
    ]);
    const word: PendingWord = { ref: 'Rut.3:10#25', candidates: [{ lemma: 'εἴτε', morph: 'CONJ + G5104', support: 2, share: 1 }], notes: [] };
    const checked = checkChoices([word], parseModelLines('Rut.3:10#25 CONJ + G5104').lines);
    expect(checked.offences).toEqual([]);
    expect(checked.rows[0]).toMatchObject({ parsing: 'CONJ + G5104', lemma: 'εἴτε', confidence: CONFIDENCE_CHOSEN });
  });

  it('asks for the lemma when the candidates hold two for the parsing', () => {
    const word: PendingWord = {
      ref: 'Gen.1:5#1',
      candidates: [
        { lemma: 'α', morph: 'N-NSM', support: 4, share: 0.8 },
        { lemma: 'β', morph: 'N-NSM', support: 1, share: 0.2 },
      ],
      notes: [],
    };
    const bad = checkChoices([word], parseModelLines('Gen.1:5#1 N-NSM').lines);
    expect(bad.offences).toHaveLength(1);
    expect(bad.offences[0]).toContain('Gen.1:5#1');
    expect(bad.offences[0]).toMatch(/more than one lemma/);
    const good = checkChoices([word], parseModelLines('Gen.1:5#1 N-NSM β').lines);
    expect(good.offences).toEqual([]);
    expect(good.rows[0]).toMatchObject({ lemma: 'β', confidence: CONFIDENCE_CHOSEN });
  });

  // Amo.9:11#8 Δαυεὶδ lists 'Δαυείδ, Δαυίδ, Δαβίδ' and 'Δαυείδ' under N-GSM; either lemma string is the other's namedIn, so naming one still left both and lxx:choose refused it (story mw-u2w5klk.538)
  it('takes the candidate whose lemma is the very string a line names before the ones that only name it as a spelling', () => {
    const long = 'Δαυείδ, Δαυίδ, Δαβίδ';
    const word: PendingWord = {
      ref: 'Amo.9:11#8',
      candidates: [
        { lemma: long, morph: 'N-GSM', support: 39, share: 0.6 },
        { lemma: 'Δαυείδ', morph: 'N-GSM', support: 0, share: 0, source: 'form' },
      ],
      notes: [],
    };
    for (const lemma of [long, 'Δαυείδ']) {
      const checked = checkChoices([word], parseModelLines(`Amo.9:11#8 N-GSM ${lemma}`).lines);
      expect(checked.offences).toEqual([]);
      expect(checked.rows[0]).toMatchObject({ parsing: 'N-GSM', lemma, confidence: CONFIDENCE_CHOSEN });
    }
    // a line that names no lemma still has two to choose from
    expect(checkChoices([word], parseModelLines('Amo.9:11#8 N-GSM').lines).offences[0]).toMatch(/more than one lemma/);
  });

  // Gen 5:12 Καινάν: TBESG's lemma is Καϊνάν (a diaeresis), the model wrote the file's Καινάν, and the choice was refused as outside the candidates (story mw-u2w5klk.19)
  it('takes a lemma that differs from a candidate’s by a diaeresis alone for that candidate, and no other difference', () => {
    const word: PendingWord = { ref: 'Gen.5:12#3', candidates: [{ lemma: 'Καϊνάν'.normalize('NFC'), morph: 'N-NSM', support: 0, share: 0, source: 'name' }], notes: [] };
    const said = (lemma: string): string => `Gen.5:12#3 N-NSM ${lemma}`;
    const checked = checkChoices([word], parseModelLines(said('Καινάν')).lines);
    expect(checked.offences).toEqual([]);
    expect(checked.rows[0]).toMatchObject({ lemma: 'Καϊνάν', confidence: CONFIDENCE_CHOSEN });
    const applied = applyChoices([word], readChoices('ref\tparsing\tlemma\tmark\nGen.5:12#3\tN-NSM\tΚαινάν\t\n'));
    expect(applied.refused).toEqual([]);
    expect(applied.chosen[0]).toMatchObject({ lemma: 'Καϊνάν', layer: 3, confidence: CONFIDENCE_CHOSEN });
    // an accent is not a diaeresis
    expect(checkChoices([word], parseModelLines(said('Καίνάν')).lines).offences).toHaveLength(1);
  });

  // Pro.6:5#4 δορκάς: the New Testament has only the name Δορκάς (Tabitha), so the listing offers the capitalised name alone for the common noun (the gazelle); the line that says the lower-case lemma is the model's
  // reading of a listed name, not a guess outside the candidates (story mw-u2w5klk.463)
  it('accepts a choice that names a listed capitalised name in lower case, as the common noun of the same letters', () => {
    const word: PendingWord = {
      ref: 'Pro.6:5#4',
      candidates: [{ lemma: 'Δορκάς'.normalize('NFC'), morph: 'N-NSF', support: 0, share: 0, source: 'name' }],
      notes: ['a name in the New Testament: lower case here, for the model'],
    };
    const checked = checkChoices([word], parseModelLines('Pro.6:5#4 N-NSF δορκάς').lines);
    expect(checked.offences).toEqual([]);
    expect(checked.rows[0]).toMatchObject({ ref: 'Pro.6:5#4', parsing: 'N-NSF', lemma: 'δορκάς', mark: '', confidence: CONFIDENCE_CHOSEN });
    // still refused when the parsing is not a candidate's, or the letters differ
    expect(checkChoices([word], parseModelLines('Pro.6:5#4 N-ASF δορκάς').lines).offences).toHaveLength(1);
    expect(checkChoices([word], parseModelLines('Pro.6:5#4 N-NSF δορκας').lines).offences).toHaveLength(1);
    // the choice, written to the file, settles its word when applied
    const applied = applyChoices([word], readChoices('ref\tparsing\tlemma\tmark\nPro.6:5#4\tN-NSF\tδορκάς\t\n'));
    expect(applied.refused).toEqual([]);
    expect(applied.chosen).toHaveLength(1);
  });

  // the word the listing marked 'a name in the New Testament: lower case here' is Swete's lower-case form, so a row naming it in lower case is the common noun and ships the lemma it wrote (story mw-u2w5klk.479);
  // a name the listing wrote with its capital (no such note: Θαρσείς, Jon.1:3#7) still ships the capital (tests/unit/lxx-parser.test.ts)
  it('ships the common noun a row names in lower case over the capitalised name the listing offered: δορκάς, not Δορκάς', () => {
    const word: PendingWord = {
      ref: 'Pro.6:5#4',
      candidates: [{ lemma: 'Δορκάς'.normalize('NFC'), morph: 'N-NSF', support: 0, share: 0, source: 'name' }],
      notes: [NOTE_NAME],
    };
    const applied = applyChoices([word], readChoices('ref\tparsing\tlemma\tmark\nPro.6:5#4\tN-NSF\tδορκάς\t\n'));
    expect(applied.refused).toEqual([]);
    expect(applied.chosen.map((w) => w.lemma)).toEqual(['δορκάς'.normalize('NFC')]);
    // the same row over a name the listing wrote with its capital, with no note, still ships the capital
    const name: PendingWord = { ...word, notes: [] };
    expect(applyChoices([name], readChoices('ref\tparsing\tlemma\tmark\nPro.6:5#4\tN-NSF\tδορκάς\t\n')).chosen.map((w) => w.lemma)).toEqual(['Δορκάς'.normalize('NFC')]);
  });
});

describe('lxx:pending without the book’s Morpheus cache (story mw-u2w5klk.268)', () => {
  /** An output directory with the fixture’s Morpheus cache for Gen under morpheus/. */
  function withCache(): string {
    const outDir = tmp();
    mkdirSync(dirname(morpheusCacheFile(join(outDir, 'morpheus'), 'gen')), { recursive: true });
    writeFileSync(morpheusCacheFile(join(outDir, 'morpheus'), 'gen'), fixture('morpheus-sample.tsv'));
    return outDir;
  }

  it('refuses a batch, naming the command that builds the cache, and writes no listing', async () => {
    const outDir = tmp();
    const error = await runPending(['--book', 'gen', '--batch', '1'], { input: GEN_1, outDir }).then(
      () => '',
      (e: unknown) => String(e instanceof Error ? e.message : e),
    );
    expect(error).toContain("sg docker -c 'npm run lxx:derive -- --book gen'");
    expect(error).toContain(morpheusCacheFile(join(outDir, 'morpheus'), 'gen'));
    expect(error).toContain('--no-morpheus');
    expect(existsSync(join(outDir, 'pending'))).toBe(false);
  });

  it('refuses a recheck the same way, whatever the choices say', async () => {
    const outDir = tmp();
    await choose(outDir, choicesFile());
    const error = await runPending(['--recheck', '--book', 'gen'], { input: GEN_1, outDir }).then(
      () => '',
      (e: unknown) => String(e instanceof Error ? e.message : e),
    );
    expect(error).toContain("sg docker -c 'npm run lxx:derive -- --book gen'");
    expect(existsSync(join(outDir, 'pending'))).toBe(false);
  });

  it('lists as before with --no-morpheus, and with no flag when the cache is there', async () => {
    const bare = await runPending(['--book', 'gen', '--batch', '1', '--no-morpheus'], { input: GEN_1, outDir: tmp() });
    expect(bare.words).toHaveLength(168);
    const cached = await runPending(['--book', 'gen', '--batch', '1'], { input: GEN_1, outDir: withCache() });
    expect(cached.words).toHaveLength(168);
    const recheck = await runPending(['--recheck', '--book', 'gen'], { input: GEN_1, outDir: await firstPassWithCache() });
    expect(recheck.words.length).toBeGreaterThan(0);
  });

  async function firstPassWithCache(): Promise<string> {
    const outDir = withCache();
    await choose(outDir, choicesFile());
    return outDir;
  }

  it('lxx:batches and lxx:choose carry on without the cache and say so in one line', async () => {
    const lines: string[] = [];
    await runBatches(['--book', 'gen'], { input: GEN_1, outDir: tmp(), log: (l) => lines.push(l) });
    expect(lines.filter((l) => l.startsWith('warning: no Morpheus cache'))).toHaveLength(1);
    const quiet: string[] = [];
    await runBatches(['--book', 'gen'], { input: GEN_1, outDir: withCache(), log: (l) => quiet.push(l) });
    expect(quiet.some((l) => l.includes('Morpheus cache'))).toBe(false);
    const said: string[] = [];
    await runChoose(['--book', 'gen', '--batch', '1', '--from', choicesFile()], { input: GEN_1, outDir: tmp(), log: (l) => said.push(l) });
    expect(said.filter((l) => l.startsWith('warning: no Morpheus cache'))).toHaveLength(1);
  });
});

describe('the blind recheck', () => {
  /** A book whose first pass is done: the fixture’s choices in outDir. */
  async function firstPass(): Promise<string> {
    const outDir = tmp();
    await choose(outDir, choicesFile());
    return outDir;
  }
  const recheck = (outDir: string) => runPending(['--recheck', '--book', 'gen', '--no-morpheus'], { input: GEN_1, outDir });

  it('lists 5% of the chosen words, at least one, the same words on a second run', async () => {
    expect(RECHECK_FRACTION).toBe(0.05);
    const outDir = await firstPass();
    const a = await recheck(outDir);
    expect(a.words).toHaveLength(Math.max(1, Math.round(0.05 * 168)));
    expect(a.path).toBe(join(outDir, 'pending', 'gen-recheck.md'));
    const b = await recheck(outDir);
    expect(b.words.map((w) => w.ref)).toEqual(a.words.map((w) => w.ref));
    expect(b.text).toBe(a.text);
    // in the text's order, and among the chosen words
    const order = gen.pending.map((p) => p.ref);
    expect(a.words.map((w) => order.indexOf(w.ref))).toEqual([...a.words.map((w) => order.indexOf(w.ref))].sort((x, y) => x - y));
    expect(new Set(a.words.map((w) => w.ref)).size).toBe(a.words.length);
    // another book code is another sample
    const refs = order.slice(0, 100);
    expect(recheckSample('gen', refs)).toEqual(recheckSample('gen', refs));
    expect(recheckSample('gen', refs)).not.toEqual(recheckSample('psa', refs));
    expect(recheckSample('gen', ['a', 'b', 'c'])).toHaveLength(1);
    expect(recheckSample('gen', [])).toEqual([]);
    expect(recheckSample('gen', refs)).toHaveLength(5);
  });

  it('shows no first choice: each word is printed as the pending listing prints it', async () => {
    const outDir = await firstPass();
    const a = await recheck(outDir);
    const normal = (await pending(tmp())).text.split('\n');
    const lines = a.text.split('\n');
    for (const w of a.words) {
      const line = lines.find((l) => l.startsWith(`${w.ref} `))!;
      expect(normal).toContain(line);
    }
    // the first pass's marks, and its confidences, are nowhere in the listing
    expect(a.text).not.toMatch(/unsure|0\.80|0\.50|0\.40|chosen|first choice \S/);
    expect(a.text).toMatch(/blind/i);
    // a listing of a book with no first pass is refused
    await expect(recheck(tmp())).rejects.toThrow(/no choices/);
  });

  it('lxx:choose --recheck writes data/lxx/recheck/gen.tsv for the sample, and lxx:report shows the disagreement rate', async () => {
    const outDir = await firstPass();
    const sample = (await recheck(outDir)).words;
    const first = readChoices(readFileSync(join(outDir, 'choices', 'gen-01.tsv'), 'utf8'));
    // the second pass disagrees on the first two words of the sample: it takes the candidate that is not the first pass's
    const other = (w: PendingWord, i: number): string => {
      const was = first.get(w.ref)!;
      return i < 2 ? `${w.ref} ${w.candidates.find((c) => c.morph !== was.parsing)!.morph}` : `${w.ref} ${was.parsing}`;
    };
    const from = join(tmp(), 'second.txt');
    writeFileSync(from, sample.map(other).join('\n') + '\n');
    const written = await runChoose(['--recheck', '--book', 'gen', '--from', from], { input: GEN_1, outDir });
    expect(written.path).toBe(join(outDir, 'recheck', 'gen.tsv'));
    expect(written.rows).toHaveLength(sample.length);
    expect(readChoices(readFileSync(written.path, 'utf8')).size).toBe(sample.length);
    // the batch's own file is untouched
    expect(readdirSync(join(outDir, 'choices'))).toEqual(['gen-01.tsv']);
    const out = await runReport(['--build', '55'], {
      input: GEN_1,
      doc: join(tmp(), 'r.md'),
      choicesDir: join(outDir, 'choices'),
      recheckDir: join(outDir, 'recheck'),
      morpheusDir: tmp(),
      known: () => [],
      books: [['Gen', 'Genesis']],
    });
    expect(out.rows[0].secondPass).toEqual({ sample: sample.length, differ: 2 });
    expect(out.text).toContain(`25.0% of ${sample.length}`);
  });

  it('refuses a recheck line for a word outside the sample, a missing word, and a twice-given one; and writes nothing', async () => {
    const outDir = await firstPass();
    const sample = (await recheck(outDir)).words;
    const ok = sample.map((w) => `${w.ref} ${w.candidates[0].morph}`);
    const outsider = gen.pending.find((p) => !sample.some((w) => w.ref === p.ref))!;
    const tryFile = async (lines: string[]): Promise<string[]> => {
      const from = join(tmp(), 'second.txt');
      writeFileSync(from, lines.join('\n') + '\n');
      const error = await runChoose(['--recheck', '--book', 'gen', '--from', from], { input: GEN_1, outDir }).then(
        () => undefined,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(ChooseRefused);
      expect(existsSync(join(outDir, 'recheck'))).toBe(false);
      return (error as ChooseRefused).offences;
    };
    const outside = await tryFile([...ok, `${outsider.ref} ${outsider.candidates[0].morph}`]);
    expect(outside).toHaveLength(1);
    expect(outside[0]).toContain(outsider.ref);
    const missing = await tryFile(ok.slice(1));
    expect(missing[0]).toContain(sample[0].ref);
    const twice = await tryFile([...ok, ok[0]]);
    expect(twice[0]).toContain(sample[0].ref);
  });
});

describe('docs/lxx-derivation.md says how a model session goes', () => {
  const doc = readFileSync('docs/lxx-derivation.md', 'utf8');
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

  it('has “A model session” with the exact commands and the rules', () => {
    expect(doc).toMatch(/^## A model session$/m);
    const section = doc.split(/^## A model session$/m)[1].split(/^## /m)[0];
    for (const s of [
      'npm run lxx:batches -- --book gen',
      'npm run lxx:pending -- --book gen --batch 1',
      'npm run lxx:choose -- --book gen --batch 1 --from <file>',
      'npm run lxx:pending -- --recheck --book gen',
      'npm run lxx:choose -- --recheck --book gen --from <file>',
      'data/lxx/choices/gen-01.tsv',
      'data/lxx/recheck/gen.tsv',
      'data/lxx/pending/gen-01.md',
      'guess',
      'unsure',
      'candidates',
    ]) {
      expect(section, s).toContain(s);
    }
    expect(section).toMatch(/the story template/i);
    expect(section).toMatch(/only from the candidates/i);
    expect(section).toMatch(/read the verse/i);
    expect(section).toMatch(/no paid API/i);
  });

  it('has the three scripts in package.json', () => {
    expect(pkg.scripts['lxx:pending']).toBe('tsx scripts/lxx/pending.ts');
    expect(pkg.scripts['lxx:choose']).toBe('tsx scripts/lxx/choose.ts');
    expect(pkg.scripts['lxx:batches']).toBe('tsx scripts/lxx/batches.ts');
  });

  it('keeps the listings out of git and the choices in it', () => {
    const ignore = readFileSync('.gitignore', 'utf8').split('\n');
    expect(ignore).toContain('data/lxx/pending');
    expect(ignore.some((l) => /data\/lxx\/(choices|recheck)/.test(l))).toBe(false);
  });
});

// The twin-reading guard (story mw-u2w5klk.540): a listing rule in scripts/lxx/complete.ts that offers one reading of a form and not the twin the form also has leaves the model a guess.
// Five stories fixed one such rule each (.380, .419, .470, .510, .515), each with a test of its own in another file; this is the one place that has all five, a case each, asking for BOTH
// readings of the pair through the real listing functions (completeReadings, mapAnalysis), so a reverted rule fails here, named by its story. A new rule of this class adds a case to TWIN_CASES.
// scripts/lxx/twins.ts holds the check (missingReadings) and the structural one for a sweep of the pending words of all 60 books (twinGaps).
describe('the twin-reading guard: a form offered one reading of a pair is offered its twin (mw-u2w5klk.540)', () => {
  const nfc = (s: string): string => s.normalize('NFC');
  const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['rule: an ending'], ...extra });
  const lexicon = readTbesg(
    [
      ['ἰσχυρός', 'G:A', '<b>ἰσχυρός</b>, -ά, -όν'], ['μάννα', 'H:N'], ['κεφάλαιος', 'G:N-N'], ['ἀπερίτμητος', 'G:A'], ['λύω', 'G:V'], ['ἐπιγινώσκω', 'G:V'], ['ἐσθίω', 'G:V'], ['ὁράω', 'G:V'],
    ]
      .map(([l, p, d], i) => `G${9500 + i}\tG${9500 + i} =\tG${9500 + i}\t${l}\tx\t${p}\tgloss\t${d ?? ''}`)
      .join('\n'),
  );
  const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
  const listed = (form: string, candidates: WordCandidate[], context: CompleteContext = {}): Reading[] => {
    const word: PendingWord = { ref: 'x', candidates, notes: candidates.length ? ['not in the New Testament: for the parser'] : [NOTE_NO_CANDIDATE] };
    return completeReadings([word], () => nfc(form), undefined, parser, context)[0].candidates;
  };
  /** Morpheus's own mapping of a cruncher line (the voice table of scripts/lxx/morpheus.ts), as lemma and parsing. */
  const mapped = (segment: string, form: string): Reading[] =>
    (mapAnalysis(parseAnalysis(segment.replaceAll('⇥', '\t'))!, form) ?? []).map((m) => ({ lemma: m.lemma, morph: m.code }));
  const known = (form: string) => (nfc(form) === nfc('εἶδον') ? [{ lemma: nfc('εἴδω'), morph: 'V-2AAI-1S', support: 55, share: 0.7 }, { lemma: nfc('εἴδω'), morph: 'V-2AAI-3P', support: 22, share: 0.3 }] : []);
  const parsedIdon = (form: string) => (nfc(form) === nfc('εἶδον') ? [{ lemma: nfc('εἴδω'), morph: 'V-PAP-NSN', support: 51, share: 1, via: ['rule: an ending'] }] : []);
  const capital = { capital: () => true };

  interface TwinWord {
    /** the word's reference, the one the story's bead names */
    ref: string;
    /** the readings the listing gives it */
    listing: () => Reading[];
    /** the pair (or more) the form has, as 'lemma morph': every one must be there */
    wanted: string[];
  }
  const TWIN_CASES: Array<{ sighting: string; rule: string; words: TwinWord[] }> = [
    {
      sighting: 'mw-u2w5klk.380',
      rule: 'the neuter plural nominative beside the accusative, an indeclinable noun in every case, the -ον neuter beside the -ος lemma, a name with its capital',
      words: [
        { ref: 'Joe.2:11#18', listing: () => listed('ἰσχυρά', [cand('ἰσχυρός', 'A-APN'), cand('ἰσχυρός', 'A-NSF'), cand('ἰσχυρός', 'A-VSF')]), wanted: ['ἰσχυρός A-APN', 'ἰσχυρός A-NPN'] },
        // the adjective's own endings also give A-NPN here, so a noun, which only the neuter plural rule reaches, holds that rule
        { ref: 'Dan.11:37#26 (a noun)', listing: () => listed('ἔργα', [cand('ἔργον', 'N-APN')]), wanted: ['ἔργον N-APN', 'ἔργον N-NPN'] },
        { ref: 'Jos.5:12#7', listing: () => listed('μάννα', [cand('μάννα', 'N-ASN', { support: 4 }), cand('μάννα', 'N-GSN')]), wanted: ['μάννα N-ASN', 'μάννα N-NSN', 'μάννα N-DSN'] },
        { ref: 'Dan.11:41#20', listing: () => listed('κεφάλαιον', [cand('κεφάλαιος', 'N-NSN'), cand('κεφάλαιος', 'N-ASN')]), wanted: ['κεφάλαιος N-NSN', 'κεφάλαιον N-NSN'] },
        { ref: 'Hos.9:6#15', listing: () => listed('Μαχμάς', [cand('Μαχμάς', 'N-APM', { source: 'morpheus' })], capital), wanted: ['Μαχμάς N-APM', 'Μαχμάς N-NSM'] },
      ],
    },
    {
      sighting: 'mw-u2w5klk.419',
      rule: 'the aorist passive imperative beside the indicative of a deponent (the voice table), the nominative beside a lone vocative',
      words: [
        { ref: '1Sa.9:3#25', listing: () => mapped('V poreu/w  aor ind pass 2nd pl⇥homeric ionic⇥unaugmented⇥aor_pass,euw', 'πορεύθητε'), wanted: ['πορεύομαι V-APM-2P', 'πορεύομαι V-AOM-2P'] },
        { ref: '1Sa.31:4#22', listing: () => listed('ἀπερίτμητοι', [cand('ἀπερίτμητος', 'A-VPM', { support: 1 })]), wanted: ['ἀπερίτμητος A-VPM', 'ἀπερίτμητος A-NPM'] },
      ],
    },
    {
      sighting: 'mw-u2w5klk.470',
      rule: 'the future passive of a verb whose present is irregular, beside the one of a regular verb',
      words: [
        { ref: 'Gen.41:31#3', listing: () => listed('ἐπιγνωσθήσεται', []), wanted: ['ἐπιγινώσκω V-FPI-3S'] },
        { ref: 'Gen.x', listing: () => listed('βρωθήσεται', []), wanted: ['ἐσθίω V-FPI-3S'] },
        { ref: 'Gen.y', listing: () => listed('λυθήσομαι', []), wanted: ['λύω V-FPI-1S'] },
      ],
    },
    {
      sighting: 'mw-u2w5klk.510',
      rule: 'a capitalised Hebrew name no rule read: its own lemma in each case, as the lexicon names have them',
      words: [
        { ref: '2Sa.3:7#10', listing: () => listed('Μεμφιβόσθε', [], capital), wanted: ['Μεμφιβόσθε N-NSM', 'Μεμφιβόσθε N-ASM'] },
        { ref: 'Est.1:13#9', listing: () => listed('Ἀστίν', [], capital), wanted: ['Ἀστίν N-NSM', 'Ἀστίν N-ASM'] },
        { ref: 'Lam.1:20#1', listing: () => listed('Ῥήχς', [], capital), wanted: ['Ῥήχς N-NSM', 'Ῥήχς N-ASM'] },
      ],
    },
    {
      sighting: 'mw-u2w5klk.515',
      rule: 'a respelling: ἴδοσαν is the third plural of ἴδον, which is εἶδον, of ὁράω as the lexicon has it and of εἴδω as TAGNT has it',
      words: [
        { ref: 'Deu.7:19#6', listing: () => listed('ἴδοσαν', [], { parsed: parsedIdon, known }), wanted: ['ὁράω V-2AAI-3P', 'εἴδω V-2AAI-3P'] },
      ],
    },
    {
      sighting: 'mw-u2w5klk.787',
      rule: 'the plural in -εῖς of a noun in -εύς is its nominative and its accusative, and a name the rules read as another name is also its own nominative',
      words: [
        { ref: 'Isa.22:7#11', listing: () => listed('ἱππεῖς', [cand('ἱππεύς', 'N-APM', { support: 2 })]), wanted: ['ἱππεύς N-APM', 'ἱππεύς N-NPM'] },
        { ref: '2Ki.15:14#3', listing: () => listed('Μαναὴμ', [cand('Μαναήν', 'N-GSM', { support: 3, via: ['rule: μαναη-μ as μαναη-ν (3 lemmas)'] })], capital), wanted: ['Μαναήν N-GSM', 'Μαναήμ N-NSM'] },
      ],
    },
    {
      sighting: 'mw-u2w5klk.744',
      rule: 'an indeclinable noun in the plural too (a form with a breathing, αἰλάμ, as the rules\' lemma without one), χερουβίμ in the genitive plural, and the accusative plural beside the genitive singular of a noun in -ας',
      words: [
        { ref: 'Eze.8:16#21', listing: () => listed('αἰλὰμ', [cand('αιλάμ', 'N-GSN', { via: ['rule: αιλαμ- as αιλαμ- (4 lemmas)'] }), cand('αιλάμ', 'N-NPN', { via: ['rule: αιλαμ- as αιλαμ- (3 lemmas)'] }), cand('αιλάμ', 'N-GPF', { via: ['rule: αιλαμ- as αιλαμ- (1 lemma)'] })]), wanted: ['αιλάμ N-GPN', 'αιλάμ N-DPN', 'αιλάμ N-GPF'] },
        { ref: 'Eze.9:3#9', listing: () => listed('χερουβείν', [cand('χερουβίμ', 'N-NPN', { support: 1 }), cand('χερουβίμ', 'N-APN')]), wanted: ['χερουβίμ N-NPN', 'χερουβίμ N-GPN'] },
        { ref: 'Jdg.7:16#16', listing: () => listed('ὑδρείας', [cand('ὑδρία', 'N-GSF', { support: 2, via: ['rule: υδρ-ειασ as υδρ-ια (2 lemmas)'] }), cand('ὑδρεία', 'N-APF', { source: 'morpheus' })]), wanted: ['ὑδρία N-GSF', 'ὑδρία N-APF'] },
      ],
    },
  ];

  it('has a case for each of the seven stories that fixed one such rule', () => {
    expect(TWIN_CASES.map((c) => c.sighting)).toEqual(['mw-u2w5klk.380', 'mw-u2w5klk.419', 'mw-u2w5klk.470', 'mw-u2w5klk.510', 'mw-u2w5klk.515', 'mw-u2w5klk.787', 'mw-u2w5klk.744']);
  });

  it.each(TWIN_CASES)('$sighting lists both readings of each form: $rule', ({ words }) => {
    for (const w of words) expect(missingReadings(w.listing(), w.wanted), `${w.ref} lacks`).toEqual([]);
  });

  it('missingReadings names the one reading a listing lacks, and twinGaps the twin a listing implies', () => {
    expect(missingReadings([{ lemma: 'ἰσχυρός', morph: 'A-APN' }], ['ἰσχυρός A-APN', 'ἰσχυρός A-NPN'])).toEqual([nfc('ἰσχυρός A-NPN')]);
    const gaps = twinGaps([{ lemma: nfc('ἰσχυρός'), morph: 'A-APN' }, { lemma: nfc('ἀπερίτμητος'), morph: 'A-VPM' }]).map((g) => g.lacks);
    expect(gaps).toEqual([nfc('ἰσχυρός A-NPN'), nfc('ἰσχυρός A-VPN'), nfc('ἀπερίτμητος A-NPM')]);
    // the listing's own rules leave none of the gaps the cases above are about
    for (const [form, got] of [['ἰσχυρά', listed('ἰσχυρά', [cand('ἰσχυρός', 'A-APN')])], ['ἀπερίτμητοι', listed('ἀπερίτμητοι', [cand('ἀπερίτμητος', 'A-VPM')])], ['μάννα', listed('μάννα', [cand('μάννα', 'N-ASN'), cand('μάννα', 'N-GSN')])]] as const)
      expect(twinGaps(got), form).toEqual([]);
  });

  // The -ον neuter under a lemma in -ιος (mw-u2w5klk.606): the listing of κεφάλαιον alone cannot say it (ἔλεος has the same one, and its accusative ἔλεον is a masculine's), so the rule reads TBESG, and so does this
  // sweep: every lemma in -ιος that a row of TBESG gives as a neuter noun (G:N-N), its form in -ον as a pending word listed with that lemma, must be offered as the lemma in -ον too.
  it('a form in -ον listed under a lemma in -ιος that TBESG heads as a neuter noun (κεφάλαιον) is offered as the lemma in -ον, for each such lemma TBESG has', (ctx) => {
    const tbesgFile = [join('data/raw/lxx'), '/home/jwhite/lampas/data/raw/lxx'].map((dir) => pinnedPath(dir, STEP, STEP.files[2])).find((f) => existsSync(f));
    if (!tbesgFile) return ctx.skip();
    const real = readTbesg(readFileSync(tbesgFile, 'utf8'));
    const lemmas = [...real.values()].flat().filter((e) => /ιος$/.test(e.lemma) && /N-N/.test(e.pos)).map((e) => e.lemma);
    // the three the story names, and the sweep is not empty because a lemma is renamed
    for (const named of ['κεφάλαιος', 'ἐφόδιος', 'ἐξόδιος']) expect(lemmas, named).toContain(nfc(named));
    const gaps: string[] = [];
    for (const lemma of lemmas) {
      const form = nfc(`${lemma.slice(0, -2)}ον`);
      const word: PendingWord = { ref: 'x', candidates: [cand(lemma, 'N-NSN'), cand(lemma, 'N-ASN')], notes: ['not in the New Testament: for the parser'] };
      const got = completeReadings([word], () => form, undefined, { lexicon: real, ntPos: new Map<string, Set<string>>() }, {})[0].candidates;
      gaps.push(...missingReadings(got, [`${form} N-NSN`, `${form} N-ASN`]).map((m) => `${form}: ${m}`));
    }
    expect(gaps).toEqual([]);
  });

  // The sweep command (story mw-u2w5klk.605, `npm run lxx:twins`): twinGaps over every pending word of every book, each form with a gap printed, then the count.
  it('twinSweep reads each book’s pending words as the listing shows them (a hidden candidate is not one) and names each form that lacks a twin', () => {
    const pendingWord = (ref: string, candidates: WordCandidate[]): PendingWord => ({ ref, candidates, notes: [] });
    const book = {
      book: 'xyz',
      words: [
        { ref: 'Xyz.1:1#1', verse: 'Xyz.1:1', form: nfc('ἰσχυρά'), display: nfc('ἰσχυρά') },
        { ref: 'Xyz.1:1#2', verse: 'Xyz.1:1', form: nfc('ἔργα'), display: nfc('ἔργα') },
        { ref: 'Xyz.1:1#3', verse: 'Xyz.1:1', form: nfc('λόγος'), display: nfc('λόγος') },
      ],
      pending: [
        pendingWord('Xyz.1:1#1', [cand('ἰσχυρός', 'A-APN')]),
        // the whole neuter plural is offered: no gap
        pendingWord('Xyz.1:1#2', [cand('ἔργον', 'N-APN'), cand('ἔργον', 'N-NPN'), cand('ἔργον', 'N-VPN')]),
        // a hidden candidate is not in the listing, so its twin is not missing from it
        pendingWord('Xyz.1:1#3', [cand('λόγος', 'N-NSM'), cand('λόγος', 'N-VPN', { hidden: true })]),
      ],
    };
    const found = twinSweep([book]);
    expect(found.map((f) => [f.ref, f.form, f.gaps.map((g) => g.lacks)])).toEqual([['Xyz.1:1#1', nfc('ἰσχυρά'), [nfc('ἰσχυρός A-NPN'), nfc('ἰσχυρός A-VPN')]]]);
  });

  it('lxx:twins prints a row for each gap, then the count of the forms and the words, and is a script of package.json', async () => {
    const lines: string[] = [];
    const found = await runTwins({ input: GEN_1, outDir: tmp(), log: (l) => lines.push(l) });
    const expected = twinSweep([gen]);
    expect(found.map((f) => f.ref)).toEqual(expected.map((f) => f.ref));
    expect(lines[0]).toBe(['ref', 'form', 'has', 'lacks', 'why'].join('\t'));
    expect(lines.filter((l) => /^Gen\./.test(l))).toHaveLength(expected.reduce((n, f) => n + f.gaps.length, 0));
    const forms = new Set(expected.map((f) => f.form)).size;
    expect(lines.at(-1)).toBe(`${expected.length} pending words of ${forms} forms lack a twin, of ${gen.pending.length} pending words in 1 books`);
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['lxx:twins']).toBe('tsx scripts/lxx/twins.ts');
  });
});
