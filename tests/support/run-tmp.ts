// tests/support/run-tmp.ts — the one folder a test run keeps its temporary files in (mw-fnvjof.17.494).
// Over 80 files under tests/ and scripts/ make a folder with mkdtemp and many never removed it (a failing test skipped the rm, a spec forgot it): the Laptop's /tmp held
// 30,000 of them. Instead of 80 clean-ups, the run makes ONE folder under the system's temp directory, points TMPDIR at it before any worker starts (so every os.tmpdir() of a
// worker, a child process and a browser is inside it) and removes it when the run ends, pass or fail. A run that is killed leaves that one folder, named with PREFIX, and the
// next run removes it once it is over a day old: a younger one may be another run's, running beside this one, and is left alone.
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** The name every run's folder starts with: the one name a sweep, or a person, needs to know. */
export const RUN_TMP_PREFIX = 'lampas-run-';

/** A folder of an earlier run is removed only when it is older than this: another run's, going on beside this one, is younger. */
export const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

/** The environment variables a program takes its temporary directory from (os.tmpdir() reads TMPDIR, TMP, TEMP, in that order on a POSIX host). */
const TMP_VARS = ['TMPDIR', 'TMP', 'TEMP'] as const;

export interface RunTmp {
  /** the folder this run made */
  dir: string;
  /** the names (not paths) of the earlier runs' folders this start removed */
  swept: string[];
  /** puts the environment back as it was and removes the folder, read-only trees included; safe to call twice */
  cleanup: () => void;
}

export interface RunTmpOptions {
  /** the system's temp directory the folder is made in */
  base?: string;
  /** the environment to point at the folder (process.env unless a test hands its own) */
  env?: NodeJS.ProcessEnv;
  /** the clock, in ms, that "over a day old" is measured from */
  now?: number;
}

/** Give a tree its write permission back, so rmSync can remove it (a test builds read-only trees: tests/support/lxx-shared-ship.ts). */
function unlock(path: string): void {
  try {
    if (lstatSync(path).isSymbolicLink()) return;
    chmodSync(path, 0o755);
    for (const entry of readdirSync(path, { withFileTypes: true })) if (entry.isDirectory()) unlock(join(path, entry.name));
  } catch {
    // gone already, or not ours to change: rmSync says what it cannot remove
  }
}

function removeTree(path: string): void {
  if (!existsSync(path)) return;
  try {
    rmSync(path, { recursive: true, force: true });
  } catch {
    unlock(path);
    rmSync(path, { recursive: true, force: true });
  }
}

/** Remove the folders of earlier runs under `base` that are over a day old; give back their names. A younger one, and any name that is not a run's, is left alone. */
export function sweepStaleRuns(base: string, now: number = Date.now()): string[] {
  const swept: string[] = [];
  let names: string[] = [];
  try {
    names = readdirSync(base).filter((name) => name.startsWith(RUN_TMP_PREFIX));
  } catch {
    return swept;
  }
  for (const name of names) {
    const path = join(base, name);
    try {
      const info = lstatSync(path);
      if (!info.isDirectory() || now - info.mtimeMs <= STALE_AFTER_MS) continue;
      removeTree(path);
      swept.push(name);
    } catch {
      // another run removed it first, or it is not ours to remove: never fail a run over a sweep
    }
  }
  return swept;
}

/**
 * Make the run's folder, point TMPDIR (and TMP, TEMP) at it and sweep the stale folders of earlier killed runs. Call it once, in the run's main process, before any worker starts:
 * workers and child processes read the environment they are started with.
 */
export function startRunTmp(options: RunTmpOptions = {}): RunTmp {
  const { base = tmpdir(), env = process.env, now = Date.now() } = options;
  mkdirSync(base, { recursive: true });
  const swept = sweepStaleRuns(base, now);
  const dir = mkdtempSync(join(base, RUN_TMP_PREFIX));
  const before = TMP_VARS.map((name) => [name, env[name]] as const);
  for (const name of TMP_VARS) env[name] = dir;
  let done = false;
  return {
    dir,
    swept,
    cleanup: () => {
      if (done) return;
      done = true;
      for (const [name, value] of before) {
        if (value === undefined) delete env[name];
        else env[name] = value;
      }
      removeTree(dir);
    },
  };
}
