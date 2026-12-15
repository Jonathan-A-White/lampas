// tests/unit/lxx-align-choose-job.test.ts — the model pass over Job 1 to 11 (story mw-u2w5klk.349.179, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of Job 1 to 11 (data/lxx/align/job-01.tsv to job-11.tsv) and paired each piece to the Swete Greek words no chunk had. Job 12 to 42 are the next batch.
// The generic checks of every book (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align) are in tests/unit/lxx-align-choose.test.ts; here what the pass promised for Job:
// it re-chose every remainder of its chapters, with Greek positions inside the verse; it dropped no word and no English word; and no English content word sits where a tap opens the Verse view but those the sidecar names.
// When the pinned sources are not on the disk (tests/support/lxx-real-data.ts) the real-data part is skipped and the gate's log says so.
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
const MODELLED = alignFileChapters('job');
const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');

describe('the model pass files of Job', () => {
  it('has one file a chapter, the chapters of this batch (1 to 11), each with a row for a run and every row a model chunk', () => {
    expect(MODELLED).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('job', n)), 'utf8'));
      expect(rows.length, `Job ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.ref.startsWith(`Job.${n}:`), row.ref).toBe(true);
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expectJob = readExpect('job')!;
    expect(Object.keys(expectJob.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(expectJob.chapters)) {
      expect(chapter.gaps, `Job ${n}`).toBe(0);
      expect(chapter.leftovers, `Job ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `Job ${n}: ${key}`).not.toBe('');
        expect(expectJob.reasons[why] ?? why, `Job ${n}: ${key}`).not.toBe('');
      }
    }
  });

  // mw-u2w5klk.852: Job 3:6's 'let that day' and 'be cursed,' (the Greek 3:5's ἡμέρα and καταραθείη) and 11:2's 'blessed is the short lived offspring of woman.' (the Greek 11:3) stand at the Greek verse they render (LXX2012_SPLITS)
  it("names no leftover under 'neighbour-job': 3:6 'cursed' and 'day' and 11:2 'blessed', 'short', 'lived', 'offspring' and 'woman' stand at their Greek verse", () => {
    const named = Object.values(readExpect('job')!.chapters).flatMap((c) => (c.leftovers ?? []).filter(([, why]) => why === 'neighbour-job').map(([key]) => key));
    expect(named).toEqual([]);
  });
});

describe.skipIf(!real.run)('Job with the model pass', () => {
  const dirs: string[] = [];
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, 'job', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    const a = mkdtempSync(join(tmpdir(), 'lampas-lxx-job-a-'));
    const b = mkdtempSync(join(tmpdir(), 'lampas-lxx-job-b-'));
    dirs.push(a, b);
    const log: string[] = [];
    await runShip(['--out', a], { ...sources, alignDir: '', log: () => undefined });
    await runShip(['--out', b], { ...sources, log: (l) => log.push(l) });
    base = read(a);
    withModel = read(b);
    stale = log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /Job\./.test(l));
  }, 10 * HOOK_TIMEOUT_MS);
  afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `Job ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `Job ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `Job ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `Job ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `Job ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it('drops no word and no English word: the chunks joined are Brenton\'s whole verse as the aligner had it, and the Greek words are the same', () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `Job ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it('applies every fix row it has: none is stale, and each with Greek words is a model chunk of its text with them', () => {
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('job', n)), 'utf8')).filter((r) => r.run === FIX_RUN);
      expect(rows.length, `Job ${n}`).toBeGreaterThan(0);
      for (const r of rows) {
        const verse = withModel.get(n)!.verses.find((x) => `Job.${n}:${x.n}` === r.ref)!;
        // a row with no Greek word only lets a Greek word go (Job 6:4 'I', 8:21 'he'): its chunk may be joined to the verb after it (joinSupplied), so it is held to its words being in the verse
        if (r.g.length === 0) expect(joined(verse), `${r.ref} ${r.text}`).toContain(r.text);
        else expect(verse.e.some((c) => fixRowHeld(c, r)), `${r.ref} ${r.text}`).toBe(true);
      }
    }
  });

  const greek = (chapter: number, n: number, re: RegExp): string[] => {
    const verse = withModel.get(chapter)!.verses.find((v) => v.n === n)!;
    const chunk = verse.e.find((c) => re.test(c.t))!;
    expect(chunk, `${chapter}:${n} ${re}`).toBeDefined();
    return chunk.g.map((g) => verse.g[g].t);
  };

  it('pairs "they have passed me by" of Job 6:15 with its own verb, where the aligner had it on another word', () => {
    expect(greek(6, 15, /passed me by/)).toEqual(['παρῆλθόν', 'με·']);
  });

  it('gives "slays the great and mighty man." of Job 9:22 the four Greek words that say it', () => {
    expect(greek(9, 22, /slays the great/)).toEqual(['Μέγαν', 'καὶ', 'δυνάστην', 'ἀπολλύει']);
  });

  // mw-u2w5klk.349.252: Job 7:21 'my sin?' was 'my' on τῆς and 'sin?' on ἁμαρτίας, with μου (13) no English
  it('gives "my sin?" of Job 7:21 the three Greek words that say it, τῆς ἁμαρτίας μου', () => {
    expect(greek(7, 21, /my sin/)).toEqual(['τῆς', 'ἁμαρτίας', 'μου;']);
  });

  it('gives "went out" of Job 1:12 the verb that says it, and "Neither will your reproof cause" of Job 6:26 its four words', () => {
    expect(greek(1, 12, /went out/)).toEqual(['ἐξῆλθεν']);
    expect(greek(6, 26, /Neither will your reproof/)).toEqual(['οὐδὲ', 'ὁ', 'ἔλεγχος', 'ὑμῶν']);
  });
});
