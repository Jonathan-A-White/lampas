// tests/support/lxx-real-data.ts — where the Septuagint tests that read the real, git-ignored sources (data/raw/lxx, data/lxx/morpheus) find them, and whether the gate runs them (story mw-cv2w9um).
//
// Those sources are git-ignored, so a gate in a fresh worktree or a landing checkout used to skip tests/unit/lxx-align-choose.test.ts 'Genesis 1 to 11 with the model pass' and stay green while a story broke
// its invariant (mw-u2w5klk.274.9, batches 470 and 471). The rule now:
//   - the sources are looked for in the cwd, then in the Laptop's checkout (SOURCE_CHECKOUT, scripts/lxx/link.ts): the test is given those directories, no symlink is needed;
//   - they are the cwd's own real directories (the Laptop's main checkout): the tests run, whatever the diff;
//   - they are borrowed (a symlink a Builder left with `npm run lxx:link`, or the Laptop's checkout): the tests run only when the work touches what they check (WATCHED, below: the scripts the ship runs, the
//     files it reads, the tests), so a leftover link cannot fail a gate on data the story did not change;
//   - the raw directory must be whole (RAW_MARKERS: TVTMS and Brenton's English, not Swete and TAGNT alone, which `lxx:pending --no-morpheus` fetches; mw-u2w5klk.816);
//   - no sources anywhere: skipped, with one line saying so; never a failure.
//   - the Morpheus cache must be whole: a cache file for every book that has a choices file (a ship derives a book with no cache without Morpheus and leaves its chapters pending, which a test reads as 'ENOENT .../gen/24.json'),
//     and it is copied once when the run starts (snapshotMorpheus), so a cache another checkout rebuilds or prunes while a gate runs changes nothing this one reads (mw-u2w5klk.501);
// tests/global-setup.ts prints the decision as one line (the gate's log) and hands it to the workers in LAMPAS_LXX_REAL_DATA; LAMPAS_LXX_REAL=run|skip forces it (run still skips when there are no sources).
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/** The Laptop's checkout, where the git-ignored data lives (the same as scripts/lxx/link.ts SOURCE_CHECKOUT; not imported, so global-setup stays free of the scripts). */
export const SOURCE_CHECKOUT = '/home/jwhite/lampas';

/**
 * The paths whose change makes a borrowed-data run worth it: a file, or the start of one. Every input of the ship and of its model-pass staleness check is here, or tests/unit/lxx-real-data-watched.test.ts names it
 * with why not; that test fails on an import the ship gains that is neither (mw-u2w5klk.349.139: a change to the verse map, scripts/data/tvtms.ts, ran none of these tests and landed main red).
 */
export const WATCHED = [
  // the derivation, the aligner, the ship and the Morpheus cache's key; the books' choices, model rows and sidecars, the known answers and the books' reports
  'scripts/lxx/', 'data/lxx/choices/', 'data/lxx/recheck/', 'data/lxx/align/', 'data/lxx/known/', 'docs/lxx-align/', 'docs/lxx-report.md', 'docs/lxx-grammar-gaps.md',
  // what the ship runs outside scripts/lxx/: the Septuagint's build, the verse map, Brenton's English, the lexicon's reader and its glosses, the parsing codes, the rule of a linked chunk, Lampas's verse counts
  'scripts/data/', 'scripts/data-build-lxx.ts', 'scripts/data-build.ts', 'src/data/gloss.ts', 'src/data/irregular-aorists.ts', 'src/data/lastVerse.ts', 'src/data/parseCode.ts', 'src/reader/septuagint.ts', 'public/data/index.json',
  // the app's Weave, which tests/unit/weave-lxx-every-word.test.ts and lxx-align-choose-gen.test.ts draw over the ship's output (mw-u2w5klk.349.145): the weave itself, what lays its words out and what reads them
  'src/data/weave.ts', 'src/copy/format.ts', 'src/diagram/request.ts', 'src/diagram/weave.ts', 'src/memorize/target.ts', 'src/reader/VerseText.tsx', 'src/reader/useWoven.ts', 'src/services/reading.ts', 'src/speech/readAloud.ts',
  // the tests that read the real data, and what they share
  'tests/support/lxx-real-data.ts', 'tests/support/lxx-shared-ship.ts', 'tests/unit/lxx-align-choose', 'tests/support/lxx-align-choose.ts', 'tests/unit/lxx-english.test.ts', 'tests/unit/lxx-unpaired.test.ts', 'tests/unit/lxx-choices-refused.test.ts', 'tests/unit/lxx-choices-persian-and-boast.test.ts', 'tests/unit/lxx-choices-batch-files.test.ts', 'tests/unit/lxx-choices-names-read.test.ts', 'tests/unit/lxx-gen-hebrew-names-lemma.test.ts', 'tests/unit/lxx-hebrew-names-common-lemma.test.ts', 'tests/unit/lxx-rechoose.test.ts', 'tests/unit/lxx-gen-sara.test.ts', 'tests/unit/lxx-choices-unused.test.ts', 'tests/unit/lxx-recheck-unused.test.ts', 'tests/unit/lxx-known-unused.test.ts', 'tests/unit/lxx-ship-jos-chapters.test.ts', 'tests/unit/lxx-ship-held-chapters.test.ts', 'tests/unit/lxx-ship-swete-column-chapters.test.ts', 'tests/unit/lxx-align-low-confidence.test.ts', 'tests/unit/lxx-tvtms-last-verse-audit.test.ts', 'tests/unit/lxx-swete-numbering.test.ts', 'tests/unit/weave-lxx-every-word.test.ts',
] as const;

