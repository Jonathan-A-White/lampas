// tests/support/lxx-shared-ship.ts — the two builds of the Old Testament that the Septuagint real-data tests share (story mw-fnvjof.17.487).
//
// Twenty-one test files (tests/unit/lxx-align-choose-<book>.test.ts) shipped the whole Old Testament twice each in their beforeAll, the same BASE build (no model pass) and the same MODEL build, and read
// one book out of each: about 42 builds a run where 2 do. A file now asks for `sharedShip('base')` or `sharedShip('model')`: the first to ask in this vitest run makes the build, every other file waits for it
// and reads the same directory and the same saved log. Vitest runs a file in a worker process of its own, so the coordination is on the disk, in a directory tests/global-setup.ts makes for the run
// (LAMPAS_LXX_SHARED_SHIP) and removes in its teardown, as it does the Morpheus snapshot (snapshotMorpheus):
//   <root>/<name>.lock/pid   made with mkdir, which only one asker can do: that asker builds; the pid lets a waiter see that the builder died
//   <root>/<name>/           what the build wrote (the directory the tests read; read-only once it is whole)
//   <root>/<name>.value.json the build's result and its saved log
//   <root>/<name>.done       written last, by a rename: a build without it is half-made and is never read
//   <root>/<name>.failed     the build's own error when it threw: every asker, those that wait and those that come later, throws it at once instead of waiting for a timeout
// The gate's six shards are six vitest runs, so a finished build is also KEPT for the next run (mw-fnvjof.17.526), in this checkout's node_modules/.cache/lampas-lxx-ships/<hash of every input>/<name>/
// (npm ci, the gate's first step, clears it). A run that finds it there links the files into its own root, which is as read-only to its tests as a build of its own, and builds nothing. The kept folders
// stay writable (npm ci cannot remove a read-only one), a run removes the folders of other inputs when it starts, and a build that failed, or whose inputs changed while it ran, is not kept.
// A hook or test that asks here may wait for two builds one after the other, so it takes SHARED_SHIPS_TIMEOUT_MS (tests/support/timeouts.ts).
// A file that wants other options (books, runsOnly, --no-morpheus, its own choices) keeps its own runShip call: docs/testing.md 'The real Septuagint sources'.
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Shipped } from '../../scripts/lxx/ship';
import { lxxRealData, type LxxRealData } from './lxx-real-data';

/** The environment variable that hands the run's shared directory (made in tests/global-setup.ts) to the workers. */
export const SHARED_SHIP_ENV = 'LAMPAS_LXX_SHARED_SHIP';

/** The environment variable that hands the workers the folder where builds of this run's inputs are kept (keptShips, called by tests/global-setup.ts). */
export const KEPT_SHIPS_ENV = 'LAMPAS_LXX_KEPT_SHIPS';

/** Where the kept builds live, from the checkout's root. */
export const KEPT_SHIPS = join('node_modules', '.cache', 'lampas-lxx-ships');

/**
 * What a build is made from, beside the raw sources and the Morpheus cache: folders and files from the checkout's root. scripts/ and src/ are taken whole, which is more than the ship imports, so a new import
 * of it cannot be missed (tests/unit/lxx-shared-ship.test.ts walks its imports); this file holds the builds' options. data/lxx/morpheus is left out: the run's own snapshot stands for it.
 */
export const BUILD_INPUTS = ['scripts', 'src', 'data/lxx', 'public/data/index.json', 'public/data-lxx/README.md', 'package.json', 'package-lock.json', 'tests/support/lxx-shared-ship.ts'] as const;

/** The hash of every input of a build: each file's path and bytes, under the input it belongs to (the sources' and the cache's own folders do not count: the Morpheus snapshot is a new one each run). */
export function inputsKey(real: Pick<LxxRealData, 'rawDir' | 'morpheusDir'>, cwd: string = process.cwd()): string {
  const hash = createHash('sha256');
  const add = (label: string, path: string, skip?: string): void => {
    if (!existsSync(path) || path === skip) return;
    // statSync follows a link: a Builder's data/raw is one (npm run lxx:link)
    if (statSync(path).isDirectory()) {
      for (const name of readdirSync(path).sort()) add(`${label}/${name}`, join(path, name), skip);
      return;
    }
    const bytes = readFileSync(path);
    hash.update(`${label}\0${bytes.length}\0`).update(bytes);
  };
  hash.update(`node ${process.version}\0`);
  for (const input of BUILD_INPUTS) add(input, join(cwd, input), join(cwd, 'data/lxx', 'morpheus'));
  add('raw', real.rawDir);
  add('morpheus', real.morpheusDir);
  return hash.digest('hex').slice(0, 32);
}

/** The folder that keeps the builds of these inputs, under `base`; the folders of any other inputs are removed, so the cache holds one set of builds. */
export function keptShips(real: Pick<LxxRealData, 'rawDir' | 'morpheusDir'>, cwd: string = process.cwd(), base: string = join(cwd, KEPT_SHIPS)): string {
  const key = inputsKey(real, cwd);
  // a run that reads a build has its own links to the files, so removing another's folder takes nothing from it
  for (const other of existsSync(base) ? readdirSync(base) : []) if (other !== key) rmSync(join(base, other), { recursive: true, force: true });
  return join(base, key);
}

