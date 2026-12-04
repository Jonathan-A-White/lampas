// scripts/lxx/report.ts — npm run lxx:report [-- --build <n>] [--force]
// Writes docs/lxx-report.md between its markers (docs/lxx-derivation.md, 'The report'; story mw-u2w5klk.4): this build's known-answer scores, then one row for
// each of the 39 books of Swete's Old Testament: its words, the share each layer settled, the words still pending, guesses, agreement breaks per 1,000
// words, the second pass's disagreement rate (from B4's recheck files, when there are any), the Greek chapters that would ship (the chapter bar, bar.ts chapterVerdict;
// mw-u2w5klk.265), and SHIPPABLE or NOT with the failing bar lines named (bar.ts: the whole book's). It is the build's one place to see a book fall short. A second run on the same inputs writes the same bytes.
// Network only to fetch the pinned sources into data/raw (skipped when present); no paid API is called.
// A book with a Morpheus cache (data/lxx/morpheus/m<MAPPING_VERSION>/<book>.tsv, morpheus.ts) also shows how many of its guesses Morpheus agreed with, differed from and did not
// know (release.ts, morpheusCounts); a book with none shows a dash. The Build line is the build the doc was last written for, kept by a run with no --build (buildOfDoc), so a version bump moves no line outside the books table. The block names the books derived without a cache, and a host with fewer caches than the doc records refuses to rewrite it unless --force (mw-u2w5klk.349.52); one with more writes (mw-u2w5klk.401).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { BAR, verdict, type Failure } from './bar';
import { readChoiceDir, readRecheckDir, type Choice } from './choices';
import { deriveBook, loadInput, splitBooks, train, type DeriveInput } from './derive';
import { KNOWN_DIR, knownScores, type KnownScore } from './known';
import { morpheusLine, readMorpheusCache, refuseOtherCaches } from './morpheus';
import { RECHECK_DIR, CHOICES_DIR, currentBuild, figuresOf, joinChoices, knownChaptersOf, morpheusOf, planBook, shippedWords, type MorpheusCounts } from './release';
import { RAW_DIR, type Fetcher } from './sources';
import { OUT_DIR } from './derive';

export const REPORT_DOC = join('docs', 'lxx-report.md');
export const REPORT_START = '<!-- lxx-report:start -->';
export const REPORT_END = '<!-- lxx-report:end -->';

/** The 39 books of the Old Testament as Swete numbers them, by his book codes (the file has 60: the rest are the Apocrypha, the Psalms of Solomon, the Odes and 1 Enoch). */
export const OLD_TESTAMENT: ReadonlyArray<readonly [code: string, name: string]> = [
  ['Gen', 'Genesis'],
  ['Exo', 'Exodus'],
  ['Lev', 'Leviticus'],
  ['Num', 'Numbers'],
  ['Deu', 'Deuteronomy'],
  ['Jos', 'Joshua'],
  ['Jdg', 'Judges'],
  ['Rut', 'Ruth'],
  ['1Sa', '1 Samuel'],
  ['2Sa', '2 Samuel'],
  ['1Ki', '1 Kings'],
  ['2Ki', '2 Kings'],
  ['1Ch', '1 Chronicles'],
  ['2Ch', '2 Chronicles'],
  ['Ezr', 'Ezra'],
  ['Neh', 'Nehemiah'],
  ['Est', 'Esther'],
  ['Job', 'Job'],
  ['Psa', 'Psalms'],
  ['Pro', 'Proverbs'],
  ['Ecc', 'Ecclesiastes'],
  ['Sol', 'Song of Solomon'],
  ['Isa', 'Isaiah'],
  ['Jer', 'Jeremiah'],
  ['Lam', 'Lamentations'],
  ['Eze', 'Ezekiel'],
  ['Dan', 'Daniel'],
  ['Hos', 'Hosea'],
  ['Joe', 'Joel'],
  ['Amo', 'Amos'],
  ['Oba', 'Obadiah'],
  ['Jon', 'Jonah'],
  ['Mic', 'Micah'],
  ['Nah', 'Nahum'],
  ['Hab', 'Habakkuk'],
  ['Zep', 'Zephaniah'],
  ['Hag', 'Haggai'],
  ['Zec', 'Zechariah'],
  ['Mal', 'Malachi'],
];

