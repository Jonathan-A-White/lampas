// tests/unit/lxx-align-choose-ecc.test.ts — the model pass over Ecclesiastes (story mw-u2w5klk.349.181, a batch of the pairing epic mw-u2w5klk.349; the Governor's report of 2026-11-10: 'I tap removed and get this').
// A Builder's session cut every remainder of Ecclesiastes 1 to 12, the chapters the ship ships (data/lxx/align/ecc-01.tsv to ecc-12.tsv) and paired each piece to the Swete Greek words no chunk had. The generic checks of every book
// (a file for each chapter its sidecar names, no stale run, the leftovers each with why, the book's file under docs/lxx-align) are in tests/unit/lxx-align-choose.test.ts; here what the pass promised for Ecclesiastes:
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
const MODELLED = alignFileChapters('ecc');
const joined = (verse: Verse): string => verse.e.map((c) => c.t).join(' ');

describe('the model pass files of Eccs', () => {
  it('has one file a chapter, the chapters the ship ships (1 to 12), each with a row for a run and every row a model chunk', () => {
    expect(MODELLED).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('ecc', n)), 'utf8'));
      expect(rows.length, `Ecc ${n}`).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.ref.startsWith(`Ecc.${n}:`), row.ref).toBe(true);
        expect(['0.80', '0.50', '0.40'], `${row.ref}#${row.run}`).toContain(row.confidence.toFixed(2));
        expect(row.g.every((g) => Number.isInteger(g) && g >= 0), `${row.ref}#${row.run}`).toBe(true);
      }
    }
  });

  it('names a reason for each English content word it leaves with no Greek word (the sidecar of the book)', () => {
    const expectEcc = readExpect('ecc')!;
    expect(Object.keys(expectEcc.chapters).map(Number)).toEqual(MODELLED);
    for (const [n, chapter] of Object.entries(expectEcc.chapters)) {
      expect(chapter.gaps, `Ecc ${n}`).toBe(0);
      expect(chapter.leftovers, `Ecc ${n}`).toBeDefined();
      for (const [key, why] of chapter.leftovers!) {
        expect(why.trim(), `Ecc ${n}: ${key}`).not.toBe('');
        expect(expectEcc.reasons[why] ?? why, `Ecc ${n}: ${key}`).not.toBe('');
      }
    }
  });
});