/** The same files in `to`, as hard links (no bytes copied), or copies where the two are on different disks. */
const linkTree = (from: string, to: string): void => {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const [source, target] = [join(from, entry.name), join(to, entry.name)];
    if (entry.isDirectory()) linkTree(source, target);
    else {
      try {
        linkSync(source, target);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'EXDEV') throw e;
        copyFileSync(source, target);
      }
    }
  }
};

/** The build called `name` as an earlier run kept it, linked into `dir`; undefined when none is kept or it cannot be read whole, with `dir` left empty. */
const takeKept = <T>(kept: string, name: string, dir: string): { value: T } | undefined => {
  if (!existsSync(join(kept, name, 'value.json'))) return undefined;
  try {
    const value = JSON.parse(readFileSync(join(kept, name, 'value.json'), 'utf8')) as { value: T };
    linkTree(join(kept, name, 'files'), dir);
    return value;
  } catch {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    return undefined;
  }
};

/** Keep the build in `dir` for the next run: whole or not at all (it is renamed into place), and a failure to keep it is said and not thrown, as the build itself is good. */
const keep = (kept: string, name: string, dir: string, valueText: string): void => {
  const staging = join(kept, `${name}.${process.pid}.part`);
  try {
    rmSync(staging, { recursive: true, force: true });
    linkTree(dir, join(staging, 'files'));
    writeFileSync(join(staging, 'value.json'), valueText);
    renameSync(staging, join(kept, name));
  } catch (e) {
    rmSync(staging, { recursive: true, force: true });
    // another run that kept the same build first is no fault
    if (!existsSync(join(kept, name, 'value.json'))) process.stdout.write(`lxx shared ship: the ${name.toUpperCase()} build could not be kept for the next run: ${e instanceof Error ? e.message : String(e)}\n`);
  }
};

/** How often a waiter looks for the build it waits on. A real-time wait: it is another process's build, which no fake clock moves. */
const POLL_MS = 250;

const walk = (dir: string, visit: (path: string, isDir: boolean) => void): void => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(path, visit);
      visit(path, true);
    } else visit(path, false);
  }
};

/** Make a finished build read-only (files 0444, directories 0555), so no test can write into what the others read. */
export function lockDown(dir: string): void {
  walk(dir, (path, isDir) => chmodSync(path, isDir ? 0o555 : 0o444));
  chmodSync(dir, 0o555);
}

/** Give a locked-down tree its write permission back, so it can be removed. */
export function unlock(dir: string): void {
  if (!existsSync(dir)) return;
  chmodSync(dir, 0o755);
  walk(dir, (path, isDir) => chmodSync(path, isDir ? 0o755 : 0o644));
}

/** The directory the run's shared builds live in, and the function that removes it (read-only trees included): tests/global-setup.ts makes it before the workers start and calls `cleanup` in its teardown. */
export function makeSharedRoot(scratch: string = tmpdir()): { root: string; cleanup: () => void } {
  const root = mkdtempSync(join(scratch, 'lampas-lxx-shared-ship-'));
  return {
    root,
    cleanup: () => {
      for (const entry of existsSync(root) ? readdirSync(root, { withFileTypes: true }) : []) if (entry.isDirectory()) unlock(join(root, entry.name));
      rmSync(root, { recursive: true, force: true });
    },
  };
}

export interface SharedBuild<T> {
  /** the directory the build was made in: read it, never write to it */
  dir: string;
  /** what `make` returned, through JSON */
  value: T;
}

export interface ShareOptions {
  /** how often a waiter looks again, in ms */
  pollMs?: number;
  /** called once, by the asker that made the build, with the seconds it took */
  made?: (seconds: number) => void;
  /** the folder where builds of these inputs are kept from run to run (keptShips); none: the build is made for this run alone */
  kept?: string;
  /** called once, instead of `made`, by the asker that took the build an earlier run kept */
  reused?: () => void;
  /** asked after a build is made: whether its inputs are still what `kept` is named for. A build whose inputs changed while it ran is not kept */
  unchanged?: () => boolean;
}

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
};

const writeWhole = (path: string, text: string): void => {
  writeFileSync(`${path}.part`, text);
  renameSync(`${path}.part`, path);
};

/**
 * The build called `name` of this run: taken from `kept` when an earlier run left it there, else made by `make` (given the directory to write into) and kept, by the first asker; read from the disk by every
 * other. Askers in other processes and in this one wait alike.
 * A build that throws fails every asker with its message, now and later; a builder that died with no result fails its waiters at once; a build without its `.done` file is never read.
 */
