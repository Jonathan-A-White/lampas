// tests/unit/lxx-align-choose-2ki.test.ts — the model pass over 2 Kings (story mw-u2w5klk.349.173, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of 2 Kings 1 and 3 to 7, 1,321 runs of the book's shipped chapters (data/lxx/align/2ki-01.tsv, 2ki-03.tsv to 2ki-07.tsv; chapter 2 was not shipped then: ἀφφώ, 2Ki.2:14#20, had a parsing
// Lampas could not put in words; it ships since mw-u2w5klk.349.420, and its pass, 186 runs, is data/lxx/align/2ki-02.tsv of story mw-u2w5klk.349.422) and paired each piece to the Swete Greek words no chunk had. The generic checks of every book (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under
// docs/lxx-align) are in tests/unit/lxx-align-choose.test.ts; here what the pass promised for 2 Kings: it re-chose every remainder of its chapters, with Greek positions inside the verse; it dropped no word and no English word;
// and no English content word of those chapters sits where a tap opens the Verse view but those the sidecar names. 2 Kings 8 to 25 are not in the pass yet: their remainders are still the aligner's.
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
const MODELLED = alignFileChapters('2ki');
const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');

describe('the model pass files of 2 Kings', () => {
  it('has one file a chapter, the chapters of the passes (1 to 7), each with a row for a run and every row a model chunk', () => {
    expect(MODELLED).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('2ki', n)), 'utf8'));
      expect(rows.length, `2Ki ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.ref.startsWith(`2ki.${n}:`), row.ref).toBe(true);
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expect2Ki = readExpect('2ki')!;
    expect(Object.keys(expect2Ki.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(expect2Ki.chapters)) {
      expect(chapter.gaps, `2Ki ${n}`).toBe(0);
      expect(chapter.leftovers, `2Ki ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `2Ki ${n}: ${key}`).not.toBe('');
        expect(expect2Ki.reasons[why] ?? why, `2Ki ${n}: ${key}`).not.toBe('');
      }
    }
  });

  it('leaves no verse-edge English as a leftover at 5:17, 5:26 or 6:3 (bug mw-u2w5klk.349.419: LXX2012_SPLITS moves it to its Greek verse)', () => {
    const edge = Object.values(readExpect('2ki')!.chapters)
      .flatMap((chapter) => chapter.leftovers ?? [])
      .filter(([key, why]) => /^(5:17|5:26|6:3):/.test(key) && /of the Greek 5:(18|25)|Swete's (5:18|5:25|6:2)/.test(why));
    expect(edge).toEqual([]);
  });

  it("keeps the notes file's counts of the three kinds of reason in step with the sidecar", () => {
    const sidecar = readExpect('2ki')!;
    const all = Object.values(sidecar.chapters).flatMap((chapter) => chapter.leftovers ?? []);
    const kind = (why: string): number => all.filter(([, w]) => w === why).length;
    // a reason of its own sentence names a word Brenton supplies for what the Greek leaves understood (the 'Lord' of 6:20, the 'king' of 1:7)
    const own = all.filter(([, w]) => !(w in sidecar.reasons)).length;
    expect(kind('added-2ki') + kind('second-word-2ki') + own, 'every leftover has a reason').toBe(all.length);
    const notes = readFileSync(join('docs', 'lxx-align', '2ki-notes.txt'), 'utf8');
    expect(notes).toContain(`The ${all.length} English content words settled as rendering no Greek word`);
    expect(notes).toContain(`${kind('added-2ki')} are English Brenton adds`);
    expect(notes).toContain(`${kind('second-word-2ki')} are the second word of a phrase`);
    expect(notes).toContain(`${own} have a reason of their own`);
  });
});

