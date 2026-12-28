// tests/unit/lxx-align-choose-1ki.test.ts — the model pass over 1 Kings (story mw-u2w5klk.349.171, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of 1 Kings 1 to 6, the first 1,378 runs of the book's 22 chapters (data/lxx/align/1ki-01.tsv to 1ki-06.tsv) and paired each piece to the Swete Greek words no chunk had. The generic checks of every book
// (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align) are in tests/unit/lxx-align-choose.test.ts; here what the pass promised for 1 Kings:
// it re-chose every remainder of its chapters, with Greek positions inside the verse; it dropped no word and no English word; and no English content word of those chapters sits where a tap opens the Verse view but those the sidecar names.
// 1 Kings 7 to 22 are not in the pass yet: their remainders are still the aligner's. When the pinned sources are not on the disk (tests/support/lxx-real-data.ts) the real-data part is skipped and the gate's log says so.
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
const MODELLED = alignFileChapters('1ki');
const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');

describe('the model pass files of 1 Kings', () => {
  it('has one file a chapter, the chapters of the pass (1 to 6), each with a row for a run and every row a model chunk', () => {
    expect(MODELLED).toEqual([1, 2, 3, 4, 5, 6]);
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('1ki', n)), 'utf8'));
      expect(rows.length, `1Ki ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.ref.startsWith(`1ki.${n}:`), row.ref).toBe(true);
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expect1Ki = readExpect('1ki')!;
    expect(Object.keys(expect1Ki.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(expect1Ki.chapters)) {
      expect(chapter.gaps, `1Ki ${n}`).toBe(0);
      expect(chapter.leftovers, `1Ki ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `1Ki ${n}: ${key}`).not.toBe('');
        expect(expect1Ki.reasons[why] ?? why, `1Ki ${n}: ${key}`).not.toBe('');
      }
    }
  });

  it("has no 'other-verse' style reason (those English edge words are LXX2012_SPLITS rows, mw-u2w5klk.877); the English of a neighbouring Greek verse is named under its own edge-1ki key", () => {
    const expect1Ki = readExpect('1ki')!;
    expect(Object.keys(expect1Ki.reasons).filter((k) => /other-verse|previous-verse|next-verse|verse-before|verse-after|greek-in-the/.test(k))).toEqual([]);
  });

  it("keeps the notes file's counts of the three kinds of reason in step with the sidecar", () => {
    const sidecar = readExpect('1ki')!;
    const all = Object.values(sidecar.chapters).flatMap((chapter) => chapter.leftovers ?? []);
    // a 'Lord', 'king' or 'son' has a reason of its own sentence, read against its verse (mw-u2w5klk.349.265, .312): one of the English Brenton adds, or, when its sentence opens '<verse> (edge)', English of a neighbouring Greek verse
    const isEdge = (w: string): boolean => w.startsWith('edge-1ki-') || /^\d+:\d+ \(edge\) /.test(w);
    const edge = all.filter(([, w]) => isEdge(w)).length;
    const second = all.filter(([, w]) => w === 'second-word-1ki').length;
    const added = all.length - edge - second;
    expect(all.filter(([, w]) => !isEdge(w) && w !== 'second-word-1ki' && w !== 'added-1ki' && sidecar.reasons[w] !== undefined), 'no other shared reason').toEqual([]);
    const notes = readFileSync(join('docs', 'lxx-align', '1ki-notes.txt'), 'utf8');
    expect(notes).toContain(`The ${all.length} English content words settled as rendering no Greek word`);
    expect(notes).toContain(`${added} are English Brenton adds`);
    expect(notes).toContain(`${second} are the second word of a phrase`);
    expect(notes).toContain(`${edge} are English of a neighbouring Greek verse`);
  });
});