export async function shareBuild<T>(root: string, name: string, make: (dir: string) => Promise<T>, options: ShareOptions = {}): Promise<SharedBuild<T>> {
  const { pollMs = POLL_MS, made, kept, reused, unchanged = () => true } = options;
  const dir = join(root, name);
  const lock = join(root, `${name}.lock`);
  const done = join(root, `${name}.done`);
  const failed = join(root, `${name}.failed`);
  const valueFile = join(root, `${name}.value.json`);
  for (;;) {
    if (existsSync(done)) return { dir, value: (JSON.parse(readFileSync(valueFile, 'utf8')) as { value: T }).value };
    if (existsSync(failed)) throw new Error((JSON.parse(readFileSync(failed, 'utf8')) as { message: string }).message);
    let mine = false;
    try {
      mkdirSync(lock);
      mine = true;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
    }
    if (mine) {
      writeFileSync(join(lock, 'pid'), String(process.pid));
      const started = Date.now();
      try {
        mkdirSync(dir, { recursive: true });
        const earlier = kept ? takeKept<T>(kept, name, dir) : undefined;
        const valueText = JSON.stringify(earlier ?? { value: await make(dir) });
        const seconds = (Date.now() - started) / 1000;
        if (!earlier && kept && unchanged()) keep(kept, name, dir, valueText);
        writeWhole(valueFile, valueText);
        lockDown(dir);
        writeWhole(done, '');
        if (earlier) reused?.();
        else made?.(seconds);
        return { dir, value: (JSON.parse(valueText) as { value: T }).value };
      } catch (e) {
        writeWhole(failed, JSON.stringify({ message: e instanceof Error ? e.message : String(e) }));
        throw e;
      }
    }
    // another asker builds: wait for its result, unless its process is gone with none
    const pidText = existsSync(join(lock, 'pid')) ? readFileSync(join(lock, 'pid'), 'utf8') : '';
    if (pidText && !existsSync(done) && !existsSync(failed) && !alive(Number(pidText))) throw new Error(`the build '${name}' was started by process ${pidText}, which ended without finishing it`);
    // a real-time wait: another worker process's build, which no fake clock moves
    await new Promise((resolve) => setTimeout(resolve, pollMs)); // clock: the look-again interval of a wait on another process's build; no event reaches this process, and a process that died sends none
  }
}

export type ShipKind = 'base' | 'model' | 'runs';

export interface SharedShip {
  /** the shipped directory: `<dir>/<book>/<n>.json`; read only */
  dir: string;
  /** the ship's own lines, as the build saved them */
  log: string[];
  shipped: Shipped;
}

let ownRoot: string | undefined;

/** The run's shared directory; a run with no global setup (a test run alone with another config) gets one of its own for this process, removed when the process ends. */
const rootOfRun = (): string => {
  const given = process.env[SHARED_SHIP_ENV];
  if (given) return given;
  if (!ownRoot) {
    const made = makeSharedRoot();
    ownRoot = made.root;
    process.once('exit', made.cleanup);
  }
  return ownRoot;
};

/**
 * The BASE build (the whole Old Testament shipped with no model pass: `alignDir: ''`), the MODEL build (the same, with it) or the RUNS build (the books with an `ok` row in data/lxx/align only, no model pass, and the chapters as the aligner leaves them before joinSupplied: `runsOnly`, the stage the suspect pairs are judged at; with `lexicon-grc-lxx.json` beside them) of this run, on the run's real sources (lxxRealData). The first file to ask makes it
 * and prints one line (made, or taken from an earlier run of the same inputs); the others wait for it. Use it only where the options are these builds; any other keeps its own runShip.
 */
export async function sharedShip(kind: ShipKind, root: string = rootOfRun()): Promise<SharedShip> {
  const real = lxxRealData();
  const { runShip } = await import('../../scripts/lxx/ship');
  const kept = process.env[KEPT_SHIPS_ENV] || undefined;
  const built = await shareBuild<{ shipped: Shipped; log: string[] }>(
    root,
    kind,
    async (dir) => {
      const log: string[] = [];
      // the RUNS build ships only the books that hold an `ok` row (the others have nothing for a test of those rows to read), which is under half the Old Testament's time
      const { OLD_TESTAMENT } = await import('../../scripts/lxx/report');
      const withOk = new Set(readdirSync(join('data', 'lxx', 'align')).filter((f) => /^[0-9a-z]+-\d+\.tsv$/.test(f) && /\tok\t/.test(readFileSync(join('data', 'lxx', 'align', f), 'utf8'))).map((f) => f.split('-')[0]));
      const books = kind === 'runs' ? { books: OLD_TESTAMENT.filter(([code]) => withOk.has(code.toLowerCase())) } : {};
      const shipped = await runShip(['--out', dir], { ...books, rawDir: real.rawDir, morpheusDir: real.morpheusDir, ...(kind === 'base' ? { alignDir: '' } : kind === 'runs' ? { alignDir: '', runsOnly: true } : {}), log: (l) => log.push(l) });
      return { shipped, log };
    },
    {
      kept,
      unchanged: () => !kept || kept.endsWith(inputsKey(real)),
      made: (seconds) => process.stdout.write(`lxx shared ship: the ${kind.toUpperCase()} build was made once for this run, in ${Math.round(seconds)} s\n`),
      reused: () => process.stdout.write(`lxx shared ship: the ${kind.toUpperCase()} build was not made again: an earlier run of the same inputs kept it\n`),
    },
  );
  return { dir: built.dir, log: built.value.log, shipped: built.value.shipped };
}
