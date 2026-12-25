// @vitest-environment node
// tests/unit/lxx-real-data-watched.test.ts: every input of the Septuagint ship and of its model-pass staleness check is in WATCHED (tests/support/lxx-watched.ts), or is named here with why not
// (story mw-u2w5klk.349.139). mw-u2w5klk.349.130 changed only the verse map, scripts/data/tvtms.ts: the gate read that as nothing to run the real data for, and main went red on the stale rows.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { ALIGN_REPORT_DIR } from '../../scripts/lxx/align';
import { ALIGN_CHOICES_DIR } from '../../scripts/lxx/align-choose';
import { KNOWN_DIR } from '../../scripts/lxx/known';
import { MORPHEUS_DIR } from '../../scripts/lxx/morpheus';
import { CHOICES_DIR, RECHECK_DIR } from '../../scripts/lxx/release';
import { NOTICE } from '../../scripts/lxx/ship';
import { RAW_DIR } from '../../scripts/lxx/sources';
import { decideLxxRealData, type LxxProbe, mappingDir, RAW_MARKERS, WATCHED } from '../support/lxx-real-data';

const SRC = '/laptop/lampas';
const CWD = '/work/tree';

/** A fresh worktree on the Laptop: no sources of its own, the Laptop checkout's lent to it. */
const borrowed = (changed: string[]): LxxProbe => {
  const have = new Set([`${SRC}/data/raw/lxx`, ...RAW_MARKERS.map((m) => `${SRC}/data/raw/lxx/${m}`), `${SRC}/data/lxx/morpheus/${mappingDir()}/gen.tsv`]);
  return { cwd: CWD, source: SRC, env: {}, exists: (p) => have.has(p), isLink: () => false, books: () => ['gen'], changed: () => changed };
};

const watched = (path: string): boolean => WATCHED.some((w) => path === w || path.startsWith(w));

/** The commands whose results the real-data tests check: the ship, the aligner, the model pass, and the two that count what the ship made. */
const ENTRIES = ['scripts/lxx/ship.ts', 'scripts/lxx/align.ts', 'scripts/lxx/align-choose.ts', 'scripts/lxx/align-expect.ts', 'scripts/lxx/unpaired.ts'];

/** Code the walk reaches that a change to needs no real-data run, each with why. A file under src/ is the walk's edge: it is named, and what it imports is the app's. */
const CODE_NOT_WATCHED: Readonly<Record<string, string>> = {
  'scripts/build-lemma-forms.mjs': 'the ship calls it only to write a lemma-forms folder (--lemma-forms, or one beside an output named data-lxx), after the chapters are written; the tests ship with neither, and it changes no pairing',
  'src/data/books.ts': "OT_BOOKS for the Old Testament build in scripts/data-build.ts; the Septuagint takes parseLexicon from that file, and its own books are scripts/data/tvtms.ts's and scripts/lxx/report.ts's",
  'src/data/canon.ts': "the canon's order in the New and Old Testament's index (mergeIndex); the Septuagint build writes its own index",
  'src/data/chapter.ts': "values are taken only by the New Testament's drill answers (scripts/data/drillAnswers.ts); the Septuagint's scripts take its types",
  'src/data/lemma.ts': "normaliseLemma, for the New Testament build in scripts/data-build.ts; parseLexicon does not call it",
  'src/data/meanings.ts': "the New Testament's drill answers (scripts/data/drillAnswers.ts)",
  'src/data/seed-words.ts': "the seed words the New Testament build checks (scripts/data-build.ts)",
  'src/data/variantVerse.ts': "the New Testament's variant English (scripts/data/variantEnglish.ts)",
};

/** The tests that run the app's Weave over the real ship's output (mw-u2w5klk.349.145): a change to the app's code they import is a change to what they check. */
const WEAVE_TESTS = ['tests/unit/weave-lxx-every-word.test.ts', 'tests/unit/lxx-align-choose-gen.test.ts'];

/** The app's files those tests import for their values that need no real-data run, each with why. */
const WEAVE_NOT_WATCHED: Readonly<Record<string, string>> = {
  'src/data/db.ts': 'the test only closes the Dexie database after the run (db.close()); it draws nothing',
  'src/data/chapter.ts': 'wordLemma, a one-line reader of a word\'s lemma, and types; the drawing is in the files watched',
};

/** The files and folders read at run time, which no import names, and whose change needs a real-data run. A folder ends with '/'. */
const DATA_WATCHED = [
  `${CHOICES_DIR}/`,
  // the second pass's rows: tests/unit/lxx-choices-refused.test.ts reads them against the derived pending words
  `${RECHECK_DIR}/`,
  `${ALIGN_CHOICES_DIR}/`,
  `${KNOWN_DIR}/`,
  `${ALIGN_REPORT_DIR}/`,
  // Lampas's verse counts (loadLxxInput): a Greek verse whose Lampas verse is not there is mapped to none
  'public/data/index.json',
];

