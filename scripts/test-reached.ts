// scripts/test-reached.ts — npm run test:reached -- <changed files> [--list] [--replay <file>] [--base <ref>] (mw-svhwiaj.1; docs/test-reached.md)
// Runs the tests a change can reach (scripts/tests/reach.ts), in stages, each a vitest run of its own; a red stage is run to its end and the next one is not started:
//   1. smoke: scripts/tests/smoke.txt;  2. the test files given (the changed ones, and those that always run) and the reached ones of scripts/tests/failed-before.txt;  3. the rest.
// --list prints the files and why each is there and runs nothing. --replay reads old red landings (tests/fixtures/reached/landings.json) and says which of their failures the rule selects.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { BUILD_PART_ENV, BUILD_PART_FILES } from '../tests/support/build-part';
import { importedBy, reach, relativeImports, type Ask, type Tree } from './tests/reach';

export const SMOKE = 'scripts/tests/smoke.txt';
export const FAILED_BEFORE = 'scripts/tests/failed-before.txt';

/** A file vitest.config.ts takes as a test: a copy of its test.include; tests/unit/test-reached.test.ts fails when the two differ. */
export const isTest = (path: string): boolean => /^(tests\/unit\/.*\.test|features\/steps\/.*\.steps)\.tsx?$/.test(path);
/** The files read as modules: not the scripts among the app's data. */
const isCode = (path: string): boolean => /\.(tsx?|m?js|mts)$/.test(path) && !/^(public|data|dist)\//.test(path);
/** The files a test may run by their path; it reads any other as text. */
const isScript = (path: string): boolean => /^scripts\//.test(path) || !path.includes('/');
/** What a landing writes with its version (mw), so a reader of all of public/ is not run for it. */
const byNameOnly = (path: string): boolean => path === 'CHANGELOG.md' || path === 'public/changelog.json';
/** The Septuagint's shared build hashes all of src/ and scripts/ to name its cache (BUILD_INPUTS); what it uses of them it imports, and that is followed. Without this every app change runs an hour of worker time. */
const notARead = (module: string, named: string): boolean => module === 'tests/support/lxx-shared-ship.ts' && (named === 'src' || named === 'scripts');
/** A copy of vitest.config.ts's resolve.alias, a file without its ending; tests/unit/test-reached.test.ts fails when the two differ. */
export const ALIAS = { 'virtual:pwa-register': 'tests/support/pwa-register' };
const imports = relativeImports(ALIAS);