describe.skipIf(!real.run)('2 Kings with the model pass', () => {
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, '2ki', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    // the whole Old Testament shipped without and with the model pass, once for the run, whichever file asks first (tests/support/lxx-shared-ship.ts)
    const plain = await sharedShip('base');
    const model = await sharedShip('model');
    base = read(plain.dir);
    withModel = read(model.dir);
    stale = model.log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /2Ki\./.test(l));
  }, SHARED_SHIPS_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `2Ki ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `2Ki ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `2Ki ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `2Ki ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `2Ki ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it("drops no word and no English word: the chunks joined are Brenton's whole verse as the aligner had it, and the Greek words are the same", () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `2Ki ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it('applies every fix row it has: none is stale, and each with Greek words is a model chunk of its text', () => {
    let fixes = 0;
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('2ki', n)), 'utf8')).filter((r) => r.run === FIX_RUN);
      fixes += rows.length;
      // a fix row with no Greek (`-`) only lets a Greek word go, and its chunk is joined to the verb after it: it has no chunk of its own text to hold
      for (const r of rows.filter((x) => x.g.length > 0)) {
        const verse = withModel.get(n)!.verses.find((x) => `2ki.${n}:${x.n}` === r.ref)!;
        expect(verse.e.some((c) => fixRowHeld(c, r)), `${r.ref} ${r.text}`).toBe(true);
      }
    }
    expect(fixes).toBeGreaterThan(100);
  });

  // bug mw-u2w5klk.349.419: Brenton's verse edge is not Swete's at three places, so English stood a verse from its Greek and 13 words of 5:25 had none (tvtms.ts LXX2012_SPLITS)
  const english = (chapter: number, n: number): string => joined(withModel.get(chapter)!.verses.find((v) => v.n === n)!);

  it('stands "by reason of this thing." at 5:18, "Whence come you, Giezi? ..." at 5:25 and "And he said, Go." at 6:2', () => {
    expect(english(5, 17)).toMatch(/only to the Lord$/);
    expect(english(5, 18)).toMatch(/^by reason of this thing\. And/);
    expect(english(5, 25)).toMatch(/said to him, Whence come you, Giezi\? and Giezi said, Your servant has not been hither or there\.$/);
    expect(english(5, 26)).toMatch(/^And Elisaie said to him,/);
    expect(english(6, 2)).toMatch(/habitation there\. And he said, Go\.$/);
    expect(english(6, 3)).toMatch(/^And one of them said gently,/);
  });

  it('gives the Greek words of those three pieces their English (τῷ ῥήματι τούτῳ, Πόθεν Γιεζεί ... ἔνθα καὶ ἔνθα, καὶ εἶπεν Δεῦτε)', () => {
    const unpaired = (chapter: number, n: number, from: number, to: number): string[] =>
      withModel
        .get(chapter)!
        .verses.find((v) => v.n === n)!
        .g.slice(from, to + 1)
        .filter((w) => w.e === undefined)
        .map((w) => w.t);
    expect(unpaired(5, 18, 0, 2)).toEqual([]);
    expect(unpaired(5, 25, 14, 26)).toEqual([]);
    expect(unpaired(6, 2, 19, 21)).toEqual([]);
  });

  const greek = (chapter: number, n: number, re: RegExp): string[] => {
    const verse = withModel.get(chapter)!.verses.find((v) => v.n === n)!;
    const chunk = verse.e.find((c) => re.test(c.t))!;
    expect(chunk, `${chapter}:${n} ${re}`).toBeDefined();
    return chunk.g.map((g) => verse.g[g].t);
  };

  it('gives "it came to pass," of 3:5 its ἐγένετο, as one chunk (the aligner had put "to" on it)', () => {
    expect(greek(3, 5, /came to pass/)).toEqual(['ἐγένετο']);
  });

  it('gives "broke them in pieces:" of 1:18 its συνέτριψεν and αὐτάς, and "joined to the sins" its four words (the aligner had put "to" on ἐπὶ)', () => {
    expect(greek(1, 18, /^broke them in pieces/)).toEqual(['συνέτριψεν', 'αὐτάς·']);
    expect(greek(1, 18, /^joined to the sins/)).toEqual(['ἐν', 'ταῖς', 'ἁμαρτίαις', 'ἐκολλήθη,']);
  });

  it('gives "and his eyes" of 4:34 its καὶ, ὀφθαλμοὺς and αὐτοῦ, which the aligner had crossed with the pronouns of the mouths and the hands', () => {
    expect(greek(4, 34, /^and his eyes/)).toEqual(['καὶ', 'ὀφθαλμοὺς', 'αὐτοῦ']);
  });

  it('gives "Come down quickly." of 1:11 its Ταχέως and κατάβηθι, and "chronicles" of 1:18 its λόγων and ἡμερῶν', () => {
    expect(greek(1, 11, /^Come down quickly/)).toEqual(['Ταχέως', 'κατάβηθι.']);
    expect(greek(1, 18, /^chronicles/)).toEqual(['λόγων', 'ἡμερῶν']);
  });

  it('gives 2:2 "I pray you;" its δὴ, "your" its σου and "so" its καὶ (the aligner had crossed the three, mw-u2w5klk.349.422)', () => {
    expect(greek(2, 2, /^I pray you/)).toEqual(['δὴ']);
    expect(greek(2, 2, /^your$/)).toEqual(['σου,']);
    expect(greek(2, 2, /^so$/)).toEqual(['καὶ']);
  });

  it('gives "returned thence" of 2:25 its ἐκεῖθεν and ἐπέστρεψεν, and "of them." of 2:24 its ἀπ᾽ αὐτῶν', () => {
    expect(greek(2, 25, /^returned thence/)).toEqual(['ἐκεῖθεν', 'ἐπέστρεψεν']);
    expect(greek(2, 24, /^of them\./)).toEqual(['ἀπ᾽', 'αὐτῶν']);
  });
});
