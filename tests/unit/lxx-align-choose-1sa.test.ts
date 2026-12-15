// tests/unit/lxx-align-choose-1sa.test.ts — the model pass over 1 Samuel (story mw-u2w5klk.349.169, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of 1 Samuel 1 to 8, the first 1,376 runs of the book's 31 chapters (data/lxx/align/1sa-01.tsv to 1sa-08.tsv) and paired each piece to the Swete Greek words no chunk had. The generic checks of every book
// (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align) are in tests/unit/lxx-align-choose.test.ts; here what the pass promised for 1 Samuel:
// it re-chose every remainder of its chapters, with Greek positions inside the verse; it dropped no word and no English word; and no English content word of those chapters sits where a tap opens the Verse view but those the sidecar names.
// 1 Samuel 9 to 31 are not in the pass yet: their remainders are still the aligner's. When the pinned sources are not on the disk (tests/support/lxx-real-data.ts) the real-data part is skipped and the gate's log says so.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Chapter, Verse } from '../../src/data/chapter';
import { alignFileChapters, readExpect } from '../../scripts/lxx/align-expect';
import { ALIGN_CHOICES_DIR, alignChoicesName, FIX_RUN, readModelRows } from '../../scripts/lxx/align-choose';
import { runShip } from '../../scripts/lxx/ship';
import { fixRowHeld } from '../support/lxx-align-choose';
import { lxxRealData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();
const sources = { rawDir: real.rawDir, morpheusDir: real.morpheusDir };
const MODELLED = alignFileChapters('1sa');
const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');

describe('the model pass files of 1 Samuel', () => {
  it('has one file a chapter, the chapters of the pass (1 to 8), each with a row for a run and every row a model chunk', () => {
    expect(MODELLED).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('1sa', n)), 'utf8'));
      expect(rows.length, `1Sa ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.ref.startsWith(`1sa.${n}:`), row.ref).toBe(true);
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expect1Sa = readExpect('1sa')!;
    expect(Object.keys(expect1Sa.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(expect1Sa.chapters)) {
      expect(chapter.gaps, `1Sa ${n}`).toBe(0);
      expect(chapter.leftovers, `1Sa ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `1Sa ${n}: ${key}`).not.toBe('');
        expect(expect1Sa.reasons[why] ?? why, `1Sa ${n}: ${key}`).not.toBe('');
      }
    }
  });

  it("has no 'other-verse-1sa' reason left (mw-u2w5klk.875): LXX2012_SPLITS stands each verse-edge English at the Swete verse it renders, so the words have Greek of their own", () => {
    const expect1Sa = readExpect('1sa')!;
    expect(Object.keys(expect1Sa.reasons)).not.toContain('other-verse-1sa');
    const all = Object.values(expect1Sa.chapters).flatMap((chapter) => chapter.leftovers ?? []);
    expect(all.filter(([, why]) => why === 'other-verse-1sa')).toEqual([]);
  });

  it("keeps the notes file's counts of the two kinds of reason in step with the sidecar", () => {
    const all = Object.values(readExpect('1sa')!.chapters).flatMap((chapter) => chapter.leftovers ?? []);
    const kind = (why: string): number => all.filter(([, w]) => w === why).length;
    expect(kind('added-1sa') + kind('second-word-1sa'), 'every leftover has one of the two reasons').toBe(all.length);
    const notes = readFileSync(join('docs', 'lxx-align', '1sa-notes.txt'), 'utf8');
    expect(notes).toContain(`The ${all.length} English content words settled as rendering no Greek word`);
    expect(notes).toContain(`${kind('added-1sa')} are English Brenton adds`);
    expect(notes).toContain(`${kind('second-word-1sa')} are the second word of a phrase`);
  });
});

describe.skipIf(!real.run)('1 Samuel with the model pass', () => {
  const dirs: string[] = [];
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, '1sa', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    const a = mkdtempSync(join(tmpdir(), 'lampas-lxx-1sa-a-'));
    const b = mkdtempSync(join(tmpdir(), 'lampas-lxx-1sa-b-'));
    dirs.push(a, b);
    const log: string[] = [];
    await runShip(['--out', a], { ...sources, alignDir: '', log: () => undefined });
    await runShip(['--out', b], { ...sources, log: (l) => log.push(l) });
    base = read(a);
    withModel = read(b);
    stale = log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /1Sa\./.test(l));
  }, 10 * HOOK_TIMEOUT_MS);
  afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `1Sa ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `1Sa ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `1Sa ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `1Sa ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `1Sa ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it("drops no word and no English word: the chunks joined are Brenton's whole verse as the aligner had it, and the Greek words are the same", () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `1Sa ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it('applies every fix row it has: none is stale, and each with Greek words is a model chunk of its text', () => {
    let fixes = 0;
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('1sa', n)), 'utf8')).filter((r) => r.run === FIX_RUN);
      fixes += rows.length;
      // a fix row with no Greek (`-`) only lets a Greek word go, and its chunk is joined to the verb after it: it has no chunk of its own text to hold
      for (const r of rows.filter((x) => x.g.length > 0)) {
        const verse = withModel.get(n)!.verses.find((x) => `1sa.${n}:${x.n}` === r.ref)!;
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

  it('gives "came," of 1 Samuel 1:4 its ἐγενήθη and "portions" its μερίδας, which the aligner had given to "to" and "children."', () => {
    expect(greek(1, 4, /^came,/)).toEqual(['ἐγενήθη']);
    expect(greek(1, 4, /^portions/)).toEqual(['μερίδας·']);
  });

  it('gives "it came to pass" of 3:2 and 5:4 its ἐγένετο, as one chunk', () => {
    expect(greek(3, 2, /came to pass/)).toEqual(['ἐγένετο']);
    expect(greek(5, 4, /came to pass/)).toEqual(['ἐγένετο']);
  });

  it('gives "Nay" of 2:24 the μή the aligner put on the first "not", and "went up" of 1:3 its ἀνέβαινεν', () => {
    expect(greek(2, 24, /^Nay/)).toEqual(['μή,']);
    expect(greek(1, 3, /^went up/)).toEqual(['ἀνέβαινεν']);
  });

  it('gives the English LXX2012_SPLITS stood at the Swete verse it renders its Greek there (mw-u2w5klk.875)', () => {
    expect(greek(1, 20, /conceived/)).toEqual(['συνέλαβεν,']);
    expect(greek(1, 24, /killed/)).toEqual(['ἔσφαξεν']);
    expect(greek(1, 25, /killed/)).toEqual(['ἔσφαξεν']);
    expect(greek(2, 8, /^petition/)).toEqual(['εὐχὴν']);
    expect(greek(2, 8, /^causing them to inherit/)).toEqual(['κατακληρονομῶν', 'αὐτοῖς.']);
    expect(greek(2, 12, /^claim/)).toEqual(['δικαίωμα']);
    expect(greek(4, 7, /^deliver us/)).toEqual(['ἐξελοῦ', 'ἡμᾶς,']);
    expect(greek(4, 7, /^aforetime/)).toEqual(['ἐχθὲς', 'καὶ', 'τρίτην.']);
    expect(greek(4, 15, /^stood round about/)).toEqual(['περιεστηκόσιν']);
    expect(greek(5, 11, /^great/)).toEqual(['βαρεῖα']);
    expect(greek(6, 4, /^tumors,/)).toEqual(['ἕδρας']);
  });
});
