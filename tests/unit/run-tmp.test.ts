// tests/unit/run-tmp.test.ts — a run keeps its temporary files in one folder of its own and removes it, and removes an earlier killed run's only when it is over a day old (mw-fnvjof.17.494).
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import config from '../../playwright.config';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';
import { RUN_TMP_PREFIX, STALE_AFTER_MS, startRunTmp, sweepStaleRuns } from '../support/run-tmp';

const DAY = STALE_AFTER_MS;

describe('this vitest run', () => {
  it("has its worker's temporary directory inside the run's own folder, not the system's", () => {
    // tests/global-setup.ts points TMPDIR at the run's folder before any worker starts: every mkdtemp(join(tmpdir(), ...)) of every test lands there and goes with it.
    expect(basename(tmpdir())).toMatch(new RegExp(`^${RUN_TMP_PREFIX}`));
    expect(process.env.TMPDIR).toBe(tmpdir());
    expect(existsSync(tmpdir())).toBe(true);
  });

  it('makes a folder with mkdtemp that is inside the run folder', () => {
    const made = mkdtempSync(join(tmpdir(), 'sermons-'));
    try {
      expect(basename(dirname(made))).toMatch(new RegExp(`^${RUN_TMP_PREFIX}`));
    } finally {
      rmSync(made, { recursive: true, force: true });
    }
  });
});

describe('the configs', () => {
  it("name tests/global-setup.ts as vitest's globalSetup and tests/playwright-global-setup.ts as Playwright's", () => {
    // read as text: vitest.config.ts imports vite, which will not load in jsdom
    expect(readFileSync('vitest.config.ts', 'utf8')).toContain("globalSetup: ['./tests/global-setup.ts']");
    expect(config.globalSetup).toMatch(/tests[\\/]playwright-global-setup\.ts$/);
  });
});

describe('startRunTmp', () => {
  let base = '';
  let env: NodeJS.ProcessEnv;
  beforeEach(() => {
    base = mkdtempSync(join(tmpdir(), 'run-tmp-test-'));
    env = { TMPDIR: '/somewhere/else' };
  });
  afterEach(() => {
    rmSync(base, { recursive: true, force: true });
  }, HOOK_TIMEOUT_MS);

  const age = (path: string, ms: number, now: number): void => utimesSync(path, new Date(now - ms), new Date(now - ms));

  it('makes one folder named with the prefix, points TMPDIR, TMP and TEMP at it, and puts them back when it cleans up', () => {
    const run = startRunTmp({ base, env });
    expect(dirname(run.dir)).toBe(base);
    expect(basename(run.dir).startsWith(RUN_TMP_PREFIX)).toBe(true);
    expect([env.TMPDIR, env.TMP, env.TEMP]).toEqual([run.dir, run.dir, run.dir]);
    run.cleanup();
    expect(existsSync(run.dir)).toBe(false);
    expect(env.TMPDIR).toBe('/somewhere/else');
    expect('TMP' in env).toBe(false);
    expect('TEMP' in env).toBe(false);
    run.cleanup(); // twice is fine
  });

  it('removes what a test left inside, read-only trees too, and nothing outside', () => {
    const outside = join(base, 'not-the-runs');
    mkdirSync(outside);
    const run = startRunTmp({ base, env });
    const locked = join(run.dir, 'lampas-lxx-shared-ship-x', 'AMOS');
    mkdirSync(locked, { recursive: true });
    writeFileSync(join(locked, '1.json'), '{}');
    chmodSync(join(locked, '1.json'), 0o444);
    chmodSync(locked, 0o555);
    run.cleanup();
    expect(existsSync(run.dir)).toBe(false);
    expect(existsSync(outside)).toBe(true);
  });

  it("removes a folder of an earlier killed run that is over a day old and leaves a younger one alone, so two runs side by side never remove each other's", () => {
    const now = Date.now();
    const old = join(base, `${RUN_TMP_PREFIX}old`);
    const justOver = join(base, `${RUN_TMP_PREFIX}just-over`);
    const justUnder = join(base, `${RUN_TMP_PREFIX}just-under`);
    const young = join(base, `${RUN_TMP_PREFIX}young`);
    for (const dir of [old, justOver, justUnder, young]) {
      mkdirSync(join(dir, 'inner'), { recursive: true });
      writeFileSync(join(dir, 'inner', 'file'), 'x');
    }
    age(old, 5 * DAY, now);
    age(justOver, DAY + 60_000, now);
    age(justUnder, DAY - 60_000, now);
    age(young, 1000, now);
    const run = startRunTmp({ base, env, now });
    expect(run.swept.sort()).toEqual([basename(justOver), basename(old)].sort());
    expect(existsSync(old)).toBe(false);
    expect(existsSync(justOver)).toBe(false);
    expect(existsSync(justUnder)).toBe(true);
    expect(existsSync(young)).toBe(true);
    // two runs beside each other: the second's start leaves the first's folder alone
    const second = startRunTmp({ base, env: {}, now });
    expect(existsSync(run.dir)).toBe(true);
    expect(second.swept).toEqual([]);
    second.cleanup();
    expect(existsSync(run.dir)).toBe(true);
    run.cleanup();
  });

  it('leaves alone a name that is not a run folder, however old, and a plain file with the prefix', () => {
    const now = Date.now();
    const other = join(base, 'sermons-abc');
    const file = join(base, `${RUN_TMP_PREFIX}file`);
    mkdirSync(other);
    writeFileSync(file, 'x');
    age(other, 9 * DAY, now);
    age(file, 9 * DAY, now);
    expect(sweepStaleRuns(base, now)).toEqual([]);
    expect(readdirSync(base).sort()).toEqual([basename(file), basename(other)].sort());
  });

  it('does not fail when the base cannot be read', () => {
    expect(sweepStaleRuns(join(base, 'missing'))).toEqual([]);
  });
});
