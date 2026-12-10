// scripts/lxx/choose.ts — npm run lxx:choose -- --book <code> --batch <n> --from <file>   |   --recheck --book <code> --from <file>
// Takes a model session's choices back (docs/lxx-derivation.md, 'A model session'; story mw-u2w5klk.5). The session's file has one line a word:
// `ref parsing [lemma] [?] [guess]`, the probe's format: `?` marks a choice the model is unsure of, `guess` a choice outside the candidates (or for a word with
// none). It is checked against the batch's pending words and written as data/lxx/choices/<book>-<batch>.tsv (the choices file choices.ts reads, with the
// confidence and a note added): 0.8 chosen, 0.5 unsure, 0.4 guess. A line whose lemma and parsing are not among the word's candidates and that does not say
// `guess`, a reference not in the batch, a reference twice and a batch with a word missing are each refused with their reference, and nothing is written on
// any refusal. `--recheck` takes the second pass over the blind sample of `lxx:pending --recheck` the same way into data/lxx/recheck/<book>.tsv.
// One file a batch, so the stories of one book never touch the same file. No paid API is called.
// A file fed its own rows (a line that is a row of the file already written, story mw-u2w5klk.525) keeps that row as it is, so the file comes back byte for byte: a line the session left
// alone is not judged again against today's candidates (a row for a word this host's listing no longer has, a lemma the candidates have since split, a note an older rule wrote); only
// a line that differs from the file's row, or that the file has no row for, is checked and written fresh.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { batchName, batchesOf, chapterOf, derivedBook, parseBookArgs, warnNoMorpheus, type RunOptions } from './batches';
import {
  CHOICES_HEADER,
  CONFIDENCE_CHOSEN,
  CONFIDENCE_GUESS,
  CONFIDENCE_UNSURE,
  NOTE_GUESS_MARKED,
  NOTE_GUESS_NO_CANDIDATE,
  NOTE_GUESS_OUTSIDE,
  NOTE_UNSURE,
  sameLemma,
  sameLetters,
  type ChoiceMark,
} from './choices';
import { OUT_DIR, type PendingWord, type WordCandidate } from './derive';
import { recheckWords } from './pending';
import { requireSources } from './sources';

/** One line of a model session's file. */
export interface ModelLine {
  ref: string;
  parsing: string;
  /** NFC; empty when the line names none */
  lemma: string;
  mark: ChoiceMark;
  /** the line's number in the file, from 1 */
  line: number;
}

/** A line of the choices file written: the reader's four columns, then the confidence and a note. */
export interface ChoiceRow {
  ref: string;
  parsing: string;
  lemma: string;
  mark: ChoiceMark;
  confidence: number;
  note: string;
}

export const ROW_HEADER = [...CHOICES_HEADER, 'confidence', 'note'];

const REF = /^[1-3A-Za-z]{3}\.\d+:\d+#\d+$/;

/** The lines of a model session's file; `#` starts a comment line. A parsing is one word, or a joined word's three (`CONJ + G5104`). A line that is not a reference and a parsing is an offence naming its number. */
export function parseModelLines(text: string): { lines: ModelLine[]; offences: string[] } {
  const lines: ModelLine[] = [];
  const offences: string[] = [];
  text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .forEach((raw, i) => {
      const t = raw.trim().split(/\s+/);
      if (!t[0] || t[0].startsWith('#')) return;
      const line = i + 1;
      if (!REF.test(t[0])) return void offences.push(`line ${line}: '${raw.trim()}' does not start with a reference like Gen.1:20#13`);
      if (t.length < 2) return void offences.push(`line ${line}: ${t[0]} has no parsing`);
      // a joined word's parsing is three tokens, 'CONJ + G5104' (TAGNT's crasis, src/data/parseCode.ts JOINED): the listing prints it so and the line says it so
      const joined = t[2] === '+' && /^G\d+$/.test(t[3] ?? '');
      const parsing = joined ? t.slice(1, 4).join(' ') : t[1];
      let rest = t.slice(joined ? 4 : 2);
      let mark: ChoiceMark = '';
      // `?` and `guess` end the line, in either order; guess is the weaker word
      for (;;) {
        const last = rest.at(-1);
        if (last === '?') mark = mark || 'unsure';
        else if (last === 'guess') mark = 'guess';
        else break;
        rest = rest.slice(0, -1);
      }
      lines.push({ ref: t[0], parsing, lemma: rest.join(' ').normalize('NFC'), mark, line });
    });
  return { lines, offences };
}

