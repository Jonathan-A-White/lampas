// tests/unit/lxx-align-choose-deu.test.ts — the model pass over Deuteronomy (story mw-u2w5klk.349.11, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of Deuteronomy 1 to 5 (data/lxx/align/deu-01.tsv to deu-05.tsv) and paired each piece to the Swete Greek words no chunk had. The generic checks of every book
// (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align) are in tests/unit/lxx-align-choose.test.ts; here what the pass promised for Deuteronomy:
// it re-chose every remainder of its chapters, with Greek positions inside the verse; it dropped no word and no English word; and no English content word sits where a tap opens the Verse view but those the sidecar names.
// When the pinned sources are not on the disk (tests/support/lxx-real-data.ts) the real-data part is skipped and the gate's log says so.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Chapter, Verse } from '../../src/data/chapter';
import { alignFileChapters, readExpect } from '../../scripts/lxx/align-expect';
import { ALIGN_CHOICES_DIR, alignChoicesName, readModelRows } from '../../scripts/lxx/align-choose';
import { lxxRealData } from '../support/lxx-real-data';
import { sharedShip } from '../support/lxx-shared-ship';
import { SHARED_SHIPS_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();
const MODELLED = alignFileChapters('deu');
const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');

describe('the model pass files of Deuteronomy', () => {
  it('has one file a chapter, the chapters in order from 1, each with a row for a run and every row a model chunk', () => {
    expect(MODELLED.length).toBeGreaterThan(0);
    expect(MODELLED).toEqual(MODELLED.map((_, i) => i + 1));
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('deu', n)), 'utf8'));
      expect(rows.length, `Deu ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expectDeu = readExpect('deu')!;
    expect(Object.keys(expectDeu.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(expectDeu.chapters)) {
      expect(chapter.gaps, `Deu ${n}`).toBe(0);
      expect(chapter.leftovers, `Deu ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `Deu ${n}: ${key}`).not.toBe('');
        expect(expectDeu.reasons[why] ?? why, `Deu ${n}: ${key}`).not.toBe('');
      }
    }
  });
});

