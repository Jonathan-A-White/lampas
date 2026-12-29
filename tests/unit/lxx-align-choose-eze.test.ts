// tests/unit/lxx-align-choose-eze.test.ts — the model pass over Ezekiel (story mw-u2w5klk.349.166, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of Ezekiel 1 to 10, the first chapters of the 48 the ship ships (data/lxx/align/eze-01.tsv to eze-10.tsv), paired each piece to the Swete Greek words no chunk had, and answered
// every suspect pair of the aligner with an `ok` row or a `fix` row. The generic checks of every book (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align)
// are in tests/unit/lxx-align-choose.test.ts; here what the pass promised for Ezekiel: it re-chose every remainder of its chapters, with Greek positions inside the verse; it dropped no word and no English word;
// and no English content word sits where a tap opens the Verse view but those the sidecar names. Chapters 11 to 48 are still to do (the first chapter left is 11).
// When the pinned sources are not on the disk (tests/support/lxx-real-data.ts) the real-data part is skipped and the gate's log says so.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { alignFileChapters, readExpect } from '../../scripts/lxx/align-expect';
import { ALIGN_CHOICES_DIR, alignChoicesName, FIX_RUN, readModelRows } from '../../scripts/lxx/align-choose';
import { fixChunkText, joined } from '../support/lxx-align-choose';
import { lxxRealData } from '../support/lxx-real-data';
import { sharedShip } from '../support/lxx-shared-ship';
import { SHARED_SHIPS_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();
const MODELLED = alignFileChapters('eze');

describe('the model pass files of Ezekiel', () => {
  it('has one file a chapter, the first ten (1 to 10), each with a row for a run and every row a model chunk', () => {
    expect(MODELLED).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('eze', n)), 'utf8'));
      expect(rows.length, `Eze ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expectEze = readExpect('eze')!;
    expect(Object.keys(expectEze.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(expectEze.chapters)) {
      expect(chapter.gaps, `Eze ${n}`).toBe(0);
      expect(chapter.leftovers, `Eze ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `Eze ${n}: ${key}`).not.toBe('');
        expect(expectEze.reasons[why] ?? why, `Eze ${n}: ${key}`).not.toBe('');
      }
    }
  });
});

describe('a phrase that stands twice in a verse (mw-u2w5klk.349.236)', () => {
  it("leaves no leftover saying a fix is not possible where the phrase stands twice: a fix row names each occurrence by its Greek word (mw-u2w5klk.349.235), 'living creatures' of 1:13 and 1:19 has its rows", () => {
    const sidecar = readExpect('eze')!;
    for (const [n, chapter] of Object.entries(sidecar.chapters)) {
      for (const [key, why] of chapter.leftovers ?? []) expect(why, `Eze ${n}: ${key}`).not.toContain('stands twice');
    }
    const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('eze', 1)), 'utf8')).filter((r) => r.run === FIX_RUN && /^living creatures/.test(r.text));
    for (const ref of ['Eze.1:13', 'Eze.1:19']) expect(rows.filter((r) => r.ref === ref && r.g.length === 1), ref).toHaveLength(2);
  });
});

describe("a leftover whose reason says a neighbouring English word holds the Greek word (mw-u2w5klk.349.237)", () => {
  it("leaves no leftover of Ezekiel 1 for 'pass' of 1:1, 'back' of 1:12, 'near' of 1:15 or 'reaching' of 1:23: a fix row gives the phrase its Greek", () => {
    const keys = readExpect('eze')!.chapters['1'].leftovers!.map(([key]) => key);
    for (const key of ['1:1:pass', '1:12:back', '1:15:near', '1:23:reaching']) expect(keys, key).not.toContain(key);
  });
});

describe("a leftover of Ezekiel 2 to 4 whose reason says a neighbouring English word holds the Greek word (mw-u2w5klk.349.241)", () => {
  it("leaves none of the thirteen keys: a fix row on the whole phrase gives the Greek word to every English word of it", () => {
    const keys = (n: string): string[] => readExpect('eze')!.chapters[n].leftovers!.map(([key]) => key);
    const gone = {
      '2': ['2:9:stretched'],
      '3': ['3:15:passed', '3:18:man', '3:19:man', '3:22:forth', '3:23:forth', '3:24:shut', '3:25:come'],
      '4': ['4:2:round', '4:4:during', '4:9:during', '4:13:things', '4:14:torn'],
    };
    for (const [n, list] of Object.entries(gone)) for (const key of list) expect(keys(n), key).not.toContain(key);
  });
});