/** The share of a second pass's choices that differ from the first pass's on the same word (another parsing, or another lemma when both name one). */
export function disagreement(first: ReadonlyMap<string, Choice>, second: ReadonlyMap<string, Choice>): { sample: number; differ: number } {
  let sample = 0;
  let differ = 0;
  for (const [ref, two] of second) {
    const one = first.get(ref);
    if (!one) continue;
    sample++;
    if (one.parsing !== two.parsing || (one.lemma && two.lemma && one.lemma !== two.lemma)) differ++;
  }
  return { sample, differ };
}

export interface BookRow {
  code: string;
  name: string;
  words: number;
  /** the words each layer settled: layer 1, 2, 2a, and 3 the model's choices */
  layers: { '1': number; '2': number; '2a': number; '3': number };
  pending: number;
  guesses: number;
  breaks: number;
  secondPass: { sample: number; differ: number };
  /** the guesses against Morpheus; undefined when the book has no cache */
  morpheus?: MorpheusCounts;
  /** the Greek chapters that would ship (the chapter bar, under the build's known-answer lines and the book's guess line), and every Greek chapter of the book */
  shipped: number[];
  all: number[];
  shippable: boolean;
  failures: Failure[];
}

const pct = (a: number, n: number): string => (n === 0 ? '—' : `${((100 * a) / n).toFixed(1)}%`);
const per1000 = (k: number, n: number): string => (n === 0 ? '—' : ((1000 * k) / n).toFixed(1));
/** The failing lines for a table cell: the known-answer lines are the build's, shown once and read in the table above. */
const shortLines = (failures: readonly Failure[]): string =>
  [...(failures.some((f) => f.key === 'known') ? ['known answer'] : []), ...failures.filter((f) => f.key !== 'known').map((f) => f.short)].join('; ');
