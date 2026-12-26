// tests/unit/lxx-align-choose-lev.test.ts — the model pass over Leviticus (story mw-u2w5klk.349.9, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of Leviticus 1 to 8 (data/lxx/align/lev-01.tsv to lev-08.tsv) and paired each piece to the Swete Greek words no chunk had. The generic checks of every book
// (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align) are in tests/unit/lxx-align-choose.test.ts; here what the pass promised for Leviticus:
// it re-chose every remainder of its chapters, with Greek positions inside the verse; it dropped no word and no English word; and no English content word sits where a tap opens the Verse view but those the sidecar names.
// When the pinned sources are not on the disk (tests/support/lxx-real-data.ts) the real-data part is skipped and the gate's log says so.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Chapter, Verse } from '../../src/data/chapter';
import { alignFileChapters, readExpect } from '../../scripts/lxx/align-expect';
import { ALIGN_CHOICES_DIR, alignChoicesName, answerOf, readModelRows } from '../../scripts/lxx/align-choose';
import { suspectPairs, type Lexicon } from '../../scripts/lxx/align-suspect';
import { OLD_TESTAMENT } from '../../scripts/lxx/report';
import { runShip } from '../../scripts/lxx/ship';
import { pronounMisfits } from '../support/lxx-align-choose';
import { lxxRealData } from '../support/lxx-real-data';
import { sharedShip } from '../support/lxx-shared-ship';
import { HOOK_TIMEOUT_MS, SHARED_SHIPS_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();
const MODELLED = alignFileChapters('lev');
const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');
// a Greek word without its accents and punctuation
const plain = (t: string): string => t.normalize('NFD').replace(/[^\p{L}]/gu, '');
// The verses the shared LXX2012 map moved (mw-u2w5klk.349.130: its 6:4 holds the Greek 4-5 and its 5-7 are the Greek 6-8; its 8:18 holds the Greek 18-19 and its 19-28 are the Greek 20-29): Lev 6:4-9 and 8:18-30 (mw-u2w5klk.349.134).
const MOVED = /^(6:[4-9]|8:(1[89]|2\d|30))(?!\d)/;
describe('the model pass files of Leviticus', () => {
  it('has one file a chapter, the chapters in order from 1, each with a row for a run and every row a model chunk', () => {
    expect(MODELLED.length).toBeGreaterThan(0);
    expect(MODELLED).toEqual(MODELLED.map((_, i) => i + 1));
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('lev', n)), 'utf8'));
      expect(rows.length, `Lev ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expectLev = readExpect('lev')!;
    expect(Object.keys(expectLev.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(expectLev.chapters)) {
      expect(chapter.gaps, `Lev ${n}`).toBe(0);
      expect(chapter.leftovers, `Lev ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `Lev ${n}: ${key}`).not.toBe('');
        expect(expectLev.reasons[why] ?? why, `Lev ${n}: ${key}`).not.toBe('');
      }
    }
  });

  // mw-u2w5klk.876: Brenton's 1:1 (tail), 1:11 (head), 2:9 (mid), 6:4 (tail), 8:18 (tail), 8:19 (tail) and 8:21 (tail) hold the English of the neighbouring Swete verse (LXX2012_SPLITS), so the sidecar's 41 leftovers
  // under 'other-verse-lev-1-8' have their Greek and the reason is gone.
  it("names no leftover of Leviticus whose reason says the English renders the Greek of the neighbouring verse (Brenton's 1:1, 1:11, 2:9, 6:4, 8:18, 8:19 and 8:21 stand at the Greek verse they render)", () => {
    const expectLev = readExpect('lev')!;
    expect(Object.keys(expectLev.reasons).filter((k) => /other-verse|previous-verse|next-verse|greek-in-the/.test(k))).toEqual([]);
    const edge = Object.entries(expectLev.chapters).flatMap(([n, c]) => (c.leftovers ?? []).filter(([, why]) => /other-verse|previous-verse|next-verse|greek-in-the/.test(why)).map(([key]) => `${n}/${key}`));
    expect(edge).toEqual([]);
  });
});