describe.skipIf(!real.run)('Deuteronomy with the model pass', () => {
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, 'deu', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    // the whole Old Testament shipped without and with the model pass, once for the run, whichever file asks first (tests/support/lxx-shared-ship.ts)
    const plain = await sharedShip('base');
    const model = await sharedShip('model');
    base = read(plain.dir);
    withModel = read(model.dir);
    stale = model.log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /Deu\./.test(l));
  }, SHARED_SHIPS_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `Deu ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `Deu ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `Deu ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `Deu ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `Deu ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it('drops no word and no English word: the chunks joined are Brenton\'s whole verse as the aligner had it, and the Greek words are the same', () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `Deu ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it('pairs the English of Deuteronomy 1:7 "near the sea," with παραλίαν, where a tap on "sea" opened the Verse view', () => {
    const verse = withModel.get(1)!.verses.find((v) => v.n === 7)!;
    const chunk = verse.e.find((c) => /near the sea/.test(c.t));
    expect(chunk).toBeDefined();
    expect(chunk!.y).toBe('model');
    expect(chunk!.g.map((g) => verse.g[g].t)).toEqual(['παραλίαν']);
  });

  it('pairs "covet" of Deuteronomy 5:21 with ἐπιθυμήσεις', () => {
    const verse = withModel.get(5)!.verses.find((v) => v.n === 21)!;
    const chunk = verse.e.find((c) => /covet/.test(c.t));
    expect(chunk).toBeDefined();
    expect(chunk!.g.map((g) => verse.g[g].t)).toContain('ἐπιθυμήσεις');
  });

  // Story mw-u2w5klk.349.110: LXX2012 numbers the sixth and seventh commandments the other way round from Swete, so 'murder' stood under μοιχεύσεις, 'adultery' under φονεύσεις, and a tap on either, and the
  // Greek word φονεύσεις, led nowhere.
  it.each([
    [17, 'You shall not commit adultery.', 'adultery', 'μοιχεύσεις'],
    [18, 'You shall not commit murder.', 'murder', 'φονεύσεις'],
  ])('Deuteronomy 5:%i reads "%s", the chunk with "%s" renders %s and every Greek word has its English', (n, english, word, greek) => {
    const verse = withModel.get(5)!.verses.find((x) => x.n === n)!;
    expect(joined(verse)).toBe(english);
    const chunk = verse.e.find((c) => c.t.includes(word));
    expect(chunk, `Deu 5:${n} ${word}`).toBeDefined();
    expect(chunk!.g.map((g) => verse.g[g].t.replace(/[.,;·:]+$/, ''))).toContain(greek);
    expect(verse.g.filter((w) => w.e === undefined).map((w) => w.t)).toEqual([]);
  });

  it('leaves neither "murder" nor "adultery" in the sidecar as an English word with no Greek word', () => {
    const left = readExpect('deu')!.chapters['5'].leftovers!.map(([key]) => key);
    expect(left.filter((key) => /:(murder|adultery)$/.test(key))).toEqual([]);
  });

  // Story mw-u2w5klk.349.109: the aligner gave a Greek verb to the wrong English word of its phrase, so the word that renders it had no Greek and a tap on it opened the Verse view.
  // Each row: the verse, the English chunk as it reads after the fix rows (a regex on the chunk's text), and the Greek words that chunk now renders (it may render more).
  const FIXED: [number, number, RegExp, string[]][] = [
    [1, 3, /^commanded$/, ['ἐνετείλατο']],
    [1, 11, /thousand-fold more/, ['χιλιοπλασίως']],
    [1, 15, /^as rulers of thousands,$/, ['χιλιάρχους']],
    [1, 15, /^rulers of tens,$/, ['δεκαδάρχους']],
    [1, 15, /^officers$/, ['γραμματοεισαγωγεῖς']],
    [1, 20, /^as far as$/, ['ἕως']],
    [1, 31, /how/, ['ὡς']],
    [1, 31, /will bear/, ['ἐτροφοφόρησέν']],
    [1, 31, /man should nurse/, ['τροφοφορήσει']],
    [1, 38, /inherit/, ['κατακληρονομήσει']],
    [1, 44, /came out/, ['ἐξῆλθεν']],
    [2, 4, /are going/, ['παραπορεύεσθε']],
    [2, 7, /^Consider$/, ['διάγνωθι']],
    [2, 8, /and passed by/, ['παρήλθομεν']],
    [2, 9, /^Aroer$/, ['Σηεὶρ']],
    [2, 15, /to destroy/, ['ἐξαναλῶσαι']],
    [2, 30, /stubborn/, ['κατίσχυσεν']],
    [2, 34, /living prey/, ['ζωγρείαν']],
    [2, 35, /we took/, ['ἐπρονομεύσαμεν']],
    [3, 1, /came out/, ['ἐξῆλθεν']],
    [3, 5, /strong cities/, ['ὀχυραί']],
    [3, 16, /as far as Jaboc/, ['ἕως']],
    [4, 11, /drew near/, ['προσήλθετε']],
    [4, 36, /was made audible/, ['ἐγένετο']],
    [4, 40, /long-lived/, ['μακροήμεροι']],
    [5, 5, /went not up/, ['ἀνέβητε']],
    [5, 15, /brought you out/, ['ἐξήγαγέν']],
    [5, 15, /^thence$/, ['ἐκεῖθεν']],
    [5, 27, /draw near/, ['πρόσελθε']],
    [5, 33, /prolong your days/, ['μακροημερεύσητε']],
    [5, 33, /give you rest/, ['καταπαύσῃ']],
  ];
  it.each(FIXED)('Deuteronomy %i:%i: the chunk %s renders %j', (n, v, text, greek) => {
    const verse = withModel.get(n)!.verses.find((x) => x.n === v)!;
    const chunk = verse.e.find((c) => text.test(c.t));
    expect(chunk, `Deu ${n}:${v} ${text}`).toBeDefined();
    const words = chunk!.g.map((g) => verse.g[g].t.replace(/[.,;·:]+$/, ''));
    for (const w of greek) expect(words, `Deu ${n}:${v} '${chunk!.t}'`).toContain(w);
  });

  // Story mw-u2w5klk.349.270: in 2:14 'swore to them' the aligner put 'to' on ἕως (verse word 8, the 'till' of 'till we crossed'); the Greek has αὐτοῖς alone for 'them.'.
  it("gives the 'to' of Deuteronomy 2:14's 'swore to them' no Greek word, and leaves ἕως to 'till'", () => {
    const verse = withModel.get(2)!.verses.find((x) => x.n === 14)!;
    const words = (c: { g: number[] }): string[] => c.g.map((g) => verse.g[g].t);
    const to = verse.e.find((c) => c.t === 'to');
    expect(to, 'the chunk "to"').toBeDefined();
    expect(to!.g).toEqual([]);
    const them = verse.e.find((c) => c.t === 'them.');
    expect(words(them!)).toEqual(['αὐτοῖς']);
    const till = verse.e.find((c) => /^till\b/.test(c.t));
    expect(words(till!)).toContain('ἕως');
  });

  // The same story's sweep of the aligner's pairs in Deuteronomy 2: a Greek word the aligner gave the wrong English word of its phrase, as the chunk reads after the fix rows, and the Greek it renders (exactly).
  const PAIRED: [number, string, string[]][] = [
    [5, 'in', []],
    [5, 'against', ['πρὸς']],
    [5, 'as an inheritance.', ['ἐν', 'κλήρῳ']],
    [8, 'by our', ['ὑμῶν']],
    [8, 'and passed by the', ['παρήλθομεν']],
    [24, 'your', ['σου']],
    [24, 'Seon the', ['τὸν', 'Σηὼν']],
    [24, 'pass over', ['παρέλθατε', 'ὑμεῖς']],
  ];
  it.each(PAIRED)('Deuteronomy 2:%i: the chunk "%s" renders exactly %j', (v, english, greek) => {
    const verse = withModel.get(2)!.verses.find((x) => x.n === v)!;
    const chunk = verse.e.find((c) => c.t === english);
    expect(chunk, `Deu 2:${v} "${english}"`).toBeDefined();
    expect(chunk!.g.map((g) => verse.g[g].t)).toEqual(greek);
  });

  // Story mw-u2w5klk.349.278 (the finding of mw-u2w5klk.349.270, read against Swete's Greek): 2:19 'of' stood on Λὼτ while 'Lot' stood on κλήρῳ (33) and 'with' on the second ἐν; 2:25 'in' stood on ὠδῖνες, 'anguish' on προσώπου and 'of' on ἀπὸ.
  const READ_278: [number, string, string[]][] = [
    [19, 'to the', ['τοῖς']],
    [19, 'children', ['υἱοῖς']],
    [19, 'of Lot', ['Λὼτ']],
    [19, 'for an inheritance.', ['ἐν', 'κλήρῳ']],
    [19, 'quarrel with them,', ['συνάψητε', 'αὐτοῖς']],
    [25, 'of', []],
    [25, 'in anguish', ['ὠδῖνες']],
    [25, 'before', ['ἀπὸ', 'προσώπου']],
  ];
  // the chunk whose English reads so and that holds the first of the Greek words ('children' stands twice in 2:19); the Greek compared without its punctuation
  it.each(READ_278)('Deuteronomy 2:%i: the chunk "%s" renders exactly %j', (v, english, greek) => {
    const verse = withModel.get(2)!.verses.find((x) => x.n === v)!;
    const bare = (t: string): string => t.replace(/[.,;·:]+$/, '');
    const chunk = verse.e.find((c) => c.t === english && (greek.length === 0 || c.g.some((g) => bare(verse.g[g].t) === greek[0])));
    expect(chunk, `Deu 2:${v} "${english}"`).toBeDefined();
    expect(chunk!.g.map((g) => bare(verse.g[g].t))).toEqual(greek);
  });
});
