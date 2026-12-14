// tests/unit/lxx-align-choose-pro.test.ts — the model pass over Proverbs 1 to 9 (story mw-u2w5klk.349.180, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of Proverbs 1 to 9 (data/lxx/align/pro-01.tsv to pro-09.tsv) and paired each piece to the Swete Greek words no chunk had. Proverbs 10 to 29 are the next batch.
// The generic checks of every book (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align) are in tests/unit/lxx-align-choose.test.ts; here what the pass promised for Proverbs:
// it re-chose every remainder of its chapters, with Greek positions inside the verse; it dropped no word and no English word; and no English content word sits where a tap opens the Verse view but those the sidecar names.
// When the pinned sources are not on the disk (tests/support/lxx-real-data.ts) the real-data part is skipped and the gate's log says so.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Chapter, Verse } from '../../src/data/chapter';
import { alignFileChapters, readExpect } from '../../scripts/lxx/align-expect';
import { ALIGN_CHOICES_DIR, alignChoicesName, FIX_RUN, readModelRows } from '../../scripts/lxx/align-choose';
import { runShip } from '../../scripts/lxx/ship';
import { fixRowHeld } from '../support/lxx-align-choose';
import { lxxRealData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();
const sources = { rawDir: real.rawDir, morpheusDir: real.morpheusDir };
const MODELLED = alignFileChapters('pro');
const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');

describe('the model pass files of Proverbs', () => {
  it('has one file a chapter, chapters 1 to 9, each with a row for a run and every row a model chunk', () => {
    expect(MODELLED).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('pro', n)), 'utf8'));
      expect(rows.length, `Pro ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.ref.startsWith(`Pro.${n}:`), row.ref).toBe(true);
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expectPro = readExpect('pro')!;
    expect(Object.keys(expectPro.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(expectPro.chapters)) {
      expect(chapter.gaps, `Pro ${n}`).toBe(0);
      expect(chapter.leftovers, `Pro ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `Pro ${n}: ${key}`).not.toBe('');
        expect(expectPro.reasons[why] ?? why, `Pro ${n}: ${key}`).not.toBe('');
      }
    }
  });

  it("has no leftover but the English with no Greek verse (1:16, 8:33) and Brenton's own glosses: the verses are named here (the English of a verse that stands a verse before or after its Greek is a LXX2012_SPLITS row, mw-u2w5klk.349.244)", () => {
    const verses = new Set(Object.entries(readExpect('pro')!.chapters).flatMap(([, c]) => (c.leftovers ?? []).map(([key]) => key.split(':').slice(0, 2).join(':'))));
    expect([...verses]).toEqual(['1:16', '3:15', '3:18', '3:28', '4:4', '5:18', '6:2', '6:3', '6:18', '7:2', '8:3', '8:29', '8:33', '9:10', '9:16']);
  });
});

describe.skipIf(!real.run)('Proverbs with the model pass', () => {
  const dirs: string[] = [];
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, 'pro', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    const a = mkdtempSync(join(tmpdir(), 'lampas-lxx-pro-a-'));
    const b = mkdtempSync(join(tmpdir(), 'lampas-lxx-pro-b-'));
    dirs.push(a, b);
    const log: string[] = [];
    await runShip(['--out', a], { ...sources, alignDir: '', log: () => undefined });
    await runShip(['--out', b], { ...sources, log: (l) => log.push(l) });
    base = read(a);
    withModel = read(b);
    stale = log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /Pro\./.test(l));
  }, 10 * HOOK_TIMEOUT_MS);
  afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

  it('had remainders to re-choose in each chapter, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `Pro ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `Pro ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `Pro ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `Pro ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `Pro ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it("drops no word and no English word: the chunks joined are Brenton's whole verse as the aligner had it, and the Greek words are the same", () => {
    const verses = new Map([[1, 33], [2, 22], [3, 35], [4, 27], [5, 23], [6, 35], [7, 27], [8, 36], [9, 18]]);
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses, `Pro ${n}`).toHaveLength(verses.get(n)!);
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `Pro ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it('applies every fix row it has: none is stale, and each with Greek words is a model chunk of its text with them', () => {
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('pro', n)), 'utf8')).filter((r) => r.run === FIX_RUN);
      expect(rows.length, `Pro ${n}`).toBeGreaterThan(0);
      for (const r of rows) {
        const verse = withModel.get(n)!.verses.find((x) => `Pro.${n}:${x.n}` === r.ref)!;
        // a row with no Greek word only lets a Greek word go ('saying,' of 4:4, 'are become subject to reproofs.' of 1:22): its chunk may be joined to the words in front of it, so it is held to its words being in the verse
        if (r.g.length === 0) expect(joined(verse), `${r.ref} ${r.text}`).toContain(r.text);
        else expect(verse.e.some((c) => fixRowHeld(c, r)), `${r.ref} ${r.text}`).toBe(true);
      }
    }
  });

  const greek = (chapter: number, n: number, re: RegExp): string[] => {
    const verse = withModel.get(chapter)!.verses.find((v) => v.n === n)!;
    const chunk = verse.e.find((c) => re.test(c.t))!;
    expect(chunk, `${chapter}:${n} ${re}`).toBeDefined();
    return chunk.g.map((g) => verse.g[g].t);
  };

  it("gives 'hart' and 'loving' (5:19) the Greek the aligner had crossed, 'seize on' (1:13) its verb, and the phrasal words of 4:27 and 9:18 the Greek verb that renders them", () => {
    expect(greek(5, 19, /^hart$/)).toEqual(['ἔλαφος']);
    expect(greek(5, 19, /^loving$/)).toEqual(['φιλίας']);
    expect(greek(1, 13, /seize on$/)).toEqual(['καταλαβώμεθα,']);
    expect(greek(4, 27, /^turn away$/)).toEqual(['ἀπόστρεψον']);
    expect(greek(9, 18, /^hasten away,$/)).toEqual(['ἀποπήδησον,']);
  });
});
