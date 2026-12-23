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
// A file that wants other options (books, runsOnly, --no-morpheus, its own choices) keeps its own runShip call: docs/testing.md 'The real Septuagint sources'.
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Shipped } from '../../scripts/lxx/ship';
import { lxxRealData } from './lxx-real-data';

/** The environment variable that hands the run's shared directory (made in tests/global-setup.ts) to the workers. */
export const SHARED_SHIP_ENV = 'LAMPAS_LXX_SHARED_SHIP';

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
 * The build called `name` of this run: made by `make` (given the directory to write into) by the first asker, read from the disk by every other. Askers in other processes and in this one wait alike.
 * A build that throws fails every asker with its message, now and later; a builder that died with no result fails its waiters at once; a build without its `.done` file is never read.
 */
export async function shareBuild<T>(root: string, name: string, make: (dir: string) => Promise<T>, options: ShareOptions = {}): Promise<SharedBuild<T>> {
  const { pollMs = POLL_MS, made } = options;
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
        const value = await make(dir);
        writeWhole(valueFile, JSON.stringify({ value }));
        lockDown(dir);
        writeWhole(done, '');
        made?.((Date.now() - started) / 1000);
        return { dir, value: JSON.parse(JSON.stringify({ value })).value as T };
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
 * and prints one line; the others wait for it. Use it only where the options are these two builds; any other keeps its own runShip.
 */
export async function sharedShip(kind: ShipKind, root: string = rootOfRun()): Promise<SharedShip> {
  const real = lxxRealData();
  const { runShip } = await import('../../scripts/lxx/ship');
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
    { made: (seconds) => process.stdout.write(`lxx shared ship: the ${kind.toUpperCase()} build was made once for this run, in ${Math.round(seconds)} s\n`) },
  );
  return { dir: built.dir, log: built.value.log, shipped: built.value.shipped };
}