describe.skipIf(!real.run)('Leviticus with the model pass', () => {
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  let notes: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, 'lev', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    // the whole Old Testament shipped without and with the model pass, once for the run, whichever file asks first (tests/support/lxx-shared-ship.ts)
    const plain = await sharedShip('base');
    const model = await sharedShip('model');
    base = read(plain.dir);
    withModel = read(model.dir);
    notes = model.log.filter((l) => /model pass/.test(l) && /Lev\./.test(l));
    stale = notes.filter((l) => /stale|kept|is no run of this chapter/.test(l));
  }, SHARED_SHIPS_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `Lev ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `Lev ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `Lev ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `Lev ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `Lev ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it('drops no word and no English word: the chunks joined are Brenton\'s whole verse as the aligner had it, and the Greek words are the same', () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `Lev ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it('has no note for a run or a row of Lev 6:4-9 or 8:18-30: none stale, none without a choice, none unused', () => {
    expect(notes.filter((l) => /Lev\.(6:[4-9]|8:(1[89]|2\d|30))(?!\d)/.test(l))).toEqual([]);
  });

  it.each([
    [6, 6, 'προβάτων', 'flock'],
    [6, 6, 'ἄμωμον', 'blemish'],
    [6, 7, 'ἐξιλάσεται', 'atonement'],
    [6, 7, 'ἀφεθήσεται', 'forgiven'],
    [8, 20, 'ἐκρεανόμησεν', 'divided'],
    [8, 21, 'ἀνήνεγκεν', 'offered up'],
    [8, 21, 'εὐωδίας', 'sweet smelling'],
    [8, 25, 'βραχίονα', 'shoulder'],
    [8, 26, 'λάγανον', 'cake'],
    [8, 28, 'ἀνήνεγκεν', 'offered'],
    [8, 30, 'στολάς', 'garments'],
    // mw-u2w5klk.876: the English that stood a verse before or after its Greek stands at it
    [1, 2, 'Λάλησον', 'Speak'],
    [1, 2, 'ἐρεῖς', 'say'],
    [1, 10, 'ἐπιθήσει', 'lay'],
    [1, 10, 'κεφαλὴν', 'head'],
    [1, 11, 'σφάξουσιν', 'kill'],
    [1, 11, 'βορρᾶν', 'north'],
    [2, 8, 'προσεγγίσας', 'approach'],
    [2, 8, 'θυσιαστήριον', 'altar'],
    [6, 5, 'ὤμοσεν', 'swore'],
    [6, 5, 'πέμπτον', 'fifth'],
    [8, 19, 'ἔσφαξεν', 'killed'],
    [8, 19, 'προσέχεεν', 'poured'],
    [8, 21, 'ἔπλυνεν', 'washed'],
    [8, 23, 'ἔσφαξεν', 'killed'],
  ])('pairs the English of Leviticus %i:%i with its own Greek verse: %s is under "%s"', (chapter, n, greek, english) => {
    const verse = withModel.get(chapter)!.verses.find((v) => v.n === n)!;
    const word = verse.g.find((w) => plain(w.t) === plain(greek));
    expect(word, `${greek} in Lev ${chapter}:${n}`).toBeDefined();
    expect(word!.e, `${greek} has an English chunk`).toBeDefined();
    expect(verse.e[word!.e!].t).toContain(english);
  });

  // mw-u2w5klk.349.141: in the moved verses the aligner paired the pronouns by their place, so 'his' and 'them' were swapped (a tap on 'his' in 8:27 opened αὐτὰ).
  it.each([
    [6, 6, 'his', ['αὐτοῦ']],
    [6, 6, 'which', ['ὃ', 'αὐτῷ']],
    [6, 7, 'him', ['αὐτοῦ']],
    [6, 7, 'he did', ['ἐποίησεν']],
    [6, 9, 'this', ['αὐτὴ']],
    [6, 9, 'it,', ['αὐτοῦ']],
    // mw-u2w5klk.349.152: the verses the move did not touch, where the aligner paired the pronouns by place
    [6, 17, 'it', ['αὐτὴν']],
    [6, 17, 'to them', ['αὐτοῖς']],
    [6, 20, 'his', ['αὐτοῦ']],
    [6, 20, 'they', []],
    [8, 14, 'his', ['αὐτοῦ']],
    [8, 14, 'their', []],
    [8, 17, 'his dung,', ['κόπρον', 'αὐτοῦ']],
    [8, 17, 'he burnt', ['κατέκαυσεν', 'αὐτὰ']],
    [8, 18, 'his', ['αὐτοῦ']],
    [8, 18, 'their', ['αὐτῶν']],
    [8, 22, 'his', ['αὐτοῦ']],
    [8, 22, 'their', ['αὐτῶν']],
    [8, 23, 'his blood,', ['αἵματος', 'αὐτοῦ']],
    [8, 27, 'his', ['αὐτοῦ']],
    [8, 27, 'them', ['αὐτὰ']],
    [8, 28, 'their', ['αὐτῶν']],
    [8, 28, 'them', ['αὐτὰ']],
    [8, 28, 'it is', ['ἐστιν']],
    // mw-u2w5klk.349.154: the 'of' before 'consecration' held ἀπὸ, the word of 'at' before 'their hands'
    [8, 28, 'of', ['τῆς']],
    [8, 28, 'at', ['ἀπὸ', 'τῶν']],
    // the sweep of the prepositions of the moved verses: 'to' held the verb ἐστιν of 'it is', and 'of' in 8:26 held ἐξ, the word of 'with'
    [8, 28, 'to', []],
    [8, 28, 'is', ['ἐστιν']],
    [8, 21, 'to', []],
    [8, 21, 'it is', ['ἐστιν']],
    [8, 21, 'is a', ['ἐστιν']],
    [8, 26, 'of', ['τῆς']],
    [8, 26, 'with', ['ἐξ']],
  ] as const)('gives the pronoun of Leviticus %i:%i its own Greek word: "%s" holds %j', (chapter, n, english, greek) => {
    const verse = withModel.get(chapter)!.verses.find((v) => v.n === n)!;
    const chunks = verse.e.filter((c) => c.t === english);
    expect(chunks, `one chunk "${english}" in Lev ${chapter}:${n}`).toHaveLength(1);
    expect(chunks[0].g.map((g) => plain(verse.g[g].t))).toEqual(greek.map(plain));
  });

  it('gives no pronoun of Lev 6:4-9 or 8:18-30 an αὐτός of the wrong case or number', () => {
    // what each English pronoun's αὐτός may be, by the case and number of its parsing code (P-GSM)
    const fits: Record<string, RegExp> = { his: /^P-GS[MN]/, its: /^P-GS/, their: /^P-GP/, him: /^P-[GDA]S[MN]/, them: /^P-[GDA]P/ };
    const wrong: string[] = [];
    for (const [chapter, { verses }] of withModel) {
      for (const verse of verses.filter((v) => MOVED.test(`${chapter}:${v.n}`))) {
        for (const chunk of verse.e) {
          const rule = fits[chunk.t.toLowerCase().replace(/[^a-z]/g, '')];
          const held = chunk.g.map((g) => verse.g[g]).filter((w) => w.l === 'αὐτός');
          if (rule && held.length > 0 && !held.some((w) => rule.test(w.p))) wrong.push(`${chapter}:${verse.n} '${chunk.t}' ${held.map((w) => `${w.t} ${w.p}`).join(' ')}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('gives no pronoun of Lev 6:17, 6:20, 8:14 or 8:17 an αὐτός of the wrong case or number (mw-u2w5klk.349.152)', () => {
    const fits: Record<string, RegExp> = { his: /^P-GS[MN]/, its: /^P-GS/, their: /^P-GP/, him: /^P-[GDA]S/, them: /^P-[GDA]P/, it: /^P-[NGDA]S/ };
    const wrong: string[] = [];
    for (const [chapter, n] of [[6, 17], [6, 20], [8, 14], [8, 17]] as const) {
      const verse = withModel.get(chapter)!.verses.find((v) => v.n === n)!;
      for (const chunk of verse.e) {
        const rules = chunk.t.toLowerCase().split(/\s+/).map((w) => fits[w.replace(/[^a-z]/g, '')]).filter(Boolean);
        const held = chunk.g.map((g) => verse.g[g]).filter((w) => w.l === 'αὐτός');
        if (rules.length === 1 && held.length > 0 && !held.some((w) => rules[0].test(w.p))) wrong.push(`${chapter}:${n} '${chunk.t}' ${held.map((w) => `${w.t} ${w.p}`).join(' ')}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  // mw-u2w5klk.349.196: a 'he' chunk held the genitive or dative αὐτός of the 'his' or 'her' after it (align.ts settlePronouns, the table pronounFits)
  it("gives no 'he' chunk of Leviticus 1 to 8 an αὐτός that is not nominative", () => {
    const wrong = [...withModel].flatMap(([n, chapter]) => chapter.verses.flatMap((verse) => pronounMisfits(`${n}:${verse.n}`, verse, ['he', 'she'])));
    expect(wrong).toEqual([]);
  });

  // mw-u2w5klk.349.210: the model pass's own chunks are judged by the table too (Lev 6:9 'it,' held the genitive αὐτοῦ of 'its')
  it("gives no one-pronoun chunk of Leviticus 1 to 8, the model pass's included, an αὐτός of the wrong case or number", () => {
    const wrong = [...withModel].flatMap(([n, chapter]) => chapter.verses.flatMap((verse) => pronounMisfits(`${n}:${verse.n}`, verse)));
    expect(wrong).toEqual([]);
  });

  // mw-u2w5klk.349.197: pronouns of the wrong number or case in Lev 4, 5, 7 and 8
  it.each([
    [4, 14, ['they', 'them']], [4, 20, ['it', 'he', 'they', 'them']], [4, 22, ['his']], [5, 8, ['them']], [5, 6, ['his']], [5, 15, ['his']], [7, 25, ['their', 'his']], [8, 7, ['him']],
    [4, 30, ['his', 'its', 'he']], [7, 10, ['his', 'him']], [7, 11, ['his']], [7, 15, ['his', 'he']], [7, 17, ['his']], [6, 38, ['his']], [8, 11, ['its', 'it']], [1, 12, ['its', 'it']],
  ] as const)('gives no pronoun of Leviticus %i:%i an αὐτός of the wrong case or number: %j', (chapter, n, pronouns) => {
    const verse = withModel.get(chapter)!.verses.find((v) => v.n === n)!;
    expect(pronounMisfits(`${chapter}:${n}`, verse, pronouns)).toEqual([]);
  });

  it.each([
    // the αὐτοῖς that 'it' held in 4:20 is the 'them.' of 'shall be forgiven them.'; 'he' of 4:20's 'he did' joins its verb
    [4, 20, 'them.', ['αὐτοῖς']],
    [4, 20, 'it', []],
    [4, 14, 'them,', ['αὐτοῖς']],
    [4, 22, 'his', []],
    [8, 7, 'him', ['αὐτὸν']],
    [6, 38, 'his.', []],
    [7, 25, 'their', []],
  ] as const)('holds, in Leviticus %i:%i, the Greek of "%s": %j', (chapter, n, english, greek) => {
    const verse = withModel.get(chapter)!.verses.find((v) => v.n === n)!;
    const chunks = verse.e.filter((c) => c.t === english);
    expect(chunks.length, `"${english}" in Lev ${chapter}:${n}`).toBeGreaterThan(0);
    for (const chunk of chunks) expect(chunk.g.map((g) => plain(verse.g[g].t))).toEqual(greek.map(plain));
  });

  it('pairs the English of Leviticus 1:16 "take away" with ἀφελεῖ, where a tap on "away" opened the Verse view', () => {
    const verse = withModel.get(1)!.verses.find((v) => v.n === 16)!;
    const chunk = verse.e.find((c) => /take away/.test(c.t));
    expect(chunk).toBeDefined();
    expect(chunk!.y).toBe('model');
    expect(chunk!.g.map((g) => verse.g[g].t)).toEqual(['ἀφελεῖ']);
  });

  // Story mw-u2w5klk.349.270: the aligner's pairs after 'Boil the flesh' of 8:31 ran crossed ('tabernacle' on αὐλῇ, 'of' and 'the' on τῆς and τοῦ, the 'the' of 'the Lord saying' on τῆς).
  it.each([
    ['tent', ['αὐλῇ']],
    ['tabernacle', ['σκηνῆς']],
    ['of witness', ['τοῦ', 'μαρτυρίου']],
    ['of consecration,', ['τῆς', 'τελειώσεως']],
  ] as const)('pairs Leviticus 8:31 "%s" with %j', (english, greek) => {
    const verse = withModel.get(8)!.verses.find((v) => v.n === 31)!;
    const chunk = verse.e.find((c) => c.t === english);
    expect(chunk, `"${english}" in Lev 8:31`).toBeDefined();
    expect(chunk!.g.map((g) => plain(verse.g[g].t))).toEqual(greek.map(plain));
  });

  it("gives the 'the' of Leviticus 8:31's 'the Lord saying' no Greek word, and τῆς (word 32) only to 'of consecration,'", () => {
    const verse = withModel.get(8)!.verses.find((v) => v.n === 31)!;
    const lord = verse.e.find((c) => /\bLord\b/.test(c.t));
    expect(lord).toBeDefined();
    expect(lord!.g).toEqual([]);
    expect(verse.e.filter((c) => c.g.includes(32)).map((c) => c.t)).toEqual(['of consecration,']);
    expect(verse.e.filter((c) => c.g.includes(15)).map((c) => c.t)).toEqual(['of the']);
  });

  // The same story's sweep of the aligner's pairs in Leviticus 8: 'him' of 'girded him' stood on the αὐτὸν of 'put on him' and the reverse; 'put it' of 8:15 took the αὐτοῦ of 'upon it.'; 'the' of 8:33 stood on τοῦ.
  it.each([
    [7, 'girded him', ['ἔζωσεν', 'αὐτοὺς']],
    [7, 'put on him the ephod;', ['ἐπέθηκεν', 'ἐπ᾽', 'αὐτὸν', 'τὴν', 'ἐπωμίδα,', 'αὐτὸν', 'τῆς', 'αὐτὸν', 'ἐν']],
    [15, 'put it', ['ἐπέθηκεν']],
    [15, 'it.', ['αὐτοῦ']],
    [33, 'of the', ['τῆς']],
    [33, 'of witness', ['τοῦ', 'μαρτυρίου']],
  ] as const)('pairs Leviticus 8:%i "%s" with exactly %j', (n, english, greek) => {
    const verse = withModel.get(8)!.verses.find((v) => v.n === n)!;
    const chunk = verse.e.find((c) => c.t === english);
    expect(chunk, `"${english}" in Lev 8:${n}`).toBeDefined();
    expect(chunk!.g.map((g) => plain(verse.g[g].t))).toEqual(greek.map(plain));
  });

  // Story mw-u2w5klk.349.278 (the finding of mw-u2w5klk.349.270): in 8:11 'all things on it' renders πάντα τὰ σκεύη αὐτοῦ and 'all its furniture' πάντα τὰ ἐν αὐτῇ; the aligner had put 'its' on αὐτοῦ (19) and 'furniture' on τὰ (36).
  it.each([
    ['on it,', ['αὐτοῦ']],
    ['all its furniture,', ['πάντα', 'τὰ', 'ἐν', 'αὐτῇ']],
  ] as const)('pairs Leviticus 8:11 "%s" with exactly %j', (english, greek) => {
    const verse = withModel.get(8)!.verses.find((v) => v.n === 11)!;
    const chunk = verse.e.find((c) => c.t === english);
    expect(chunk, `"${english}" in Lev 8:11`).toBeDefined();
    expect(chunk!.g.map((g) => plain(verse.g[g].t))).toEqual(greek.map(plain));
  });
});

// Story mw-u2w5klk.349.277: Lev 8:21 'for' on εἰς (a burnt offering 'for' a sweet savour) was a suspect pair with no row, so the chapter's listing said 64 of 65 answered.
describe.skipIf(!real.run)('the suspect pairs of the aligner in Leviticus 1 to 8', () => {
  const suspects = new Map<number, ReturnType<typeof suspectPairs>>();
  let runsDir = '';
  beforeAll(async () => {
    runsDir = mkdtempSync(join(tmpdir(), 'lampas-lxx-lev-runs-'));
    await runShip(['--out', runsDir], { rawDir: real.rawDir, morpheusDir: real.morpheusDir, alignDir: '', runsOnly: true, books: OLD_TESTAMENT.filter(([code]) => code === 'Lev'), log: () => undefined });
    const lexicon = JSON.parse(readFileSync(join(runsDir, 'lexicon-grc-lxx.json'), 'utf8')) as Lexicon;
    for (const n of MODELLED) suspects.set(n, suspectPairs(JSON.parse(readFileSync(join(runsDir, 'lev', `${n}.json`), 'utf8')) as Chapter, lexicon));
  }, 10 * HOOK_TIMEOUT_MS);
  afterAll(() => rmSync(runsDir, { recursive: true, force: true }), HOOK_TIMEOUT_MS);

  it("has an `ok` row or a `fix` row in the chapter's file for every one, Lev 8:21 'for' on εἰς included", () => {
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('lev', n)), 'utf8'));
      const open = suspects.get(n)!.filter((x) => answerOf(x, rows) === undefined).map((x) => `${x.ref} @${x.g} ${x.text}`);
      expect(open, `Lev ${n} unanswered`).toEqual([]);
    }
    const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('lev', 8)), 'utf8'));
    const forPair = suspects.get(8)!.find((x) => x.ref.endsWith(':21') && x.text === 'for');
    expect(forPair, "'for' of 8:21 is a suspect pair of the aligner").toBeDefined();
    expect(answerOf(forPair!, rows)).toBe('ok');
  });
});