/** The files of a checked-in list: a path a line, `#` starts a comment. */
export const readList = (text: string): string[] => text.split('\n').map((line) => line.replace(/#.*$/, '').trim()).filter(Boolean);

// ---- what every test stands on

/** The configs and the set-up files; tests/unit/test-reached.test.ts fails when a setupFiles or globalSetup entry of vitest.config.ts matches none. */
const STOOD_ON = [/^vitest\.config\.ts$/, /^vite\.config\.ts$/, /^tests\/setup\.ts$/, /^tests\/global-setup\.ts$/, /^tsconfig[^/]*\.json$/];

/** What the set-up files import and does not bring the whole suite: only the app's build reads it, or a few tests stand on it (docs/test-reached.md says which). Anything else they import does. */
const ONLY_SOME = new Set(['pwa-manifest.ts', 'pwa-precache.ts', 'build-version.ts', 'scripts/audio-index.mjs', 'tests/support/lxx-shared-ship.ts', 'tests/support/lxx-watched.ts']);

/** The set-up files and what runs inside every test or sets up every run: what they import, and the files the alias stands for. */
function stoodOn(tree: Tree, changed: readonly string[], parsed: Ask['parsed']): Set<string> {
  const known = new Set([...tree.files, ...changed]);
  const aliased = Object.keys(ALIAS).map((name) => imports(name, 'vitest.config.ts', (path) => known.has(path))).filter((path) => path !== null);
  const roots = [...[...known].filter((file) => STOOD_ON.some((s) => s.test(file))), ...aliased];
  return importedBy({ tree, resolve: imports, roots, changed, stop: ONLY_SOME, parsed });
}

/** A file's text before the change and now; null where it is not there. */
export interface Texts {
  before: (path: string) => string | null;
  after: (path: string) => string | null;
}

const without = (from: Record<string, unknown>, ...keys: string[]): Record<string, unknown> => Object.fromEntries(Object.entries(from).filter(([key]) => !keys.includes(key)));

/** package.json or the lockfile without what no test stands on: its version, and the names of the scripts. */
function dependenciesOf(text: string): Record<string, unknown> {
  const rest = without(JSON.parse(text) as Record<string, unknown>, 'version', 'scripts');
  const packages = rest.packages as Record<string, Record<string, unknown>> | undefined;
  return packages?.[''] ? { ...rest, packages: { ...packages, '': without(packages[''], 'version') } } : rest;
}

/** Why the whole suite must run, a line for each changed file every test stands on; none when the tests a change reaches are enough. */
export function wholeSuiteReasons(changed: readonly string[], { before, after }: Texts, loaded: ReadonlySet<string> = new Set()): string[] {
  return changed.flatMap((file) => {
    if (loaded.has(file) || STOOD_ON.some((s) => s.test(file))) return [`${file}: every test stands on it`];
    if (file !== 'package.json' && file !== 'package-lock.json') return [];
    const [was, now] = [before(file), after(file)];
    if (was === null || now === null) return [`${file}: no ${was === null ? `earlier ${file}` : `${file} now`} to compare with`];
    if (was === now) return [`${file}: named as changed but the same as the earlier one, so what changed cannot be told`];
    const [a, b] = [dependenciesOf(was), dependenciesOf(now)];
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
    return keys.length > 0 ? [`${file}: ${keys.join(', ')} changed`] : [];
  });
}

// ---- the pick

export interface Pick {
  /** why the whole suite runs; empty when it does not */
  whole: string[];
  stages: { name: string; files: { file: string; reason: string }[] }[];
  unreached: string[];
  /** lines of the smoke list whose file is not there */
  missing: string[];
  buildFiles: readonly string[];
  /** how many test files there are in all */
  of: number;
}

export interface PickAsk {
  tree: Tree;
  changed: readonly string[];
  /** test files given by name: they run whatever they reach */
  named: readonly string[];
  smoke: readonly string[];
  failedBefore: readonly string[];
  buildFiles: readonly string[];
  texts: Texts;
  parsed?: Ask['parsed'];
}

export function pick({ tree, changed, named, smoke, failedBefore, buildFiles, texts, parsed }: PickAsk): Pick {
  const all = tree.files.filter(isTest);
  const there = new Set(all);
  const whole = wholeSuiteReasons(changed, texts, stoodOn(tree, changed, parsed));
  // a version-only package.json is no change to any test
  const counted = changed.filter((file) => whole.length > 0 || !/^package(-lock)?\.json$/.test(file) || !versionOnly(file, texts));
  const { tests, unreached } = reach({ tree, resolve: imports, changed: counted, isTest, isCode, isScript, byNameOnly, notARead, parsed });
  const reasons = new Map<string, string>(whole.length > 0 ? all.map((file) => [file, tests.get(file) ?? 'the whole suite'] as const) : tests);
  for (const file of named) if (there.has(file) && !tests.has(file)) reasons.set(file, 'given by name');
  const first = new Set([...named, ...changed].filter((file) => there.has(file)));
  const failed = new Set(failedBefore);
  const smoked = new Set(smoke.filter((file) => there.has(file)));
  const rest = [...reasons].filter(([file]) => !smoked.has(file)).map(([file, reason]) => ({ file, reason })).sort((a, b) => (a.file < b.file ? -1 : 1));
  return {
    whole,
    stages: [
      { name: 'smoke', files: [...smoked].map((file) => ({ file, reason: 'smoke' })) },
      { name: 'changed, given by name or failed before', files: [...rest.filter((f) => first.has(f.file)), ...rest.filter((f) => !first.has(f.file) && failed.has(f.file))] },
      { name: 'the rest', files: rest.filter((f) => !first.has(f.file) && !failed.has(f.file)) },
    ],
    unreached,
    missing: smoke.filter((file) => !there.has(file)),
    buildFiles,
    of: all.length,
  };
}

/** package.json or the lockfile with nothing changed but its version. */
function versionOnly(file: string, { before, after }: Texts): boolean {
  const scripts = (text: string | null): string => JSON.stringify((JSON.parse(text ?? '{}') as { scripts?: unknown }).scripts);
  return scripts(before(file)) === scripts(after(file));
}

/** The lines above every run: how much runs, why the whole suite does, and what no test reaches. */
export function summary({ whole, stages, unreached, missing, of }: Pick): string[] {
  const count = stages.reduce((n, s) => n + s.files.length, 0);
  return [
    `test:reached: ${count} of ${of} test files: ${stages.map((s) => `${s.files.length} ${s.name}`).join('; ')}`,
    ...whole.map((why) => `  the WHOLE suite: ${why}`),
    ...unreached.map((file) => `  no test reaches: ${file}`),
    ...missing.map((file) => `  in ${SMOKE} but not there: ${file}`),
  ];
}

export const listed = (p: Pick): string[] => [...summary(p), ...p.stages.flatMap((s, i) => [`${i + 1}. ${s.name} (${s.files.length})`, ...s.files.map((f) => `   ${f.file}  ${f.reason}`)])];

// ---- the run

/** Runs vitest on the files and gives its exit code; `build` is the run of the tests that build the app (tests/support/build-part.ts). */
export type Run = (files: string[], build: boolean) => number | Promise<number>;

/** Runs the stages; the exit code is the red stage's, or 0. */
export async function runStages({ stages, buildFiles }: Pick, run: Run, say: (line: string) => void): Promise<number> {
  const build = new Set(buildFiles);
  for (const [i, stage] of stages.entries()) {
    const files = stage.files.map((f) => f.file);
    if (files.length === 0) continue;
    say(`test:reached: stage ${i + 1} of ${stages.length}, ${stage.name}: ${files.length} test files`);
    const began = Date.now();
    let red = 0;
    for (const [part, ofBuild] of [[files.filter((f) => !build.has(f)), false], [files.filter((f) => build.has(f)), true]] as const) {
      if (part.length > 0) red = (await run(part, ofBuild)) || red;
    }
    say(`test:reached: stage ${i + 1} ${red ? 'RED' : 'green'} after ${Math.round((Date.now() - began) / 1000)} s`);
    if (red) {
      const left = stages.slice(i + 1).reduce((n, s) => n + s.files.length, 0);
      if (left > 0) say(`test:reached: ${left} test files of the later stages were not run`);
      return red;
    }
  }
  return 0;
}

const vitest: Run = (files, build) => {
  // under MW_TIMING vitest.config.ts may leave a file out, and a stage left empty by that is no failure
  const none = process.env.MW_TIMING ? ['--passWithNoTests'] : [];
  const env = { ...process.env, TZ: 'UTC', ...(build ? { [BUILD_PART_ENV]: 'build' } : {}) };
  return spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', ...none, ...files], { stdio: 'inherit', env }).status ?? 1;
};

// ---- the replay of old landings

export interface Landing {
  batch: number;
  base: string;
  tip: string;
  /** the test files that failed */
  failed: string[];
  /** those of them the change could not have reached */
  out_of_reach: string[];
}

export interface Chosen {
  selected: ReadonlySet<string>;
  whole: boolean;
  of: number;
}

/** What the rule would have caught of each landing; `choose` gives null when the landing's commits are gone. */
export function replayReport(landings: readonly Landing[], choose: (landing: Landing) => Chosen | null): { lines: string[]; code: number } {
  const lines: string[] = [];
  const [out, missed, gone]: string[][] = [[], [], []];
  let caught = 0;
  for (const landing of landings) {
    const chosen = choose(landing);
    if (!chosen) {
      gone.push(`  commits gone  ${landing.batch}`);
      continue;
    }
    const not = landing.failed.filter((file) => !chosen.selected.has(file));
    const fault = not.filter((file) => !landing.out_of_reach.includes(file));
    lines.push(`  ${landing.batch}  ${chosen.whole ? 'whole suite' : `${chosen.selected.size} of ${chosen.of}`}  selected ${landing.failed.length - not.length} of ${landing.failed.length} failed`);
    if (fault.length > 0) missed.push(`  MISSED  ${landing.batch}  ${fault.join(' ')}`);
    else if (landing.out_of_reach.length === 0) caught++;
    if (landing.out_of_reach.length > 0) out.push(`  out of reach  ${landing.batch}  ${landing.out_of_reach.map((file) => (chosen.selected.has(file) ? `${file} (selected now)` : file)).join(' ')}`);
  }
  const total = `${landings.length} landings: ${caught} caught, ${out.length} out of reach, ${missed.length} MISSED${gone.length > 0 ? `, ${gone.length} gone` : ''}`;
  return { lines: [...lines, ...gone, ...out, ...missed, total], code: missed.length > 0 ? 1 : 0 };
}

// ---- git

const git = (args: string[]): string => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
const gitOrNull = (args: string[]): string | null => {
  try {
    return git(args);
  } catch {
    return null;
  }
};

/** The checkout: what git tracks and what is new, not what it ignores. */
function checkoutTree(): Tree {
  const files = [...new Set(git(['ls-files', '-z', '--cached', '--others', '--exclude-standard']).split('\0'))].filter((file) => file && existsSync(file)).sort();
  return { files, read: (path) => readFileSync(path, 'utf8') };
}

/** A commit's files, read from git: the modules `parsed` does not hold yet in one call, for a process a file takes minutes over many commits. */
function commitTree(commit: string, parsed: NonNullable<Ask['parsed']>): Tree {
  const blobs = new Map(
    git(['ls-tree', '-r', '-z', commit]).split('\0').filter(Boolean).map((line) => {
      const [info, path] = line.split('\t');
      return [path, info.split(' ')[2]] as const;
    }),
  );
  const wanted = [...blobs].filter(([path, blob]) => isCode(path) && !parsed.has(`${path}:${blob}`));
  const out = execFileSync('git', ['cat-file', '--batch'], { input: wanted.map(([, blob]) => `${blob}\n`).join(''), maxBuffer: 1024 * 1024 * 1024 });
  const texts = new Map<string, string>();
  let at = 0;
  for (const [path] of wanted) {
    const head = out.indexOf(10, at); // '<id> blob <size>', then the text and a newline
    const size = Number(out.toString('utf8', at, head).split(' ')[2]);
    texts.set(path, out.toString('utf8', head + 1, head + 1 + size));
    at = head + size + 2;
  }
  return { files: [...blobs.keys()], key: (path) => blobs.get(path)!, read: (path) => texts.get(path)! };
}

/** Picks for a landing of the past as the rule does now; the smoke list is left out, so a catch is the rule's own. */
function chooseFor(parsed: NonNullable<Ask['parsed']>): (landing: Landing) => Chosen | null {
  return ({ base, tip }) => {
    if ([base, tip].some((c) => gitOrNull(['cat-file', '-e', `${c}^{commit}`]) === null)) return null;
    const changed = git(['diff', '--name-only', '--no-renames', '-z', base, tip]).split('\0').filter(Boolean);
    const texts: Texts = { before: (path) => gitOrNull(['show', `${base}:${path}`]), after: (path) => gitOrNull(['show', `${tip}:${path}`]) };
    const p = pick({ tree: commitTree(tip, parsed), changed, named: [], smoke: [], failedBefore: [], buildFiles: [], texts, parsed });
    return { selected: new Set(p.stages.flatMap((s) => s.files.map((f) => f.file))), whole: p.whole.length > 0, of: p.of };
  };
}

const USAGE = `usage: npm run test:reached -- <changed files> [--list] [--base <ref>]
       npm run test:reached -- --replay <file>
  every changed file of a branch: npm run test:reached -- $(git diff --name-only --no-renames origin/main...)`;

async function main(argv: readonly string[]): Promise<number> {
  const given: string[] = [];
  const options: Record<string, string | undefined> = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--list') options.list = 'yes';
    else if (argv[i] === '--replay' || argv[i] === '--base') options[argv[i].slice(2)] = argv[++i] ?? '';
    else if (argv[i].startsWith('--')) return (console.error(`unknown: ${argv[i]}\n${USAGE}`), 2);
    else given.push(relative(process.cwd(), resolve(argv[i])).replaceAll('\\', '/'));
  }
  if (options.replay !== undefined) {
    if (!options.replay) return (console.error(USAGE), 2);
    const { lines, code } = replayReport(JSON.parse(readFileSync(options.replay, 'utf8')) as Landing[], chooseFor(new Map()));
    console.log(lines.join('\n'));
    return code;
  }
  if (given.length === 0) return (console.error(USAGE), 2);
  const base = options.base ?? ['origin/main', 'main'].map((ref) => gitOrNull(['merge-base', 'HEAD', ref])?.trim()).find(Boolean);
  const texts: Texts = {
    before: (path) => (base ? gitOrNull(['show', `${base}:${path}`]) : null),
    after: (path) => (existsSync(path) ? readFileSync(path, 'utf8') : null),
  };
  const p = pick({ tree: checkoutTree(), changed: given, named: given.filter(isTest), smoke: readList(readFileSync(SMOKE, 'utf8')), failedBefore: readList(readFileSync(FAILED_BEFORE, 'utf8')), buildFiles: BUILD_PART_FILES, texts });
  console.log((options.list ? listed(p) : summary(p)).join('\n'));
  return options.list ? 0 : runStages(p, vitest, console.log);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exitCode = await main(process.argv.slice(2)); // not exit(): a long --list to a pipe would be cut off
