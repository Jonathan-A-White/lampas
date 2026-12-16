// The cross-references build (scripts/xrefs/build.ts, mw-fnvjof.17.427; docs/data.md 'Cross-references'). No network: rows cut from CrossReferences.org's
// tsv/crossreferences_bsb.tsv (tag v2.3) and OpenBible.info's cross_references.txt into tests/fixtures/xrefs/, the verses read from public/data.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { CANON } from '../../src/data/canon';
import { buildXrefs, readChapterRuns, xrefFiles, type XrefGroup } from '../../scripts/xrefs/build';
import { cut } from '../../scripts/xrefs/place';
import { parseVotes } from '../../scripts/xrefs/refs';
import { runXrefsBuild } from '../../scripts/xrefs-build';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const tsv = readFileSync('tests/fixtures/xrefs/crossreferences_bsb.tsv', 'utf8');
const votesText = readFileSync('tests/fixtures/xrefs/cross_references.txt', 'utf8');
const chapter = readChapterRuns('public/data');
const { votes, date } = parseVotes(votesText);
const { books, report } = buildXrefs({ tsv, votes, chapter });

const BOOK = (code: string): number => CANON.findIndex((b) => b.code === code);
const groupsOf = (code: string, ch: number, v: number): XrefGroup[] => books.get(code)?.[ch]?.[v] ?? [];
const runsOf = (code: string, ch: number, v: number) => chapter(code, ch)!.get(v)!;
const cutsOf = (code: string, ch: number, v: number): Array<string | null> => groupsOf(code, ch, v).map((g) => (g.at ? cut(runsOf(code, ch, v), g.at) : null));
const englishOf = (code: string, ch: number, v: number): string => runsOf(code, ch, v).map((r) => r.t).join(' ');
const startOf = (code: string, ch: number, v: number, g: XrefGroup): number => {
  const runs = runsOf(code, ch, v);
  return runs.slice(0, g.at![0]).reduce((n, r) => n + r.t.length + 1, 0) + g.at![1];
};

