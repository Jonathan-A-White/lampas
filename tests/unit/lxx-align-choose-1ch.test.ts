// tests/unit/lxx-align-choose-1ch.test.ts — the model pass over 1 Chronicles (story mw-u2w5klk.349.174, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of 1 Chronicles 1 to 8, the first 1,347 runs of the book's shipped chapters (data/lxx/align/1ch-01.tsv to 1ch-08.tsv), and paired each piece to the Swete Greek words no chunk had. The generic
// checks of every book (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align) are in tests/unit/lxx-align-choose.test.ts; here what the pass promised for 1 Chronicles:
// it re-chose every remainder of its chapters, with Greek positions inside the verse; it dropped no word and no English word; and no English content word of those chapters sits where a tap opens the Verse view but those the sidecar names.
// Story mw-u2w5klk.349.434 took the next batch, chapters 9 to 18 (16 ships since mw-u2w5klk.349.435). 1 Chronicles 19 on are not in the pass yet: their remainders are still the aligner's.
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
const MODELLED = alignFileChapters('1ch');
const CHAPTERS = Array.from({ length: 18 }, (_, i) => i + 1);
const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');

describe('the model pass files of 1 Chronicles', () => {
  it('has one file a chapter, the chapters of the passes (1 to 18), each with a row for a run and every row a model chunk', () => {
    expect(MODELLED).toEqual(CHAPTERS);
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('1ch', n)), 'utf8'));
      expect(rows.length, `1Ch ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.ref.startsWith(`1ch.${n}:`), row.ref).toBe(true);
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expect1Ch = readExpect('1ch')!;
    expect(Object.keys(expect1Ch.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(expect1Ch.chapters)) {
      expect(chapter.gaps, `1Ch ${n}`).toBe(0);
      expect(chapter.leftovers, `1Ch ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `1Ch ${n}: ${key}`).not.toBe('');
        expect(expect1Ch.reasons[why] ?? why, `1Ch ${n}: ${key}`).not.toBe('');
      }
    }
  });

  it("keeps the notes file's counts of the three kinds of reason in step with the sidecar", () => {
    const sidecar = readExpect('1ch')!;
    const all = Object.values(sidecar.chapters).flatMap((chapter) => chapter.leftovers ?? []);
    const kind = (why: string): number => all.filter(([, w]) => w === why).length;
    // a reason of its own sentence names a verse edge (the Greek of the verse beside it: 1Ch 1:48-49, 2:2) or a word such as 'son' the Greek of its verse does not have
    const own = all.filter(([, w]) => !(w in sidecar.reasons)).length;
    expect(kind('added-1ch') + kind('second-word-1ch') + own, 'every leftover has a reason').toBe(all.length);
    const notes = readFileSync(join('docs', 'lxx-align', '1ch-notes.txt'), 'utf8');
    expect(notes).toContain(`The ${all.length} English content words settled as rendering no Greek word`);
    expect(notes).toContain(`${kind('added-1ch')} are English Brenton adds`);
    expect(notes).toContain(`${kind('second-word-1ch')} are the second word of a phrase`);
    expect(notes).toContain(`${own} have a reason of their own`);
  });
});

