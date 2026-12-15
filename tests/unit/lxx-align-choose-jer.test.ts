// tests/unit/lxx-align-choose-jer.test.ts — the model pass over Jeremiah (story mw-u2w5klk.349.183, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of Jeremiah 1 to 10, the first 1,775 runs of the book's 52 chapters (data/lxx/align/jer-01.tsv to jer-10.tsv) and paired each piece to the Swete Greek words no chunk had, and answered
// every suspect pair of the aligner with an `ok` row or a `fix` row. The generic checks of every book (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align)
// are in tests/unit/lxx-align-choose-gen.test.ts and tests/unit/lxx-align-choose.test.ts; here what the pass promised for Jeremiah:
// it re-chose every remainder of its chapters, with Greek positions inside the verse; it dropped no word and no English word; and no English content word of those chapters sits where a tap opens the Verse view but those the sidecar names.
// Jeremiah 11 to 52 are not in the pass yet: their remainders are still the aligner's (the first chapter left is 11). When the pinned sources are not on the disk (tests/support/lxx-real-data.ts) the real-data part is skipped and the gate's log says so.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { alignFileChapters, readExpect } from '../../scripts/lxx/align-expect';
import { ALIGN_CHOICES_DIR, alignChoicesName, FIX_RUN, readModelRows } from '../../scripts/lxx/align-choose';
import { runShip } from '../../scripts/lxx/ship';
import { fixRowHeld, joined } from '../support/lxx-align-choose';
import { lxxRealData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();
const sources = { rawDir: real.rawDir, morpheusDir: real.morpheusDir };
const MODELLED = alignFileChapters('jer');

describe('the model pass files of Jeremiah', () => {
  it('has one file a chapter, the first ten (1 to 10), each with a row for a run and every row a model chunk', () => {
    expect(MODELLED).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('jer', n)), 'utf8'));
      expect(rows.length, `Jer ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.ref.startsWith(`Jer.${n}:`), row.ref).toBe(true);
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expectJer = readExpect('jer')!;
    expect(Object.keys(expectJer.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(expectJer.chapters)) {
      expect(chapter.gaps, `Jer ${n}`).toBe(0);
      expect(chapter.leftovers, `Jer ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `Jer ${n}: ${key}`).not.toBe('');
        expect(expectJer.reasons[why] ?? why, `Jer ${n}: ${key}`).not.toBe('');
      }
    }
  });
});

describe.skipIf(!real.run)('Jeremiah with the model pass', () => {
  const dirs: string[] = [];
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, 'jer', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    const a = mkdtempSync(join(tmpdir(), 'lampas-lxx-jer-a-'));
    const b = mkdtempSync(join(tmpdir(), 'lampas-lxx-jer-b-'));
    dirs.push(a, b);
    const log: string[] = [];
    await runShip(['--out', a], { ...sources, alignDir: '', log: () => undefined });
    await runShip(['--out', b], { ...sources, log: (l) => log.push(l) });
    base = read(a);
    withModel = read(b);
    stale = log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /Jer\./.test(l));
  }, 10 * HOOK_TIMEOUT_MS);
  afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `Jer ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `Jer ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `Jer ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `Jer ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `Jer ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it("drops no word and no English word: the chunks joined are Brenton's whole verse as the aligner had it, and the Greek words are the same", () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `Jer ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it('applies every fix row it has: none is stale, and each with Greek words is a model chunk of its text', () => {
    let fixes = 0;
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('jer', n)), 'utf8')).filter((r) => r.run === FIX_RUN);
      fixes += rows.length;
      // a fix row with no Greek (`-`) only lets a Greek word go, and its chunk is joined to the verb after it: it has no chunk of its own text to hold
      for (const r of rows.filter((x) => x.g.length > 0)) {
        const verse = withModel.get(n)!.verses.find((x) => `Jer.${n}:${x.n}` === r.ref)!;
        expect(verse.e.some((c) => fixRowHeld(c, r)), `${r.ref} ${r.text}`).toBe(true);
      }
    }
    expect(fixes).toBeGreaterThan(300);
  });

  const greek = (chapter: number, n: number, re: RegExp): string[] => {
    const verse = withModel.get(chapter)!.verses.find((v) => v.n === n)!;
    const chunk = verse.e.find((c) => re.test(c.t))!;
    expect(chunk, `${chapter}:${n} ${re}`).toBeDefined();
    return chunk.g.map((g) => verse.g[g].t);
  };

  it('gives "root out," and "pull down," of 1:10 their ἐκριζοῦν and κατασκάπτειν, which the aligner had given to "root" and "pull"', () => {
    expect(greek(1, 10, /^root out/)).toEqual(['ἐκριζοῦν']);
    expect(greek(1, 10, /^pull down/)).toEqual(['κατασκάπτειν']);
  });

  it('gives "it shall come to pass" of 4:9 its ἔσται, as one chunk, and "went forth" of 7:25 its ἐξήλθοσαν', () => {
    expect(greek(4, 9, /come to pass/)).toEqual(['ἔσται']);
    expect(greek(7, 25, /^went forth/)).toEqual(['ἐξήλθοσαν']);
  });

  it('gives "stretched out" of 10:12 its ἐξέτεινεν and "brought up" of 10:13 its ἀνήγαγεν', () => {
    expect(greek(10, 12, /^stretched out/)).toEqual(['ἐξέτεινεν']);
    expect(greek(10, 13, /^brought up/)).toEqual(['ἀνήγαγεν']);
  });
});
