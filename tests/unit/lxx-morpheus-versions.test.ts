// The Morpheus cache is kept per mapping (story mw-u2w5klk.495): data/lxx/morpheus/m<MAPPING_VERSION>/<book>.tsv. A story that raises MAPPING_VERSION and rebuilds the cache writes
// into its own directory, so the files every other checkout of the host reads (under its own MAPPING_VERSION) are never rewritten under it. Morpheus is a fake engine; never Docker.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  MAPPING_VERSION,
  cacheText,
  checkoutMappings,
  ensureCache,
  migrateFlatCaches,
  morpheusCacheFile,
  noMorpheusWarning,
  pruneCaches,
  readCacheMapping,
  readMorpheusCache,
  refuseOlderMapping,
  type MorpheusEngine,
} from '../../scripts/lxx/morpheus';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const dirs: string[] = [];
const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'lxx-mversions-'));
  dirs.push(d);
  return d;
};
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

const N = MAPPING_VERSION;
const NEXT = N + 1;
// a one-form Morpheus: whatever it is asked, it answers as ἐξαίρω's perfect (the reading itself is not what these tests are about)
const ANSWER = 'V e)ca/irw  perf ind mp 3rd sg\tattic\t\tperf_mp';
const engine = (calls: string[][] = []): MorpheusEngine => ({ unavailable: () => undefined, crunch: (forms) => (calls.push([...forms]), forms.map((f) => `${f}\n<NL>${ANSWER}</NL>\n`).join('')) });

/** every file under `dir`, relative, with its bytes */
const snapshot = (dir: string): Map<string, string> => {
  const out = new Map<string, string>();
  const walk = (rel: string): void => {
    for (const e of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const path = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(path);
      else out.set(path, readFileSync(join(dir, path), 'utf8'));
    }
  };
  walk('');
  return out;
};