describe.skipIf(!real.run)('Eccs with the model pass', () => {
  const dirs: string[] = [];
  let withModel: Map<number, Chapter>;
  let base: Map<number, Chapter>;
  let stale: string[] = [];
  const read = (dir: string): Map<number, Chapter> => {
    const out = new Map<number, Chapter>();
    for (const n of MODELLED) out.set(n, JSON.parse(readFileSync(join(dir, 'ecc', `${n}.json`), 'utf8')) as Chapter);
    return out;
  };
  beforeAll(async () => {
    const a = mkdtempSync(join(tmpdir(), 'lampas-lxx-ecc-a-'));
    const b = mkdtempSync(join(tmpdir(), 'lampas-lxx-ecc-b-'));
    dirs.push(a, b);
    const log: string[] = [];
    await runShip(['--out', a], { ...sources, alignDir: '', log: () => undefined });
    await runShip(['--out', b], { ...sources, log: (l) => log.push(l) });
    base = read(a);
    withModel = read(b);
    stale = log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l) && /Ecc\./.test(l));
  }, 10 * HOOK_TIMEOUT_MS);
  afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

  it('had remainders to re-choose in each of its chapters, and has none after the pass, no run stale', () => {
    for (const [n, chapter] of base) {
      expect(chapter.verses.some((v) => v.e.some((c) => c.y === 'align?')), `Ecc ${n} before`).toBe(true);
      expect(withModel.get(n)!.verses.flatMap((v) => v.e.filter((c) => c.y === 'align?')), `Ecc ${n} after`).toEqual([]);
    }
    expect(stale).toEqual([]);
  });

  it('gives each model chunk its confidence and Greek positions inside the verse, free and used once', () => {
    for (const [n, chapter] of withModel) {
      for (const verse of chapter.verses) {
        const used = verse.e.flatMap((c, i) => c.g.filter((g) => verse.g[g].e === i));
        expect(new Set(used).size, `Ecc ${n}:${verse.n}`).toBe(used.length);
        for (const chunk of verse.e) {
          chunk.g.forEach((g) => expect(g >= 0 && g < verse.g.length, `Ecc ${n}:${verse.n} g ${g}`).toBe(true));
          if (chunk.y === 'model') {
            expect(chunk.c).toBeGreaterThan(0);
            expect(chunk.c).toBeLessThanOrEqual(1);
          }
        }
        verse.g.forEach((w, k) => w.e !== undefined && expect(verse.e[w.e].g, `Ecc ${n}:${verse.n}`).toContain(k));
      }
    }
  });

  it('drops no word and no English word: the chunks joined are Brenton\'s whole verse as the aligner had it, and the Greek words are the same', () => {
    for (const [n, chapter] of withModel) {
      const was = base.get(n)!;
      expect(chapter.verses).toHaveLength(was.verses.length);
      chapter.verses.forEach((verse, i) => {
        expect(joined(verse), `Ecc ${n}:${verse.n}`).toBe(joined(was.verses[i]));
        expect(verse.g.map((w) => w.t)).toEqual(was.verses[i].g.map((w) => w.t));
      });
    }
  });

  it('applies every fix row it has: none is stale, and each with Greek words is a model chunk of its text', () => {
    for (const n of MODELLED) {
      const rows = readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('ecc', n)), 'utf8')).filter((r) => r.run === FIX_RUN);
      // a fix row with no Greek (`-`) only lets a Greek word go, and its chunk is joined to the verb after it: it has no chunk of its own text to hold
      for (const r of rows.filter((x) => x.g.length > 0)) {
        const verse = withModel.get(n)!.verses.find((x) => `Ecc.${n}:${x.n}` === r.ref)!;
        expect(verse.e.some((c) => fixRowHeld(c, r)), `${r.ref} ${r.text}`).toBe(true);
      }
    }
  });

  const greek = (chapter: number, n: number, re: RegExp): string[] => {
    const verse = withModel.get(chapter)!.verses.find((v) => v.n === n)!;
    const chunk = verse.e.find((c) => re.test(c.t))!;
    expect(chunk, `${chapter}:${n} ${re}`).toBeDefined();
    return chunk.g.map((g) => verse.g[g].t);
  };

  it('has fix rows in the chapters where the aligner had paired a content word to another English word', () => {
    const fixes = MODELLED.map((n) => readModelRows(readFileSync(join(ALIGN_CHOICES_DIR, alignChoicesName('ecc', n)), 'utf8')).filter((r) => r.run === FIX_RUN).length);
    expect(fixes.reduce((a, b) => a + b, 0)).toBeGreaterThan(100);
  });

  it('gives "What advantage" the Greek of Ecclesiastes 1:3 that says it, and "mirth" of 2:2 its own word', () => {
    expect(greek(1, 3, /^What advantage/)).toEqual(['τίς', 'περισσεία']);
    expect(greek(2, 2, /^mirth/)).toEqual(['εὐφροσύνῃ']);
  });

  it('gives back the aligner\'s wrong pairs of 2:6, 5:15 and 7:18 by fix rows: each word at its own Greek', () => {
    expect(greek(2, 6, /wood/)).toContain('δρυμὸν');
    expect(greek(5, 15, /vainly/)).toContain('ἄνεμον.');
    expect(greek(7, 18, /very wicked/)).toEqual(['ἀσεβήσῃς', 'πολὺ']);
  });

  // mw-u2w5klk.877: Brenton's 1:6 head 'arising there', his 1:16 tail 'also I applied my heart to know wisdom and knowledge.' and his 8:1 head 'Who knows the wise? and who knows the interpretation of a saying?' stand at the Swete verse they render
  // (LXX2012_SPLITS: the Greek 1:5, 1:17 and 7:30), so the sidecar's eleven leftovers under 'greek-in-the-verse-before' and 'greek-in-the-next-verse' have their Greek and the two reasons are gone.
  it('names no reason that says the English renders the Greek of the neighbouring verse', () => {
    const expectEcc = readExpect('ecc')!;
    expect(Object.keys(expectEcc.reasons).filter((k) => /other-verse|previous-verse|next-verse|verse-before|verse-after/.test(k))).toEqual([]);
    const edge = Object.entries(expectEcc.chapters).flatMap(([n, c]) => (c.leftovers ?? []).filter(([, why]) => /other-verse|previous-verse|next-verse|verse-before|verse-after/.test(why)).map(([key]) => `${n}/${key}`));
    expect(edge).toEqual([]);
  });

  it('gives the verse-edge English the Greek of the verse it renders: 1:6 \'arising there\' at 1:5, 1:16 \'applied my heart\' at 1:17, 8:1 \'Who knows the wise\' at 7:30', () => {
    expect(greek(1, 5, /^arising/)).toEqual(['ἀνατέλλων']);
    expect(greek(1, 5, /^there/)).toEqual(['ἐκεῖ']);
    expect(greek(1, 17, /^also I applied my heart/)).toEqual(['καὶ', 'ἔδωκα', 'καρδίαν', 'μου']);
    expect(greek(1, 17, /^knew/)).toEqual(['εἶδεν']);
    expect(greek(1, 17, /^understanding/)).toEqual(['ἐπιστήμην']);
    expect(greek(7, 30, /^Who/)).toEqual(['Τίς']);
    expect(greek(7, 30, /^interpretation/)).toEqual(['λύσιν']);
    expect(greek(8, 1, /^A man's wisdom/)).toEqual(["σοφία", 'ἀνθρώπου']);
  });
});