describe('the cross-references build over rows of the two sources', () => {
  it('gives Ezra 3:11 four groups in the verse’s order, each place cutting the verse’s English to its phrase', () => {
    expect(cutsOf('ezr', 3, 11)).toEqual(['sang responsively', 'He is good; for His loving devotion to Israel endures forever', 'great shout of praise', 'foundation of the house of the LORD had been laid']);
    expect(groupsOf('ezr', 3, 11).map((g) => g.p)).toEqual(cutsOf('ezr', 3, 11));
    // the passages in the source's order, as book, chapter and verse or verses
    expect(groupsOf('ezr', 3, 11)[0].r).toEqual([[BOOK('exo'), 15, 21], [BOOK('neh'), 12, 24], [BOOK('neh'), 12, 40], [BOOK('psa'), 24, 7, 10], [BOOK('isa'), 6, 3]]);
  });

  it('puts a verse’s groups in the order their phrases stand, not the source’s (Ezra 3:12)', () => {
    expect(cutsOf('ezr', 3, 12)).toEqual(['older priests, Levites, and family heads', 'wept loudly', 'foundation of this temple']);
    expect(tsv.indexOf('foundation of this temple')).toBeLessThan(tsv.indexOf('wept loudly'));
  });

  it('leaves a phrase the verse words otherwise with no place, and keeps its references (Matthew 6:12)', () => {
    expect(englishOf('mat', 6, 12)).not.toContain('as we also have forgiven');
    const groups = groupsOf('mat', 6, 12);
    const g = groups.find((x) => x.p === 'as we also have forgiven')!;
    expect(g.at).toBeUndefined();
    expect(g.r).toHaveLength(9);
    expect(g.r[0]).toEqual([BOOK('mat'), 6, 14, 15]);
    // the verse's one letter stands first
    expect(groups[0]).toBe(g);
    expect(groups.slice(1).every((x) => x.at)).toBe(true);
  });

  it('gives a row with an empty phrase no place and no phrase (Exodus 2:18)', () => {
    const g = groupsOf('exo', 2, 18).find((x) => x.r.length === 1 && x.r[0][1] === 19)!;
    expect(g).toEqual({ r: [[BOOK('num'), 19, 20]] });
    expect(report.ot.empty).toBe(1);
  });

  it('writes Romans 16:25-27 as 14:24-26, as a passage referred to and as a verse with phrases', () => {
    const made = groupsOf('eph', 1, 9).find((g) => g.p === 'made known')!;
    expect(made.r).toContainEqual([BOOK('rom'), 14, 24, 26]);
    expect(made.r.some((p) => p[0] === BOOK('rom') && p[1] === 16)).toBe(false);
    expect(books.get('rom')![16]).toBeUndefined();
    expect(cutsOf('rom', 14, 24)).toEqual(['Him who is able', 'gospel', 'proclamation', 'revelation of the mystery', 'concealed for ages past']);
  });

  it('drops a reference to Acts 8:37, which Lampas’s text does not have, and counts it; Acts 8:37’s own rows too', () => {
    const g = groupsOf('ezk', 44, 5).find((x) => x.p === 'entrance to the temple')!;
    expect(g.r).toEqual([[BOOK('psa'), 96, 8, 9]]);
    expect(report.droppedReferences).toEqual({ 'Acts 8:37': 1 });
    expect(report.droppedRows).toEqual({ 'Acts 8:37': 3 });
    expect(books.get('act')![8]).toBeUndefined();
  });

  it('makes each run of a reference of two parts a passage of its own: Ps 33:6,9 and Rev 12:17; Rev 13:1', () => {
    const god = groupsOf('gen', 1, 1).find((g) => g.p === 'God')!;
    const at = god.r.findIndex((p) => p[0] === BOOK('psa') && p[1] === 33);
    expect(god.r.slice(at, at + 2)).toEqual([[BOOK('psa'), 33, 6], [BOOK('psa'), 33, 9]]);
    const sea = groupsOf('isa', 27, 1).find((g) => g.p === 'of the sea')!;
    expect(sea.r).toEqual([[BOOK('jer'), 51, 13], [BOOK('rev'), 12, 17], [BOOK('rev'), 13, 1], [BOOK('rev'), 17, 1], [BOOK('rev'), 17, 15]]);
  });

  it('gives each passage of a reference of two parts the vote of the whole', () => {
    const singles = Array.from({ length: 12 }, (_, i) => `Gen ${i + 2}:1`);
    const row = `book\tchapter\tverse\tanchor\treferences\nGen\t1\t1\tGod\t${[...singles, 'Rev 12:17; Rev 13:1', 'Ps 33:6,9'].join('|')}\n`;
    const v = new Map<string, number>(singles.map((_, i) => [`Gen.1.1>Gen.${i + 2}.1`, 10 + i]));
    v.set('Gen.1.1>Rev.12.17', 100); // the whole of 'Rev 12:17; Rev 13:1': both stand before the fold
    v.set('Gen.1.1>Ps.33.6', 0); // the whole of 'Ps 33:6,9': both after it
    const made = buildXrefs({ tsv: row, votes: v, chapter }).books.get('gen')![1][1].find((g) => g.p === 'God')!;
    expect(made.r).toHaveLength(16);
    expect(made.more).toEqual([0, 1, 14, 15]);
  });

  it('keeps Genesis 1:1’s 56 passages for “God” in the source’s order and marks 44 as after the fold: the 12 before it have the most votes, a tie going by the source’s order', () => {
    const god = groupsOf('gen', 1, 1).find((g) => g.p === 'God')!;
    expect(god.r).toHaveLength(56);
    expect(god.more).toHaveLength(44);
    // the expected fold, worked out from the two files here, not by the build: each reference's vote is OpenBible's for its first verse
    const refs = tsv.split('\n').find((l) => l.startsWith('Gen\t1\t1\tGod\t'))!.split('\t')[4].split('|');
    const ranked: Array<{ i: number; vote: number }> = [];
    let i = 0;
    for (const ref of refs) {
      const m = /^(\d? ?[A-Za-z]+) (\d+):(\d+)/.exec(ref)!;
      const vote = votes.get(`Gen.1.1>${m[1].replace(' ', '')}.${m[2]}.${m[3]}`) ?? Number.NEGATIVE_INFINITY;
      for (let k = 0; k < ref.split(/[,;]/).length; k++) ranked.push({ i: i++, vote });
    }
    expect(ranked).toHaveLength(56);
    const top = [...ranked].sort((a, b) => b.vote - a.vote || a.i - b.i).slice(0, 12).map((x) => x.i);
    const shown = god.r.map((_, k) => k).filter((k) => !god.more!.includes(k));
    expect(shown).toEqual([...top].sort((a, b) => a - b));
    expect(god.more).toEqual([...god.more!].sort((a, b) => a - b));
    expect(god.r[0]).toEqual([BOOK('exo'), 20, 11]);
    expect(god.r[55]).toEqual([BOOK('rev'), 22, 13]);
    expect(groupsOf('gen', 1, 1).find((g) => g.p === 'beginning')!.more).toBeUndefined();
  });

  it('places a phrase that stands twice at its first place, and the second of two like phrases at the next', () => {
    const ham = groupsOf('gen', 9, 18).find((g) => g.p === 'Ham')!;
    const text = englishOf('gen', 9, 18);
    expect(text.indexOf('Ham')).not.toBe(text.lastIndexOf('Ham'));
    expect(startOf('gen', 9, 18, ham)).toBe(text.indexOf('Ham'));
    const practices = groupsOf('lev', 18, 3).filter((g) => g.p === 'practices');
    const lev = englishOf('lev', 18, 3);
    expect(practices.map((g) => startOf('lev', 18, 3, g))).toEqual([lev.indexOf('practices'), lev.indexOf('practices', lev.indexOf('practices') + 1)]);
    // in the source's order: the first row's passages at the first place
    expect(practices[0].r[0]).toEqual([BOOK('psa'), 106, 35]);
  });

  it('counts the phrases placed and not by testament, and writes the same bytes on every run', () => {
    expect(report.ot.placed + report.ot.notFound + report.ot.empty).toBe(tsv.split('\n').filter((l) => /^(Gen|Exod|Lev|Ezra|Isa|Ezek)\t/.test(l)).length);
    expect(report.nt.notFound).toBe(1);
    const once = xrefFiles(books, date);
    const again = xrefFiles(buildXrefs({ tsv, votes, chapter: readChapterRuns('public/data') }).books, date);
    expect([...again]).toEqual([...once]);
    expect(once.size).toBe(67);
    const index = JSON.parse(once.get('index.json')!) as { tag: string; books: Record<string, string> };
    expect(index.tag).toBe('v2.3');
    expect(Object.keys(index.books)).toEqual(CANON.map((b) => b.code));
  });
});

describe('npm run xrefs:build', () => {
  const dir = mkdtempSync(join(tmpdir(), 'xrefs-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }), HOOK_TIMEOUT_MS);

  it('stops on a download whose bytes are not the pinned ones, naming both hashes', async () => {
    const download = (_url: string, dest: string): Promise<void> => {
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, 'not the zip');
      return Promise.resolve();
    };
    const run = runXrefsBuild({ rawDir: join(dir, 'raw'), outDir: join(dir, 'out'), download, log: () => undefined });
    await expect(run).rejects.toThrow(/sha256 is 0eb0265c147cec59111c8d43eb90976298257ae4324165cc5abd54b1f2142cae, not the pinned dcde7625a62618aed3f0f068beabeb884b624ba2588eaba5c9076079a70f4f9c/);
  });
});
