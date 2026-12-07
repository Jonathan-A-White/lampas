// tests/unit/lxx-align-choose-rut.test.ts — the model pass over Ruth (story mw-u2w5klk.349.168, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of Ruth 1 to 4, the chapters the ship ships (data/lxx/align/rut-01.tsv to rut-04.tsv) and paired each piece to the Swete Greek words no chunk had. The generic checks of every book
// (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align) are in tests/unit/lxx-align-choose.test.ts; here what the pass promised for Ruth:
// it re-chose every remainder of its chapters, with Greek positions inside the verse; it dropped no word and no English word; and no English content word of those chapters sits where a tap opens the Verse view but those the sidecar names.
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
const MODELLED = alignFileChapters('rut');
const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');

describe('the model pass files of Ruth', () => {
  it('has one file a chapter, the chapters of the pass (1 to 4), each with a row for a run and every row a model chunk', () => {
    expect(MODELLED).toEqual([1, 2, 3, 4]);
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('rut', n)), 'utf8'));
      expect(rows.length, `Rut ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.ref.toLowerCase().startsWith(`rut.${n}:`), row.ref).toBe(true);
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expectRut = readExpect('rut')!;
    expect(Object.keys(expectRut.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(expectRut.chapters)) {
      expect(chapter.gaps, `Rut ${n}`).toBe(0);
      expect(chapter.leftovers, `Rut ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `Rut ${n}: ${key}`).not.toBe('');
        expect(expectRut.reasons[why] ?? why, `Rut ${n}: ${key}`).not.toBe('');
      }
    }
  });

  it("keeps the notes file's counts of the two kinds of reason in step with the sidecar", () => {
    const all = Object.values(readExpect('rut')!.chapters).flatMap((chapter) => chapter.leftovers ?? []);
    const kind = (why: string): number => all.filter(([, w]) => w === why).length;
    expect(kind('added-rut') + kind('repeat-rut'), 'every leftover has one of the two reasons').toBe(all.length);
    const notes = readFileSync(join('docs', 'lxx-align', 'rut-notes.txt'), 'utf8');
    expect(notes).toContain(`The ${all.length} English content words settled as rendering no Greek word`);
    expect(notes).toContain(`${kind('added-rut')} are English Brenton adds`);
    expect(notes).toContain(`${kind('repeat-rut')} is a word Brenton repeats`);
  });

  it('marks the book paired: every shipped chapter of it has a pass', () => {
    expect(readFileSync(join('data', 'lxx', 'pairing-status', 'rut.txt'), 'utf8').trim()).toBe('paired');
  });
});

describe.skipIf(!real.run)('Ruth with the model pass', () => {
  const dirs: string[] = [];
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, 'rut', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    const a = mkdtempSync(join(tmpdir(), 'lampas-lxx-rut-a-'));
    const b = mkdtempSync(join(tmpdir(), 'lampas-lxx-rut-b-'));
    dirs.push(a, b);
    const log: string[] = [];
    await runShip(['--out', a], { ...sources, alignDir: '', log: () => undefined });
    await runShip(['--out', b], { ...sources, log: (l) => log.push(l) });
    base = read(a);
    withModel = read(b);
    stale = log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /Rut\./.test(l));
  }, 10 * HOOK_TIMEOUT_MS);
  afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `Rut ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `Rut ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `Rut ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `Rut ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `Rut ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it("drops no word and no English word: the chunks joined are Brenton's whole verse as the aligner had it, and the Greek words are the same", () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `Rut ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it('applies every fix row it has: none is stale, and each with Greek words is a model chunk of its text', () => {
    let fixes = 0;
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('rut', n)), 'utf8')).filter((r) => r.run === FIX_RUN);
      fixes += rows.length;
      // a fix row with no Greek (`-`) only lets a Greek word go, and its chunk is joined to the verb after it: it has no chunk of its own text to hold
      for (const r of rows.filter((x) => x.g.length > 0)) {
        const verse = withModel.get(n)!.verses.find((x) => `rut.${n}:${x.n}` === r.ref.toLowerCase())!;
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

  it('gives "came to pass" of 1:1 its ἐγένετο, which the aligner had put on "to", and "when" its ἐν τῷ', () => {
    expect(greek(1, 1, /came to pass/)).toEqual(['ἐγένετο']);
    expect(greek(1, 1, /^when/)).toEqual(['ἐν', 'τῷ']);
  });

  it('gives "husband," of 2:1 its ἀνδρὶ, which the aligner had put on "man" of the next clause', () => {
    expect(greek(2, 1, /husband/)).toContain('ἀνδρὶ');
  });

  it('gives "rested" of 2:7 its κατέπαυσεν and "evening," its ἑσπέρας, which the aligner had put on "little" and "even"', () => {
    expect(greek(2, 7, /rested/)).toContain('κατέπαυσεν');
    expect(greek(2, 7, /^till evening/)).toContain('ἑσπέρας,');
  });

  it('gives "wrought mightily" of 4:11 its ἐποίησαν and δύναμιν, and "The Lord make" its Δῴη', () => {
    expect(greek(4, 11, /wrought mightily/)).toEqual(['ἐποίησαν', 'δύναμιν']);
    expect(greek(4, 11, /^The Lord make/)).toContain('Δῴη');
  });
});