describe('the Morpheus cache by mapping', () => {
  it('keeps a book’s cache in the directory of its mapping, the one place every reader and writer asks', () => {
    expect(morpheusCacheFile('data/lxx/morpheus', 'Gen')).toBe(`data/lxx/morpheus/m${N}/gen.tsv`);
    expect(morpheusCacheFile('data/lxx/morpheus', 'gen', 3)).toBe('data/lxx/morpheus/m3/gen.tsv');
  });

  it('builds the cache at the next mapping beside the current one and leaves every file of the current one byte-equal, and a reader at the current mapping still reads its own', () => {
    const dir = tmp();
    ensureCache(engine(), dir, 'gen', ['ἐξῆρται', 'λόγος'], () => {}, { said: false });
    ensureCache(engine(), dir, 'exo', ['ἐξῆρται'], () => {}, { said: false });
    const before = snapshot(dir);
    expect([...before.keys()].sort()).toEqual([`m${N}/exo.tsv`, `m${N}/gen.tsv`]);
    expect(before.get(`m${N}/gen.tsv`)).toContain(`# mapping ${N}`);

    const calls: string[][] = [];
    ensureCache(engine(calls), dir, 'gen', ['ἐξῆρται', 'λόγος', 'ἄλλο'], () => {}, { said: false }, NEXT);
    // the next mapping asked every form again, whole, for itself
    expect(calls).toEqual([expect.arrayContaining([expect.any(String)])]);
    expect(calls[0]).toHaveLength(3);

    const after = snapshot(dir);
    for (const [file, text] of before) expect(after.get(file), file).toBe(text);
    expect(after.get(`m${NEXT}/gen.tsv`)).toContain(`# mapping ${NEXT}`);
    expect([...after.keys()].sort()).toEqual([`m${N}/exo.tsv`, `m${N}/gen.tsv`, `m${NEXT}/gen.tsv`].sort()); // both sorted as strings: m10 comes before m9

    // the reader at N reads N's rows (two forms), the one at N+1 its own (three)
    expect(readMorpheusCache(dir, 'gen')!.size).toBe(2);
    expect(readMorpheusCache(dir, 'gen', NEXT)!.size).toBe(3);
    expect(readCacheMapping(dir, 'gen')).toBe(N);
    expect(readCacheMapping(dir, 'gen', NEXT)).toBe(NEXT);
  });

  it('writes the mapping it was asked for into the file, not the one of the code', () => {
    const cache = new Map([['λόγος', { analyses: [], unmapped: 1 }]]);
    expect(cacheText(cache, NEXT)).toContain(`# mapping ${NEXT}`);
    expect(cacheText(cache)).toContain(`# mapping ${N}`);
  });

  it('never reads the next mapping’s rows for a reader at this one: with only an N+1 cache present the reader has none, says so and names the build, and a doc recorded at N+1 is refused', () => {
    const dir = tmp();
    ensureCache(engine(), dir, 'gen', ['ἐξῆρται'], () => {}, { said: false }, NEXT);
    expect(existsSync(join(dir, `m${NEXT}`, 'gen.tsv'))).toBe(true);
    expect(readMorpheusCache(dir, 'gen')).toBeUndefined();
    expect(readCacheMapping(dir, 'gen')).toBeUndefined();
    const warning = noMorpheusWarning(dir, 'gen')!;
    expect(warning).toContain(`m${N}`);
    expect(warning).not.toContain(`m${NEXT}`);
    expect(warning).toContain('npm run lxx:derive');
    // the doc written by the N+1 checkout is refused to a host whose cache is N's, exactly as before
    expect(() => refuseOlderMapping('docs/lxx-report.md', `Morpheus mapping: ${NEXT}.`, N, false)).toThrow(/mapping/);
    // and the reader at N+1 reads its own
    expect(readMorpheusCache(dir, 'gen', NEXT)!.size).toBe(1);
  });

  it('a file of the mapping’s directory made with no marker is asked again whole, as before', () => {
    const dir = tmp();
    mkdirSync(join(dir, `m${N}`));
    writeFileSync(morpheusCacheFile(dir, 'gen'), 'form\tanalyses\nἐξῆρται\tunmapped\n');
    const calls: string[][] = [];
    ensureCache(engine(calls), dir, 'gen', ['ἐξῆρται'], () => {}, { said: false });
    expect(calls).toHaveLength(1);
    expect(readFileSync(morpheusCacheFile(dir, 'gen'), 'utf8')).toContain(`# mapping ${N}`);
  });

  it('moves a flat file of the old layout into the directory of the mapping its own marker names, and leaves one already there', () => {
    const dir = tmp();
    writeFileSync(join(dir, 'gen.tsv'), cacheText(new Map(), N));
    writeFileSync(join(dir, 'deu.tsv'), cacheText(new Map(), N - 1));
    writeFileSync(join(dir, 'lev.tsv'), 'form\tanalyses\n');
    writeFileSync(join(dir, 'exo.tsv'), cacheText(new Map(), N));
    mkdirSync(join(dir, `m${N}`));
    writeFileSync(join(dir, `m${N}`, 'exo.tsv'), 'already there');
    const moved = migrateFlatCaches(dir);
    expect([...moved].sort()).toEqual([`deu.tsv -> m${N - 1}/deu.tsv`, `gen.tsv -> m${N}/gen.tsv`, 'lev.tsv -> m1/lev.tsv']);
    expect(existsSync(join(dir, 'gen.tsv'))).toBe(false);
    expect(readFileSync(join(dir, `m${N}`, 'gen.tsv'), 'utf8')).toContain(`# mapping ${N}`);
    expect(existsSync(join(dir, `m${N - 1}`, 'deu.tsv'))).toBe(true);
    expect(existsSync(join(dir, 'm1', 'lev.tsv'))).toBe(true);
    expect(readFileSync(join(dir, `m${N}`, 'exo.tsv'), 'utf8')).toBe('already there');
    expect(migrateFlatCaches(dir)).toEqual([]);
  });

  it('prunes only a directory no checkout’s MAPPING_VERSION names', () => {
    const dir = tmp();
    for (const m of [3, 4, 5]) {
      mkdirSync(join(dir, `m${m}`));
      writeFileSync(join(dir, `m${m}`, 'gen.tsv'), 'x');
    }
    mkdirSync(join(dir, 'notes'));
    expect(pruneCaches(dir, [4, 5])).toEqual(['m3']);
    expect(existsSync(join(dir, 'm3'))).toBe(false);
    expect(existsSync(join(dir, 'm4', 'gen.tsv'))).toBe(true);
    expect(existsSync(join(dir, 'notes'))).toBe(true);
    expect(pruneCaches(dir, [])).toEqual(['m4', 'm5']);
  });

  it('reads the MAPPING_VERSION of every checkout named by git worktree list, and this one', () => {
    const a = tmp();
    const b = tmp();
    for (const [d, v] of [[a, 6], [b, 7]] as const) {
      mkdirSync(join(d, 'scripts', 'lxx'), { recursive: true });
      writeFileSync(join(d, 'scripts', 'lxx', 'morpheus.ts'), `export const MAPPING_VERSION = ${v};\n`);
    }
    const porcelain = `worktree ${a}\nHEAD abc\nbranch refs/heads/main\n\nworktree ${b}\nHEAD def\nbranch refs/heads/x\n\nworktree /nowhere/at/all\nHEAD 000\n`;
    expect(checkoutMappings(porcelain).sort()).toEqual([6, 7]);
  });
});
