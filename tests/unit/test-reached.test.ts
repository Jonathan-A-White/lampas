// @vitest-environment node
// npm run test:reached (scripts/test-reached.ts, docs/test-reached.md; mw-svhwiaj.1): the tests a change can reach, on a small made-up tree, and the stages with a stand-in runner.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, matchesGlob, relative, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { folderTree, mentionsOf, reach, relativeImports } from '../../scripts/tests/reach';
import { ALIAS, isTest, listed, pick, readList, replayReport, runStages, wholeSuiteReasons, type Pick } from '../../scripts/test-reached';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';
import config from '../../vitest.config';

const FILES: Record<string, string> = {
  'src/a.ts': 'export const a = 1;\nexport interface A { n: number }\n',
  'src/b.ts': "import { a } from './a';\nexport const b = a;\n",
  'src/types-only.ts': "import type { A } from './a';\nexport type { A as Again } from './a';\nexport const t = (x: A): number => x.n;\n",
  'src/address.ts': "export const url = (book: string): string => `/data/rows/${book}.tsv`;\n",
  'src/strip/strip.ts': "export const files = (name: string): URL => new URL(`./data/${name}.json`, import.meta.url);\n",
  'src/strip/data/kings.json': '{}',
  'src/late.ts': 'export const late = 1;\n',
  'src/gone-user.ts': "import { gone } from './gone';\nexport const g = gone;\n",
  'src/gathered/one.ts': 'export const one = 1;\n',
  'src/gather.ts': "export const all = import.meta.glob('./gathered/*.ts', { eager: true });\n",
  'src/alone.ts': 'export const alone = 1;\n',
  'data/names.json': '{}',
  'data/rows/x/1.tsv': 'x\n',
  'data/rows-other/1.tsv': 'x\n',
  'docs/pieces/page.md': '# page\n',
  'docs/unread.md': '# only a comment names this\n',
  'notes/unread.md': '# nobody reads this; a comment naming it is no read\n',
  'features/walk.feature': 'Feature: walk\n',
  'scripts/child.mjs': "import './child-part.mjs';\n",
  'scripts/child-part.mjs': 'export const part = 1;\n',
  'scripts/rows.ts': "export const ROWS = 'data/rows';\n",
  'tests/unit/imports.test.ts': "import { b } from '../../src/b';\n// 'notes/unread.md'\nvoid b;\n",
  'tests/unit/typed.test.ts': "import { t } from '../../src/types-only';\nvoid t;\n",
  'tests/unit/lazy.test.ts': "const m = await import('../../src/late');\nvoid m;\n",
  'tests/unit/mocked.test.ts': "vi.mock('../../src/late', () => ({}));\n",
  'tests/unit/gone.test.ts': "import '../../src/gone-user';\n",
  'tests/unit/gather.test.ts': "import '../../src/gather';\n",
  'tests/unit/names.test.ts': "readFileSync('data/names.json', 'utf8');\n",
  'tests/unit/address.test.ts': "import '../../src/address';\n",
  'tests/unit/strip.test.ts': "import '../../src/strip/strip';\n",
  'tests/unit/rows.test.ts': "import { ROWS } from '../../scripts/rows';\nreaddirSync(ROWS);\n",
  'tests/unit/template.test.ts': 'readFileSync(`data/rows/${book}/1.tsv`);\n',
  'tests/unit/pieces.test.ts': "readFileSync(join(process.cwd(), 'docs', 'pieces', 'page.md'));\n",
  'tests/unit/child.test.ts': "spawnSync(process.execPath, ['scripts/child.mjs']);\n",
  'tests/support/serve.ts': 'export const serve = (path: string): string => readFileSync(`public${path}`, "utf8");\n',
  'public/pages/1.json': '{}',
  'public/log.json': '[]',
  '.ignored': 'dist\n',
  'tests/unit/served.test.ts': "import { serve } from '../support/serve';\nserve('/pages/1.json');\n",
  'tests/unit/dot.test.ts': "readFileSync('.ignored', 'utf8');\n",
  'tests/unit/log.test.ts': "readFileSync('public/log.json', 'utf8');\n",
  'tests/unit/own-folder.test.ts': 'const here = join(__dirname);\nreaddirSync(here);\n',
  'tests/unit/tracked.test.ts': "execSync('git ls-files docs grinds');\n",
  'tests/unit/guard.test.ts': "readdirSync('src');\n",
  'features/steps/walk.steps.ts': "await loadFeature('./features/walk.feature');\n",
};

