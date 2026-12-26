// tests/support/lxx-real-data.ts: when the gate runs the Septuagint tests that read the real, git-ignored sources, and the one line it prints (story mw-cv2w9um).
import { describe, expect, it } from 'vitest';
import { LXX2012_RAW } from '../../scripts/data/lxx2012';
import { TVTMS_RAW } from '../../scripts/data/tvtms';
import { changedAgainstMain, chosenBooks, decideLxxRealData, type LxxProbe, lxxRawData, mappingDir, RAW_MARKERS, snapshotMorpheus, WATCHED } from '../support/lxx-real-data';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SRC = '/laptop/lampas';
const CWD = '/work/tree';
const rawIn = (root: string): string[] => [`${root}/data/raw/lxx`, ...RAW_MARKERS.map((m) => `${root}/data/raw/lxx/${m}`)];
const sourcesIn = (root: string): string[] => [...rawIn(root), `${root}/data/lxx/morpheus/${mappingDir()}/gen.tsv`];

const probe = (over: { have?: string[]; links?: string[]; changed?: string[] | null; env?: Record<string, string>; cwd?: string; books?: string[] } = {}): LxxProbe => {
  const have = new Set(over.have ?? []);
  const links = new Set(over.links ?? []);
  return { cwd: over.cwd ?? CWD, source: SRC, env: over.env ?? {}, exists: (p) => have.has(p), isLink: (p) => links.has(p), changed: () => (over.changed === undefined ? [] : over.changed), books: () => over.books ?? ['gen'] };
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
    const rawOnly = rawIn(CWD);
    expect(asked({ have: rawOnly })).toEqual({ run: true, rawDir: `${CWD}/data/raw/lxx` });
    expect(asked({ have: rawOnly, env: { LAMPAS_LXX_REAL: 'skip' } }).run).toBe(false);
  });
});

// Story mw-u2w5klk.816: `npm run lxx:pending -- --no-morpheus` fetches Swete and TAGNT into data/raw/lxx and nothing else, and the decision took the directory for the whole sources: the tests that read TVTMS then failed
describe('a data/raw/lxx that holds only some of the sources (mw-u2w5klk.816)', () => {
  const asked = (over: Parameters<typeof probe>[0]): { run: boolean; rawDir: string } => lxxRawData(decideLxxRealData(probe(over)), probe(over));
  const partial = [`${CWD}/data/raw/lxx`, `${CWD}/data/raw/lxx/eliranwong/LXX-Swete-1930`, `${CWD}/data/raw/lxx/STEPBible/STEPBible-Data`];

  it('is not the sources for the raw-only tests: TVTMS and Brenton are missing, so they skip and fail nothing', () => {
    expect(asked({ have: partial })).toEqual({ run: false, rawDir: '' });
    expect(asked({ have: [...partial, `${CWD}/data/raw/lxx/lxx/tvtms.txt`] }).run).toBe(false);
  });

  it('is not the sources for the decision either, even with a Morpheus cache beside it', () => {
    const r = decideLxxRealData(probe({ have: [...partial, `${CWD}/data/lxx/morpheus/${mappingDir()}/gen.tsv`], changed: ['scripts/lxx/ship.ts'] }));
    expect(r.run).toBe(false);
    expect(r.line).toMatch(/SKIPPED/);
  });

  it('is whole once TVTMS and Brenton are there', () => {
    expect(asked({ have: rawIn(CWD) })).toEqual({ run: true, rawDir: `${CWD}/data/raw/lxx` });
  });
});

// Story mw-u2w5klk.349.436: on a fresh host the scripts fetch Brenton's English to <raw>/lxx/eng-lxx2012 (ensureLxx2012), and the decision wanted it at <raw>/eng-lxx2012, so the tests stayed skipped
describe('a data/raw/lxx fetched by the scripts alone (mw-u2w5klk.349.436)', () => {
  const raw = (root: string): string => join(root, 'data/raw/lxx');
  // the directory, and what ensureTvtms and ensureLxx2012 leave under it
  const fetched = (root: string): string[] => [raw(root), join(raw(root), TVTMS_RAW), join(raw(root), LXX2012_RAW), join(raw(root), LXX2012_RAW, '02-GENeng-lxx2012.usfm')];
  const asked = (over: Parameters<typeof probe>[0]): { run: boolean; rawDir: string } => lxxRawData(decideLxxRealData(probe(over)), probe(over));

  it('is the sources for the decision, with its Morpheus cache', () => {
    const r = decideLxxRealData(probe({ cwd: SRC, have: [...fetched(SRC), `${SRC}/data/lxx/morpheus/${mappingDir()}/gen.tsv`] }));
    expect(r.line).toMatch(/RUN/);
    expect(r.rawDir).toBe(raw(SRC));
  });

  it('is the sources for the raw-only tests, without a Morpheus cache', () => {
    expect(asked({ have: fetched(CWD) })).toEqual({ run: true, rawDir: raw(CWD) });
  });

  it('still counts Brenton at <raw>/eng-lxx2012, where the Laptop checkout also has it', () => {
    expect(asked({ have: [raw(CWD), join(raw(CWD), TVTMS_RAW), join(raw(CWD), 'eng-lxx2012')] }).run).toBe(true);
  });
});