const num = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** The block between the markers: the build's known-answer scores, the bar, and the table of books. */
export function reportBlock(build: number, known: readonly KnownScore[], rows: readonly BookRow[], knownNote?: string, withoutMorpheus?: readonly string[]): string {
  const out: string[] = [REPORT_START, ''];
  // which chapters ship, and so the last column, depend on which books have a Morpheus cache: a host with other caches would write other numbers (mw-u2w5klk.349.52)
  if (withoutMorpheus) out.push(morpheusLine(withoutMorpheus), '');
  out.push(`Build ${build}. The bar (\`scripts/lxx/bar.ts\`): known-answer lemma at least ${BAR.knownLemma}% and full parsing at least ${BAR.knownParsing}% on each chapter below; no word pending; guesses at most ${BAR.guesses}% of the book's words; agreement breaks at most ${BAR.breaks} per 1,000 words.`);
  out.push('', `The chapter is what ships: a Greek chapter with no word pending and breaks at most ${BAR.breaks} per 1,000 of its words, under the known-answer lines and the book's guess line, goes into the annotation file and the app (\`npm run lxx:ship\`). Shipped chapters shows which.`);
  out.push('', '### The known-answer chapters of this build', '');
  if (knownNote) out.push(`${knownNote} (the known-answer lines are held against the chapters that have a choices file in \`data/lxx/known\`).`, '');
  out.push('| Chapter | Book hidden | Words | Lemma right | Full parsing right | Pending, no choice | Choices |', '| --- | --- | --- | --- | --- | --- | --- |');
  for (const s of known) {
    const choices = s.choices.file ? `\`${s.choices.file.split(/[\\/]/).slice(-3).join('/')}\`: ${s.choices.given}` : 'none';
    out.push(`| ${s.chapter} | ${s.hidden} | ${s.words} | ${pct(s.all.lemma, s.words)} | ${pct(s.all.full, s.words)} | ${s.unanswered} | ${choices} |`);
  }
  out.push('', '### The books', '');
  out.push(
    '| Book | Words | Layer 1 | Layer 2 | Layer 2a | Layer 3 | Pending | Guesses | Breaks per 1,000 | Second pass differs | Morpheus agreed / differed / unknown | Shipped chapters | Bar |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  );
  for (const r of rows) {
    const second = r.secondPass.sample ? `${pct(r.secondPass.differ, r.secondPass.sample)} of ${r.secondPass.sample}` : '—';
    const morpheus = r.morpheus ? `${r.morpheus.agreed} / ${r.morpheus.disagreed} / ${r.morpheus.unknown}` : '—';
    const ships = r.shippable ? 'SHIPPABLE' : `NOT: ${shortLines(r.failures)}`;
    // `1-6 of 50`, `all 50` or `none of 50` in words: the report says `none` and `all` by themselves where they say it all
    const chapters = r.shipped.length === 0 ? 'none' : r.shipped.length === r.all.length ? 'all' : shippedWords(r.shipped, r.all);
    out.push(
      `| ${r.name} (${r.code}) | ${num(r.words)} | ${pct(r.layers['1'], r.words)} | ${pct(r.layers['2'], r.words)} | ${pct(r.layers['2a'], r.words)} | ${pct(r.layers['3'], r.words)} | ${num(r.pending)} | ${pct(r.guesses, r.words)} | ${per1000(r.breaks, r.words)} | ${second} | ${morpheus} | ${chapters} | ${ships} |`,
    );
  }
  const total = rows.reduce((s, r) => s + r.words, 0);
  const shippable = rows.filter((r) => r.shippable).length;
  const partly = rows.filter((r) => r.shipped.length > 0).length;
  out.push(
    '',
    `${num(total)} words in ${rows.length} books; ${shippable} SHIPPABLE, ${partly} with at least one chapter that ships. A book is SHIPPABLE when it fails none of the bar's lines, as a whole; \`npm run lxx:release -- --book <code>\` writes the rows of its shippable chapters.`,
    '',
    REPORT_END,
  );
  return out.join('\n');
}

/** The doc with the text between the markers replaced by `block` (which carries the markers). */
export function withReport(doc: string, block: string): string {
  const from = doc.indexOf(REPORT_START);
  const to = doc.indexOf(REPORT_END);
  if (from < 0 || to < 0) throw new Error(`${REPORT_DOC} has no ${REPORT_START} ... ${REPORT_END} block`);
  return doc.slice(0, from) + block + doc.slice(to + REPORT_END.length);
}

export const REPORT_INTRO = `# The Septuagint derivation: where every book stands

Written by \`npm run lxx:report\` (scripts/lxx/report.ts) between the markers below; a second run on the same inputs changes nothing. Method, bar and files:
[lxx-derivation.md](lxx-derivation.md). A book falls short on one or more lines of the bar, and the last column names them. The other 21 books of Swete's file
(the Apocrypha, the Psalms of Solomon, the Odes, 1 Enoch) are not assessed.

`;

/**
 * The build the doc was last written for (its 'Build N.' line), so that a regenerate after a version bump keeps the line and the known-answer chapters it names and changes only what
 * the choices changed (mw-u2w5klk.556); `--build <n>` moves it, and a doc with no such line takes the checkout's build.
 */
export function buildOfDoc(doc: string | undefined): number | undefined {
  if (doc === undefined) return undefined;
  const from = doc.indexOf(REPORT_START);
  const m = /^Build (\d+)\. /m.exec(from < 0 ? '' : doc.slice(from));
  return m ? Number(m[1]) : undefined;
}

export interface ReportArgs {
  build?: number;
  /** write the doc even where it was written from other Morpheus caches */
  force?: boolean;
}

const USAGE = 'usage: npm run lxx:report [-- --build <n>] [--force]';

export function parseArgs(argv: readonly string[]): ReportArgs {
  const rest = argv.filter((a) => a !== '--force');
  const force = rest.length !== argv.length;
  if (rest.length === 0) return force ? { force } : {};
  const build = rest[1];
  if (rest.length !== 2 || rest[0] !== '--build' || !/^\d+$/.test(build ?? '')) throw new Error(USAGE);
  return { build: Number(build), ...(force ? { force } : {}) };
}

export interface ReportOptions {
  rawDir?: string;
  /** the doc to write; default docs/lxx-report.md */
  doc?: string;
  choicesDir?: string;
  recheckDir?: string;
  knownDir?: string;
  /** where the Morpheus caches are; default data/lxx/morpheus */
  morpheusDir?: string;
  log?: (line: string) => void;
  fetcher?: Fetcher;
  input?: DeriveInput;
  /** the books to report, as [Swete's code, name]; default the 39 of the Old Testament */
  books?: ReadonlyArray<readonly [string, string]>;
  /** the known-answer scores of the chapters it is asked for, when a test gives them; otherwise the chapters of the build (bar.ts, chaptersOf) are run */
  known?: (chapters: readonly string[]) => KnownScore[];
}

export async function runReport(argv: readonly string[], options: ReportOptions = {}): Promise<{ rows: BookRow[]; known: KnownScore[]; text: string }> {
  const { rawDir = RAW_DIR, doc = REPORT_DOC, choicesDir = CHOICES_DIR, recheckDir = RECHECK_DIR, knownDir = KNOWN_DIR, morpheusDir = join(OUT_DIR, 'morpheus'), log = () => {}, fetcher, books = OLD_TESTAMENT } = options;
  const args = parseArgs(argv);
  const input = options.input ?? (await loadInput(rawDir, fetcher, log));
  const existing = existsSync(doc) ? readFileSync(doc, 'utf8') : undefined;
  const build = args.build ?? buildOfDoc(existing) ?? currentBuild();
  const asked = knownChaptersOf(build, knownDir);
  const known = (options.known ?? ((chapters) => knownScores(input, chapters, knownDir)))(asked.chapters);
  const trained = train(input);
  const tokens = splitBooks(input);
  const rows: BookRow[] = [];
  const without: string[] = [];
  for (const [code, name] of books) {
    const book = tokens.get(code);
    if (!book || book.words.length === 0) throw new Error(`no book '${code}' in Swete's file`);
    const cache = readMorpheusCache(morpheusDir, code);
    if (!cache) without.push(code.toLowerCase());
    const result = deriveBook(input, code, undefined, trained, book, cache);
    const { choices } = readChoiceDir(choicesDir, `${result.book}-`);
    const joined = joinChoices(result, choices);
    const figures = figuresOf(result, joined);
    const v = verdict(figures, known);
    const plan = planBook(result, joined, known);
    const count = (layer: string): number => joined.rows.filter((w) => String(w.layer) === layer).length;
    rows.push({
      code,
      name,
      words: figures.words,
      layers: { '1': count('1'), '2': count('2'), '2a': count('2a'), '3': count('3') },
      pending: figures.pending,
      guesses: figures.guesses,
      breaks: figures.breaks,
      secondPass: disagreement(choices, readRecheckDir(recheckDir, result.book).choices),
      morpheus: morpheusOf(result, joined, cache),
      shipped: plan.shipped,
      all: plan.all,
      shippable: v.shippable,
      failures: v.failures,
    });
    log(`${code}: ${figures.words} words, chapters shipped: ${shippedWords(plan.shipped, plan.all)}, ${v.shippable ? 'SHIPPABLE' : `NOT: ${shortLines(v.failures)}`}`);
  }
  const block = reportBlock(build, known, rows, asked.note, without);
  const before = existing ?? `${REPORT_INTRO}${REPORT_START}\n${REPORT_END}\n`;
  refuseOtherCaches(doc, before.slice(Math.max(0, before.indexOf(REPORT_START)), Math.max(0, before.indexOf(REPORT_END))), without, args.force === true, true);
  const text = withReport(before, block);
  writeFileSync(doc, text);
  log(`wrote ${doc}`);
  return { rows, known, text };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runReport(process.argv.slice(2), { log: console.log }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