let root = '';
const write = (path: string, text: string): void => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'test-reached-'));
  for (const [path, text] of Object.entries(FILES)) write(path, text);
}, HOOK_TIMEOUT_MS);
afterAll(() => rmSync(root, { recursive: true, force: true }), HOOK_TIMEOUT_MS);

const reached = (...changed: string[]) => reach({ tree: folderTree(root), resolve: relativeImports(), changed, isTest });
/** The tests a change reaches, without the guards that scan a folder of the tree (each is asked for by name below). */
const names = (...changed: string[]): string[] => [...reached(...changed).tests.keys()].map((t) => t.replace(/^.*\//, '').replace(/\.(test|steps)\.tsx?$/, '')).filter((n) => n !== 'guard' && n !== 'own-folder' && n !== 'tracked').sort();

describe('the tests a change can reach', () => {
  it('follows a runtime import, through another module, and not a type-only one', () => {
    expect(names('src/a.ts')).toEqual(['imports']);
    expect(names('src/types-only.ts')).toEqual(['typed']);
  });

  it('follows import(), vi.mock() and import.meta.glob', () => {
    expect(names('src/late.ts')).toEqual(['lazy', 'mocked']);
    expect(names('src/gathered/one.ts')).toEqual(['gather']);
  });

  it('follows an import of a file the change took away', () => {
    expect(names('src/gone.ts')).toEqual(['gone']);
  });

  it('a file named in a string reaches the test that names it', () => {
    expect(names('data/names.json')).toEqual(['names']);
    expect(names('docs/pieces/page.md')).toEqual(['pieces']);
  });

  it('a folder named in a string reaches every test that loads the module naming it, and a folder that only starts the same does not', () => {
    expect(names('data/rows/x/1.tsv')).toEqual(['rows', 'template']);
    expect(names('data/rows-other/1.tsv')).toEqual([]);
  });

  it("'./data/' is the folder beside the module, not the one at the root", () => {
    expect(names('src/strip/data/kings.json')).toEqual(['strip']);
  });

  it('a .feature file reaches its steps', () => {
    expect(names('features/walk.feature')).toEqual(['walk']);
  });

  it('a script run by its path reaches the test that runs it, and so does what that script imports', () => {
    expect(names('scripts/child-part.mjs')).toEqual(['child']);
  });

  it('a scanned source folder reaches the guard that scans it', () => {
    expect([...reached('src/alone.ts').tests.keys()]).toEqual(['tests/unit/guard.test.ts']);
  });

  it('a test that scans its own folder, or lists a folder with git, is reached by what is in it', () => {
    expect([...reached('tests/unit/typed.test.ts').tests.keys()]).toContain('tests/unit/own-folder.test.ts');
    expect([...reached('docs/unread.md').tests.keys()]).toEqual(['tests/unit/tracked.test.ts']);
  });

  it('a template that begins with a top folder reads that folder, and a dot file is a file', () => {
    expect(names('public/pages/1.json')).toEqual(['served']);
    expect(names('.ignored')).toEqual(['dot']);
  });

  it('a file every landing writes reaches only what names it, when it is said to', () => {
    expect(names('public/log.json')).toEqual(['log', 'served']);
    const { tests } = reach({ tree: folderTree(root), resolve: relativeImports(), changed: ['public/log.json'], isTest, byNameOnly: (p) => p === 'public/log.json' });
    expect([...tests.keys()]).toEqual(['tests/unit/log.test.ts']);
  });

  it('a folder a module only names, and is said not to read, reaches nothing through it', () => {
    const { tests, unreached } = reach({ tree: folderTree(root), resolve: relativeImports(), changed: ['src/alone.ts'], isTest, notARead: (module, named) => module === 'tests/unit/guard.test.ts' && named === 'src' });
    expect([...tests.keys()]).toEqual([]);
    expect(unreached).toEqual(['src/alone.ts']);
  });

  it('a changed test always runs, and each test says why', () => {
    const { tests } = reached('tests/unit/names.test.ts', 'src/a.ts', 'data/rows/x/1.tsv');
    expect(tests.get('tests/unit/names.test.ts')).toBe('changed');
    expect(tests.get('tests/unit/imports.test.ts')).toBe('loads src/b.ts, which imports src/a.ts');
    expect(tests.get('tests/unit/rows.test.ts')).toBe('loads scripts/rows.ts, which reads data/rows/x/1.tsv');
    expect(tests.get('tests/unit/template.test.ts')).toBe('reads data/rows/x/1.tsv');
  });

  it('names a changed file no test reaches', () => {
    expect(reached('notes/unread.md', 'src/a.ts').unreached).toEqual(['notes/unread.md']);
  });
});

const PACKAGE = { name: 'x', version: '0.0.1', scripts: { test: 'vitest' }, dependencies: { react: '^19.0.0' } };
const LOCK = { name: 'x', version: '0.0.1', packages: { '': { version: '0.0.1', dependencies: { react: '^19.0.0' } }, 'node_modules/react': { version: '19.0.0' } } };
const json = (value: unknown): string => JSON.stringify(value, null, 2);
const texts = (before: Record<string, unknown>, after: Record<string, unknown>) => ({
  before: (path: string) => (path in before ? json(before[path]) : null),
  after: (path: string) => (path in after ? json(after[path]) : null),
});

describe('when the whole suite runs', () => {
  it.each(['vitest.config.ts', 'vite.config.ts', 'tests/setup.ts', 'tests/global-setup.ts', 'tsconfig.json', 'tsconfig.app.json'])('%s gives the whole suite and is the reason', (file) => {
    const reasons = wholeSuiteReasons(['src/a.ts', file], texts({}, {}));
    expect(reasons).toHaveLength(1);
    expect(reasons[0]).toContain(file);
  });

  it('a dependency in package.json, or in the lockfile, gives the whole suite', () => {
    const changed = { ...PACKAGE, version: '0.0.2', dependencies: { react: '^19.1.0' } };
    expect(wholeSuiteReasons(['package.json'], texts({ 'package.json': PACKAGE }, { 'package.json': changed }))).toEqual(['package.json: dependencies changed']);
    const lock = { ...LOCK, packages: { ...LOCK.packages, 'node_modules/react': { version: '19.1.0' } } };
    expect(wholeSuiteReasons(['package-lock.json'], texts({ 'package-lock.json': LOCK }, { 'package-lock.json': lock }))).toEqual(['package-lock.json: packages changed']);
  });

  it('a version-only change, or a new script, does not', () => {
    const bumped = { 'package.json': { ...PACKAGE, version: '0.0.2' }, 'package-lock.json': { ...LOCK, version: '0.0.2', packages: { ...LOCK.packages, '': { ...LOCK.packages[''], version: '0.0.2' } } } };
    expect(wholeSuiteReasons(['package.json', 'package-lock.json'], texts({ 'package.json': PACKAGE, 'package-lock.json': LOCK }, bumped))).toEqual([]);
    expect(wholeSuiteReasons(['package.json'], texts({ 'package.json': PACKAGE }, { 'package.json': { ...PACKAGE, scripts: { test: 'vitest', more: 'x' } } }))).toEqual([]);
  });

  it('a package.json that cannot be compared does, and says so', () => {
    expect(wholeSuiteReasons(['package.json'], texts({}, { 'package.json': PACKAGE }))[0]).toContain('no earlier package.json to compare with');
    expect(wholeSuiteReasons(['package.json'], texts({ 'package.json': PACKAGE }, { 'package.json': PACKAGE }))[0]).toContain('the same as the earlier one');
  });
});

const fromRoot = (path: string): string => relative(process.cwd(), resolve(path)).replaceAll('\\', '/');

// isTest and STOOD_ON are kept by hand beside vitest.config.ts, and are held to it here (mw-svhwiaj.44). The config is read as this run has it:
// MW_TIMING=skip leaves its include as written; the runs that change the include (MW_TIMING=only, the build part) do not take this file.
describe('the config and the short run', () => {
  const include = config.test!.include!;
  const taken = (path: string): boolean => include.some((glob) => matchesGlob(path, glob));
  const braces = (glob: string): string[] => {
    const choice = /\{([^{}]*)\}/.exec(glob);
    return choice ? choice[1].split(',').flatMap((one) => braces(glob.replace(choice[0], one))) : [glob];
  };

  it('isTest takes what test.include takes, and nothing else', () => {
    // made-up paths: each glob filled in, then names and endings in folders a test could be put in (written from '/', so the reach rule does not take them for folders this test reads)
    const filled = include.flatMap(braces).flatMap((glob) => ['', 'deep/er/'].map((deep) => glob.replaceAll('**/', deep).replaceAll('*', 'x')));
    const folders = ['/', '/src/', '/scripts/', '/tests/', '/tests/unit/', '/tests/unit/deep/er/', '/tests/support/', '/tests/e2e/', '/features/', '/features/steps/', '/features/steps/deep/er/'];
    const others = folders.flatMap((folder) => ['x', 'x.test', 'x.spec', 'x.steps'].flatMap((name) => ['ts', 'tsx', 'mts', 'js', 'jsx', 'mjs'].map((ending) => `${folder.slice(1)}${name}.${ending}`)));
    expect(filled.length).toBeGreaterThan(0);
    expect(filled.filter((path) => !taken(path))).toEqual([]);
    expect([...filled, ...others].filter((path) => isTest(path) !== taken(path))).toEqual([]);
  });

  it('every setupFiles and globalSetup entry matches a STOOD_ON pattern, so a change to it brings the whole suite', () => {
    expect(CONFIG_SET_UP.length).toBeGreaterThan(1);
    expect(CONFIG_SET_UP.filter((file) => wholeSuiteReasons([file], texts({}, {})).length === 0)).toEqual([]);
  });
});

// The set-up files themselves and what they import, read from this checkout (mw-svhwiaj.22): a change to a module every test stands on brings the whole suite.
const CONFIG_SET_UP = [config.test!.setupFiles, config.test!.globalSetup].flat().map((path) => fromRoot(path!));
const SET_UP = [...CONFIG_SET_UP, 'vite.config.ts', 'vitest.config.ts'];
/** what runs inside every test, or sets up every run */
const UNDER_EVERY_TEST = ['src/ui/settle.ts', 'tests/support/timeouts.ts', 'tests/support/run-tmp.ts', 'tests/support/lxx-real-data.ts', 'tests/support/build-part.ts', 'tests/support/pwa-register.ts'];
/** what only the app's build reads, or a few tests stand on: docs/test-reached.md says which */
const PART_ONLY = ['pwa-manifest.ts', 'pwa-precache.ts', 'build-version.ts', 'scripts/audio-index.mjs', 'tests/support/lxx-shared-ship.ts', 'tests/support/lxx-watched.ts'];
const SCREEN = 'src/ui/ShareSheet.tsx';

describe('a module every test stands on', () => {
  const files = [...SET_UP, ...UNDER_EVERY_TEST, ...PART_ONLY, SCREEN, 'tests/unit/screen.test.ts'];
  const tree = { files, read: (path: string) => (path === 'tests/unit/screen.test.ts' ? "import '../../src/ui/ShareSheet';\n" : readFileSync(path, 'utf8')) };
  const of = (...changed: string[]): Pick => picked({ tree, changed, smoke: [] });

  it.each(UNDER_EVERY_TEST)('a change to %s brings the whole suite', (file) => {
    expect(listed(of(file)).join('\n')).toContain(`the WHOLE suite: ${file}`);
  });

  it.each([...PART_ONLY, SCREEN])('a change to %s does not', (file) => {
    expect(of(file).whole).toEqual([]);
  });

  it('every relative import of the set-up files is said to be one or the other', () => {
    const imported = SET_UP.flatMap((from) => mentionsOf(from, readFileSync(from, 'utf8')).imports.map((name) => relativeImports()(name, from, existsSync)).filter((to) => to !== null));
    expect(imported.length).toBeGreaterThan(5);
    expect(imported.filter((to) => !UNDER_EVERY_TEST.includes(to) && !PART_ONLY.includes(to))).toEqual([]);
  });

  it("the short run's ALIAS is vitest.config.ts's resolve.alias, so an alias added there is followed too", () => {
    const aliases = Object.entries(config.resolve!.alias as Record<string, string>);
    expect(ALIAS).toEqual(Object.fromEntries(aliases.map(([name, path]) => [name, fromRoot(path).replace(/\.tsx?$/, '')])));
  });

  it('is followed through what it imports, a file the change took away too', () => {
    const made: Record<string, string> = {
      'tests/setup.ts': "import '../src/first';\nimport type { T } from '../src/typed';\n",
      'src/first.ts': "import './second';\nimport './gone';\n",
      'src/second.ts': '',
      'src/typed.ts': 'export type T = 1;\n',
      'tests/unit/a.test.ts': '',
    };
    const whole = (file: string): boolean => picked({ tree: { files: Object.keys(made), read: (path) => made[path] }, changed: [file], smoke: [] }).whole.length > 0;
    expect(['src/first.ts', 'src/second.ts', 'src/gone.ts', 'src/typed.ts'].map(whole)).toEqual([true, true, true, false]);
  });
});

// A story that adds a real-data test adds its line to the watched list, and that line alone must not bring the whole suite (mw-svhwiaj.33): read from this checkout's own tests.
describe('a line added to the list of watched files', () => {
  /** the file that holds the list, wherever it is: what such a story edits */
  const list = ['tests/support/lxx-watched.ts', 'tests/support/lxx-real-data.ts'].find((f) => existsSync(f) && /^export const WATCHED = \[/m.test(readFileSync(f, 'utf8')))!;
  const under = (dir: string): string[] => readdirSync(dir, { recursive: true, encoding: 'utf8' }).map((name) => `${dir}/${name}`).filter((path) => statSync(path).isFile());
  const files = [...new Set([...SET_UP, ...UNDER_EVERY_TEST, ...PART_ONLY.filter((f) => existsSync(f)), ...under('tests/unit'), ...under('tests/support')])];
  const change = (): Pick => picked({ tree: { files, read: (path) => readFileSync(path, 'utf8') }, changed: [list], smoke: [] });
  const readers = files.filter((f) => isTest(f) && /^import \{[^}]*\b(?:lxxRealData|lxxRawData)\b[^}]*\} from '\.\.\/support\/lxx-real-data';/m.test(readFileSync(f, 'utf8')));

  it('does not bring the whole suite', () => {
    expect(change().whole).toEqual([]);
    expect(list).toBe('tests/support/lxx-watched.ts');
  });

  it('reaches every test that reads the real data, and the two tests of the decision', () => {
    const picks = new Set(stageFiles(change()).flat());
    expect(readers.length).toBeGreaterThan(40);
    expect([...readers, 'tests/unit/lxx-real-data.test.ts', 'tests/unit/lxx-real-data-watched.test.ts'].filter((f) => !picks.has(f))).toEqual([]);
    expect(picks.size).toBeLessThan(files.filter(isTest).length / 2);
  }, HOOK_TIMEOUT_MS);
});

const picked = (over: Partial<Parameters<typeof pick>[0]> = {}): Pick =>
  pick({ tree: folderTree(root), changed: ['src/a.ts'], named: [], smoke: ['tests/unit/names.test.ts'], failedBefore: [], buildFiles: [], texts: texts({}, {}), ...over });
const stageFiles = (p: Pick): string[][] => p.stages.map((s) => s.files.map((f) => f.file));

describe('the stages', () => {
  it('are the smoke files, then the changed and the once-failed ones, then the rest, each file once', () => {
    const p = picked({ changed: ['src/a.ts', 'src/late.ts', 'data/names.json', 'tests/unit/typed.test.ts'], failedBefore: ['tests/unit/lazy.test.ts', 'tests/unit/rows.test.ts'] });
    expect(stageFiles(p)).toEqual([
      ['tests/unit/names.test.ts'],
      ['tests/unit/typed.test.ts', 'tests/unit/lazy.test.ts'],
      ['tests/unit/guard.test.ts', 'tests/unit/imports.test.ts', 'tests/unit/mocked.test.ts', 'tests/unit/own-folder.test.ts'],
    ]);
  });

  it("leave out the Septuagint's shared build for a change it only hashes, and keep it for one it reads or imports", () => {
    const texts: Record<string, string> = {
      'tests/support/lxx-shared-ship.ts': "import '../../src/used';\nconst INPUTS = ['scripts', 'src', 'data/lxx'];\nreaddirSync(INPUTS[0]);\n",
      'tests/unit/ship.test.ts': "import '../support/lxx-shared-ship';\n",
      'src/used.ts': '',
      'src/unused.ts': '',
      'scripts/unused.ts': '',
      'data/lxx/a.tsv': '',
    };
    const tree = { files: Object.keys(texts), read: (path: string) => texts[path] };
    const ship = (file: string): boolean => stageFiles(picked({ tree, changed: [file] })).flat().includes('tests/unit/ship.test.ts');
    expect(['src/unused.ts', 'scripts/unused.ts', 'src/used.ts', 'data/lxx/a.tsv'].map(ship)).toEqual([false, false, true, true]);
  });

  it('a test file given by name runs, whatever it reaches', () => {
    expect(stageFiles(picked({ changed: [], named: ['tests/unit/rows.test.ts'] }))[1]).toEqual(['tests/unit/rows.test.ts']);
  });

  it('hold every test when the whole suite runs, and say why', () => {
    const p = picked({ changed: ['vite.config.ts'] });
    expect(stageFiles(p).flat().sort()).toEqual(Object.keys(FILES).filter(isTest).sort());
    expect(listed(p).join('\n')).toContain('the WHOLE suite: vite.config.ts');
  });

  it('are listed with a reason for each file, and with the changed files no test reaches', () => {
    const text = listed(picked({ changed: ['src/a.ts', 'notes/unread.md'] })).join('\n');
    expect(text).toContain('tests/unit/imports.test.ts  loads src/b.ts, which imports src/a.ts');
    expect(text).toContain('no test reaches: notes/unread.md');
  });

  it('name a smoke line whose file is gone', () => {
    const p = picked({ smoke: ['tests/unit/names.test.ts', 'tests/unit/renamed.test.ts'] });
    expect(stageFiles(p)[0]).toEqual(['tests/unit/names.test.ts']);
    expect(listed(p).join('\n')).toContain('not there: tests/unit/renamed.test.ts');
  });
});

describe('the run', () => {
  const three = (): Pick => picked({ changed: ['src/a.ts', 'src/late.ts'], failedBefore: ['tests/unit/lazy.test.ts', 'tests/unit/mocked.test.ts'], buildFiles: ['tests/unit/mocked.test.ts'] });
  const run = async (codeOf: (files: string[]) => number) => {
    const runs: { files: string[]; build: boolean }[] = [];
    const lines: string[] = [];
    const code = await runStages(three(), (files, build) => (runs.push({ files, build }), codeOf(files)), (line) => lines.push(line));
    return { runs, code, said: lines.join('\n') };
  };

  it('a green run starts every stage, the tests that build in a run of their own', async () => {
    const { runs, code } = await run(() => 0);
    expect(code).toBe(0);
    expect(runs).toEqual([
      { files: ['tests/unit/names.test.ts'], build: false },
      { files: ['tests/unit/lazy.test.ts'], build: false },
      { files: ['tests/unit/mocked.test.ts'], build: true },
      { files: ['tests/unit/guard.test.ts', 'tests/unit/imports.test.ts'], build: false },
    ]);
  });

  it('a red smoke stage ends it with a non-zero exit and starts no later stage', async () => {
    const { runs, code, said } = await run(() => 1);
    expect(code).toBe(1);
    expect(runs.map((r) => r.files)).toEqual([['tests/unit/names.test.ts']]);
    expect(said).toContain('4 test files of the later stages were not run');
  });

  it('a red second stage is run to its end, so every failure of it shows, and the last stage is not started', async () => {
    const { runs, code } = await run((files) => (files.includes('tests/unit/lazy.test.ts') ? 3 : 0));
    expect(code).toBe(3);
    expect(runs.map((r) => r.files)).toEqual([['tests/unit/names.test.ts'], ['tests/unit/lazy.test.ts'], ['tests/unit/mocked.test.ts']]);
  });
});

describe('the replay of old landings', () => {
  const record = (batch: number, failed: string[], out: string[] = []) => ({ batch, base: 'b', tip: 't', failed, out_of_reach: out });
  it('says what the rule would have caught, lists what was out of reach, and is red on a failure it misses', () => {
    const selected = new Map([[1, ['a']], [2, []], [3, []]]);
    const report = replayReport([record(1, ['a']), record(2, ['b'], ['b']), record(3, ['c'])], (r) => ({ selected: new Set(selected.get(r.batch)), whole: false, of: 9 }));
    const text = report.lines.join('\n');
    expect(text).toContain('3 landings: 1 caught, 1 out of reach, 1 MISSED');
    expect(text).toContain('out of reach  2  b');
    expect(text).toContain('MISSED  3  c');
    expect(report.code).toBe(1);
  });

  it('is green when nothing in reach is missed', () => {
    expect(replayReport([record(1, ['a'])], () => ({ selected: new Set(['a']), whole: false, of: 9 })).code).toBe(0);
  });
});

describe('the checked-in lists', () => {
  it.each(['scripts/tests/smoke.txt', 'scripts/tests/failed-before.txt'])('%s names tests that are there, each once', (list) => {
    const files = readList(readFileSync(list, 'utf8'));
    expect(files.length).toBeGreaterThan(5);
    expect(files.filter((f) => !isTest(f) || !existsSync(f))).toEqual([]);
    expect(new Set(files).size).toBe(files.length);
  });
});
