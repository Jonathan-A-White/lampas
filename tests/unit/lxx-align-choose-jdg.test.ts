// tests/unit/lxx-align-choose-jdg.test.ts — the model pass over Judges (story mw-u2w5klk.349.59, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of Judges 1 to 4, the chapters the ship ships (data/lxx/align/jdg-01.tsv to jdg-04.tsv) and paired each piece to the Swete Greek words no chunk had. The generic checks of every book
// (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align) are in tests/unit/lxx-align-choose.test.ts; here what the pass promised for Judges (the Governor's report of 2026-11-20: tapping a word in Judges 1 sometimes opened the Verse view):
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
import { lxxRealData } from '../support/lxx-real-data';
import { sharedShip } from '../support/lxx-shared-ship';
import { HOOK_TIMEOUT_MS, SHARED_SHIPS_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();
const sources = { rawDir: real.rawDir, morpheusDir: real.morpheusDir };
const MODELLED = alignFileChapters('jdg');
const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');

describe('the model pass files of Judges', () => {
  it('has one file a chapter, the chapters of the pass (1 to 4), each with a row for a run and every row a model chunk', () => {
    expect(MODELLED.length).toBeGreaterThan(0);
    expect(MODELLED).toEqual([1, 2, 3, 4]);
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('jdg', n)), 'utf8'));
      expect(rows.length, `Jdg ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expectJdg = readExpect('jdg')!;
    expect(Object.keys(expectJdg.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(expectJdg.chapters)) {
      expect(chapter.gaps, `Jdg ${n}`).toBe(0);
      expect(chapter.leftovers, `Jdg ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `Jdg ${n}: ${key}`).not.toBe('');
        expect(expectJdg.reasons[why] ?? why, `Jdg ${n}: ${key}`).not.toBe('');
      }
    }
  });

  // mw-u2w5klk.349.122: 2:21 'the Lord' was keyed other-verse-jdg, but the Greek is not in a neighbouring verse: Brenton adds the word, so it is added-jdg, and the counts of the notes file are the sidecar's.
  it("keys 2:21 'the Lord' as English Brenton adds, and the notes file states the sidecar's counts of each reason", () => {
    const expectJdg = readExpect('jdg')!;
    const all = Object.values(expectJdg.chapters).flatMap((chapter) => chapter.leftovers ?? []);
    // since mw-u2w5klk.349.265 its reason is its own sentence, read against the verse: still English Brenton adds
    const why221 = all.find(([key]) => key === '2:21:lord')?.[1];
    expect(why221 && !(why221 in expectJdg.reasons)).toBe(true);
    expect(why221).toMatch(/Brenton/);
    const beside = all.filter(([, why]) => why === 'other-verse-jdg' || why === 'neighbour-jdg').length;
    const added = all.filter(([, why]) => why === 'added-jdg' || !(why in expectJdg.reasons)).length;
    expect(beside + added, 'every leftover has one of the two kinds of reason').toBe(all.length);
    const notes = readFileSync(join('docs', 'lxx-align', 'jdg-notes.txt'), 'utf8');
    expect(notes).toContain(`${beside} are Brenton's English of the Greek verse beside it`);
    expect(notes).toContain(`${added} are English Brenton adds`);
    expect(notes).toContain(`The ${all.length} English content words settled as rendering no Greek word`);
  });
});

describe.skipIf(!real.run)('Judges with the model pass', () => {
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, 'jdg', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    // the whole Old Testament shipped without and with the model pass, once for the run, whichever file asks first (tests/support/lxx-shared-ship.ts)
    const plain = await sharedShip('base');
    const model = await sharedShip('model');
    base = read(plain.dir);
    withModel = read(model.dir);
    stale = model.log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /Jdg\./.test(l));
  }, SHARED_SHIPS_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `Jdg ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `Jdg ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `Jdg ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `Jdg ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `Jdg ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it('drops no word and no English word: the chunks joined are Brenton\'s whole verse as the aligner had it, and the Greek words are the same', () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `Jdg ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it('gives "came out" of Judges 1:10 to ἐξῆλθεν, and "went" to ἐπορεύθη', () => {
    const verse = withModel.get(1)!.verses.find((v) => v.n === 10)!;
    const came = verse.e.find((c) => /came out/.test(c.t));
    expect(came).toBeDefined();
    expect(came!.y).toBe('model');
    expect(came!.g.map((g) => verse.g[g].t)).toEqual(['ἐξῆλθεν', 'ἐξ']);
    const went = verse.e.find((c) => c.t === 'went');
    expect(went!.g.map((g) => verse.g[g].t)).toEqual(['ἐπορεύθη']);
  });

  it('gives "it came to pass" of Judges 1:1 to ἐγένετο, as one chunk', () => {
    const verse = withModel.get(1)!.verses.find((v) => v.n === 1)!;
    const chunk = verse.e.find((c) => /it came to pass/.test(c.t));
    expect(chunk).toBeDefined();
    expect(chunk!.g.map((g) => verse.g[g].t)).toEqual(['ἐγένετο']);
  });

  // Story mw-u2w5klk.349.296: Judges 1 to 4 were passed before suspect pairs were read (mw-u2w5klk.349.74), so 158 of them (51, 24, 53 and 30 a chapter) stood in the listing with no answer.
  // Every suspect pair of the aligner in a chapter of the pass has an `ok` row (the pair is right) or a `fix` row (it was wrong, and the row gives the right Greek) in the chapter's file.
  describe('the suspect pairs of the aligner in Judges 1 to 4', () => {
    const open = new Map<number, string[]>();
    const count = new Map<number, number>();
    let runsDir = '';
    beforeAll(async () => {
      runsDir = mkdtempSync(join(tmpdir(), 'lampas-lxx-jdg-runs-'));
      await runShip(['--out', runsDir], { ...sources, alignDir: '', runsOnly: true, books: OLD_TESTAMENT.filter(([code]) => code === 'Jdg'), log: () => undefined });
      const lexicon = JSON.parse(readFileSync(join(runsDir, 'lexicon-grc-lxx.json'), 'utf8')) as Lexicon;
      for (const n of MODELLED) {
        const suspects = suspectPairs(JSON.parse(readFileSync(join(runsDir, 'jdg', `${n}.json`), 'utf8')) as Chapter, lexicon);
        const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('jdg', n)), 'utf8'));
        count.set(n, suspects.length);
        open.set(n, suspects.filter((x) => answerOf(x, rows) === undefined).map((x) => `${x.ref} @${x.g} ${x.text}`));
      }
    }, 10 * HOOK_TIMEOUT_MS);
    afterAll(() => rmSync(runsDir, { recursive: true, force: true }), HOOK_TIMEOUT_MS);

    it('has an `ok` row or a `fix` row in the chapter\'s file for every suspect pair of Judges 1 to 4', () => {
      for (const n of MODELLED) {
        expect(count.get(n), `Jdg ${n} has suspect pairs`).toBeGreaterThan(0);
        expect(open.get(n), `Jdg ${n} unanswered`).toEqual([]);
      }
    });
  });
});