const MARKS: readonly string[] = ['', 'unsure', 'guess'];

/** The rows of a choices file already written, by reference; none when there is no file. A line that is not a row of six columns with a mark we write is passed over. */
export function readCommittedRows(path: string): Map<string, ChoiceRow> {
  const out = new Map<string, ChoiceRow>();
  if (!existsSync(path)) return out;
  readFileSync(path, 'utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .forEach((line) => {
      const c = line.split('\t');
      if (c.length < 5 || c[0] === 'ref' || !REF.test(c[0]) || !MARKS.includes(c[3]) || !Number.isFinite(Number(c[4]))) return;
      out.set(c[0], { ref: c[0], parsing: c[1], lemma: c[2].normalize('NFC'), mark: c[3] as ChoiceMark, confidence: Number(c[4]), note: c[5] ?? '' });
    });
  return out;
}

/** Whether a line says a row of the file as it stands: the same parsing, lemma and mark. */
const isRow = (row: ChoiceRow | undefined, line: ModelLine): row is ChoiceRow => !!row && row.parsing === line.parsing && row.lemma === line.lemma && row.mark === line.mark;

/**
 * The lines held against the words they are for. Each offence begins with its reference (or its line). A line that is a row of `committed` (the file already written) is that
 * row kept as it is, for a word of the batch or for one the batch does not list (`outside`: a word pending only without the Morpheus cache, which a host with it no longer lists). A choice must be a candidate (that parsing, and that
 * lemma when the line names one) or say `guess`; a word with no candidate takes a guess only; a lemma is named when the candidates hold more than one for
 * the parsing; a guess outside the candidates names its lemma (or the candidates have just one). The rows come in the words' order.
 */
