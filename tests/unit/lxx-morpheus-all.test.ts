// npm run lxx:morpheus-check -- --all (scripts/lxx/morpheus-check.ts buildAll; story mw-u2w5klk.381): one command builds the Morpheus cache for every book that lacks one, resumably,
// and reports a cache for each. Morpheus is the sample file's fake engine (as tests/unit/lxx-morpheus.test.ts); never Docker, never the network.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { DeriveInput } from '../../scripts/lxx/derive';
import { MAPPING_VERSION, morpheusCacheFile, toBeta, type MorpheusEngine } from '../../scripts/lxx/morpheus';
import { allLines, buildAll, namedBooks, noCandidateTally } from '../../scripts/lxx/morpheus-check';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const FIXTURES = 'tests/fixtures/lxx';
const tagnt = [readFileSync(join(FIXTURES, 'tagnt-slice.tsv'), 'utf8')];
const tbesg = readFileSync(join(FIXTURES, 'tbesg-slice.txt'), 'utf8');
const input = (() => {
  const [gv, gw] = readFileSync(join(FIXTURES, 'swete-gen-1.csv'), 'utf8').split('\n\n');
  const [pv, pw] = readFileSync(join(FIXTURES, 'swete-psa-22.csv'), 'utf8').split('\n\n');
  // the two fixtures' versification rows and word rows side by side, the way the real file holds every book
  const [vHead, ...vRows] = gv.split('\n');
  const [wHead, ...wRows] = gw.split('\n');
  return { versification: [vHead, ...vRows, ...pv.split('\n').slice(1)].join('\n'), words: [wHead, ...wRows, ...pw.split('\n').slice(1)].join('\n'), tagnt, tbesg } satisfies DeriveInput;
})();

// Genesis and a book outside the Old Testament's 39 (Wisdom: the Psalm 22 fixture under another book's name), as Swete's file holds the Apocrypha beside the 39
const withWisdom = ((): DeriveInput => {
  const [gv, gw] = readFileSync(join(FIXTURES, 'swete-gen-1.csv'), 'utf8').split('\n\n');
  const [pv, pw] = readFileSync(join(FIXTURES, 'swete-psa-22.csv'), 'utf8').split('\n\n');
  return {
    ...input,
    versification: [gv, ...pv.split('\n').slice(1).map((l) => l.replace('Psa.', 'Wis.'))].join('\n'),
    words: [gw, ...pw.split('\n').slice(1)].join('\n'),
  };
})();

const SAMPLE = new Map(
  readFileSync(join(FIXTURES, 'morpheus-sample.tsv'), 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map((l): [string, string] => {
      const [form, segments = ''] = l.split('\t');
      return [toBeta(form.normalize('NFC'))!, segments.replaceAll('⇥', '\t')];
    }),
);
const engine = (calls: string[][] = [], why?: string): MorpheusEngine => ({
  unavailable: () => why,
  crunch(forms) {
    calls.push([...forms]);
    return forms.map((f) => (SAMPLE.get(f) ? `${f}\n${SAMPLE.get(f)}\n` : '')).join('');
  },
});

const dirs: string[] = [];
const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'lxx-all-'));
  dirs.push(d);
  return d;
};
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