describe("a leftover of Ezekiel 5 and 6 whose reason says a neighbouring English word holds the Greek word (mw-u2w5klk.349.242)", () => {
  it("leaves none of the nine keys: a fix row on the whole phrase gives the Greek word to every English word of it", () => {
    const keys = (n: string): string[] => readExpect('eze')!.chapters[n].leftovers!.map(([key]) => key);
    const gone = {
      '5': ['5:4:come', '5:17:forth', '5:17:pass'],
      '6': ['6:4:cast', '6:4:consecrated', '6:6:consecrated', '6:6:made', '6:9:carried', '6:9:oath'],
    };
    for (const [n, list] of Object.entries(gone)) for (const key of list) expect(keys(n), key).not.toContain(key);
  });
});

describe("a leftover of Ezekiel 7 to 10 whose reason says a neighbouring English word holds the Greek word (mw-u2w5klk.349.243)", () => {
  it("leaves none of the thirteen keys: a fix row on the whole phrase gives the Greek word to every English word of it", () => {
    const keys = (n: string): string[] => readExpect('eze')!.chapters[n].leftovers!.map(([key]) => key);
    const gone = {
      '7': ['7:4:drawn', '7:5:hand', '7:7:judgment', '7:14:together'],
      '8': ['8:1:came', '8:1:pass', '8:11:went', '8:17:thing'],
      '9': ['9:1:drawn', '9:4:go'],
      '10': ['10:6:came', '10:6:pass', '10:7:went'],
    };
    for (const [n, list] of Object.entries(gone)) for (const key of list) expect(keys(n), key).not.toContain(key);
  });
});

describe("'your' of 'pouring out your wrath' in Ezekiel 9:8 (mw-u2w5klk.867)", () => {
  it("has a fix row 'your wrath' on the Greek words 28 and 29 (θυμόν, σου), and no ok row leaves 'your' on σε (26)", () => {
    const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('eze', 9)), 'utf8'));
    const fix = rows.filter((r) => r.ref === 'Eze.9:8' && r.run === FIX_RUN && r.text === 'your wrath');
    expect(fix.map((r) => r.g)).toEqual([[28, 29]]);
    expect(rows.filter((r) => r.ref === 'Eze.9:8' && r.run !== FIX_RUN && r.text === 'your' && r.g.includes(26))).toEqual([]);
  });
});

describe('the notes of Ezekiel', () => {
  it('name the first chapter left, 11, which the report of the book shows shipped and still unpaired', () => {
    const report = readFileSync(join('docs', 'lxx-align', 'eze.txt'), 'utf8');
    expect(report).toMatch(/^\| Ezekiel 11 \|/m);
    const notes = readFileSync(join('docs', 'lxx-align', 'eze-notes.txt'), 'utf8');
    expect(notes).toContain('Ezekiel 11 is the first chapter left');
    expect(readFileSync(join('data', 'lxx', 'pairing-status', 'eze.txt'), 'utf8')).toMatch(/^pending: mw-/);
  });
});

