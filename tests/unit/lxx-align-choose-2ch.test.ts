// tests/unit/lxx-align-choose-2ch.test.ts — the model pass over 2 Chronicles (story mw-u2w5klk.349.175, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of 2 Chronicles 1 to 11, the first 1,653 runs of the book (data/lxx/align/2ch-01.tsv to 2ch-11.tsv), and paired each piece to the Swete Greek words no chunk had.
// The generic checks of every book (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align) are in tests/unit/lxx-align-choose.test.ts; here
// what the pass promised for 2 Chronicles: it re-chose every remainder of its chapters, with Greek positions inside the verse; it dropped no word and no English word; and no English content word of those
// chapters sits where a tap opens the Verse view but those the sidecar names. 2 Chronicles 12 to 36 are not in the pass yet: their remainders are still the aligner's.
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
const MODELLED = alignFileChapters('2ch');
const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');

describe('the model pass files of 2 Chronicles', () => {
  it('has one file a chapter, the chapters of the pass (1 to 11), each with a row for a run and every row a model chunk', () => {
    expect(MODELLED).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('2ch', n)), 'utf8'));
      expect(rows.length, `2Ch ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.ref.startsWith(`2ch.${n}:`), row.ref).toBe(true);
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const sidecar = readExpect('2ch')!;
    expect(Object.keys(sidecar.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(sidecar.chapters)) {
      expect(chapter.gaps, `2Ch ${n}`).toBe(0);
      expect(chapter.leftovers, `2Ch ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `2Ch ${n}: ${key}`).not.toBe('');
        expect(sidecar.reasons[why] ?? why, `2Ch ${n}: ${key}`).not.toBe('');
        expect(why.split(/[\s:]/)[0], `2Ch ${n}: ${key}`).not.toMatch(/other-verse|previous-verse|next-verse|verse-before|verse-after|greek-in-the/);
      }
    }
  });

  it("keeps the notes file's counts of the kinds of reason in step with the sidecar", () => {
    const sidecar = readExpect('2ch')!;
    const all = Object.values(sidecar.chapters).flatMap((chapter) => chapter.leftovers ?? []);
    const kind = (why: string): number => all.filter(([, w]) => w === why).length;
    // a reason of its own sentence names the Greek of its verse: a 'Lord', 'king', 'father' or 'son' that no word of the verse renders
    const own = all.filter(([, w]) => !(w in sidecar.reasons)).length;
    expect(kind('added-2ch') + kind('second-word-2ch') + kind('edge-2ch-10-16') + own, 'every leftover has a reason').toBe(all.length);
    const notes = readFileSync(join('docs', 'lxx-align', '2ch-notes.txt'), 'utf8');
    expect(notes).toContain(`The ${all.length} English content words settled as rendering no Greek word`);
    expect(notes).toContain(`${kind('added-2ch')} are English Brenton adds`);
    expect(notes).toContain(`${kind('second-word-2ch')} are the second word of a phrase`);
    expect(notes).toContain(`${kind('edge-2ch-10-16')} are English of a neighbouring Greek verse`);
    expect(notes).toContain(`${own} have a reason of their own`);
  });
});

describe.skipIf(!real.run)('2 Chronicles with the model pass', () => {
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, '2ch', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    // the whole Old Testament shipped without and with the model pass, once for the run, whichever file asks first (tests/support/lxx-shared-ship.ts)
    const plain = await sharedShip('base');
    const model = await sharedShip('model');
    base = read(plain.dir);
    withModel = read(model.dir);
    stale = model.log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /2Ch\./.test(l));
  }, SHARED_SHIPS_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `2Ch ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `2Ch ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `2Ch ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `2Ch ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `2Ch ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it("drops no word and no English word: the chunks joined are Brenton's whole verse as the aligner had it, and the Greek words are the same", () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `2Ch ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it('applies every fix row it has: none is stale, and each with Greek words is a model chunk of its text', () => {
    let fixes = 0;
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('2ch', n)), 'utf8')).filter((r) => r.run === FIX_RUN);
      fixes += rows.length;
      // a fix row with no Greek (`-`) only lets a Greek word go, and its chunk is joined to the verb after it: it has no chunk of its own text to hold
      for (const r of rows.filter((x) => x.g.length > 0)) {
        const verse = withModel.get(n)!.verses.find((x) => `2ch.${n}:${x.n}` === r.ref)!;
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

  it('gives "offered up" of 8:12 its ἀνήνεγκεν and "whole burnt offerings" its ὁλοκαυτώματα (the aligner had each on the other\'s)', () => {
    expect(greek(8, 12, /^offered up/)).toEqual(['ἀνήνεγκεν']);
    expect(greek(8, 12, /^whole burnt offerings/)).toEqual(['ὁλοκαυτώματα']);
  });

  it('gives "other" of 3:17 its ἕνα, and "stores" of 11:11 its παραθέσεις', () => {
    expect(greek(3, 17, /^other/)).toEqual(['ἕνα']);
    expect(greek(11, 11, /^stores/)).toEqual(['παραθέσεις']);
  });

  it('gives "offered a sacrifice" of 7:5 its ἐθυσίασεν τὴν θυσίαν, which the aligner had given to "king"', () => {
    expect(greek(7, 5, /^offered a sacrifice/)).toEqual(['ἐθυσίασεν', 'τὴν', 'θυσίαν,']);
  });
});