// Story mw-u2w5klk.501: the real-data tests failed in the gate with 'ENOENT .../gen/24.json' (a chapter the ship left out) when run beside others and passed alone. The ship leaves a chapter out when
// a book has no Morpheus cache (it is derived without one, and its chapters are pending), and the cache is read from the Laptop's checkout, which other checkouts rebuild and prune while a gate reads it.
describe('the Morpheus cache the real-data tests read (mw-u2w5klk.501)', () => {
  it('is not sources until every book that has a choices file has its cache file: a half-built cache skips, naming the books, and fails nothing', () => {
    const have = sourcesIn(SRC);
    const whole = decideLxxRealData(probe({ have, books: ['gen'], changed: ['scripts/lxx/ship.ts'] }));
    expect(whole.run).toBe(true);
    const half = decideLxxRealData(probe({ have, books: ['gen', 'exo', 'lev'], changed: ['scripts/lxx/ship.ts'] }));
    expect(half.run).toBe(false);
    expect(half.line).toMatch(/SKIPPED/);
    expect(half.line).toContain('exo, lev');
    expect(half.line).not.toContain('gen,');
    expect(half.line).not.toContain('\n');
    // forced to run changes nothing: a run with books missing is the failure this refuses
    expect(decideLxxRealData(probe({ have, books: ['gen', 'exo'], env: { LAMPAS_LXX_REAL: 'run' } })).run).toBe(false);
  });

  it('counts a checkout\'s own complete cache over the lent one, and a lent complete one over an incomplete cwd cache', () => {
    const cache = (root: string, books: string[]): string[] => [...rawIn(root), ...books.map((b) => `${root}/data/lxx/morpheus/${mappingDir()}/${b}.tsv`)];
    const lent = decideLxxRealData(probe({ have: [...cache(CWD, ['gen']), ...cache(SRC, ['gen', 'exo'])], books: ['gen', 'exo'], changed: ['scripts/lxx/ship.ts'] }));
    expect(lent.run).toBe(true);
    expect(lent.morpheusDir).toBe(`${SRC}/data/lxx/morpheus`);
  });

  it('reads the books that have a choices file from the checkout\'s data/lxx/choices', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lampas-real-data-books-'));
    try {
      mkdirSync(join(dir, 'data/lxx/choices'), { recursive: true });
      for (const f of ['gen-01.tsv', 'gen-02.tsv', 'exo-01.tsv', '1sa-03.tsv', 'README.md']) writeFileSync(join(dir, 'data/lxx/choices', f), '');
      expect(chosenBooks(dir)).toEqual(['1sa', 'exo', 'gen']);
      expect(chosenBooks(join(dir, 'nowhere'))).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('is read from a copy made when the run starts: a cache rebuilt or pruned beside the run changes nothing it reads', () => {
    const lent = mkdtempSync(join(tmpdir(), 'lampas-real-data-lent-'));
    const scratch = mkdtempSync(join(tmpdir(), 'lampas-real-data-scratch-'));
    try {
      const cacheDir = join(lent, 'morpheus', mappingDir());
      mkdirSync(cacheDir, { recursive: true });
      writeFileSync(join(cacheDir, 'gen.tsv'), 'form\tanalyses\n');
      const real = { run: true, rawDir: '/raw/lxx', morpheusDir: join(lent, 'morpheus'), line: 'lxx real-data tests: RUN on the sources of /laptop' };
      const snap = snapshotMorpheus(real, scratch);
      expect(snap.real.rawDir).toBe('/raw/lxx');
      expect(snap.real.morpheusDir).not.toBe(real.morpheusDir);
      expect(snap.real.morpheusDir.endsWith('/morpheus')).toBe(true);
      expect(snap.real.line).toMatch(/^lxx real-data tests: RUN on the sources of \/laptop/);
      expect(snap.real.line).not.toContain('\n');
      rmSync(join(lent, 'morpheus'), { recursive: true, force: true });
      expect(readFileSync(join(snap.real.morpheusDir, mappingDir(), 'gen.tsv'), 'utf8')).toBe('form\tanalyses\n');
      snap.cleanup();
      expect(existsSync(snap.real.morpheusDir)).toBe(false);
      expect(readdirSync(scratch)).toEqual([]);
    } finally {
      rmSync(lent, { recursive: true, force: true });
      rmSync(scratch, { recursive: true, force: true });
    }
  });

  it('copies nothing when the tests are not run, and keeps the original directory when the copy cannot be made', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'lampas-real-data-scratch-'));
    try {
      const skipped = { run: false, rawDir: '', morpheusDir: '', line: 'SKIPPED' };
      expect(snapshotMorpheus(skipped, scratch).real).toEqual(skipped);
      const missing = { run: true, rawDir: '/raw', morpheusDir: join(scratch, 'no-such-cache'), line: 'RUN' };
      expect(snapshotMorpheus(missing, scratch).real).toEqual(missing);
      expect(readdirSync(scratch)).toEqual([]);
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  });
});

