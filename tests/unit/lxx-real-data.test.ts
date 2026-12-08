// tests/support/lxx-real-data.ts: when the gate runs the Septuagint tests that read the real, git-ignored sources, and the one line it prints (story mw-cv2w9um).
import { afterAll, describe, expect, it } from 'vitest';
import { decideLxxRealData, type LxxProbe, lxxRawData, lxxRawFile, mappingDir, realProbe, WATCHED } from '../support/lxx-real-data';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { TVTMS_RAW } from '../../scripts/data/tvtms';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const SRC = '/laptop/lampas';
const CWD = '/work/tree';
const sourcesIn = (root: string): string[] => [`${root}/data/raw/lxx`, `${root}/data/lxx/morpheus/${mappingDir()}/gen.tsv`];

const probe = (over: { have?: string[]; links?: string[]; changed?: string[] | null; env?: Record<string, string>; cwd?: string } = {}): LxxProbe => {
  const have = new Set(over.have ?? []);
  const links = new Set(over.links ?? []);
  return { cwd: over.cwd ?? CWD, source: SRC, env: over.env ?? {}, exists: (p) => have.has(p), isLink: (p) => links.has(p), changed: () => (over.changed === undefined ? [] : over.changed) };
};

describe('the real-data Septuagint tests in the gate', () => {
  it('skips with one line, and does not refuse, where the sources are nowhere', () => {
    const r = decideLxxRealData(probe({ changed: ['scripts/lxx/align.ts'] }));
    expect(r.run).toBe(false);
    expect(r.line).toMatch(/SKIPPED/);
    expect(r.line).not.toContain('\n');
  });

  it('runs on the Laptop checkout\'s sources, with no symlink, when the work touches scripts/lxx/ or the choices', () => {
    for (const file of ['scripts/lxx/align.ts', 'data/lxx/choices/gen-01.tsv', 'data/lxx/align/gen-01.tsv']) {
      const r = decideLxxRealData(probe({ have: sourcesIn(SRC), changed: ['README.md', file] }));
      expect(r.run, file).toBe(true);
      expect(r.rawDir).toBe(`${SRC}/data/raw/lxx`);
      expect(r.morpheusDir).toBe(`${SRC}/data/lxx/morpheus`);
      expect(r.line).toMatch(/RUN/);
    }
  });

  it('skips borrowed sources, with one line, when the work touches none of what they check: a leftover link fails no gate', () => {
    const lent = decideLxxRealData(probe({ have: sourcesIn(SRC), changed: ['src/App.tsx'] }));
    expect(lent.run).toBe(false);
    expect(lent.line).toMatch(/SKIPPED.*borrowed/);
    const linked = decideLxxRealData(probe({ have: sourcesIn(CWD), links: [`${CWD}/data/raw`, `${CWD}/data/lxx/morpheus`], changed: ['src/App.tsx'] }));
    expect(linked.run).toBe(false);
    expect(linked.line).toMatch(/SKIPPED/);
    const linkedTouching = decideLxxRealData(probe({ have: sourcesIn(CWD), links: [`${CWD}/data/raw`], changed: ['scripts/lxx/ship.ts'] }));
    expect(linkedTouching.run).toBe(true);
    expect(linkedTouching.rawDir).toBe(`${CWD}/data/raw/lxx`);
  });

  it('always runs on a checkout\'s own real directories (the Laptop\'s main checkout), whatever the diff', () => {
    const r = decideLxxRealData(probe({ cwd: SRC, have: sourcesIn(SRC), changed: [] }));
    expect(r.run).toBe(true);
    expect(r.line).toMatch(/RUN/);
  });

  it('runs when git cannot say what changed, and obeys LAMPAS_LXX_REAL', () => {
    expect(decideLxxRealData(probe({ have: sourcesIn(SRC), changed: null })).run).toBe(true);
    expect(decideLxxRealData(probe({ have: sourcesIn(SRC), changed: [], env: { LAMPAS_LXX_REAL: 'run' } })).run).toBe(true);
    expect(decideLxxRealData(probe({ cwd: SRC, have: sourcesIn(SRC), env: { LAMPAS_LXX_REAL: 'skip' } })).run).toBe(false);
    expect(decideLxxRealData(probe({ env: { LAMPAS_LXX_REAL: 'run' } })).run).toBe(false);
  });

  it('watches the paths the real-data describe depends on, and the test reads its directories from the decision, not a bare existsSync', () => {
    expect(WATCHED).toEqual(expect.arrayContaining(['scripts/lxx/', 'data/lxx/choices/']));
    // a book's own real-data test file (mw-u2w5klk.349.99) is a change worth a run, whatever its code
    for (const f of ['tests/unit/lxx-align-choose.test.ts', 'tests/unit/lxx-align-choose-gen.test.ts', 'tests/unit/lxx-align-choose-xyz.test.ts', 'docs/lxx-align/gen-notes.txt']) {
      expect(WATCHED.some((w) => f === w || f.startsWith(w)), f).toBe(true);
    }
    const test = readFileSync('tests/unit/lxx-align-choose.test.ts', 'utf8');
    expect(test).toContain('lxxRealData()');
    expect(test).not.toMatch(/existsSync\('data\/raw\/lxx'\)/);
  });

  // Story mw-u2w5klk.349.144: Psalms and Isaiah looked for data/raw/lxx in the cwd only, so a worktree gate printed RUN and skipped both files
  it('lets no test look for the raw sources in the cwd alone: each asks for the ones the decision found, lent ones too', () => {
    const tests = readdirSync('tests/unit').filter((name) => /\.test\.tsx?$/.test(name));
    const cwdOnly = tests.filter((name) => /(process\.cwd\(\),\s*|existsSync\()'data\/raw\/lxx/.test(readFileSync(`tests/unit/${name}`, 'utf8')));
    expect(cwdOnly).toEqual([]);
  });
});

describe('the tests that need the pinned raw sources alone, Psalms and Isaiah with --no-morpheus (mw-u2w5klk.349.144)', () => {
  const asked = (over: Parameters<typeof probe>[0]): { run: boolean; rawDir: string } => lxxRawData(decideLxxRealData(probe(over)), probe(over));

  it('run on the sources lent to a worktree with no data/raw when the decision says run, and are given that directory', () => {
    expect(asked({ have: sourcesIn(SRC), env: { LAMPAS_LXX_REAL: 'run' } })).toEqual({ run: true, rawDir: `${SRC}/data/raw/lxx` });
    expect(asked({ have: sourcesIn(SRC), changed: ['scripts/lxx/ship.ts'] })).toEqual({ run: true, rawDir: `${SRC}/data/raw/lxx` });
  });

  it('skip with the decision: borrowed sources the work does not touch, LAMPAS_LXX_REAL=skip, or no sources anywhere', () => {
    expect(asked({ have: sourcesIn(SRC), changed: ['src/App.tsx'] }).run).toBe(false);
    expect(asked({ have: sourcesIn(SRC), env: { LAMPAS_LXX_REAL: 'skip' } }).run).toBe(false);
    expect(asked({ changed: ['scripts/lxx/ship.ts'] }).run).toBe(false);
  });

  it('still run on a checkout that holds the raw sources and no Morpheus cache, which the decision counts as no sources, unless told to skip', () => {
    const rawOnly = [`${CWD}/data/raw/lxx`];
    expect(asked({ have: rawOnly })).toEqual({ run: true, rawDir: `${CWD}/data/raw/lxx` });
    expect(asked({ have: rawOnly, env: { LAMPAS_LXX_REAL: 'skip' } }).run).toBe(false);
  });
});

// mw-fnvjof.17.403: batch 914 on cloud1 had a data/raw/lxx that existed without lxx/eng-lxx2012 or lxx/tvtms.txt, so lxxRawData said run and the tests that read those files failed with ENOENT instead of skipping
describe('a raw directory that exists but lacks a file a test reads (mw-fnvjof.17.403)', () => {
  const EXISTS = 'lxx/eng-lxx2012';
  const made: string[] = [];
  const checkout = (files: string[]): string => {
    const dir = mkdtempSync(join(tmpdir(), 'lampas-lxx-raw-partial-'));
    made.push(dir);
    mkdirSync(join(dir, 'data/raw/lxx'), { recursive: true });
    for (const f of files) {
      mkdirSync(dirname(join(dir, 'data/raw/lxx', f)), { recursive: true });
      writeFileSync(join(dir, 'data/raw/lxx', f), 'x');
    }
    return dir;
  };
  // the real probe, but with no Laptop checkout to lend its sources, so the temp dir's own data/raw/lxx is the only one
  const own = (dir: string, env: Record<string, string> = {}): LxxProbe => ({ ...realProbe(dir, env), source: join(dir, 'no-laptop') });
  const ask = (dir: string, rel: string): string | undefined => {
    const p = own(dir);
    return lxxRawFile(rel, lxxRawData(decideLxxRealData(p), p), p);
  };
  afterAll(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

  it('still says run for the directory, which is why the tests failed', () => {
    const dir = checkout([]);
    const p = own(dir);
    expect(lxxRawData(decideLxxRealData(p), p)).toEqual({ run: true, rawDir: join(dir, 'data/raw/lxx') });
  });

  it('reports the Brenton directory and the verse table absent, so the tests that read them skip', () => {
    const dir = checkout([]);
    expect(ask(dir, EXISTS)).toBeUndefined();
    expect(ask(dir, TVTMS_RAW)).toBeUndefined();
  });

  it('gives the path of each file that is there, and only of it', () => {
    const dir = checkout([`${EXISTS}/00-GENgen.usfm`, TVTMS_RAW]);
    expect(ask(dir, EXISTS)).toBe(join(dir, 'data/raw/lxx', EXISTS));
    expect(ask(dir, TVTMS_RAW)).toBe(join(dir, 'data/raw/lxx', TVTMS_RAW));
    expect(existsSync(join(dir, 'data/raw/lxx/lxx/other'))).toBe(false);
    expect(ask(dir, 'lxx/other')).toBeUndefined();
  });

  it('gives nothing when the run is skipped, whatever is on the disk', () => {
    const dir = checkout([TVTMS_RAW]);
    const p = own(dir, { LAMPAS_LXX_REAL: 'skip' });
    expect(lxxRawFile(TVTMS_RAW, lxxRawData(decideLxxRealData(p), p), p)).toBeUndefined();
  });
});
