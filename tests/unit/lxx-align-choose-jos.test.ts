// tests/unit/lxx-align-choose-lev.test.ts — the model pass over Joshua (story mw-u2w5klk.349.12, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of Joshua 1 to 8 (data/lxx/align/jos-01.tsv to jos-16.tsv) and paired each piece to the Swete Greek words no chunk had. The generic checks of every book
// (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align) are in tests/unit/lxx-align-choose.test.ts; here what the pass promised for Joshua:
// it re-chose every remainder of its chapters, with Greek positions inside the verse; it dropped no word and no English word; and no English content word sits where a tap opens the Verse view but those the sidecar names.
// When the pinned sources are not on the disk (tests/support/lxx-real-data.ts) the real-data part is skipped and the gate's log says so.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Chapter, Verse } from '../../src/data/chapter';
import { alignFileChapters, readExpect } from '../../scripts/lxx/align-expect';
import { ALIGN_CHOICES_DIR, alignChoicesName, answerOf, readModelRows } from '../../scripts/lxx/align-choose';
import { suspectPairs, type Lexicon } from '../../scripts/lxx/align-suspect';
import { OLD_TESTAMENT } from '../../scripts/lxx/report';
import { runShip } from '../../scripts/lxx/ship';
import { buildMaps } from '../../scripts/data/tvtms';
import { parseUsfm, usfmFileOf } from '../../scripts/data/lxx2012';
import { SWETE, SWETE_VERSIFICATION, SWETE_WORDS, pinnedPath } from '../../scripts/lxx/sources';
import { sweteVerses, verseSetGaps } from '../../scripts/lxx/versesets';
import { lxxRealData } from '../support/lxx-real-data';
import { sharedShip } from '../support/lxx-shared-ship';
import { HOOK_TIMEOUT_MS, SHARED_SHIPS_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();
const sources = { rawDir: real.rawDir, morpheusDir: real.morpheusDir };
const MODELLED = alignFileChapters('jos');
const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');

describe('the model pass files of Joshua', () => {
  // The chapters of the first pass (1 to 8, 13 and 16) must keep their files; a later chapter story adds its tsv and its sidecar and edits no list here (mw-u2w5klk.349.284).
  it('has one file a chapter, at least the chapters of the pass (1 to 8, 13 and 16), each with a row for a run and every row a model chunk', () => {
    expect(MODELLED.length).toBeGreaterThan(0);
    expect(MODELLED).toEqual(expect.arrayContaining([1, 2, 3, 4, 5, 6, 7, 8, 13, 16]));
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('jos', n)), 'utf8'));
      expect(rows.length, `Jos ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expectJos = readExpect('jos')!;
    expect(Object.keys(expectJos.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(expectJos.chapters)) {
      expect(chapter.gaps, `Jos ${n}`).toBe(0);
      expect(chapter.leftovers, `Jos ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `Jos ${n}: ${key}`).not.toBe('');
        expect(expectJos.reasons[why] ?? why, `Jos ${n}: ${key}`).not.toBe('');
      }
    }
  });
});