describe.skipIf(!real.run)('Ezekiel with the model pass', () => {
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, 'eze', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    // the whole Old Testament shipped without and with the model pass, once for the run, whichever file asks first (tests/support/lxx-shared-ship.ts)
    const plain = await sharedShip('base');
    const model = await sharedShip('model');
    base = read(plain.dir);
    withModel = read(model.dir);
    stale = model.log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /Eze\./.test(l));
  }, SHARED_SHIPS_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `Eze ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `Eze ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `Eze ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `Eze ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `Eze ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it("drops no word and no English word: the chunks joined are Brenton's whole verse as the aligner had it, and the Greek words are the same", () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `Eze ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it('applies every fix row it has with Greek: none is stale, and each is a model chunk of its text with its Greek words (a row with no Greek, `@-`, only lets a word go to another fix)', () => {
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('eze', n)), 'utf8')).filter((r) => r.run === FIX_RUN && r.g.length > 0);
      for (const r of rows) {
        const verse = withModel.get(n)!.verses.find((x) => `Eze.${n}:${x.n}` === r.ref)!;
        expect(verse.e.some((c) => c.y === 'model' && fixChunkText(c.t, r.text) && c.g.join(',') === r.g.join(',')), `${r.ref} ${r.text}`).toBe(true);
      }
    }
  });

  it("gives both 'living creatures' of 1:13 and of 1:19 their Greek word ζῷον, each a model chunk of its own", () => {
    for (const v of [13, 19]) {
      const verse = withModel.get(1)!.verses.find((x) => x.n === v)!;
      const chunks = verse.e.filter((c) => c.y === 'model' && /^living creatures/.test(c.t));
      expect(chunks, `1:${v}`).toHaveLength(2);
      for (const c of chunks) expect(c.g.map((g) => verse.g[g].l), `1:${v} ${c.t}`).toEqual(['ζῷον']);
    }
  });

  it("gives 'pass' of 1:1, 'back' of 1:12, 'near' of 1:15 and 'reaching' of 1:23 the Greek word of their phrase, in a model chunk with it", () => {
    const greek = (v: number, re: RegExp): string[] => {
      const verse = withModel.get(1)!.verses.find((x) => x.n === v)!;
      const chunk = verse.e.find((c) => c.y === 'model' && re.test(c.t));
      expect(chunk, `1:${v} ${re}`).toBeDefined();
      return chunk!.g.map((g) => verse.g[g].l);
    };
    expect(greek(1, /\bpass\b/)).toContain('γίνομαι');
    expect(greek(12, /\bback\b/)).toContain('ἐπιστρέφω');
    expect(greek(15, /\bnear\b/)).toContain('ἔχω');
    expect(greek(23, /\breaching\b/)).toEqual(expect.arrayContaining(['ἕτερος']));
    const had = withModel.get(1)!.verses.find((x) => x.n === 15)!.e.find((c) => /\bhad\b/.test(c.t))!;
    expect(had.g, "'had' of 1:15 holds no Greek word of ἐχόμενος").toEqual(expect.not.arrayContaining([9]));
  });

  it("gives the phrases of Ezekiel 2 to 4 whose Greek word sat on a neighbouring English word that word's Greek, in one model chunk (mw-u2w5klk.349.241)", () => {
    const greek = (n: number, v: number, re: RegExp): string[] => {
      const verse = withModel.get(n)!.verses.find((x) => x.n === v)!;
      const chunk = verse.e.find((c) => c.y === 'model' && re.test(c.t));
      expect(chunk, `${n}:${v} ${re}`).toBeDefined();
      return chunk!.g.map((g) => verse.g[g].l);
    };
    expect(greek(2, 9, /\bstretched out\b/)).toContain('ἐκτείνω');
    expect(greek(3, 15, /\bpassed through\b/)).toContain('μετέωρος');
    expect(greek(3, 18, /\bwicked man\b/)).toContain('ἄνομος');
    expect(greek(3, 19, /\bwicked man\b/)).toContain('ἄνομος');
    expect(greek(3, 22, /\bgo forth\b/)).toContain('ἐξέρχομαι');
    expect(greek(3, 23, /\bwent forth\b/)).toContain('ἐξέρχομαι');
    expect(greek(3, 24, /\bshut yourself up\b/)).toContain('ἐγκλείω');
    expect(greek(3, 25, /\bcome forth\b/)).toContain('ἐξέρχομαι');
    expect(greek(4, 4, /\bduring which\b/)).toContain('ὅς, ἥ');
    expect(greek(4, 9, /\bduring which\b/)).toContain('ὅς, ἥ');
    expect(greek(4, 13, /\bunclean things\b/)).toContain('ἀκάθαρτος');
    expect(greek(4, 14, /\btorn of beasts\b/)).toContain('θηριάλωτος');
  });

  it("gives the phrases of Ezekiel 5 and 6 whose Greek word sat on a neighbouring English word that word's Greek, in one model chunk (mw-u2w5klk.349.242)", () => {
    const greek = (n: number, v: number, re: RegExp): string[] => {
      const verse = withModel.get(n)!.verses.find((x) => x.n === v)!;
      const chunk = verse.e.find((c) => c.y === 'model' && re.test(c.t));
      expect(chunk, `${n}:${v} ${re}`).toBeDefined();
      return chunk!.g.map((g) => verse.g[g].l);
    };
    expect(greek(5, 4, /\bshall come forth\b/)).toContain('ἐξέρχομαι');
    expect(greek(5, 17, /\bsend forth\b/)).toContain('ἐξαποστέλλω');
    expect(greek(5, 17, /\bshall pass through\b/)).toContain('διέρχομαι');
    expect(greek(6, 4, /\bcast down\b/)).toContain('καταβάλλω');
    expect(greek(6, 4, /\bconsecrated plats\b/)).toContain('τέμενος');
    expect(greek(6, 6, /\bconsecrated plats\b/)).toContain('τέμενος');
    expect(greek(6, 6, /\bmade desolate\b/)).toContain('ἐξερημόω');
    expect(greek(6, 9, /\bcarried captive\b/)).toContain('αἰχμαλωτεύω');
    expect(greek(6, 9, /\bsworn an oath\b/)).toContain('ὄμνυμι');
  });

  it("gives the phrases of Ezekiel 7 to 10 whose Greek word sat on a neighbouring English word that word's Greek, in one model chunk (mw-u2w5klk.349.243)", () => {
    const greek = (n: number, v: number, re: RegExp): string[] => {
      const verse = withModel.get(n)!.verses.find((x) => x.n === v)!;
      const chunk = verse.e.find((c) => c.y === 'model' && re.test(c.t));
      expect(chunk, `${n}:${v} ${re}`).toBeDefined();
      return chunk!.g.map((g) => verse.g[g].l);
    };
    expect(greek(7, 4, /\bhas drawn near\b/)).toContain('ἐγγίζω');
    expect(greek(7, 5, /\bnear at hand\b/)).toContain('ἐγγύθεν');
    expect(greek(7, 7, /\bsend judgment\b/)).toContain('ἀποστέλλω');
    expect(greek(7, 14, /\ball together\b/)).toContain('σύμπας');
    expect(greek(8, 1, /\bit came to pass\b/)).toContain('γίνομαι');
    expect(greek(8, 11, /\bwent up\b/)).toContain('ἀναβαίνω');
    expect(greek(8, 17, /\ba little thing\b/)).toContain('μικρός');
    expect(greek(9, 1, /\bhas drawn near\b/)).toContain('ἐγγίζω');
    expect(greek(9, 4, /\bGo through\b/)).toContain('διέρχομαι');
    expect(greek(10, 6, /\bit came to pass\b/)).toContain('γίνομαι');
    expect(greek(10, 7, /\bwent out\b/)).toContain('ἐξέρχομαι');
  });

  it("stands 'Behold, the end is come.' at the head of 7:10, whose Greek opens with it, and not at the end of 7:9 (mw-u2w5klk.349.482)", () => {
    const at = (v: number) => withModel.get(7)!.verses.find((x) => x.n === v)!;
    const ten = at(10);
    expect(joined(ten)).toMatch(/^Behold, the end is come\. Behold, the day .* pride has sprung up,$/);
    const end = ten.e.find((c) => /\bend\b/.test(c.t))!;
    expect(end.g.map((g) => ten.g[g].t.replace(/[,.·]/g, ''))).toContain('πέρας');
    expect(joined(at(9))).toBe('For thus says the Lord;');
  });

  it("stands 'on you,' at the head of 7:4, whose Greek opens ἐπὶ σὲ, and not at the end of 7:3 (mw-u2w5klk.349.482)", () => {
    const at = (v: number) => withModel.get(7)!.verses.find((x) => x.n === v)!;
    const four = at(4);
    expect(joined(four)).toMatch(/^on you, the inhabitant of the land:/);
    const you = four.e.find((c) => /\byou\b/.test(c.t))!;
    expect(you.g.map((g) => four.g[g].l)).toContain('σύ');
    expect(joined(at(3))).toBe('The end is come');
  });

  it("pairs 'lifted up' of 1:19 and 'went round' of 3:15, the words a tap used to open the Verse view on", () => {
    const greekOf = (n: number, v: number, re: RegExp): string[] => {
      const verse = withModel.get(n)!.verses.find((x) => x.n === v)!;
      const chunk = verse.e.find((c) => re.test(c.t));
      expect(chunk, `${n}:${v} ${re}`).toBeDefined();
      return chunk!.g.map((g) => verse.g[g].t);
    };
    expect(greekOf(1, 21, /^when those stood,$/i)).toEqual(['ἐν', 'τῷ', 'ἑστάναι', 'αὐτὰ']);
    expect(greekOf(3, 15, /^went round$/)).toEqual(['περιῆλθον']);
    expect(greekOf(3, 15, /^lived$/)).toEqual(['κατοικοῦντας']);
    expect(greekOf(5, 12, /^shall fall$/)).toEqual(['πεσοῦνται']);
  });
});
