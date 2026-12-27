// tests/unit/lxx-align-choose-dan.test.ts — the model pass over Daniel (stories mw-u2w5klk.349.165 and .433, batches of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// Builders' sessions cut every remainder of Daniel's 12 chapters (1,431 runs in chapters 1 to 7, 1,028 in 8 to 12) and paired each piece to the Swete Greek words no chunk had (data/lxx/align/dan-01.tsv to dan-12.tsv).
// The generic checks of every book (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align) are in tests/unit/lxx-align-choose.test.ts; here what the pass promised for Daniel:
// it re-chose every remainder of its chapters, with Greek positions inside the verse; it dropped no word and no English word; and no English content word sits where a tap opens the Verse view but those the sidecar names.
// When the pinned sources are not on the disk (tests/support/lxx-real-data.ts) the real-data part is skipped and the gate's log says so.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Chapter, Verse } from '../../src/data/chapter';
import { alignFileChapters, readExpect } from '../../scripts/lxx/align-expect';
import { ALIGN_CHOICES_DIR, alignChoicesName, FIX_RUN, readModelRows } from '../../scripts/lxx/align-choose';
import { fixRowHeld } from '../support/lxx-align-choose';
import { lxxRealData } from '../support/lxx-real-data';
import { sharedShip } from '../support/lxx-shared-ship';
import { SHARED_SHIPS_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();
const MODELLED = alignFileChapters('dan');
const PASSED = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');

describe('the model pass files of Daniel', () => {
  it('has one file a chapter, all 12 chapters of Daniel the ship ships, each with a row for a run and every row a model chunk', () => {
    expect(MODELLED).toEqual(PASSED);
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('dan', n)), 'utf8'));
      expect(rows.length, `Dan ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.ref.startsWith(`Dan.${n}:`), row.ref).toBe(true);
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expectDan = readExpect('dan')!;
    expect(Object.keys(expectDan.chapters).map(Number)).toEqual(PASSED);
    for (const [n, chapter] of Object.entries(expectDan.chapters)) {
      expect(chapter.gaps, `Dan ${n}`).toBe(0);
      expect(chapter.leftovers, `Dan ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `Dan ${n}: ${key}`).not.toBe('');
        expect(expectDan.reasons[why] ?? why, `Dan ${n}: ${key}`).not.toBe('');
      }
    }
  });
});

describe.skipIf(!real.run)('Daniel with the model pass', () => {
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, 'dan', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    // the whole Old Testament shipped without and with the model pass, once for the run, whichever file asks first (tests/support/lxx-shared-ship.ts)
    const plain = await sharedShip('base');
    const model = await sharedShip('model');
    base = read(plain.dir);
    withModel = read(model.dir);
    stale = model.log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /Dan\./.test(l));
  }, SHARED_SHIPS_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `Dan ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `Dan ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `Dan ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `Dan ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `Dan ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it("drops no word and no English word: the chunks joined are Brenton's whole verse as the aligner had it, and the Greek words are the same", () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `Dan ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it("stands Brenton's 'we have sinned,' on the ἡμάρτομεν that opens Swete's 9:5, not at the end of 9:4 (mw-u2w5klk.349.443)", () => {
    const at = (n: number): Verse => withModel.get(9)!.verses.find((v) => v.n === n)!;
    const holding = at(5).e.find((c) => c.t.includes('we have sinned,'));
    expect(holding, 'Dan 9:5 English').toBeDefined();
    expect(holding!.g.map((g) => at(5).g[g].t)).toContain(at(5).g[0].t);
    expect(at(5).g[0].t).toMatch(/^ἡμάρτομεν/);
    expect(joined(at(4))).not.toContain('we have sinned');
  });

  // mw-u2w5klk.349.450: the word of Brenton's that the chunk stands on, as the Greek words it is paired to
  const greekOf = (verse: Verse, word: string): string[] => verse.e.find((c) => c.t.split(/\s+/).includes(word))?.g.map((g) => verse.g[g].t) ?? [];
  const verseOf = (chapter: number, n: number): Verse => withModel.get(chapter)!.verses.find((v) => v.n === n)!;

  it("stands Brenton's 'You are the head of gold.' on Swete's 2:38, not at the head of 2:39 (mw-u2w5klk.349.450)", () => {
    const before = verseOf(2, 38);
    expect(joined(before).endsWith('You are the head of gold.'), joined(before)).toBe(true);
    expect(greekOf(before, 'You')).toContain('σὺ');
    expect(greekOf(before, 'head')).toContain('κεφαλὴ');
    expect(greekOf(before, 'gold.')).toContain('χρυσῆ.');
    expect(joined(verseOf(2, 39)).startsWith('And after you'), joined(verseOf(2, 39))).toBe(true);
  });

  it("stands Brenton's 'to the king, saying,' on Swete's 3:9, not at the end of 3:8 (mw-u2w5klk.349.450)", () => {
    const at = verseOf(3, 9);
    expect(joined(at).startsWith('to the king, saying,'), joined(at)).toBe(true);
    expect(greekOf(at, 'saying,')).toContain('εἶπον');
    expect(greekOf(at, 'king,')).toContain('βασιλεῖ');
    expect(joined(verseOf(3, 8)).endsWith('the Jews'), joined(verseOf(3, 8))).toBe(true);
  });

  it("stands Brenton's 'Hitherto is the end of the matter.' on Swete's 7:27, not at the head of 7:28 (mw-u2w5klk.349.450)", () => {
    const before = verseOf(7, 27);
    expect(joined(before).endsWith('Hitherto is the end of the matter.'), joined(before)).toBe(true);
    expect(greekOf(before, 'Hitherto')).toContain('ἕως');
    expect(greekOf(before, 'end')).toContain('καταστροφῆς');
    expect(greekOf(before, 'matter.')).toContain('λόγου.');
    expect(joined(verseOf(7, 28)).startsWith('As for me Daniel,'), joined(verseOf(7, 28))).toBe(true);
  });

  it("stands Brenton's 'saying,' of 2:14 on the λέγων of Swete's 2:15 (mw-u2w5klk.349.430)", () => {
    const at = verseOf(2, 15);
    expect(joined(at).startsWith('saying, Chief magistrate'), joined(at)).toBe(true);
    expect(greekOf(at, 'saying,')).toContain('λέγων');
    expect(joined(verseOf(2, 14))).not.toContain('saying');
  });

  it('applies every fix row it has: none is stale, and each is a model chunk of its text with its Greek words', () => {
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('dan', n)), 'utf8')).filter((r) => r.run === FIX_RUN && r.g.length > 0); // a row '@-' only lets a Greek word go; its English joins the verb after it ('it beat to pieces', 2:45), so no chunk reads as the row's text
      for (const r of rows) {
        const verse = withModel.get(n)!.verses.find((x) => `Dan.${n}:${x.n}` === r.ref)!;
        expect(verse.e.some((c) => fixRowHeld(c, r)), `${r.ref} ${r.text}`).toBe(true);
      }
    }
  });
});