/**
 * What data/raw/lxx must hold, beside Swete and TAGNT, for it to count as the sources: TVTMS (scripts/data/tvtms.ts TVTMS_RAW) and Brenton's English. `npm run lxx:pending -- --no-morpheus` fetches Swete and TAGNT
 * alone, and a directory like that is no sources: the tests that read TVTMS or Brenton failed on it instead of skipping (mw-u2w5klk.816). Paths under the raw directory, where the ship's scripts fetch them
 * (Brenton by scripts/data/lxx2012.ts ensureLxx2012, whose Genesis file shows the unzip was done); not imported, as this file imports nothing of the scripts.
 */
export const RAW_MARKERS = ['lxx/tvtms.txt', 'lxx/eng-lxx2012/02-GENeng-lxx2012.usfm'] as const;

/** A second place a marker counts: `npm run data:build:lxx` (rawDir data/raw) leaves Brenton at data/raw/lxx/eng-lxx2012, and the Laptop's checkout holds that beside the scripts' own (mw-u2w5klk.349.436). */
const ALSO_AT: Partial<Record<(typeof RAW_MARKERS)[number], string>> = { 'lxx/eng-lxx2012/02-GENeng-lxx2012.usfm': 'eng-lxx2012' };

export interface LxxRealData {
  /** run the real-data tests */
  run: boolean;
  /** the directories to give runShip (rawDir, morpheusDir); empty when there are no sources */
  rawDir: string;
  morpheusDir: string;
  /** one line for the gate's log */
  line: string;
}

export interface LxxProbe {
  cwd: string;
  source: string;
  env: Record<string, string | undefined>;
  exists: (path: string) => boolean;
  /** whether the path is a symlink */
  isLink: (path: string) => boolean;
  /** the books (lower-case code) that have a choices file in this checkout: each needs its Morpheus cache file */
  books: () => string[];
  /** the files the work changed against main (committed on the branch, staged or not), or null when git cannot say */
  changed: () => string[] | null;
}

/**
 * The directory of this checkout's Morpheus cache under data/lxx/morpheus: m<MAPPING_VERSION> (scripts/lxx/morpheus.ts morpheusCacheFile; story mw-u2w5klk.495). The number is read from the
 * source's own text, as this file imports nothing of the scripts; a host whose cache is another mapping's has no sources for this checkout, and the line says SKIPPED.
 */
export const mappingDir = (): string => {
  const text = existsSync('scripts/lxx/morpheus.ts') ? readFileSync('scripts/lxx/morpheus.ts', 'utf8') : '';
  return `m${/^export const MAPPING_VERSION = (\d+);/m.exec(text)?.[1] ?? '0'}`;
};

/** The books that have a choices file under `<root>/data/lxx/choices` (`<book>-<anything>.tsv`, as the ship names them), sorted; none where the directory is not there. */
export const chosenBooks = (root: string): string[] => {
  const dir = join(root, 'data/lxx/choices');
  if (!existsSync(dir)) return [];
  return [...new Set(readdirSync(dir).filter((f) => f.endsWith('.tsv') && f.includes('-')).map((f) => f.slice(0, f.indexOf('-'))))].sort();
};