describe('lxx:morpheus-check --all', () => {
  it('with no books named, builds the cache of every book of the file that has words, one outside the 39 too (mw-u2w5klk.824)', () => {
    const out = tmp();
    const rows = buildAll(withWisdom, out, engine(), () => {});
    expect(rows.map((r) => r.book)).toEqual(['gen', 'wis']);
    expect(existsSync(morpheusCacheFile(join(out, 'morpheus'), 'wis'))).toBe(true);
  });

  it('with books named after --all, builds only those; a code the file lacks is an error naming it and nothing is built', () => {
    const out = tmp();
    const rows = buildAll(withWisdom, out, engine(), () => {}, namedBooks(withWisdom, ['wis']));
    expect(rows.map((r) => r.book)).toEqual(['wis']);
    expect(existsSync(morpheusCacheFile(join(out, 'morpheus'), 'gen'))).toBe(false);
    const second = tmp();
    expect(() => namedBooks(withWisdom, ['wis', 'sir'])).toThrow(/sir/);
    expect(() => buildAll(withWisdom, second, engine(), () => {}, namedBooks(withWisdom, ['gen', 'zzz']))).toThrow(/zzz/);
    expect(existsSync(morpheusCacheFile(join(second, 'morpheus'), 'gen'))).toBe(false);
    expect(() => buildAll(withWisdom, second, engine(), () => {}, ['gen', 'zzz'])).toThrow(/zzz/);
    expect(existsSync(morpheusCacheFile(join(second, 'morpheus'), 'gen'))).toBe(false);
  });

  it('builds the cache of every book that has none, with the wall time of each, and says so', () => {
    const out = tmp();
    let t = 0;
    const rows = buildAll(input, out, engine(), () => {}, ['gen', 'psa'], () => (t += 1500));
    expect(rows.map((r) => r.book)).toEqual(['gen', 'psa']);
    for (const r of rows) {
      expect(existsSync(morpheusCacheFile(join(out, 'morpheus'), r.book)), r.book).toBe(true);
      expect(r.status).toBe('built');
      expect(r.ms).toBe(1500);
    }
    const text = allLines(rows).join('\n');
    expect(text).toMatch(/gen\s+built.*1\.5 s/);
    expect(text).toMatch(/2 of 2 books have a Morpheus cache; built in this run: gen, psa/);
  });

  it('is resumable: a second run asks Morpheus nothing and reports the caches as there', () => {
    const out = tmp();
    buildAll(input, out, engine(), () => {}, ['gen', 'psa']);
    const calls: string[][] = [];
    const rows = buildAll(input, out, engine(calls), () => {}, ['gen', 'psa']);
    expect(calls).toEqual([]);
    expect(rows.map((r) => r.status)).toEqual(['cache there', 'cache there']);
    expect(allLines(rows).join('\n')).toMatch(/2 of 2 books have a Morpheus cache; built in this run: none/);
  });

  it('builds only the books lacking one when the others are there', () => {
    const out = tmp();
    buildAll(input, out, engine(), () => {}, ['gen']);
    const rows = buildAll(input, out, engine(), () => {}, ['gen', 'psa']);
    expect(rows.map((r) => `${r.book} ${r.status}`)).toEqual(['gen cache there', 'psa built']);
  });

  it('treats a cache whose "# mapping N" line is older than MAPPING_VERSION as missing: asks Morpheus again and rewrites it at the current mapping', () => {
    const out = tmp();
    buildAll(input, out, engine(), () => {}, ['gen', 'psa']);
    const file = (b: string): string => morpheusCacheFile(join(out, 'morpheus'), b);
    // gen is left as an earlier mapping made it; psa is current
    writeFileSync(file('gen'), readFileSync(file('gen'), 'utf8').replace(`# mapping ${MAPPING_VERSION}`, `# mapping ${MAPPING_VERSION - 1}`));
    const psaBefore = readFileSync(file('psa'), 'utf8');
    const calls: string[][] = [];
    const rows = buildAll(input, out, engine(calls), () => {}, ['gen', 'psa']);
    expect(rows.map((r) => `${r.book} ${r.status}`)).toEqual(['gen rebuilt', 'psa cache there']);
    expect(calls.length).toBe(1);
    expect(readFileSync(file('gen'), 'utf8')).toContain(`# mapping ${MAPPING_VERSION}\n`);
    expect(readFileSync(file('psa'), 'utf8')).toBe(psaBefore);
    expect(allLines(rows).join('\n')).toMatch(/built in this run: gen \(/);
  });

  it('a cache with no mapping line at all (made before the marker) is rebuilt too', () => {
    const out = tmp();
    buildAll(input, out, engine(), () => {}, ['gen']);
    const file = morpheusCacheFile(join(out, 'morpheus'), 'gen');
    writeFileSync(file, readFileSync(file, 'utf8').replace(/^# mapping \d+\n/m, ''));
    const rows = buildAll(input, out, engine(), () => {}, ['gen']);
    expect(rows.map((r) => r.status)).toEqual(['rebuilt']);
    expect(readFileSync(file, 'utf8')).toContain(`# mapping ${MAPPING_VERSION}\n`);
  });

  it('without Docker, reports each book without a cache and counts it short', () => {
    const out = tmp();
    const rows = buildAll(input, out, engine([], 'docker is not in PATH'), () => {}, ['gen', 'psa']);
    expect(rows.map((r) => r.status)).toEqual(['no cache', 'no cache']);
    expect(allLines(rows).join('\n')).toMatch(/0 of 2 books have a Morpheus cache; without: gen, psa/);
  });

  it('--coverage tallies the words with no candidate over every book of the cache, a wis row too, not only the 39 (mw-u2w5klk.962)', () => {
    const out = tmp();
    buildAll(withWisdom, out, engine(), () => {});
    const dir = join(out, 'morpheus');
    const wis = noCandidateTally(withWisdom, dir, new Map(), ['wis']);
    expect(wis.left).toBeGreaterThan(0);
    const all = noCandidateTally(withWisdom, dir, new Map());
    const gen = noCandidateTally(withWisdom, dir, new Map(), ['Gen']);
    expect(all.left).toBe(gen.left + wis.left);
  });
});