describe.skipIf(!real.run)('Joshua with the model pass', () => {
  let modelDir = '';
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, 'jos', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    // the whole Old Testament shipped without and with the model pass, once for the run, whichever file asks first (tests/support/lxx-shared-ship.ts)
    const plain = await sharedShip('base');
    const model = await sharedShip('model');
    modelDir = model.dir;
    base = read(plain.dir);
    withModel = read(model.dir);
    stale = model.log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /Jos\./.test(l));
  }, SHARED_SHIPS_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `Jos ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `Jos ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `Jos ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `Jos ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `Jos ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it('drops no word and no English word: the chunks joined are Brenton\'s whole verse as the aligner had it, and the Greek words are the same', () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `Jos ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  // Story mw-u2w5klk.349.130: LXX2012's Joshua 6:7 and 6:8 are each the other's in Swete's order, so 'Charge the people' stood under 'καὶ ἑπτὰ ἱερεῖς' and 'let seven priests' under Παραγγείλατε.
  it.each([
    [7, 'Charge', 'Παραγγείλατε'],
    [7, 'let your men of war', 'μάχιμοι'],
    [7, 'go round,', 'περιελθεῖν'],
    [8, 'proceed thus before', 'παρελθέτωσαν'],
    [8, 'proceed thus before', 'ὡσαύτως'],
  ])('Joshua 6:%i: the chunk "%s" renders %s', (n, text, greek) => {
    const verse = withModel.get(6)!.verses.find((x) => x.n === n)!;
    const chunk = verse.e.find((c) => c.t === text);
    expect(chunk, `Jos 6:${n} ${text}`).toBeDefined();
    expect(chunk!.g.map((g) => verse.g[g].t.replace(/[.,;·:]+$/, ''))).toContain(greek);
    expect(verse.g.filter((w) => w.e === undefined).map((w) => w.t)).toEqual([]); // 6:7's καὶ εἶπεν αὐτοῖς λέγων are Brenton's 'and spoke to them, saying,' (mw-u2w5klk.349.430)
  });

  it('leaves no English word of Joshua 6:7 or 6:8 in the sidecar as one whose Greek is in the other verse', () => {
    const left = readExpect('jos')!.chapters['6'].leftovers!.map(([key]) => key);
    expect(left.filter((key) => /^6:[78]:/.test(key))).toEqual([]);
  });

  // Story mw-u2w5klk.349.146: LXX2012's Joshua 5 has 16 verses and Swete's 15, so 'Joshua fell on his face' stood under Λῦσαι τὸ ὑπόδημα and 'Loose your shoe' was shown nowhere.
  it.each([
    [14, 'fell', 'ἔπεσεν'],
    [14, 'servant?', 'οἰκέτῃ'],
    [14, 'command', 'προστάσσεις'],
    [15, 'Loose', 'Λῦσαι'],
    [15, 'shoe', 'ὑπόδημα'],
  ])('Joshua 5:%i: the chunk holding "%s" renders %s', (n, words, greek) => {
    const verse = withModel.get(5)!.verses.find((x) => x.n === n)!;
    const chunk = verse.e.find((c) => c.t.includes(words));
    expect(chunk, `Jos 5:${n} ${words}`).toBeDefined();
    expect(chunk!.g.map((g) => verse.g[g].t.replace(/[.,;·:]+$/, ''))).toContain(greek);
  });

  it('leaves no English word of Joshua 5:14 or 5:15 in the sidecar as one whose Greek is in the other verse', () => {
    const left = readExpect('jos')!.chapters['5'].leftovers!.filter(([key, why]) => /^5:1[45]:/.test(key) && why === 'other-verse-jos');
    expect(left).toEqual([]);
  });

  // Story mw-u2w5klk.349.155: in Joshua 5:13 the aligner paired 'drew' (of 'drew near') to ἐσπασμένη 'drawn' and 'he' (of 'that he looked up') to αὐτοῦ of 'in his hand'.
  it('Joshua 5:13: ἐσπασμένη goes with "drawn", not "drew"; "drew near" renders προσελθών; αὐτοῦ of "in his hand" goes with "his", not "he"', () => {
    const verse = withModel.get(5)!.verses.find((x) => x.n === 13)!;
    const greekOf = (c: { g: number[] }): string[] => c.g.map((g) => verse.g[g].t.replace(/[.,;·:]+$/, ''));
    const drew = verse.e.find((c) => /\bdrew\b/.test(c.t))!;
    expect(drew).toBeDefined();
    expect(greekOf(drew)).not.toContain('ἐσπασμένη');
    expect(greekOf(drew)).toContain('προσελθὼν');
    expect(greekOf(verse.e.find((c) => /\bdrawn\b/.test(c.t))!)).toContain('ἐσπασμένη');
    // 'he' renders no Greek word; it stands in the chunk of its verb ('he looked up' on ἀναβλέψας, story mw-u2w5klk.349.275, which gave 'looked up' its Greek), never with the αὐτοῦ of 'in his hand'
    const he = verse.e.find((c) => /^he\b/.test(c.t))!;
    expect(he).toBeDefined();
    expect(greekOf(he)).toEqual(['ἀναβλέψας']);
    const his = verse.e.find((c) => c.t === 'his')!;
    expect(greekOf(his)).toContain('αὐτοῦ');
  });

  // Story mw-u2w5klk.349.213: in Joshua 8:18 'stretched out his hand and his spear' the aligner gave αὐτοῦ (after χεῖρα) to the 'his' of 'his spear'; it is the first 'his', of 'his hand', that renders it.
  it('Joshua 8:18: αὐτοῦ goes with the first "his" (of "his hand"), before the hand, not with the "his" of "his spear"', () => {
    const verse = withModel.get(8)!.verses.find((x) => x.n === 18)!;
    const at = (word: string): number => verse.g.findIndex((w) => w.t.replace(/[.,;·:]+$/, '') === word);
    const hand = verse.e.findIndex((c) => c.g.includes(at('χεῖρα')));
    const owner = verse.e.findIndex((c) => c.g.includes(at('αὐτοῦ')));
    expect(hand).toBeGreaterThan(-1);
    expect(owner).toBeGreaterThan(-1);
    expect(verse.e[owner].t).toMatch(/\bhis\b/);
    expect(owner).toBeLessThan(hand);
    const spear = verse.e.findIndex((c, i) => i > hand && /\bhis\b/.test(c.t));
    expect(spear).toBeGreaterThan(hand);
    expect(verse.e[spear].g).toEqual([]);
  });

  // Story mw-u2w5klk.349.319: in Joshua 4:7 'when it passed it' the aligner put the first 'it' on οὗτοι (@27), the 'these' of 'these stones'; διέβαινεν has no subject word, and οὗτοι belongs to 'these'.
  it("Joshua 4:7: the first 'it' of 'when it passed it' renders no Greek word; οὗτοι (27) goes with 'these' of 'these stones'", () => {
    const verse = withModel.get(4)!.verses.find((v) => v.n === 7)!;
    const greekOf = (c: { g: number[] }): string[] => c.g.map((g) => verse.g[g].t.replace(/[.,;·:]+$/, ''));
    const when = verse.e.findIndex((c) => c.t === 'when');
    // the ship joins the Greekless 'it' to the verb after it ('it passed', as 'he looked up' of 5:13): the chunk holds διέβαινεν (21) and no οὗτοι
    const it = verse.e[when + 1];
    expect(it.t).toMatch(/^it\b/);
    expect(greekOf(it)).toEqual(['διέβαινεν']);
    const these = verse.e.find((c) => c.t === 'these')!;
    expect(these).toBeDefined();
    expect(greekOf(these)).toContain('οὗτοι');
    expect(verse.g[27].t).toBe('οὗτοι');
    expect(verse.e[verse.g[27].e!]).toBe(these);
  });

  // The sweep of mw-u2w5klk.349.319: the same fault, a subject pronoun on the demonstrative of the noun phrase after it, in 4:20 ('these stones which he took' on τούτους) and 5:7 ('in their place he raised' on τούτων).
  it("Joshua 4:20 and 5:7: the 'he' of 'which he took' and 'he raised' renders no demonstrative; τούτους goes with 'these', τούτων with 'in their place'", () => {
    const v4 = withModel.get(4)!.verses.find((v) => v.n === 20)!;
    const these = v4.e.find((c) => c.t === 'these')!;
    expect(these.g.map((g) => v4.g[g].t)).toContain('τούτους');
    expect(v4.e.filter((c) => /^he\b/.test(c.t)).flatMap((c) => c.g.map((g) => v4.g[g].t))).toEqual(['ἔλαβεν']); // 'he took', joined to its verb
    const v5 = withModel.get(5)!.verses.find((v) => v.n === 7)!;
    const place = v5.e.find((c) => c.t === 'in their place')!;
    expect(place.g.map((g) => v5.g[g].t)).toContain('τούτων');
    expect(v5.e.filter((c) => /^he\b/.test(c.t)).flatMap((c) => c.g.map((g) => v5.g[g].t))).not.toContain('τούτων');
  });

  // Story mw-u2w5klk.349.214 (folds .215, .216): Joshua 1 to 8, 13 and 16 were passed before suspect pairs were read (mw-u2w5klk.349.74), so 8:18 'spear' on γαίσῳ, 7:24 'his' on αὐτοῦ @37 and 10:33 'his' on αὐτοῦ @18 stood in the listing with no answer.
  // Story mw-u2w5klk.349.269: chapter 2 stood with 44 of its 50 suspect pairs unanswered (its file was written with the model pass and read only for 2:8 'them'), so it is read here too.
  // Story mw-u2w5klk.349.276: chapter 16 stood with its 18 suspect pairs unanswered (its file was written with the model pass and never read for them), so it is read here too.
  // Story mw-u2w5klk.349.273: chapter 3 stood with 30 of its 32 suspect pairs unanswered (3:2 'to' and 3:13 'from' were the two), so it is read here too.
  // Story mw-u2w5klk.349.272: chapter 1 stood with 28 suspect pairs and 2 answers, so it is read here too.
  // Story mw-u2w5klk.349.275: chapter 5 stood with 36 suspect pairs and 7 answers (its fix rows of mw-u2w5klk.349.146 and .155), so it is read here too.
  // Which chapters have been read is derived, not listed (story mw-u2w5klk.349.284; before it a hand list `READ` was edited by every chapter story and they conflicted on that line): a chapter is read once its own
  // file answers every one of its suspect pairs, so a chapter story adds its tsv and touches no test file. A chapter whose file stands with pairs unanswered (jos-04 today, jos-09 to 12 when they come) is not read yet and
  // fails nothing. READ_ONCE is the floor against a regression, the chapters read when the rule was written (stories .214, .269, .272, .273, .275, .276): a chapter on it that loses an answer fails, where under
  // the derived rule alone it would just drop out of the read chapters. A chapter story never adds to it.
  describe('the suspect pairs of the aligner in the chapters of Joshua whose file answers them', () => {
    const READ_ONCE = [1, 2, 3, 5, 6, 7, 8, 13, 16];
    const suspects = new Map<number, ReturnType<typeof suspectPairs>>();
    const open = new Map<number, string[]>();
    let lexicon: Lexicon;
    let runsDir = '';
    let READ: number[] = [];
    beforeAll(async () => {
      runsDir = mkdtempSync(join(tmpdir(), 'lampas-lxx-jos-runs-'));
      await runShip(['--out', runsDir], { ...sources, alignDir: '', runsOnly: true, books: OLD_TESTAMENT.filter(([code]) => code === 'Jos'), log: () => undefined });
      lexicon = JSON.parse(readFileSync(join(runsDir, 'lexicon-grc-lxx.json'), 'utf8')) as Lexicon;
      for (const n of MODELLED) {
        suspects.set(n, suspectPairs(JSON.parse(readFileSync(join(runsDir, 'jos', `${n}.json`), 'utf8')) as Chapter, lexicon));
        const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('jos', n)), 'utf8'));
        open.set(n, suspects.get(n)!.filter((x) => answerOf(x, rows) === undefined).map((x) => `${x.ref} @${x.g} ${x.text}`));
      }
      READ = MODELLED.filter((n) => suspects.get(n)!.length > 0 && open.get(n)!.length === 0);
    }, 10 * HOOK_TIMEOUT_MS);
    afterAll(() => rmSync(runsDir, { recursive: true, force: true }), HOOK_TIMEOUT_MS);

    it('has an `ok` row or a `fix` row in the chapter\'s file for every suspect pair of each chapter read before, and reads each of them', () => {
      for (const n of READ_ONCE) {
        expect(suspects.get(n)!.length, `Jos ${n} has suspect pairs`).toBeGreaterThan(0);
        expect(open.get(n), `Jos ${n} unanswered`).toEqual([]);
        expect(READ, `Jos ${n} read`).toContain(n);
      }
    });

    it("8:18: 'spear' on γαίσῳ is read as right, an `ok` row (the lexicon does not say γαῖσος 'spear', Brenton does)", () => {
      const spear = suspects.get(8)!.find((x) => x.ref.endsWith(':18') && x.text === 'spear');
      expect(spear, "'spear' is a suspect pair of the aligner").toBeDefined();
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('jos', 8)), 'utf8'));
      expect(answerOf(spear!, rows)).toBe('ok');
    });

    // Story mw-u2w5klk.349.266: the aligner's second 'them' of 2:8 (αὐτοὺς after πρὸς, 'came up to them') and its first ('pursued after them' on αὐτῶν) were suspect pairs with no row.
    it("2:8: both 'them' pairs (αὐτῶν after ὀπίσω, αὐτοὺς after πρὸς) are read as right, an `ok` row each", () => {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('jos', 2)), 'utf8'));
      const them = suspects.get(2)!.filter((x) => x.ref.endsWith(':8') && x.text === 'them');
      expect(them.map((x) => x.g)).toEqual([7, 22]);
      expect(them.map((x) => answerOf(x, rows))).toEqual(['ok', 'ok']);
    });

    it("7:24: the 'his' of 'his sheep' renders the αὐτοῦ after πρόβατα, the 'his' of 'his tent' the αὐτοῦ after σκηνήν (the aligner had them the other way round)", () => {
      const verse = withModel.get(7)!.verses.find((x) => x.n === 24)!;
      const chunkOf = (re: RegExp) => verse.e.find((c) => re.test(c.t))!;
      const sheep = chunkOf(/\bsheep\b/);
      const tent = chunkOf(/\btent\b/);
      const greekOf = (c: { g: number[] }): string[] => c.g.map((g) => `${g}:${verse.g[g].t.replace(/[.,;·:]+$/, '')}`);
      expect(greekOf(sheep)).toEqual(['32:πρόβατα', '33:αὐτοῦ']);
      expect(greekOf(tent)).toEqual(['36:σκηνὴν', '37:αὐτοῦ']);
      expect(sheep.t).toMatch(/^his\b/);
      expect(tent.t).toMatch(/^his\b/);
    });
  });

  // Story mw-u2w5klk.349.279 (the Governor on Postern, 2026-12-21: tapping 'the spies' in 2:8 opened αὐτούς one time and αὐτοί another): a phrase pairs with one Greek word, never two that stand apart.
  it("2:8: 'the spies' renders αὐτούς (14) alone; αὐτοὶ (9), the resumed 'and they' Brenton does not render, has no English", () => {
    const verse = withModel.get(2)!.verses.find((v) => v.n === 8)!;
    const spies = verse.e.filter((c) => /\bthe spies\b/.test(c.t));
    expect(spies).toHaveLength(1);
    expect(spies[0].g.map((g) => verse.g[g].t)).toEqual(['αὐτούς,']);
    expect(verse.g[9].t).toBe('αὐτοὶ');
    expect(verse.g[9].e).toBeUndefined();
    expect(verse.e.filter((c) => c.g.includes(9))).toEqual([]);
  });

  it("2:24: 'they said' renders εἶπαν (1) alone; ὅτι (4) is held by 'because' (the aligner's own pair, read as right), no more by 'they said'", () => {
    const verse = withModel.get(2)!.verses.find((v) => v.n === 24)!;
    const said = verse.e.filter((c) => /\bthey said\b/.test(c.t));
    expect(said).toHaveLength(1);
    expect(said[0].g.map((g) => verse.g[g].t)).toEqual(['εἶπαν']);
    expect(verse.g[4].t).toBe('ὅτι');
    const holder = verse.e[verse.g[4].e!];
    expect(holder.t).toBe('because');
    expect(holder.g).toEqual([4]);
  });

  it('pairs the English of Joshua 3:14 "removed" with ἀπῆρεν, where a tap on "removed" opened the Verse view', () => {
    const verse = withModel.get(3)!.verses.find((v) => v.n === 14)!;
    const chunk = verse.e.find((c) => /removed/.test(c.t));
    expect(chunk).toBeDefined();
    expect(chunk!.y).toBe('model');
    expect(chunk!.g.map((g) => verse.g[g].t)).toEqual(['ἀπῆρεν']);
  });

  // Story mw-u2w5klk.349.285: in 3:16 'the lower part came down' the aligner put 'came' on the participle καταβαῖνον and 'down' on the finite κατέβη, the two swapped; the pair is one chunk 'came down' on both.
  it("Joshua 3:16: 'came' and 'down' of 'the lower part came down' are not swapped between καταβαῖνον and κατέβη (one chunk on both, or 'came' on κατέβη)", () => {
    const verse = withModel.get(3)!.verses.find((v) => v.n === 16)!;
    const greekOf = (c: { g: number[] }): string[] => c.g.map((g) => verse.g[g].t.replace(/[.,;·:]+$/, ''));
    const came = verse.e.find((c) => /\bcame\b/.test(c.t) && !/that came/.test(c.t))!;
    const down = verse.e.find((c) => /\bdown\b/.test(c.t) && !/that came/.test(c.t))!;
    expect(came).toBeDefined();
    expect(down).toBeDefined();
    if (came === down) expect(greekOf(came).sort()).toEqual(['καταβαῖνον', 'κατέβη'].sort());
    else {
      expect(greekOf(came)).toContain('κατέβη');
      expect(greekOf(down)).toContain('καταβαῖνον');
    }
  });

  it('gives "it came to pass" of Joshua 1:1 to ἐγένετο, as one chunk', () => {
    const verse = withModel.get(1)!.verses.find((v) => v.n === 1)!;
    const chunk = verse.e.find((c) => /it came to pass/.test(c.t));
    expect(chunk).toBeDefined();
    expect(chunk!.g.map((g) => verse.g[g].t)).toEqual(['ἐγένετο']);
  });

  // mw-u2w5klk.349.198: subject pronouns paired to genitive pronouns in Joshua (22:7, 24:33, 6:26 and others), every shipped chapter of the book, not only those of the pass
  it("leaves no aligner chunk of 'he', 'she', 'they' or 'it' paired only with a genitive pronoun (P-G*) in any shipped chapter of Joshua", () => {
    const wrong: string[] = [];
    for (const file of readdirSync(join(modelDir, 'jos')).filter((f) => f.endsWith('.json'))) {
      const chapter = JSON.parse(readFileSync(join(modelDir, 'jos', file), 'utf8')) as Chapter;
      for (const verse of chapter.verses) {
        for (const chunk of verse.e) {
          const key = chunk.t.toLowerCase().replace(/[^a-z]/g, '');
          if (chunk.y === 'align' && ['he', 'she', 'they', 'it'].includes(key) && chunk.g.length > 0 && chunk.g.every((g) => /^P-G/.test(verse.g[g].p))) wrong.push(`${chapter.chapter}:${verse.n} '${chunk.t}' ${chunk.g.map((g) => verse.g[g].t).join(' ')}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});

// mw-u2w5klk.853 (fold of .349.192): Brenton's 12:22 ('the king of Maredoth, the king of Jecom of Chermel') is the end of Swete's 12:21 (Swete numbers 12:22 and puts no word under it), and his USFM ranges 8:12-13, 8:25-26 and
// 10:14-15 are one verse of Swete's each (his 8:13, 8:26 and 10:15 are numbered with no word): LXX2012_ROWS stands each at the Swete verse that holds its words, so the verse-set sweep reads no verse of Joshua at a Swete verse with no word.
describe.skipIf(!real.run)('the verse-set sweep of Brenton\'s Joshua', () => {
  it('finds no Brenton verse at a Swete verse with no word, none past a chapter end and no Swete verse without English', () => {
    const swete = sweteVerses(readFileSync(pinnedPath(real.rawDir, SWETE, SWETE_VERSIFICATION), 'utf8'), readFileSync(pinnedPath(real.rawDir, SWETE, SWETE_WORDS), 'utf8'));
    const book = parseUsfm(readFileSync(usfmFileOf(`${real.rawDir}/lxx/eng-lxx2012`, 'jos')!, 'utf8'));
    expect(verseSetGaps(book, buildMaps([]), swete)).toEqual([]);
  });

  it("leaves no leftover of the sidecar that names the neighbouring verse: the two that remain say the English is Brenton's and has no Greek in Swete", () => {
    const expectJos = readExpect('jos')!;
    const edge = Object.entries(expectJos.chapters).flatMap(([n, c]) => (c.leftovers ?? []).filter(([, why]) => /other-verse|previous-verse|greek-in-the-verse-after|next-verse/.test(why)).map(([key]) => `${n}/${key}`));
    expect(edge).toEqual([]);
  });
});