/** The inputs read at run time that need none, each with why. */
const DATA_NOT_WATCHED: Readonly<Record<string, string>> = {
  [RAW_DIR]: 'the fetched sources, git-ignored, so no diff names them: their pins are in scripts/lxx/sources.ts, scripts/data/lxx2012.ts and scripts/data/tvtms.ts, which are watched',
  [MORPHEUS_DIR]: "the Morpheus cache, git-ignored, so no diff names it: its key (morpheusKey) and its reader are in scripts/lxx/morpheus.ts, which is watched",
  [NOTICE]: 'the notice the ship copies beside its output byte for byte; no pairing, count or stale line reads it',
  'public/data': "other than index.json, the New Testament's and Hebrew's chapters: read only for the lemma files (see scripts/build-lemma-forms.mjs above)",
};

const isFile = (path: string): boolean => existsSync(path) && statSync(path).isFile();

/** The repo's files a script imports for their values (types are erased first: a type changes nothing the ship does), as paths from the repo's root. */
function importsOf(file: string): string[] {
  const source = readFileSync(file, 'utf8');
  const code = file.endsWith('.ts') ? ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext } }).outputText : source;
  return ts
    .preProcessFile(code, true, true)
    .importedFiles.map((f) => f.fileName)
    .filter((spec) => spec.startsWith('.'))
    .map((spec) => {
      const base = resolve(dirname(file), spec);
      const found = [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].find(isFile);
      if (!found) throw new Error(`${file} imports ${spec}, which is no file`);
      return relative(process.cwd(), found);
    });
}

/** Every file the entry commands run: the scripts followed through their imports, and the files under src/ they import. */
function inputsOfTheShip(): string[] {
  const seen = new Set<string>();
  const walk = (file: string): void => {
    if (seen.has(file)) return;
    seen.add(file);
    if (file.startsWith('scripts/')) for (const next of importsOf(file)) walk(next);
  };
  ENTRIES.forEach(walk);
  return [...seen].sort();
}

/** The files under src/ the Weave tests import for their values. */
const appCodeOfTheWeaveTests = (): string[] => [...new Set(WEAVE_TESTS.flatMap(importsOf).filter((f) => f.startsWith('src/')))].sort();

describe('what makes the gate run the real-data Septuagint tests', () => {
  it('reads a diff of the verse map alone as a change to run them for (mw-u2w5klk.349.130 landed main red)', () => {
    const r = decideLxxRealData(borrowed(['scripts/data/tvtms.ts']));
    expect(r.line).toContain('the work touches scripts/data/tvtms.ts');
    expect(r.run).toBe(true);
  });

  it('reads a diff of the app\'s Weave alone as a change to run them for (mw-u2w5klk.349.145)', () => {
    const r = decideLxxRealData(borrowed(['src/data/weave.ts']));
    expect(r.line).toContain('the work touches src/data/weave.ts');
    expect(r.run).toBe(true);
  });

  it('reads a diff of the list alone as a change to run them for, as when the list was in lxx-real-data.ts (mw-svhwiaj.33)', () => {
    const r = decideLxxRealData(borrowed(['tests/support/lxx-watched.ts']));
    expect(r.line).toContain('the work touches tests/support/lxx-watched.ts');
    expect(r.run).toBe(true);
  });

  it('watches every file of the app the Weave tests import, or names it with why not', () => {
    const inputs = appCodeOfTheWeaveTests();
    expect(inputs).toEqual(expect.arrayContaining(['src/data/weave.ts', 'src/reader/septuagint.ts', 'src/reader/VerseText.tsx']));
    expect(inputs.filter((f) => !watched(f) && !(f in WEAVE_NOT_WATCHED))).toEqual([]);
    expect(Object.keys(WEAVE_NOT_WATCHED).filter((f) => watched(f) || !inputs.includes(f))).toEqual([]);
  });

  it('watches every file the ship and the model-pass checks run, or names it with why not', () => {
    const inputs = inputsOfTheShip();
    // the walk reaches what it is for: the verse map is three imports from the ship, the plural-mark link rule one from a count
    expect(inputs).toEqual(expect.arrayContaining(['scripts/data/tvtms.ts', 'scripts/lxx/morpheus.ts', 'src/reader/septuagint.ts']));
    expect(inputs.filter((f) => !watched(f) && !(f in CODE_NOT_WATCHED))).toEqual([]);
  });

  it('watches every file and folder they read at run time, or names it with why not', () => {
    expect(DATA_WATCHED.filter((path) => !watched(path))).toEqual([]);
    expect(Object.keys(DATA_NOT_WATCHED).filter((path) => watched(path) || watched(`${path}/`))).toEqual([]);
  });

  it('keeps no reason for a file that is watched or that the walk no longer reaches', () => {
    const inputs = new Set(inputsOfTheShip());
    expect(Object.keys(CODE_NOT_WATCHED).filter((f) => watched(f) || !inputs.has(f))).toEqual([]);
  });

  it('watches every test file that reads the real data', () => {
    const readers = readdirSync('tests/unit')
      .map((name) => `tests/unit/${name}`)
      // the helper's own test imports lxxRawData to give it a made-up probe: it reads no real data
      .filter((path) => path !== 'tests/unit/lxx-real-data.test.ts')
      .filter((path) => isFile(path) && /^import \{[^}]*\b(?:lxxRealData|lxxRawData)\b[^}]*\} from '\.\.\/support\/lxx-real-data';/m.test(readFileSync(path, 'utf8')));
    expect(readers).toEqual(expect.arrayContaining(['tests/unit/lxx-unpaired.test.ts', 'tests/unit/lxx-align-choose-psa.test.ts']));
    expect(readers.filter((path) => !watched(path))).toEqual([]);
  });
});

