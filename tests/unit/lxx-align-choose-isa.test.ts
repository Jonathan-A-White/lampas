// tests/unit/lxx-align-choose-isa.test.ts — the model pass over Isaiah, the real data (story mw-u2w5klk.349.14; moved here from tests/unit/lxx-align-choose.test.ts by mw-u2w5klk.349.99, so that a pass over another book
// writes no line of the shared file: docs/lxx-align.md 'A pairing pass').
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Chapter, Verse } from '../../src/data/chapter';
import { alignFileChapters, readExpect } from '../../scripts/lxx/align-expect';
import { runShip, type Shipped } from '../../scripts/lxx/ship';
import { joined } from '../support/lxx-align-choose';
import { lxxRawData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

// Isaiah with the model pass (story mw-u2w5klk.349.14; the Governor's 2026-11-10 'I tap removed and get this', Genesis 20:1, for every book). Isaiah has a Morpheus cache on the Laptop (docs/lxx-align/isa.txt records 'Morpheus mapping: 12.'), but this block
// ships with --no-morpheus on Isaiah alone, so it needs only the pinned raw sources (data/raw/lxx, this checkout's or the Laptop's lent ones: tests/support/lxx-real-data.ts lxxRawData) and judges the same chapters on every host.
// The chapters of the pass are the files of data/lxx/align (isa-<nn>.tsv), done in the order the ship ships them: the first chapter left is the next batch's. Each file's reasons for a content word left with no Greek
// are in data/lxx/align/isa.expect.json (the generic checks of the Genesis block read it too, on a host with the Genesis cache).
const real = lxxRawData();
describe.skipIf(!real.run)('Isaiah with the model pass', () => {
  const ISA: ReadonlyArray<readonly [string, string]> = [['Isa', 'Isaiah']];
  const dirs: string[] = [];
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let shipped: Shipped;
  let stale: string[] = [];
  const MODELLED_ISA = alignFileChapters('isa');
  const read = (dir: string, chapters: number[]): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of chapters) out.set(n, JSON.parse(readFileSync(join(dir, 'isa', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    const a = mkdtempSync(join(tmpdir(), 'lampas-lxx-isa-a-'));
    const b = mkdtempSync(join(tmpdir(), 'lampas-lxx-isa-b-'));
    dirs.push(a, b);
    const log: string[] = [];
    await runShip(['--out', a, '--no-morpheus'], { rawDir: real.rawDir, alignDir: '', books: ISA, log: () => undefined });
    shipped = await runShip(['--out', b, '--no-morpheus'], { rawDir: real.rawDir, books: ISA, log: (l) => log.push(l) });
    base = read(a, MODELLED_ISA);
    withModel = read(b, MODELLED_ISA);
    stale = log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l));
  }, 10 * HOOK_TIMEOUT_MS);
  afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

  it('has a model file for the shipped chapters of Isaiah from the first, in order and with no gap, and none of its runs is stale', () => {
    const isa = shipped.books.find((b) => b.code === 'isa')!;
    expect(MODELLED_ISA.length).toBeGreaterThan(0);
    expect(MODELLED_ISA).toEqual(isa.shipped.slice(0, MODELLED_ISA.length));
    expect(stale).toEqual([]);
  });

  it('leaves no remainder chunk in a chapter of the pass: every English chunk is aligned, the model\'s or one of the function words the aligner left', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) expect(verse.e.filter((c) => c.y === 'align?'), `Isa ${n}:${verse.n}`).toEqual([]);
    }
  });

  it('drops no word and no English: the chunks joined are Brenton\'s whole verse as the aligner had it, with the same Greek words and the same supplied words', () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        const prior = was.verses[i];
        expect(joined(verse), `Isa ${n}:${verse.n}`).toBe(joined(prior));
        expect(verse.g.map((w) => w.t)).toEqual(prior.g.map((w) => w.t));
        const supplied = (v: Verse): number => v.e.reduce((a, c) => a + (c.s?.length ?? 0), 0);
        expect(supplied(verse)).toBe(supplied(prior));
        // a model chunk points at the verse's own Greek words only
        for (const c of verse.e) for (const k of c.g) expect(k, `Isa ${n}:${verse.n} ${c.t}`).toBeLessThan(verse.g.length);
      });
    }
  });

  // story mw-u2w5klk.349.212: Isaiah 6:9's 'you⌃ shall' before 'not understand;' and 'not perceive.' was paired to the verb's Greek word as a chunk of its own beside the verb's chunk (joinSupplied does so when 'not' stands
  // between), so a tap on either opened the same word twice; the verb's phrase is one chunk now, a fix row of data/lxx/align/isa-06.tsv.
  it('gives no two chunks of Isaiah 6:9 the same single Greek word', () => {
    const verse = withModel.get(6)!.verses.find((v) => v.n === 9)!;
    const seen = new Map<number, string[]>();
    for (const c of verse.e) if (c.g.length === 1) seen.set(c.g[0], [...(seen.get(c.g[0]) ?? []), c.t]);
    expect([...seen].filter(([, texts]) => texts.length > 1)).toEqual([]);
    // the supplied words stay in the verse, with the verb they lead
    expect(verse.e.map((c) => c.t)).toContain('you⌃ shall not understand;');
    expect(verse.e.map((c) => c.t)).toContain('you⌃ shall not perceive.');
  });

  it('settles more of the Greek: more words have English than the aligner alone gave, in every chapter', () => {
    const paired = (c: Chapter): number => c.verses.reduce((a, v) => a + v.g.filter((w) => w.e !== undefined).length, 0);
    for (const [n, chapter] of withModel) expect(paired(chapter), `Isa ${n}`).toBeGreaterThan(paired(base.get(n)!));
  });
});

// mw-u2w5klk.853: the three leftovers the sidecar had under 'other-verse-2-20' (3:8 'spoken', 13:21 'beasts', 18:3 'land') are English Brenton adds, with no Greek in Swete's verse (their neighbour-verse English stands at its Greek verse since LXX2012_SPLITS); none names a neighbouring verse.
describe('Isaiah: no verse-edge leftover in the sidecar', () => {
  it("names no reason that says the English renders the Greek of another verse, and says of each of those three that the word has no Greek in Swete's verse", () => {
    const expectIsa = readExpect('isa')!;
    expect(Object.keys(expectIsa.reasons).filter((k) => /other-verse|previous-verse|next-verse|greek-in-the/.test(k))).toEqual([]);
    const kept = Object.values(expectIsa.chapters).flatMap((c) => (c.leftovers ?? []).filter(([key]) => ['3:8:spoken', '13:21:beasts', '18:3:land'].includes(key)));
    expect(kept.map(([key]) => key)).toEqual(['3:8:spoken', '13:21:beasts', '18:3:land']);
    for (const [key, why] of kept) expect(expectIsa.reasons[why], key).toMatch(/no Greek/);
  });
});