/** Whether `<root>/data/raw/lxx` holds the sources: the directory and each of RAW_MARKERS, or its ALSO_AT place (a directory fetched by `lxx:pending --no-morpheus` alone has Swete and TAGNT only). */
const rawWhole = (probe: LxxProbe, root: string): boolean => {
  const raw = join(root, 'data/raw/lxx');
  return probe.exists(raw) && RAW_MARKERS.every((m) => probe.exists(join(raw, m)) || (ALSO_AT[m] !== undefined && probe.exists(join(raw, ALSO_AT[m]))));
};

/** The books with a choices file whose cache file is not under `<root>/data/lxx/morpheus/m<MAPPING_VERSION>`; every book when the raw sources are not there, or the cache's gen.tsv is not. */
const missingCache = (probe: LxxProbe, root: string): string[] => {
  if (!rawWhole(probe, root)) return ['data/raw/lxx'];
  return [...new Set(['gen', ...probe.books()])].filter((book) => !probe.exists(join(root, 'data/lxx/morpheus', mappingDir(), `${book}.tsv`)));
};

const touches = (files: string[]): string[] => files.filter((f) => WATCHED.some((w) => f === w || f.startsWith(w)));

export function decideLxxRealData(probe: LxxProbe): LxxRealData {
  const none = { rawDir: '', morpheusDir: '' };
  const forced = probe.env.LAMPAS_LXX_REAL;
  const gapsHere = missingCache(probe, probe.cwd);
  const here = gapsHere.length === 0;
  const gapsLent = here || resolve(probe.cwd) === resolve(probe.source) ? gapsHere : missingCache(probe, probe.source);
  const lent = !here && resolve(probe.cwd) !== resolve(probe.source) && gapsLent.length === 0;
  const root = here ? probe.cwd : lent ? probe.source : '';
  if (!root) {
    // a cache with some books missing is told apart from no cache: the one is `npm run lxx:morpheus-check -- --all` (a rebuild may be running), the other the link
    const half = gapsLent.filter((g) => g !== 'data/raw/lxx');
    const why = half.length > 0 && half.length < probe.books().length + 1 ? `; the Morpheus cache ${mappingDir()} has no file for ${half.join(', ')} (npm run lxx:morpheus-check -- --all, 165 s, may still be running)` : '';
    return { run: false, ...none, line: 'lxx real-data tests (lxx-align-choose.test.ts, Genesis 1 to 11 with the model pass): SKIPPED, the git-ignored sources data/raw/lxx and data/lxx/morpheus are not here or in ' + probe.source + why + ' (npm run lxx:link, or npm run lxx:link -- --from <archive> from npm run lxx:pack on the Laptop)' };
  }
  const dirs = { rawDir: join(root, 'data/raw/lxx'), morpheusDir: join(root, 'data/lxx/morpheus') };
  const where = root === probe.cwd ? 'this checkout' : root;
  if (forced === 'skip') return { run: false, ...dirs, line: 'lxx real-data tests (lxx-align-choose.test.ts, Genesis 1 to 11 with the model pass): SKIPPED, LAMPAS_LXX_REAL=skip' };
  if (forced === 'run') return { run: true, ...dirs, line: `lxx real-data tests (lxx-align-choose.test.ts, Genesis 1 to 11 with the model pass): RUN on the sources of ${where} (LAMPAS_LXX_REAL=run)` };
  const borrowed = lent || probe.isLink(join(probe.cwd, 'data/raw')) || probe.isLink(join(probe.cwd, 'data/lxx/morpheus'));
  if (!borrowed) return { run: true, ...dirs, line: `lxx real-data tests (lxx-align-choose.test.ts, Genesis 1 to 11 with the model pass): RUN on the sources of ${where}` };
  const files = probe.changed();
  if (files === null) return { run: true, ...dirs, line: `lxx real-data tests (lxx-align-choose.test.ts, Genesis 1 to 11 with the model pass): RUN on the sources of ${where} (git could not say what changed)` };
  const hit = touches(files);
  if (hit.length > 0) return { run: true, ...dirs, line: `lxx real-data tests (lxx-align-choose.test.ts, Genesis 1 to 11 with the model pass): RUN on the sources of ${where}, the work touches ${hit[0]}${hit.length > 1 ? ` and ${hit.length - 1} more` : ''}` };
  return { run: false, ...dirs, line: `lxx real-data tests (lxx-align-choose.test.ts, Genesis 1 to 11 with the model pass): SKIPPED, the sources are borrowed from ${where} and the work touches none of ${WATCHED.slice(0, 4).join(', ')} or the rest of WATCHED` };
}