// mw-gavqez6: vitest runs the body of a skipped describe all the same, to collect its tests. A describe.skipIf(!lxxRawData().run) whose body read the raw sources itself
// (Genesis's verse edges, mw-u2w5klk.349.209) threw at collection on a host with none, and failed the whole file instead of skipping it: the read belongs in a beforeAll or an it.
const READS = new Set(['readFileSync', 'readdirSync', 'usfmFileOf', 'existsSync', 'statSync']);
const isDescribe = (call: ts.CallExpression): boolean => {
  const callee = call.expression;
  if (ts.isIdentifier(callee)) return callee.text === 'describe';
  if (ts.isPropertyAccessExpression(callee)) return ts.isIdentifier(callee.expression) && callee.expression.text === 'describe';
  return ts.isCallExpression(callee) && ts.isPropertyAccessExpression(callee.expression) && ts.isIdentifier(callee.expression.expression) && callee.expression.expression.text === 'describe';
};

/** The reads of a raw directory (rawDir, morpheusDir) that a describe body makes itself, outside any function, as text: what the file does when it is collected. */
function collectionReads(source: string): string[] {
  const file = ts.createSourceFile('x.test.ts', source, ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  const visitStatement = (node: ts.Node): void => {
    if (ts.isFunctionLike(node)) return;
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && READS.has(node.expression.text) && /\b(?:rawDir|morpheusDir)\b/.test(node.getText(file))) found.push(node.getText(file));
    ts.forEachChild(node, visitStatement);
  };
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && isDescribe(node)) {
      const body = node.arguments.find((a): a is ts.ArrowFunction | ts.FunctionExpression => ts.isArrowFunction(a) || ts.isFunctionExpression(a));
      if (body && ts.isBlock(body.body)) {
        for (const statement of body.body.statements) {
          // a nested describe is a body of its own; any other statement is read as it runs at collection
          if (ts.isExpressionStatement(statement) && ts.isCallExpression(statement.expression) && isDescribe(statement.expression)) visit(statement.expression);
          else visitStatement(statement);
        }
      }
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

describe('a describe body reads no raw source at collection (mw-gavqez6)', () => {
  it('sees the read of a raw directory made in a describe body, and not one made inside an it or a beforeAll', () => {
    const bad = "describe.skipIf(!real.run)('x', () => { const book = parse(readFileSync(usfmFileOf(`${real.rawDir}/lxx`, 'gen')!, 'utf8')); it('a', () => {}); });";
    const good = "describe.skipIf(!real.run)('x', () => { let book; beforeAll(() => { book = readFileSync(`${real.rawDir}/a`, 'utf8'); }); it('a', () => { readdirSync(real.rawDir); }); describe('y', () => { const f = readFileSync('data/lxx/align/gen.expect.json', 'utf8'); }); });";
    const nested = "describe('x', () => { describe.skipIf(!real.run)('y', () => { const f = readdirSync(real.morpheusDir); }); });";
    expect(collectionReads(bad)).toHaveLength(2);
    expect(collectionReads(good)).toEqual([]);
    expect(collectionReads(nested)).toHaveLength(1);
  });

  it('holds for every test in tests/unit', () => {
    const reading = readdirSync('tests/unit')
      .filter((name) => name.endsWith('.test.ts') || name.endsWith('.test.tsx'))
      .flatMap((name) => collectionReads(readFileSync(`tests/unit/${name}`, 'utf8')).map((read) => `tests/unit/${name}: ${read}`));
    expect(reading).toEqual([]);
  });
});