// Story mw-fnvjof.17.529: the daily whole pass runs in a scratch checkout of main, so the sources are borrowed and nothing differs from main; that read as 'the work touches none of WATCHED', and the pass said
// 'all pass' over every skipped real-data test
describe('a run of main itself on borrowed sources (mw-fnvjof.17.529)', () => {
  const lent = { have: sourcesIn(SRC) };
  const linked = { have: sourcesIn(CWD), links: [`${CWD}/data/raw`, `${CWD}/data/lxx/morpheus`] };

  it('runs, lent or through links, when nothing differs from main, and says so', () => {
    for (const [name, sources] of Object.entries({ lent, linked })) {
      const r = decideLxxRealData(probe({ ...sources, changed: [] }));
      expect(r.run, name).toBe(true);
      expect(r.line, name).toContain('nothing differs from main, so this is a run of main itself');
      expect(r.line, name).not.toContain('\n');
    }
  });

  it('still skips, with the line it had, when the work differs from main in nothing watched', () => {
    for (const [name, sources] of Object.entries({ lent, linked })) {
      const r = decideLxxRealData(probe({ ...sources, changed: ['src/App.tsx'] }));
      expect(r.run, name).toBe(false);
      expect(r.line, name).toContain(`SKIPPED, the sources are borrowed from ${name === 'lent' ? SRC : 'this checkout'} and the work touches none of`);
    }
  });

  it('still skips a run of main with no sources anywhere, or with LAMPAS_LXX_REAL=skip', () => {
    const nowhere = decideLxxRealData(probe({ changed: [] }));
    expect(nowhere.run).toBe(false);
    expect(nowhere.line).toMatch(/SKIPPED/);
    const told = decideLxxRealData(probe({ ...lent, changed: [], env: { LAMPAS_LXX_REAL: 'skip' } }));
    expect(told.run).toBe(false);
    expect(told.line).toContain('LAMPAS_LXX_REAL=skip');
  });

  it('is told by changedAgainstMain: nothing at main or an older commit of it, something once a file is untracked or committed on a branch', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lampas-real-data-main-'));
    const git = (...args: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, encoding: 'utf8' }).trim();
    const commit = (file: string): void => {
      writeFileSync(join(dir, file), file);
      git('add', file);
      git('commit', '-q', '-m', file);
    };
    try {
      git('init', '-q', '-b', 'main');
      commit('one');
      const older = git('rev-parse', 'HEAD');
      commit('two');
      expect(changedAgainstMain(dir), 'at main').toEqual([]);
      git('checkout', '-q', '--detach', older);
      expect(changedAgainstMain(dir), 'at an older commit of main').toEqual([]);
      git('checkout', '-q', 'main');
      writeFileSync(join(dir, 'loose'), '');
      expect(changedAgainstMain(dir), 'an untracked file').toEqual(['loose']);
      rmSync(join(dir, 'loose'));
      git('checkout', '-q', '-b', 'work');
      commit('three');
      expect(changedAgainstMain(dir), 'a commit on a branch').toEqual(['three']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