export function checkChoices(
  words: readonly PendingWord[],
  lines: readonly ModelLine[],
  scope = 'this batch',
  committed: ReadonlyMap<string, ChoiceRow> = new Map(),
): { rows: ChoiceRow[]; offences: string[]; outside: ChoiceRow[]; kept: number } {
  const offences: string[] = [];
  const byRef = new Map(words.map((w) => [w.ref, w]));
  const first = new Map<string, ModelLine>();
  const outside: ChoiceRow[] = [];
  for (const line of lines) {
    const earlier = first.get(line.ref);
    if (earlier) {
      offences.push(`${line.ref}: given twice (lines ${earlier.line} and ${line.line})`);
      continue;
    }
    first.set(line.ref, line);
    if (byRef.has(line.ref)) continue;
    const row = committed.get(line.ref);
    if (isRow(row, line)) outside.push(row);
    else offences.push(`${line.ref}: not in ${scope} (line ${line.line})`);
  }
  const rows: ChoiceRow[] = [];
  let kept = outside.length;
  for (const word of words) {
    const line = first.get(word.ref);
    if (!line) {
      offences.push(`${word.ref}: no choice for this word of ${scope}`);
      continue;
    }
    const held = committed.get(word.ref);
    if (isRow(held, line)) {
      rows.push(held);
      kept++;
      continue;
    }
    const said = `${line.parsing}${line.lemma ? ` ${line.lemma}` : ''}`;
    const reads = (c: WordCandidate): boolean => c.morph === line.parsing;
    const named = word.candidates.filter((c) => reads(c) && (!line.lemma || sameLemma(c.lemma, line.lemma)));
    // a lemma written exactly as one candidate has it is that candidate, though it is also a spelling of another's ('Δαυείδ' beside 'Δαυείδ, Δαυίδ, Δαβίδ', Amo.9:11#8; story mw-u2w5klk.538)
    const same = line.lemma ? named.filter((c) => c.lemma.normalize('NFC') === line.lemma) : [];
    const exact = same.length ? same : named;
    // a lemma written in lower case for a listed capitalised name (δορκάς for Δορκάς, Pro.6:5#4) is that candidate's reading, as applyChoices takes it, and keeps the lemma the line wrote
    const letters = exact.length ? [] : word.candidates.filter((c) => reads(c) && sameLetters(c.lemma, line.lemma));
    // a lemma the listing hides (`hidden`, complete.ts madeUp: a made-up or wrong reading kept for an earlier session's choice) is not a second lemma to a line that names none: it chooses among the shown readings
    // (story mw-u2w5klk.746: Dan.8:4#9 ἀνατολάς N-APF was refused 'more than one lemma' with ἀνατολή the only one in the listing); a line that names the hidden lemma still takes it
    const reading = exact.length ? exact : letters;
    const shownHits = reading.filter((c) => !c.hidden);
    const hits = !line.lemma && shownHits.length ? shownHits : reading;
    const guess = line.mark === 'guess';
    if (hits.length === 0 && !guess) {
      offences.push(
        word.candidates.length === 0
          ? `${word.ref}: has no candidate, so ${said} must say guess and name its lemma`
          : `${word.ref}: ${said} is not among the candidates (${[...new Set(word.candidates.map((c) => c.morph))].slice(0, 8).join(', ')}${word.candidates.length > 8 ? ', ...' : ''}) and the line does not say guess`,
      );
      continue;
    }
    const lemmas = [...new Set((hits.length ? hits : word.candidates).map((c) => c.lemma))];
    if (hits.length > 0 && lemmas.length > 1) {
      offences.push(`${word.ref}: ${line.parsing} has more than one lemma among the candidates (${lemmas.join(', ')}): name one`);
      continue;
    }
    const lemma = letters.length ? line.lemma : hits.length ? hits[0].lemma : line.lemma || (lemmas.length === 1 ? lemmas[0] : '');
    if (!lemma) {
      offences.push(`${word.ref}: a guess names its lemma`);
      continue;
    }
    // A word with no candidate (a second pass's too, `--recheck`) takes a guess only, and the mark STAYS: the reading is the model's alone, not one the listing offers, so 'guess' is true of it
    // (note NOTE_GUESS_NO_CANDIDATE). The one exception is a recheck row whose first pass chose the same lemma unmarked, which mw-u2w5klk.596 clears; this keeps the rule, story mw-u2w5klk.597.
    const mark: ChoiceMark = guess ? 'guess' : line.mark;
    rows.push({
      ref: word.ref,
      parsing: line.parsing,
      lemma,
      mark,
      confidence: guess ? CONFIDENCE_GUESS : mark === 'unsure' ? CONFIDENCE_UNSURE : CONFIDENCE_CHOSEN,
      note: guess ? (hits.length ? NOTE_GUESS_MARKED : word.candidates.length === 0 ? NOTE_GUESS_NO_CANDIDATE : NOTE_GUESS_OUTSIDE) : mark === 'unsure' ? NOTE_UNSURE : '',
    });
  }
  return { rows, offences, outside, kept };
}

/**
 * The rows of a choices file that are not of its batch's chapters, each as a line naming the file and the row (story mw-u2w5klk.537). A chapter that moves to the next batch when the cut moves takes its rows with it:
 * a file that keeps them makes lxx:choose refuse its batch ('no choice for this word') and the other ('not in this batch'), and nothing else notices, as the ship reads every file of a book as one.
 */