const git = (cwd: string, args: string[]): string => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

/** The files changed against main: the branch's own commits since it left origin/main or main, and what is staged or not yet committed. Null when there is no git or no main to compare with. */
export function changedAgainstMain(cwd: string): string[] | null {
  try {
    let base = '';
    for (const ref of ['origin/main', 'main']) {
      try {
        base = git(cwd, ['merge-base', 'HEAD', ref]);
        if (base) break;
      } catch {
        // try the next ref
      }
    }
    if (!base) return null;
    const names = (args: string[]): string[] => git(cwd, args).split('\n').filter(Boolean);
    return [...new Set([...names(['diff', '--name-only', base, 'HEAD']), ...names(['diff', '--name-only', 'HEAD']), ...names(['ls-files', '--others', '--exclude-standard'])])];
  } catch {
    return null;
  }
}

const isLink = (path: string): boolean => {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
};

export function realProbe(cwd: string = process.cwd(), env: Record<string, string | undefined> = process.env): LxxProbe {
  return { cwd, source: SOURCE_CHECKOUT, env, exists: existsSync, isLink, books: () => chosenBooks(cwd), changed: () => changedAgainstMain(cwd) };
}

/**
 * The decision with its Morpheus cache copied (about 2 MB, the current mapping's directory only) into a scratch directory laid out as the original, so what a gate reads does not move under it: the Laptop's checkout is
 * the cache of every worktree's gate, and `lxx:morpheus-check --all` rebuilds it and `--prune` removes a mapping while another story's gate is mid-run (mw-u2w5klk.501). Tests that are not run, or a copy that cannot be made, keep
 * the decision as it was. `cleanup` removes the copy.
 */
export function snapshotMorpheus(real: LxxRealData, scratch: string = tmpdir()): { real: LxxRealData; cleanup: () => void } {
  const keep = { real, cleanup: () => undefined };
  if (!real.run || !real.morpheusDir) return keep;
  let dir = '';
  try {
    dir = mkdtempSync(join(scratch, 'lampas-lxx-morpheus-'));
    mkdirSync(join(dir, 'morpheus'));
    cpSync(join(real.morpheusDir, mappingDir()), join(dir, 'morpheus', mappingDir()), { recursive: true });
    return { real: { ...real, morpheusDir: join(dir, 'morpheus'), line: `${real.line}; its Morpheus cache copied at the start` }, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
  } catch {
    if (dir) rmSync(dir, { recursive: true, force: true });
    return keep;
  }
}

/** The decision global-setup made (LAMPAS_LXX_REAL_DATA), or made now when a test runs without it. */
export function lxxRealData(): LxxRealData {
  const given = process.env.LAMPAS_LXX_REAL_DATA;
  if (given) return JSON.parse(given) as LxxRealData;
  return decideLxxRealData(realProbe());
}

/**
 * For a test that runs the ship with --no-morpheus on a book, so needs the pinned raw sources alone (Psalms, Isaiah): the decision's directory, the cwd's or the lent one, and its verdict (mw-u2w5klk.349.144).
 * The decision counts a checkout with data/raw/lxx and no Morpheus cache as having no sources; such a checkout's own raw sources still run these, unless LAMPAS_LXX_REAL=skip.
 */
export function lxxRawData(real: LxxRealData = lxxRealData(), probe: LxxProbe = realProbe()): Pick<LxxRealData, 'run' | 'rawDir'> {
  if (real.rawDir) return { run: real.run, rawDir: real.rawDir };
  const own = join(probe.cwd, 'data/raw/lxx');
  return probe.env.LAMPAS_LXX_REAL !== 'skip' && rawWhole(probe, probe.cwd) ? { run: true, rawDir: own } : { run: false, rawDir: '' };
}
