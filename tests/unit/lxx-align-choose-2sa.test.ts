// tests/unit/lxx-align-choose-2sa.test.ts — the model pass over 2 Samuel (story mw-u2w5klk.349.170, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of 2 Samuel 1 to 7, the first 1,298 runs of the book's 24 chapters (data/lxx/align/2sa-01.tsv to 2sa-07.tsv) and paired each piece to the Swete Greek words no chunk had. The generic checks of every book
// (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align) are in tests/unit/lxx-align-choose.test.ts; here what the pass promised for 2 Samuel:
// it re-chose every remainder of its chapters, with Greek positions inside the verse; it dropped no word and no English word; and no English content word of those chapters sits where a tap opens the Verse view but those the sidecar names.
// 2 Samuel 8 to 24 are not in the pass yet: their remainders are still the aligner's. When the pinned sources are not on the disk (tests/support/lxx-real-data.ts) the real-data part is skipped and the gate's log says so.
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
const MODELLED = alignFileChapters('2sa');
const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');

describe('the model pass files of 2 Samuel', () => {
  it('has one file a chapter, the chapters of the pass (1 to 7), each with a row for a run and every row a model chunk', () => {
    expect(MODELLED).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('2sa', n)), 'utf8'));
      expect(rows.length, `2Sa ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.ref.startsWith(`2sa.${n}:`), row.ref).toBe(true);
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expect2Sa = readExpect('2sa')!;
    expect(Object.keys(expect2Sa.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(expect2Sa.chapters)) {
      expect(chapter.gaps, `2Sa ${n}`).toBe(0);
      expect(chapter.leftovers, `2Sa ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `2Sa ${n}: ${key}`).not.toBe('');
        expect(expect2Sa.reasons[why] ?? why, `2Sa ${n}: ${key}`).not.toBe('');
      }
    }
  });

  it("has no 'other-verse-2sa' reason left (mw-u2w5klk.877): LXX2012_SPLITS stands 2:30's 'and Asael.', 3:35's 'And all the people assembled to weep for him.' and 6:3's 'with the ark.' at the Swete verse each renders", () => {
    const expect2Sa = readExpect('2sa')!;
    expect(Object.keys(expect2Sa.reasons).filter((k) => /other-verse|previous-verse|next-verse|greek-in-the/.test(k))).toEqual([]);
    const edge = Object.entries(expect2Sa.chapters).flatMap(([n, c]) => (c.leftovers ?? []).filter(([, why]) => /other-verse|previous-verse|next-verse|greek-in-the/.test(why)).map(([key]) => `${n}/${key}`));
    expect(edge).toEqual([]);
  });

  it("keeps the notes file's counts of the two kinds of reason in step with the sidecar", () => {
    const sidecar = readExpect('2sa')!;
    const all = Object.values(sidecar.chapters).flatMap((chapter) => chapter.leftovers ?? []);
    // a 'Lord' Brenton adds has a reason of its own sentence, read against its verse (mw-u2w5klk.349.265): it is one of the English Brenton adds
    const kind = (why: string): number => all.filter(([, w]) => w === why || (why === 'added-2sa' && !(w in sidecar.reasons))).length;
    expect(kind('added-2sa') + kind('second-word-2sa'), 'every leftover has one of the two reasons').toBe(all.length);
    const notes = readFileSync(join('docs', 'lxx-align', '2sa-notes.txt'), 'utf8');
    expect(notes).toContain(`The ${all.length} English content words settled as rendering no Greek word`);
    expect(notes).toContain(`${kind('added-2sa')} are English Brenton adds`);
    expect(notes).toContain(`${kind('second-word-2sa')} are the second word of a phrase`);
  });
});

describe.skipIf(!real.run)('2 Samuel with the model pass', () => {
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, '2sa', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    // the whole Old Testament shipped without and with the model pass, once for the run, whichever file asks first (tests/support/lxx-shared-ship.ts)
    const plain = await sharedShip('base');
    const model = await sharedShip('model');
    base = read(plain.dir);
    withModel = read(model.dir);
    stale = model.log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /2Sa\./.test(l));
  }, SHARED_SHIPS_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `2Sa ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `2Sa ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `2Sa ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `2Sa ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `2Sa ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it("drops no word and no English word: the chunks joined are Brenton's whole verse as the aligner had it, and the Greek words are the same", () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `2Sa ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it('applies every fix row it has: none is stale, and each with Greek words is a model chunk of its text', () => {
    let fixes = 0;
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('2sa', n)), 'utf8')).filter((r) => r.run === FIX_RUN);
      fixes += rows.length;
      // a fix row with no Greek (`-`) only lets a Greek word go, and its chunk is joined to the verb after it: it has no chunk of its own text to hold
      for (const r of rows.filter((x) => x.g.length > 0)) {
        const verse = withModel.get(n)!.verses.find((x) => `2sa.${n}:${x.n}` === r.ref)!;
        expect(verse.e.some((c) => fixRowHeld(c, r)), `${r.ref} ${r.text}`).toBe(true);
      }
    }
    expect(fixes).toBeGreaterThan(100);
  });

  const greek = (chapter: number, n: number, re: RegExp): string[] => {
    const verse = withModel.get(chapter)!.verses.find((v) => v.n === n)!;
    const chunk = verse.e.find((c) => re.test(c.t))!;
    expect(chunk, `${chapter}:${n} ${re}`).toBeDefined();
    return chunk.g.map((g) => verse.g[g].t);
  };

  it('gives "it came to pass" of 1:1 its ἐγένετο, as one chunk (the aligner had put "to" on it)', () => {
    expect(greek(1, 1, /came to pass/)).toEqual(['ἐγένετο']);
  });

  it('gives "mighty fallen" of 1:25 both its words (ἔπεσαν, δυνατοὶ), which the aligner had crossed', () => {
    expect(greek(1, 25, /^mighty fallen/)).toEqual(['ἔπεσαν', 'δυνατοὶ']);
  });

  it('gives "right hand" of 2:19 its δεξιὰ, and "David enquired" of 2:1 its two words in the order Brenton has them', () => {
    expect(greek(2, 19, /^right hand/)).toEqual(['δεξιὰ']);
    expect(greek(2, 1, /^David enquired/)).toEqual(['ἐπηρώτησεν', 'Δαυεὶδ']);
  });

  // mw-u2w5klk.349.265: the model pass had given κύριον to 'the anointed of the Lord', so 'your lord' of ἐπὶ τὸν κύριον ὑμῶν had no Greek and the sidecar read its 'lord' as English Brenton adds
  it("gives 'your lord, even toward' of 2:5 its τὸν κύριον and 'the anointed of the Lord,' τοῦ θεοῦ", () => {
    expect(greek(2, 5, /^your lord, even toward/)).toEqual(['τὸν', 'κύριον']);
    expect(greek(2, 5, /^the anointed of the Lord,/)).toEqual(['τοῦ', 'θεοῦ']);
  });
});