export function rowsOutsideBatch(batch: { n: number; firstChapter: number; lastChapter: number }, rows: readonly ChoiceRow[], file: string): string[] {
  const chapters = batch.firstChapter === batch.lastChapter ? `chapter ${batch.firstChapter}` : `chapters ${batch.firstChapter}-${batch.lastChapter}`;
  return rows
    .map((r) => ({ r, chapter: chapterOf(r.ref) }))
    .filter(({ chapter }) => chapter < batch.firstChapter || chapter > batch.lastChapter)
    .map(({ r, chapter }) => `${file}: ${r.ref} is in chapter ${chapter}, outside batch ${batch.n} (${chapters})`);
}

/** The choices file's text: tab-separated, a header row, one row a word in the text's order, a newline at the end. */
export const rowsTsv = (rows: readonly ChoiceRow[]): string =>
  [ROW_HEADER, ...rows.map((r) => [r.ref, r.parsing, r.lemma, r.mark, r.confidence.toFixed(2), r.note])].map((r) => r.join('\t')).join('\n') + '\n';

export class ChooseRefused extends Error {
  offences: string[];
  constructor(what: string, offences: string[]) {
    super([`lxx:choose ${what}: refused, nothing written:`, ...offences.map((o) => `  ${o}`)].join('\n'));
    this.offences = offences;
  }
}

export interface Written {
  /** where the file was written */
  path: string;
  rows: ChoiceRow[];
}

export const CHOOSE_USAGE = 'usage: npm run lxx:choose -- --book <code> --batch <n> --from <file>   |   npm run lxx:choose -- --recheck --book <code> --from <file>';

export async function runChoose(argv: readonly string[], options: RunOptions = {}): Promise<Written> {
  const { outDir = OUT_DIR, log = () => {} } = options;
  const args = parseBookArgs(argv, CHOOSE_USAGE, { batch: true, from: true });
  let text: string;
  try {
    text = readFileSync(args.from!, 'utf8');
  } catch (error) {
    throw new Error(`lxx:choose: cannot read ${args.from}: ${error instanceof Error ? error.message : String(error)}`);
  }
  warnNoMorpheus(args.book, outDir, log);
  const result = await derivedBook(args.book, options);
  let words: PendingWord[];
  let path: string;
  let scope: string;
  let what: string;
  if (args.recheck) {
    words = recheckWords(result, outDir);
    path = join(outDir, 'recheck', `${result.book}.tsv`);
    scope = 'the recheck sample';
    what = `--recheck --book ${result.book}`;
  } else {
    const batches = batchesOf(result.book, result.pending, args.size);
    const batch = batches[(args.batch ?? 1) - 1];
    if (!batch) throw new Error(`${result.book} has ${batches.length} batches, not ${args.batch}`);
    words = batch.words;
    path = join(outDir, 'choices', `${batchName(result.book, batch.n)}.tsv`);
    scope = 'this batch';
    what = `--book ${result.book} --batch ${batch.n}`;
  }
  const parsed = parseModelLines(text);
  const checked = checkChoices(words, parsed.lines, scope, readCommittedRows(path));
  // the rows the file kept for words this batch does not list go back in the text's order; a reference that is no word of the book is no row to keep
  const order = new Map(result.words.map((w, i) => [w.ref, i]));
  const offences = [...parsed.offences, ...checked.offences, ...checked.outside.filter((r) => !order.has(r.ref)).map((r) => `${r.ref}: not a word of ${result.book}`)];
  if (offences.length > 0) throw new ChooseRefused(what, offences);
  const rows = checked.outside.length > 0 ? [...checked.rows, ...checked.outside].sort((a, b) => order.get(a.ref)! - order.get(b.ref)!) : checked.rows;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, rowsTsv(rows));
  const count = (mark: ChoiceMark): number => rows.filter((r) => r.mark === mark).length;
  log(
    `wrote ${path}: ${rows.length} words; ${count('')} chosen (0.8), ${count('unsure')} unsure (0.5), ${count('guess')} guesses (0.4)` +
      (checked.kept > 0 ? `; ${checked.kept} kept as the file had them (a line that is its row as it stands)` : ''),
  );
  return { path, rows };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  requireSources('lxx:choose', process.argv.slice(2));
  runChoose(process.argv.slice(2), { log: console.log }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