describe.skipIf(!real.run)('1 Kings with the model pass', () => {
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, '1ki', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    // the whole Old Testament shipped without and with the model pass, once for the run, whichever file asks first (tests/support/lxx-shared-ship.ts)
    const plain = await sharedShip('base');
    const model = await sharedShip('model');
    base = read(plain.dir);
    withModel = read(model.dir);
    stale = model.log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /1Ki\./.test(l));
  }, SHARED_SHIPS_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `1Ki ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `1Ki ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `1Ki ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `1Ki ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `1Ki ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it("drops no word and no English word: the chunks joined are Brenton's whole verse as the aligner had it, and the Greek words are the same", () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `1Ki ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it('applies every fix row it has: none is stale, and each with Greek words is a model chunk of its text', () => {
    let fixes = 0;
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('1ki', n)), 'utf8')).filter((r) => r.run === FIX_RUN);
      fixes += rows.length;
      // a fix row with no Greek (`-`) only lets a Greek word go, and its chunk is joined to the verb after it: it has no chunk of its own text to hold
      for (const r of rows.filter((x) => x.g.length > 0)) {
        const verse = withModel.get(n)!.verses.find((x) => `1ki.${n}:${x.n}` === r.ref)!;
        expect(verse.e.some((c) => fixRowHeld(c, r)), `${r.ref} ${r.text}`).toBe(true);
      }
    }
    expect(fixes).toBeGreaterThan(150);
  });

  const greek = (chapter: number, n: number, re: RegExp): string[] => {
    const verse = withModel.get(chapter)!.verses.find((v) => v.n === n)!;
    const chunk = verse.e.find((c) => re.test(c.t))!;
    expect(chunk, `${chapter}:${n} ${re}`).toBeDefined();
    return chunk.g.map((g) => verse.g[g].t);
  };

  it('gives "cherish" of 1:2 its θάλπουσα and "invited" of 1:26 its ἐκάλεσεν, which the aligner had left bare', () => {
    expect(greek(1, 2, /cherish/)).toEqual(['θάλπουσα']);
    expect(greek(1, 26, /invited/)).toEqual(['ἐκάλεσεν.']);
  });

  it("gives 'lavers,' of 2:35 its τοὺς λουτῆρας and 'keep' of 2:3 its φυλάξεις", () => {
    expect(greek(2, 35, /^lavers,/)).toEqual(['τοὺς', 'λουτῆρας']);
    expect(greek(2, 3, /^keep/)).toEqual(['φυλάξεις']);
  });

  // the Greek words under the chunks that hold the words of `phrase`, so a tap on any of them opens one of these
  const under = (chapter: number, n: number, phrase: string): string[] => {
    const verse = withModel.get(chapter)!.verses.find((v) => v.n === n)!;
    const from = joined(verse).indexOf(phrase);
    expect(from, `${chapter}:${n} holds ${phrase}`).toBeGreaterThanOrEqual(0);
    let at = 0;
    return verse.e.flatMap((chunk) => {
      const start = at;
      at += chunk.t.length + 1;
      return start < from + phrase.length && start + chunk.t.length > from ? chunk.g.map((g) => verse.g[g].t) : [];
    });
  };
  const english = (chapter: number, n: number): string => joined(withModel.get(chapter)!.verses.find((v) => v.n === n)!);

  it("stands 'I go the way of all the earth' in 2:2 on its Greek words, not at the end of 2:1 (mw-u2w5klk.349.483)", () => {
    expect(english(2, 1)).not.toContain('I go the way of all the earth');
    expect(under(2, 2, 'I go the way of all the earth')).toEqual(expect.arrayContaining(['Ἐγώ', 'πορεύομαι', 'ὁδῷ', 'πάσης', 'γῆς·']));
  });

  it("stands 'And Solomon son of David reigned over Israel and Juda in Jerusalem' in 2:46 on its Greek words, not inside 2:35 (mw-u2w5klk.349.483)", () => {
    const sentence = 'And Solomon son of David reigned over Israel and Juda in Jerusalem';
    expect(english(2, 35)).not.toContain(sentence);
    expect(under(2, 46, sentence)).toEqual(expect.arrayContaining(['Σαλωμὼν', 'υἱὸς', 'Δαυεὶδ', 'ἐβασίλευσεν', 'Ἰσραὴλ', 'Ἰουδὰ', 'Ἰερουσαλήμ.']));
  });

  it("stands 'that the king commanded that they should take great and costly stones' in 6:2, not at 6:1 (mw-u2w5klk.349.483)", () => {
    const sentence = 'that the king commanded that they should take great and costly stones';
    expect(english(6, 1)).not.toContain(sentence);
    expect(english(6, 2)).toContain(sentence);
  });
});