describe.skipIf(!real.run)('1 Chronicles with the model pass', () => {
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, '1ch', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    // the whole Old Testament shipped without and with the model pass, once for the run, whichever file asks first (tests/support/lxx-shared-ship.ts)
    const plain = await sharedShip('base');
    const model = await sharedShip('model');
    base = read(plain.dir);
    withModel = read(model.dir);
    stale = model.log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /1Ch\./.test(l));
  }, SHARED_SHIPS_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `1Ch ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `1Ch ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `1Ch ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `1Ch ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `1Ch ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it("drops no word and no English word: the chunks joined are Brenton's whole verse as the aligner had it, and the Greek words are the same", () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `1Ch ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it('applies every fix row it has: none is stale, and each with Greek words is a model chunk of its text', () => {
    let fixes = 0;
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('1ch', n)), 'utf8')).filter((r) => r.run === FIX_RUN);
      fixes += rows.length;
      // a fix row with no Greek (`-`) only lets a Greek word go, and its chunk is joined to the verb after it: it has no chunk of its own text to hold
      for (const r of rows.filter((x) => x.g.length > 0)) {
        const verse = withModel.get(n)!.verses.find((x) => `1ch.${n}:${x.n}` === r.ref)!;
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

  it('gives "of the land of the" of 1:45 its ἐκ, τῆς and γῆς, and "Asom" the Ἁσόμ', () => {
    expect(greek(1, 45, /^of the land of the/)).toEqual(['ἐκ', 'τῆς', 'γῆς']);
    expect(greek(1, 45, /^Asom/)).toEqual(['Ἁσὸμ']);
  });

  it('gives "Esrom" of 2:9 the Ἑσερὼν it names (the aligner had put it on the last name of the verse)', () => {
    expect(greek(2, 9, /^Esrom/)).toEqual(['Ἑσερὼν']);
    expect(greek(2, 9, /^Aram/)).toEqual(['Ῥὰμ', 'Ἀράμ.']);
  });

  it('gives "asses," of 5:21 its ὄνους and "two thousand" its δισχιλίους (the aligner had put "two" on ὄνους)', () => {
    expect(greek(5, 21, /^two thousand/)).toEqual(['δισχιλίους,']);
    expect(greek(5, 21, /^asses/)).toEqual(['ὄνους']);
  });

  it('gives "David" of 6:31 its Δαυεὶδ and "set" its κατέστησεν (the aligner had crossed them)', () => {
    expect(greek(6, 31, /^David/)).toEqual(['Δαυεὶδ']);
    expect(greek(6, 31, /^set/)).toEqual(['κατέστησεν']);
  });

  it('gives "appointed ones" of 9:2 their δεδομένοι and "the Levites" their Λευεῖται', () => {
    expect(greek(9, 2, /appointed/)).toContain('δεδομένοι.');
    expect(greek(9, 2, /Levites/)).toContain('Λευεῖται,');
  });

  it('gives the "Amen" of 16:36, in the chapter that ships since mw-u2w5klk.349.435, its Ἀμήν', () => {
    expect(greek(16, 36, /Amen/)).toEqual(['Ἀμήν.']);
  });

  it('gives "her suburbs," of 6:57 their περισπόρια', () => {
    expect(greek(6, 57, /^suburbs/)).toEqual(['τὰ', 'περισπόρια']);
  });

  it('gives "his brethren" of 7:22 its ἀδελφοὶ and αὐτῶν, one chunk, as the pronoun alone does not agree with αὐτῶν', () => {
    expect(greek(7, 22, /^his brethren/)).toEqual(['ἀδελφοὶ', 'αὐτῶν']);
  });

  // mw-u2w5klk.349.430: Swete tells 1:47-49 twice over and puts Brenton's Sebla and Saul under 1:51 (καὶ ἐβασίλευσεν ἀντ᾽ αὐτοῦ Σαμαὰ ἐκ Μασέκκας ... καὶ ἀπέθανεν Σαούλ); LXX2012_SPLITS stands the English there
  const verseOf = (chapter: number, n: number): Verse => withModel.get(chapter)!.verses.find((v) => v.n === n)!;
  const greekOf = (verse: Verse, word: string): string[] => verse.e.find((c) => c.t.split(/\s+/).includes(word))?.g.map((g) => verse.g[g].t) ?? [];

  it("stands Brenton's Sebla and Saul of 1:47-49 on Swete's 1:51, where their Greek is (mw-u2w5klk.349.430)", () => {
    const at = verseOf(1, 51);
    expect(joined(at).startsWith('Sebla of Masecca And Sebla died, and Saul of Rhoboth by the river reigned in his stead. And Saul died, and The princes of Edom:'), joined(at)).toBe(true);
    expect(greekOf(at, 'Masecca')).toContain('Μασέκκας·');
    expect(greekOf(at, 'Rhoboth')).toContain('Ῥοβὼθ');
    expect(greekOf(at, 'river')).toContain('ποταμόν.');
    expect(greekOf(at, 'Saul')).toContain('Σαοὺλ');
    expect(joined(verseOf(1, 47))).not.toContain('Sebla');
    expect(joined(verseOf(1, 49)).startsWith('Balaennor'), joined(verseOf(1, 49))).toBe(true);
  });

  // mw-u2w5klk.349.484: Swete's 4:36 ends 'καὶ Ἀσιὰ υἱοὶ Ἀωσὰλ υἱοῦ Σαφάλ', shorter than Brenton's list: the aligner had put 'Jediel,' on υἱοὶ and 'Ismael,' on Ἀωσὰλ, which stands where Zuza does, before 'son of Saphal'
  it("gives Zuza of 4:36 the Ἀωσὰλ before 'son of Saphal', and 'Jediel,' and 'Ismael,' no Greek word (mw-u2w5klk.349.484)", () => {
    const at = verseOf(4, 36);
    expect(greekOf(at, 'Zuza')).toEqual(['Ἀωσὰλ']);
    for (const name of ['Jediel,', 'Ismael,', 'Banaias;']) {
      expect(at.e.some((c) => c.t.split(/\s+/).includes(name)), name).toBe(true);
      expect(greekOf(at, name), name).toEqual([]);
    }
    expect(greekOf(at, 'Asaia,')).toEqual(['Ἀσιὰ']);
    expect(greekOf(at, 'Saphai,')).toEqual(['Σαφὰλ']);
    // υἱοὶ is left with no English of its own: it shares 'son' with υἱοῦ
    expect(greekOf(at, 'son')).toEqual(['υἱοὶ', 'υἱοῦ']);
  });

  it('stands the names Brenton counts a verse late at the verse of their Greek (1:53, 2:2, 4:37, 6:42, 6:46, 8:1, 8:21, 11:4; mw-u2w5klk.349.430)', () => {
    for (const [c, v, word, greekWord] of [
      [1, 54, 'Magediel,', 'Μεδιήλ,'],
      [2, 1, 'Ruben,', 'Ῥουβήν,'],
      [2, 1, 'Zabulon,', 'Ζαβουλών,'],
      [4, 36, 'Saphai,', 'Σαφὰλ'],
      [6, 41, 'Adai,', 'Ἀζειὰ'],
      [6, 45, 'Amessias,', 'Ἀμεσσειὰ'],
      [8, 2, 'Noa', 'Ἰωὰ'],
      [8, 20, 'Elieli,', 'Ἐλιηλεὶ'],
      [11, 5, 'David,', 'Δαυεὶδ'],
    ] as const) expect(greekOf(verseOf(c, v), word), `1Ch ${c}:${v} ${word}`).toContain(greekWord);
  });
});
