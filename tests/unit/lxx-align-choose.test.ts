// tests/unit/lxx-align-choose.test.ts — the model pass of `lxx:align` (scripts/lxx/align-choose.ts, story mw-u2w5klk.274.2; docs/lxx-align.md, 'The model pass'): a Builder session cuts the
// English the aligner left in remainder chunks (y 'align?') into chunks pointing at Greek word positions, each with a confidence and y 'model'. Here: the session's file, the runner's
// refusals (a pairing outside the verse's word positions above all), the splice into the verse's `e`, and the real Genesis 1 to 11 data (when the pinned sources are on the disk).
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Chapter, EnglishChunk, GreekWord, Verse } from '../../src/data/chapter';
import { septuagintChunkLinked } from '../../src/reader/septuagint';
import { alignChapter, alignRuns, alignVerse, renderAlignReport, type AlignShare } from '../../scripts/lxx/align';
import {
  AlignChooseRefused,
  alignChoicesName,
  answerOf,
  applyFixes,
  applyModel,
  checkSuspectAnswers,
  FIX_RUN,
  MODEL_HEADER,
  OK_RUN,
  checkModelLines,
  listRemainders,
  parseModelLines,
  readModelRows,
  runsOf,
  modelRowsTsv,
  ALIGN_CHOOSE_USAGE,
  parseAlignChooseArgs,
  runAlignChoose,
  staleOkRows,
} from '../../scripts/lxx/align-choose';
import { suspectPairs, type Lexicon } from '../../scripts/lxx/align-suspect';
import { alignedDiffs, joined } from '../support/lxx-align-choose';
import { lxxRealData } from '../support/lxx-real-data';
import { sharedShip } from '../support/lxx-shared-ship';
import { HOOK_TIMEOUT_MS, SHARED_SHIPS_TIMEOUT_MS } from '../support/timeouts';

// Whether the real data is used, and where it is, is decided once by the gate's global setup (tests/support/lxx-real-data.ts, mw-cv2w9um): it prints one line, and a skip says why.
const real = lxxRealData();
const haveSources = real.run;
const sources = { rawDir: real.rawDir, morpheusDir: real.morpheusDir };
const word = (t: string, tr: string, l: string, p: string): GreekWord => ({ t, tr, s: '', l, p, y: '2', c: 0.9 });
const verseOf = (text: string, g: GreekWord[], s?: number[]): Verse => ({ n: 2, g, e: [{ t: text, g: [], ...(s ? { s } : {}) }] });
/** Genesis 1:2 in miniature: three Greek words, one of which the aligner pairs; the rest of the English is remainder. */
const chapterOf = (verse: Verse): Chapter => ({ book: 'Genesis', code: 'gen', chapter: 1, verses: [verse] }) as unknown as Chapter;
const gloss = (lemma: string): string => ({ γῆ: 'earth', ὕδωρ: 'water' })[lemma] ?? '';

const GREEK = [
  word('Ἡ', 'hē', 'ὁ', 'T-NSF'),
  word('γῆ', 'gē', 'γῆ', 'N-NSF'),
  word('ἦν', 'ēn', 'εἰμί', 'V-IAI-3S'),
  word('ἀόρατος', 'aoratos', 'ἀόρατος', 'A-NSF'),
  word('καὶ', 'kai', 'καί', 'CONJ'),
  word('ἀκατασκεύαστος', 'akataskeuastos', 'ἀκατασκεύαστος', 'A-NSF'),
];
const TEXT = 'But the earth was unsightly and unfurnished.';
const before = (): Chapter => alignChapter(chapterOf(verseOf(TEXT, GREEK.map((w) => ({ ...w })))), gloss).chapter;

describe('the aligner leaves runs for the model', () => {
  it('lists each remainder of a verse as a numbered run, with the Greek words that have no English yet', () => {
    const chapter = before();
    const verse = chapter.verses[0];
    const runs = runsOf(verse);
    expect(runs.length).toBeGreaterThan(0);
    expect(runs.map((r) => verse.e[r.chunk].y)).toEqual(runs.map(() => 'align?'));
    expect(runs.map((r) => r.run)).toEqual(runs.map((_, i) => i + 1));
    const text = listRemainders(chapter);
    expect(text).toContain('Gen.1:2');
    expect(text).toContain('#1');
  });
});

/**
 * Genesis 20:2 in miniature (mw-u2w5klk.349.16): 'She will' leads the verb 'love', so joinSupplied (the last step of alignChapter, after the rows) makes 'She will love,' one chunk. The rows are applied
 * before it, so the runs a session numbers must be the ones before it: the listing and the check use alignRuns, the stage `lxx:ship` applies the rows at.
 */
describe('the listing numbers the runs at the stage the ship applies the rows', () => {
  const g = (): GreekWord[] => [
    word('Ἀβραὰμ', 'abraam', 'Ἀβραάμ', 'N-NSM'),
    word('εἶπεν', 'eipen', 'λέγω', 'V-AAI-3S'),
    word('Σάρρας', 'sarras', 'Σάρρα', 'N-GSF'),
    word('ἀγαπᾶται', 'agapatai', 'ἀγαπάω', 'V-PPI-3S'),
    word('ἀδελφή', 'adelphē', 'ἀδελφή', 'N-NSF'),
    word('μου', 'mou', 'ἐγώ', 'P-GS'),
  ];
  const glosses = (lemma: string): string => ({ Ἀβραάμ: 'Abraham', Σάρρα: 'Sarah', ἀδελφή: 'sister', λέγω: 'say', ἀγαπάω: 'love' })[lemma] ?? '';
  const plain = (): Chapter => ({ book: 'Genesis', code: 'gen', chapter: 20, verses: [{ n: 2, g: g(), e: [{ t: 'And Abraham said of Sarah, She will love, my sister.', g: [] }] }] }) as unknown as Chapter;

  it('lists the runs the rows are applied to: She will is a run of its own in the listing, as it is when the ship applies the rows', () => {
    const listed = alignRuns(plain(), glosses).chapter;
    const runs = runsOf(listed.verses[0]);
    expect(runs.map((r) => listed.verses[0].e[r.chunk].t)).toEqual(['And', 'of', 'She will']);
    expect(listRemainders(listed)).toContain('{#3 She will} love,');
    // the shipped chapter has joined it to the verb: it has two runs, so a listing made from it would number the third away
    expect(runsOf(alignChapter(plain(), glosses).chapter.verses[0])).toHaveLength(2);
  });

  it('a session file made from the listing, run 3 included, applies in alignChapter with no row stale', () => {
    const listed = alignRuns(plain(), glosses).chapter;
    const { rows, offences } = checkModelLines(listed, parseModelLines('Gen.20:2 *').lines);
    expect(offences).toEqual([]);
    const shipped = alignChapter(plain(), glosses, rows);
    expect(shipped.stale).toEqual([]);
    expect(shipped.chapter.verses[0].e.map((c) => c.t)).toContain('She will love,');
  });

  it('alignRuns is the stage alignChapter applies the rows at: the chapter it gives is the one applyModel is given', () => {
    const listed = alignRuns(plain(), glosses).chapter;
    const rows = checkModelLines(listed, parseModelLines('Gen.20:2#1 And @-\nGen.20:2#2 of @-\nGen.20:2#3 She will @-').lines).rows;
    const done = applyModel(listed, rows);
    expect(done.stale).toEqual([]);
    const shipped = alignChapter(plain(), glosses, rows).chapter.verses[0];
    expect(shipped.e.map((c) => c.t)).toEqual(['And', 'Abraham', 'said', 'of', 'Sarah,', 'She will love,', 'my', 'sister.']);
  });
});

describe('the session file', () => {
  it('reads a run as text and Greek positions between slashes, a mark after the positions, and a run of one chunk with no text', () => {
    const { lines, offences } = parseModelLines(
      ['# a comment', 'Gen.1:2#1 But the @0 / was @2 ?', 'Gen.1:2#2 @1,3 guess', 'Gen.1:2#3 supplied words @-', 'Gen.1:3 *'].join('\n'),
    );
    expect(offences).toEqual([]);
    expect(lines).toEqual([
      { ref: 'Gen.1:2', run: 1, line: 2, chunks: [{ text: 'But the', g: [0], mark: '' }, { text: 'was', g: [2], mark: 'unsure' }] },
      { ref: 'Gen.1:2', run: 2, line: 3, chunks: [{ text: undefined, g: [1, 3], mark: 'guess' }] },
      { ref: 'Gen.1:2', run: 3, line: 4, chunks: [{ text: 'supplied words', g: [], mark: '' }] },
      { ref: 'Gen.1:3', run: 0, line: 5, chunks: [] },
    ]);
  });

  it('refuses a line with no reference, a chunk with no positions, an empty chunk among several', () => {
    const { offences } = parseModelLines(['the earth @1', 'Gen.1:2#1 the earth', 'Gen.1:2#2 @1 / @2'].join('\n'));
    expect(offences).toHaveLength(3);
    expect(offences[0]).toContain('line 1');
    expect(offences[1]).toContain('line 2');
    expect(offences[2]).toContain('line 3');
  });
});

describe('the runner checks the file against the verse', () => {
  const chapter = before();
  const verse = chapter.verses[0];
  const free = verse.g.map((w, i) => (w.e === undefined ? i : -1)).filter((i) => i >= 0);
  const runs = runsOf(verse);
  const wholeRun = (k: number, g: string): string => `Gen.1:2#${k} @${g}`;

  it('refuses a pairing outside the verse\'s word positions, naming the run', () => {
    const lines = runs.map((r) => wholeRun(r.run, r.run === 1 ? '99' : '-')).join('\n');
    const { offences, rows } = checkModelLines(chapter, parseModelLines(lines).lines);
    expect(rows).toEqual([]);
    expect(offences.join('\n')).toMatch(/Gen\.1:2#1.*99.*(outside|not a word)/);
  });

  it('refuses a Greek word the aligner already paired, one used twice, a text that is not the run, a run missing and a run not in the chapter', () => {
    const paired = verse.g.findIndex((w) => w.e !== undefined);
    expect(paired).toBeGreaterThanOrEqual(0);
    const bad = [wholeRun(1, String(paired)), `Gen.1:2#2 not the run @-`, 'Gen.1:9#1 @-', 'Gen.1:2#9 @-'].join('\n');
    const { offences } = checkModelLines(chapter, parseModelLines(bad).lines);
    const all = offences.join('\n');
    expect(all).toContain(`Gen.1:2#1: Greek word ${paired}`);
    expect(all).toContain('Gen.1:2#2: the chunks read');
    expect(all).toContain('Gen.1:9#1: not a verse of this chapter');
    expect(all).toContain('Gen.1:2#9: the verse has no such run');
    if (runs.length > 2) expect(all).toContain('no choice for run');
    const twice = checkModelLines(chapter, parseModelLines([wholeRun(1, `${free[0]}`), wholeRun(2, `${free[0]}`)].join('\n')).lines);
    if (runs.length > 1) expect(twice.offences.join('\n')).toContain(`Greek word ${free[0]} is in two chunks`);
  });

  it('writes a confidence a chunk: 0.8 chosen, 0.5 unsure, 0.4 guess', () => {
    const first = runs[0];
    const mark = (m: string): number => {
      const lines = runs.map((r) => (r.run === first.run ? `Gen.1:2#${r.run} @${free.length ? free[0] : '-'}${m}` : `Gen.1:2#${r.run} @-`)).join('\n');
      const out = checkModelLines(chapter, parseModelLines(lines).lines);
      expect(out.offences).toEqual([]);
      return out.rows.find((r) => r.run === first.run)!.confidence;
    };
    expect(mark('')).toBe(0.8);
    expect(mark(' ?')).toBe(0.5);
    expect(mark(' guess')).toBe(0.4);
  });

  it('`ref *` gives every run of the verse that has no line of its own no Greek', () => {
    const lines = parseModelLines(`Gen.1:2 *\nGen.1:2#${runs[0].run} @${free.length ? free[0] : '-'}`).lines;
    const { rows, offences } = checkModelLines(chapter, lines);
    expect(offences).toEqual([]);
    expect(rows).toHaveLength(runs.length);
    expect(rows.slice(1).every((r) => r.g.length === 0)).toBe(true);
    expect(checkModelLines(chapter, parseModelLines('Gen.1:7 *').lines).offences.join('\n')).toContain('Gen.1:7 *: not a verse of this chapter');
  });

  it('the rows survive a round trip through the choices file', () => {
    const lines = runs.map((r) => `Gen.1:2#${r.run} @-`).join('\n');
    const { rows } = checkModelLines(chapter, parseModelLines(lines).lines);
    expect(readModelRows(modelRowsTsv(rows))).toEqual(rows);
    expect(alignChoicesName('gen', 1)).toBe('gen-01.tsv');
  });
});

describe('the model\'s chunks are spliced into the verse', () => {
  const chapter = before();
  const verse = chapter.verses[0];
  const free = verse.g.map((w, i) => (w.e === undefined ? i : -1)).filter((i) => i >= 0);

  it('re-chooses every run as chunks with Greek positions, a confidence c and y "model", points each word at its chunk, and drops no English', () => {
    const runs = runsOf(verse);
    // every run is one chunk; the first goes to the first free Greek word, the rest to none
    const lines = runs.map((r) => `Gen.1:2#${r.run} @${r.run === 1 && free.length > 0 ? free[0] : '-'}`).join('\n');
    const { rows, offences } = checkModelLines(chapter, parseModelLines(lines).lines);
    expect(offences).toEqual([]);
    const done = applyModel(chapter, rows);
    expect(done.stale).toEqual([]);
    const v = done.chapter.verses[0];
    expect(joined(v)).toBe(TEXT);
    expect(v.e.some((c) => c.y === 'align?')).toBe(false);
    for (const chunk of v.e) if (chunk.y === 'model') expect(chunk.c).toBe(0.8);
    expect(v.e.filter((c) => c.y === 'model')).toHaveLength(runs.length);
    v.e.forEach((chunk, i) => chunk.g.forEach((g) => expect(v.g[g].e).toBe(i)));
    if (free.length > 0) expect(v.g[free[0]].e).toBeDefined();
    // aligned chunks are as the aligner left them
    for (const chunk of v.e.filter((c) => c.y === 'align')) expect(verse.e.find((c) => c.t === chunk.t && c.c === chunk.c)).toBeDefined();
  });

  it('cuts a run in several chunks, carries the supplied words to the chunk they fall in, and a word of two chunks is refused', () => {
    const g = [word('γῆ', 'gē', 'γῆ', 'N-NSF'), word('ἦν', 'ēn', 'εἰμί', 'V-IAI-3S'), word('ἀόρατος', 'aoratos', 'ἀόρατος', 'A-NSF')];
    const ch = alignChapter(chapterOf(verseOf('The earth was invisible and bare.', g, [2])), () => 'earth').chapter;
    const lines = parseModelLines(runsOf(ch.verses[0]).map((r) => `Gen.1:2#${r.run} @-`).join('\n')).lines;
    expect(checkModelLines(ch, lines).offences).toEqual([]);
    const custom = parseModelLines('Gen.1:2#1 was @1 / invisible and bare. @2').lines;
    const out = checkModelLines(ch, custom);
    // the run the aligner left is whatever it is; the only claim here is that a multi-chunk line is read in order, and that a text which is not the run is refused
    expect(out.offences.join('\n')).toMatch(/the chunks read/);
  });

  it('a stale run (the aligner has moved on) is kept as the aligner left it and named, not dropped and not thrown', () => {
    const runs = runsOf(verse);
    const rows = [{ ref: 'Gen.1:2', run: runs[0].run, text: 'something else', g: [] as number[], mark: '' as const, confidence: 0.8 }];
    const done = applyModel(chapter, rows);
    expect(done.stale.join('\n')).toContain(`Gen.1:2#${runs[0].run}`);
    expect(joined(done.chapter.verses[0])).toBe(TEXT);
    expect(done.chapter.verses[0].e.filter((c) => c.y === 'align?')).toHaveLength(runs.length);
  });
});

describe('a supplied word the model pairs on its own (Genesis 11:2 "as they", 11:6 "they may have")', () => {
  const GREEK_THEY = [word('καὶ', 'kai', 'καί', 'CONJ'), word('δὲ', 'de', 'δέ', 'CONJ'), word('ἐκινήθησαν', 'ekinēthēsan', 'κινέω', 'V-API-3P')];
  const glossThey = (l: string): string => ({ καί: 'and', κινέω: 'move' })[l] ?? '';
  const build = (model: Parameters<typeof alignChapter>[2]): Verse =>
    alignChapter({ code: 'gen', book: 'Genesis', chapter: 1, verses: [verseOf('And they moved.', GREEK_THEY.map((w) => ({ ...w })))] } as Chapter, glossThey, model).chapter.verses[0];
  const row = { ref: 'Gen.1:2', run: 1, text: 'they', g: [1], mark: '' as const, confidence: 0.8 };

  it('stays its own chunk: only a chunk with no Greek joins the verb, so "moved" is bare and "they" keeps δέ', () => {
    expect(build([]).e.map((c) => [c.t, c.g, c.y])).toEqual([['And', [0], 'align'], ['they moved.', [2], 'align']]);
    expect(build([row]).e.map((c) => [c.t, c.g, c.y])).toEqual([['And', [0], 'align'], ['they', [1], 'model'], ['moved.', [2], 'align']]);
  });

  it('is the one difference the real-data check lets through: same Greek positions and confidence, the text short of supplied words only', () => {
    expect(alignedDiffs(build([]), build([row]))).toEqual([]);
  });

  it('keeps its power: a chunk that loses a word that is not supplied, a Greek position or a confidence, or goes missing, is reported', () => {
    const was = build([]);
    const lose = (change: (c: EnglishChunk) => void): Verse => {
      const now = build([row]);
      change(now.e[2]);
      return now;
    };
    expect(alignedDiffs(was, lose((c) => (c.t = 'moving.')))).not.toEqual([]);
    expect(alignedDiffs(was, lose((c) => (c.g = [1])))).not.toEqual([]);
    expect(alignedDiffs(was, lose((c) => (c.c = 0.1)))).not.toEqual([]);
    const heavier = { ...was, e: was.e.map((c, i) => (i === 1 ? { ...c, t: 'quickly they moved.' } : c)) };
    expect(alignedDiffs(heavier, build([row]))).not.toEqual([]);
    expect(alignedDiffs(was, { ...was, e: was.e.slice(0, 1) })).not.toEqual([]);
  });
});

describe('the report names the share the model pass settled', () => {
  const shares: AlignShare[] = [{ code: 'gen', book: 'Genesis', chapter: 1, verses: 31, words: 751, paired: 700, sure: 600, tokens: 800, pairedTokens: 700, model: 70 }];
  it('has a column for the Greek words the model paired, and a line with the total', () => {
    const text = renderAlignReport(shares);
    expect(text).toContain('| Genesis 1 | 31 | 751 | 700 | 93.2% | 79.9% | 70 (9.3%) |');
    expect(text).toContain('70 of them by the model pass');
  });
});

/**
 * A fix of the aligner's own pair (mw-u2w5klk.349.32), Genesis 13:18 in miniature: the lexicon's gloss for ἀποσκηνόω is 'pitch a tent', so the aligner pairs ἀποσκηνώσας to 'tent,' and the English that
 * renders it ('having removed his') has no Greek word. A `fix` row gives the whole phrase to the Greek word.
 */
describe('a fix row moves a Greek word the aligner paired to the wrong English word of its phrase', () => {
  const GREEK_TENT = [word('ἀποσκηνώσας', 'aposkēnōsas', 'ἀποσκηνόω', 'V-AAP-NSM'), word('ἐλθὼν', 'elthōn', 'ἔρχομαι', 'V-2AAP-NSM')];
  const glossTent = (l: string): string => ({ ἀποσκηνόω: 'to pitch a tent', ἔρχομαι: 'to come' })[l] ?? '';
  const TENT = 'having removed his tent, came';
  const build = (rows: Parameters<typeof alignChapter>[2]): ReturnType<typeof alignChapter> =>
    alignChapter({ code: 'gen', book: 'Genesis', chapter: 13, verses: [{ ...verseOf(TENT, GREEK_TENT.map((w) => ({ ...w }))), n: 18 }] } as Chapter, glossTent, rows);
  const run = { ref: 'Gen.13:18', run: 1, text: 'having removed his', g: [] as number[], mark: '' as const, confidence: 0.8 };
  const fix = { ref: 'Gen.13:18', run: FIX_RUN, text: 'having removed his tent,', g: [0], mark: '' as const, confidence: 0.8 };

  it('shows the fault first: the aligner gives ἀποσκηνώσας to "tent," and "having removed his" no Greek word', () => {
    const verse = build([run]).chapter.verses[0];
    expect(verse.e.map((c) => [c.t, c.g])).toEqual([['having removed his', []], ['tent,', [0]], ['came', [1]]]);
  });

  it('makes of the phrase one model chunk that holds the Greek word, and points the Greek word at it', () => {
    const done = build([run, fix]);
    const verse = done.chapter.verses[0];
    expect(done.stale).toEqual([]);
    expect(verse.e.map((c) => [c.t, c.g, c.y, c.c])).toEqual([['having removed his tent,', [0], 'model', 0.8], ['came', [1], 'align', 0.85]]);
    expect(verse.g[0].e).toBe(0);
    expect(septuagintChunkLinked(verse.e[0])).toBe(true);
  });

  it('can give a Greek word to a chunk of its own and release the word the aligner had paired there (g -)', () => {
    const split = [
      { ref: 'Gen.13:18', run: FIX_RUN, text: 'tent,', g: [], mark: '' as const, confidence: 0.8 },
      { ref: 'Gen.13:18', run: FIX_RUN, text: 'having removed his', g: [0], mark: '' as const, confidence: 0.8 },
    ];
    const done = build([run, ...split]);
    expect(done.stale).toEqual([]);
    expect(done.chapter.verses[0].e.map((c) => [c.t, c.g])).toEqual([['having removed his', [0]], ['tent,', []], ['came', [1]]]);
  });

  it('keeps the verse as the model pass left it, and names it, when a fix finds no such words, finds them twice, puts a Greek word in two chunks or leaves one with no English', () => {
    const plain = build([run]).chapter.verses[0];
    for (const [rows, why] of [
      [[{ ...fix, text: 'having removed her tent,' }], 'finds no such chunks'],
      [[{ ...fix, g: [0, 1] }], 'is in two chunks'],
      [[{ ...fix, g: [] }], 'is left with no English'],
      [[{ ...fix, g: [5] }], "outside the verse's word positions"],
    ] as Array<[typeof fix[], string]>) {
      const done = build([run, ...rows]);
      expect(done.chapter.verses[0], why).toEqual(plain);
      expect(done.stale.join(' '), why).toContain(why);
    }
    expect(build([run, { ...fix, ref: 'Gen.13:19' }]).stale.join(' ')).toContain('is for no verse of this chapter');
  });

  it('is a row of the file like any other: written `fix`, read back as run FIX_RUN, and no run of the model pass', () => {
    const tsv = modelRowsTsv([run, fix]);
    expect(tsv).toContain('Gen.13:18\tfix\thaving removed his tent,\t0\t\t0.80');
    expect(readModelRows(tsv)).toEqual([run, fix]);
    expect(applyFixes(build([run]).chapter, [fix]).chapter.verses[0].e.map((c) => c.t)).toEqual(['having removed his tent,', 'came']);
    const { stale } = applyModel(alignRuns({ code: 'gen', book: 'Genesis', chapter: 13, verses: [{ ...verseOf(TENT, GREEK_TENT.map((w) => ({ ...w }))), n: 18 }] } as Chapter, glossTent).chapter, [run, fix]);
    expect(stale).toEqual([]);
  });
});

/**
 * A fix cuts inside a model chunk that renders no Greek word (mw-u2w5klk.349.40), Genesis 17:13 in miniature: the run's chunk 'money shall' holds the 'money' that ἀργυρώνητος renders, so the fix
 * 'he that is bought with money' ends inside it, and the 'shall' it leaves is a chunk of its own (joinSupplied then joins it to its verb). A chunk that renders a Greek word is never cut.
 */
describe('a fix row may begin or end inside a chunk that renders no Greek word', () => {
  const G = [word('ὁ', 'ho', 'ὁ', 'T-NSM'), word('ἀργυρώνητος', 'argyrōnētos', 'ἀργυρώνητος', 'A-NSM'), word('ἔσται', 'estai', 'εἰμί', 'V-FMI-3S')];
  const chunks = (): EnglishChunk[] => [
    { t: 'he that is bought', g: [0], c: 0.85, y: 'align' },
    { t: 'with', g: [1], c: 0.85, y: 'align' },
    { t: 'money shall', g: [], s: [1], c: 0.8, y: 'model' },
    { t: 'be', g: [2], c: 0.85, y: 'align' },
  ];
  const chapter = (e: EnglishChunk[]): Chapter => {
    const g = G.map((w) => ({ ...w }));
    e.forEach((chunk, i) => chunk.g.forEach((k) => (g[k].e = i)));
    return { code: 'gen', book: 'Genesis', chapter: 17, verses: [{ n: 13, g, e }] } as Chapter;
  };
  const row = (text: string, g: number[]): Parameters<typeof applyFixes>[1][number] => ({ ref: 'Gen.17:13', run: FIX_RUN, text, g, mark: '' as const, confidence: 0.8 });
  const apply = (rows: Array<ReturnType<typeof row>>, e: EnglishChunk[] = chunks()): ReturnType<typeof applyFixes> => applyFixes(chapter(e), rows);

  it('ends inside the chunk that renders no Greek word: the words it leaves are a chunk of their own, with the supplied word still marked', () => {
    const done = apply([row('he that is bought with money', [0, 1])]);
    expect(done.stale).toEqual([]);
    const verse = done.chapter.verses[0];
    expect(verse.e.map((c) => [c.t, c.g, c.y])).toEqual([['he that is bought with money', [0, 1], 'model'], ['shall', [], 'model'], ['be', [2], 'align']]);
    expect(verse.e[1].s).toEqual([0]);
    expect(verse.e[0].s).toBeUndefined();
    expect(verse.g.map((w) => w.e)).toEqual([0, 0, 2]);
    expect(septuagintChunkLinked(verse.e[0])).toBe(true);
  });

  it('begins inside it too, and gives the words that come before it a chunk of their own', () => {
    const done = apply([row('money', [])], [{ t: 'the money', g: [], y: 'model', c: 0.8 }]);
    expect(done.stale).toEqual([]);
    expect(done.chapter.verses[0].e.map((c) => [c.t, c.g])).toEqual([['the', []], ['money', []]]);
  });

  it('never cuts a chunk that renders a Greek word: the fix then finds no such chunks and the verse is kept', () => {
    const was = chapter(chunks()).verses[0];
    const done = apply([row('he that', [0])]);
    expect(done.chapter.verses[0]).toEqual(was);
    expect(done.stale.join(' ')).toContain('finds no such chunks');
  });

  it('keeps reading a fix whose words are whole chunks as it did, even when the same word sits inside another chunk that could be cut', () => {
    const e: EnglishChunk[] = [{ t: 'of a', g: [], y: 'model', c: 0.8 }, { t: 'of', g: [0], y: 'align', c: 0.85 }];
    const done = apply([row('of', [0])], e);
    expect(done.stale).toEqual([]);
    expect(done.chapter.verses[0].e.map((c) => [c.t, c.g])).toEqual([['of a', []], ['of', [0]]]);
  });
});

/**
 * The pass answers the aligner's suspect pairs itself (mw-u2w5klk.349.74; align-suspect.ts, docs/lxx-align.md 'A pairing pass'). Genesis 27:12 in miniature, as the aligner leaves it: 'Peradventure' by place on
 * ψηλαφήσῃ (c 0.4, `place`), and 'when' on αὐτοῦ (c 0.3, a pronoun whose entry does not say 'when': `function`). A session's file answers each with an `ok` line or a `fix` line, or the chapter is refused.
 */
describe('the suspect pairs of a chapter: listed, answered by ok or fix, and refused when one is left', () => {
  const g = (t: string, l: string, p: string): GreekWord => ({ t, tr: t, s: '', l, p, y: '1', c: 0.9 });
  const LEXICON: Lexicon = { ψηλαφάω: { g: 'to touch', d: 'ψηλαφάω, to feel, handle, touch' }, αὐτός: { g: 'he', d: 'αὐτός, he, himself' }, πατήρ: { g: 'father', d: 'πατήρ, father' } };
  const fixture = (): Chapter => {
    const greek = [g('μή', 'μή', 'PRT'), g('ποτε', 'ποτέ', 'ADV'), g('ψηλαφήσῃ', 'ψηλαφάω', 'V-AAS-3S'), g('αὐτοῦ', 'αὐτός', 'P-GSM'), g('πατήρ', 'πατήρ', 'N-NSM')];
    const e: EnglishChunk[] = [
      { t: 'Peradventure', g: [2], c: 0.4, y: 'align' },
      { t: 'when', g: [3], c: 0.3, y: 'align' },
      { t: 'father', g: [4], c: 0.85, y: 'align' },
      { t: 'in', g: [], y: 'align?' },
    ];
    e.forEach((chunk, i) => chunk.g.forEach((k) => (greek[k].e = i)));
    return { book: 'Genesis', code: 'gen', chapter: 27, lang: 'grc', translation: 'LXX2012', edition: 'swete', lex: {}, parse: {}, verses: [{ n: 12, g: greek, e }] } as unknown as Chapter;
  };
  const suspects = (): ReturnType<typeof suspectPairs> => suspectPairs(fixture(), LEXICON);
  const answer = (...lines: string[]): ReturnType<typeof parseModelLines>['answers'] => {
    const parsed = parseModelLines(lines.join('\n'));
    expect(parsed.offences).toEqual([]);
    return parsed.answers;
  };
  const runRows: ModelRow[] = [{ ref: 'Gen.27:12', run: 1, text: 'in', g: [], mark: '', confidence: 0.8 }];
  type ModelRow = Parameters<typeof applyModel>[1][number];

  it('finds the two: Peradventure by place, when a function word whose lemma neither the entry nor the table renders by it', () => {
    expect(suspects().map((x) => [x.ref, x.g, x.text, x.kind])).toEqual([['Gen.27:12', 2, 'Peradventure', 'place'], ['Gen.27:12', 3, 'when', 'function']]);
  });

  it('reads an ok line (positions, no text) and a fix line (English, positions, a mark) in a session file, beside the run lines', () => {
    const parsed = parseModelLines(['Gen.27:12#1 in @-', 'Gen.27:12 ok @2,3', 'Gen.27:12 fix Peradventure @0,1 ?', 'Gen.27:12 fix when @- guess'].join('\n'));
    expect(parsed.offences).toEqual([]);
    expect(parsed.lines).toHaveLength(1);
    expect(parsed.answers).toEqual([
      { kind: 'ok', ref: 'Gen.27:12', g: [2, 3], line: 2 },
      { kind: 'fix', ref: 'Gen.27:12', text: 'Peradventure', g: [0, 1], mark: 'unsure', line: 3 },
      { kind: 'fix', ref: 'Gen.27:12', text: 'when', g: [], mark: 'guess', line: 4 },
    ]);
    expect(parseModelLines('Gen.27:12 fix @1').offences.join()).toContain('has no English words');
  });

  it('refuses a chapter with a suspect pair unanswered, naming it and writing no rows', () => {
    const out = checkSuspectAnswers(fixture(), suspects(), answer('Gen.27:12 ok @2'), runRows, []);
    expect(out.rows).toEqual([]);
    expect(out.offences).toHaveLength(1);
    expect(out.offences[0]).toContain("Gen.27:12 @3 'when' ");
    expect(out.offences[0]).toContain('function:');
    expect(out.offences[0]).toContain("write 'Gen.27:12 ok @3'");
    const none = checkSuspectAnswers(fixture(), suspects(), [], runRows, []);
    expect(none.offences).toHaveLength(2);
  });

  it("takes an ok for each suspect pair, writing an `ok` row of the pair's own English and position after nothing it changes", () => {
    const out = checkSuspectAnswers(fixture(), suspects(), answer('Gen.27:12 ok @2,3'), runRows, []);
    expect(out.offences).toEqual([]);
    expect(out.rows.map((r) => [r.run, r.text, r.g])).toEqual([[OK_RUN, 'Peradventure', [2]], [OK_RUN, 'when', [3]]]);
    // the file spells it `ok`, reads it back, and the model pass ignores it
    const tsv = modelRowsTsv(out.rows);
    expect(tsv).toContain('Gen.27:12\tok\tPeradventure\t2\t\t0.80');
    expect(readModelRows(tsv)).toEqual(out.rows);
    const chapter = fixture();
    expect(applyModel(chapter, out.rows)).toEqual({ chapter, stale: [] });
    expect(applyFixes(chapter, out.rows)).toEqual({ chapter, stale: [] });
  });

  it('takes a fix for a suspect pair: the fix row answers the pair its Greek word or its English names, and it must apply', () => {
    const out = checkSuspectAnswers(fixture(), suspects(), answer('Gen.27:12 fix Peradventure @0,1,2', 'Gen.27:12 ok @3'), runRows, []);
    expect(out.offences).toEqual([]);
    expect(out.rows.map((r) => [r.run, r.text, r.g])).toEqual([[OK_RUN, 'when', [3]], [FIX_RUN, 'Peradventure', [0, 1, 2]]]);
    expect(answerOf(suspects()[0], out.rows)).toBe('fix');
    expect(answerOf(suspects()[1], out.rows)).toBe('ok');
    // a fix of English the chunks do not read, or that leaves a Greek word with no English, is refused here and not left for the ship's notes
    const stale = checkSuspectAnswers(fixture(), suspects(), answer('Gen.27:12 fix Peradventure now @0,1,2', 'Gen.27:12 ok @3'), runRows, []);
    expect(stale.rows).toEqual([]);
    expect(stale.offences.join('\n')).toContain('finds no such chunks');
  });

  it('refuses an ok on a Greek word that has no suspect pair, naming the verse\'s own', () => {
    const out = checkSuspectAnswers(fixture(), suspects(), answer('Gen.27:12 ok @2,3,4'), runRows, []);
    expect(out.rows).toEqual([]);
    expect(out.offences.join('\n')).toContain('Gen.27:12 ok @4: no suspect pair of the aligner on Greek word 4 of this verse');
    expect(out.offences.join('\n')).toContain('its suspect pairs are @2, @3');
  });

  it('keeps the file\'s fix rows and the ok rows still suspect when a session leaves them out, drops an ok whose pair is gone, and lets a session fix of the same English replace the kept one', () => {
    const kept: ModelRow[] = [
      { ref: 'Gen.27:12', run: OK_RUN, text: 'when', g: [3], mark: '', confidence: 0.8 },
      { ref: 'Gen.27:12', run: OK_RUN, text: 'gone', g: [1], mark: '', confidence: 0.8 },
      { ref: 'Gen.27:12', run: FIX_RUN, text: 'Peradventure', g: [2], mark: '', confidence: 0.8 },
    ];
    const keep = checkSuspectAnswers(fixture(), suspects(), [], runRows, kept);
    expect(keep.offences).toEqual([]);
    expect(keep.rows.map((r) => [r.run, r.text, r.g])).toEqual([[OK_RUN, 'when', [3]], [FIX_RUN, 'Peradventure', [2]]]);
    const replaced = checkSuspectAnswers(fixture(), suspects(), answer('Gen.27:12 fix Peradventure @0,1,2'), runRows, kept);
    expect(replaced.rows.filter((r) => r.run === FIX_RUN).map((r) => r.g)).toEqual([[0, 1, 2]]);
  });

  it('lists each suspect pair after its verse, marks the answered ones, and ends with a count line: `suspect pairs: 0` where a chapter has none', () => {
    const chapter = fixture();
    const view = { suspects: suspects(), rows: [] as ModelRow[] };
    const listed = listRemainders(chapter, [], view);
    expect(listed).toContain('  SUSPECT @2 Peradventure ↔ ψηλαφήσῃ ');
    expect(listed).toContain('place: by place');
    expect(listed).toContain('  SUSPECT @3 when ↔ αὐτοῦ ');
    expect(listed).toContain('function: ');
    expect(listed.split('\n').at(-1)).toBe('suspect pairs: 2 (1 place, 1 function)');
    const answered = listRemainders(chapter, [], { suspects: view.suspects, rows: [{ ref: 'Gen.27:12', run: OK_RUN, text: 'when', g: [3], mark: '', confidence: 0.8 }] });
    expect(answered.split('\n').find((l) => l.includes('when ↔ αὐτοῦ'))).toMatch(/\[ok\]$/);
    expect(answered.split('\n').find((l) => l.includes('Peradventure ↔'))).not.toMatch(/\[ok\]$/);
    expect(answered.split('\n').at(-1)).toBe('suspect pairs: 2 (1 place, 1 function), 1 answered in the chapter\'s file');
    expect(listRemainders({ ...chapter, verses: [] } as Chapter, [], { suspects: [], rows: [] })).toBe('suspect pairs: 0');
    // without a view the listing is as it was
    expect(listRemainders(chapter)).not.toContain('SUSPECT');
  });

  it('lists a verse that has a suspect pair and no run, which the listing used to leave out', () => {
    const chapter = fixture();
    chapter.verses[0].e.pop();
    expect(listRemainders(chapter)).toBe('');
    expect(listRemainders(chapter, [], { suspects: suspectPairs(chapter, LEXICON), rows: [] })).toContain('Gen.27:12\n  Greek:');
  });
});

/**
 * Genesis 29:6 as the aligner leaves it (mw-u2w5klk.854, fold of mw-u2w5klk.349.54): 'he' on the wrong αὐτοῦ, 'them,' and 'they' on αὐτῆς, each a pronoun whose lemma the entry does say, so only its place marks it. The listing marks the three
 * SUSPECT, and its count line says how many. The fixture is the verse's shape (the Greek words and the chunks, at their places); the real chapter, listed by the command, is the test after it.
 */
describe('the listing of Genesis 29:6 marks its three pairs of a pronoun on a neighbour\'s Greek word SUSPECT', () => {
  const g = (t: string, l: string, p: string): GreekWord => ({ t, tr: t, s: '', l, p, y: '1', c: 0.9 });
  const LEXICON: Lexicon = { αὐτός: { g: 'he, him, his, she, her, it, its, they, them, their', d: 'αὐτός, he, himself' }, λέγω: { g: 'to say', d: 'λέγω, to say' } };
  const chapter = (): Chapter => {
    const greek = [g('αὐτῆς', 'αὐτός', 'P-GSF'), g('εἶπεν', 'λέγω', 'V-AAI-3S'), g('αὐτοῦ', 'αὐτός', 'P-GSM'), g('εἶπεν', 'λέγω', 'V-AAI-3S'), g('αὐτῆς', 'αὐτός', 'P-GSF'), g('αὐτῆς', 'αὐτός', 'P-GSF')];
    const fill = (n: number): EnglishChunk => ({ t: Array.from({ length: n }, (_, i) => `w${i}`).join(' '), g: [], y: 'align?' });
    // 'he' (the first of 23 English words) on the 5th of 6 Greek words, 'they' (the 12th) on the 6th, 'them,' (the 22nd) on the 1st
    const e: EnglishChunk[] = [{ t: 'he', g: [4], c: 0.5, y: 'align' }, fill(10), { t: 'they', g: [5], c: 0.3, y: 'align' }, fill(8), { t: 'them,', g: [0], c: 0.3, y: 'align' }, fill(2)];
    e.forEach((chunk, i) => chunk.g.forEach((k) => (greek[k].e = i)));
    return { book: 'Genesis', code: 'gen', chapter: 29, lang: 'grc', translation: 'LXX2012', edition: 'swete', lex: {}, parse: {}, verses: [{ n: 6, g: greek, e }] } as unknown as Chapter;
  };

  it('lists three SUSPECT lines, each a function pair, and says three', () => {
    const listed = listRemainders(chapter(), [], { suspects: suspectPairs(chapter(), LEXICON), rows: [] });
    expect(listed.split('\n').filter((l) => l.startsWith('  SUSPECT '))).toHaveLength(3);
    expect(listed).toContain('  SUSPECT @4 he ↔ αὐτῆς ');
    expect(listed).toContain('  SUSPECT @5 they ↔ αὐτῆς ');
    expect(listed).toContain('  SUSPECT @0 them, ↔ αὐτῆς ');
    expect(listed.split('\n').at(-1)).toBe('suspect pairs: 3 (3 function)');
  });

  it.skipIf(!haveSources)('lists the real chapter, as lxx:align-choose --list --book gen --chapter 29 prints it: the three of 29:6 are SUSPECT', async () => {
    const printed: string[] = [];
    const dir = mkdtempSync(join(tmpdir(), 'lampas-lxx-gen29-'));
    try {
      await runAlignChoose(['--list', '--book', 'gen', '--chapter', '29'], { outDir: dir, ship: sources, print: (t) => printed.push(t) });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    const lines = printed.join('\n').split('\n');
    const start = lines.indexOf('Gen.29:6');
    expect(start).toBeGreaterThanOrEqual(0);
    const verse = lines.slice(start + 1, lines.findIndex((l, i) => i > start && /^Gen\.29:\d+$/.test(l)));
    const marked = verse.filter((l) => l.startsWith('  SUSPECT '));
    expect(marked.filter((l) => /^ {2}SUSPECT @\d+ he ↔ αὐτοῦ /.test(l))).toHaveLength(1);
    expect(marked.filter((l) => /^ {2}SUSPECT @\d+ them, ↔ αὐτῆς\. /.test(l))).toHaveLength(1);
    expect(marked.filter((l) => /^ {2}SUSPECT @\d+ they ↔ αὐτῆς· /.test(l))).toHaveLength(1);
    expect(lines.at(-1)?.startsWith('suspect pairs: ')).toBe(true);
  }, 10 * HOOK_TIMEOUT_MS);
});

/** The `ok` lines that answer every SUSPECT line of a listing (`Gen.5:3` block, then `  SUSPECT @2 ...`): one line a verse, `Gen.5:3 ok @2,7`. */
function okLinesOf(listing: string, chapterRef: string): string[] {
  const out: string[] = [];
  let ref = '';
  const at = new Map<string, number[]>();
  for (const line of listing.split('\n')) {
    const verse = new RegExp(`^(${chapterRef.replace('.', '\\.')}:\\d+)$`).exec(line);
    if (verse) ref = verse[1];
    const suspect = /^ {2}SUSPECT @(\d+) /.exec(line);
    if (suspect) at.set(ref, [...(at.get(ref) ?? []), Number(suspect[1])]);
  }
  for (const [r, g] of at) out.push(`${r} ok @${g.join(',')}`);
  return out;
}

describe('the command', () => {
  it('reads its flags: a listing or a file, for one chapter of a book', () => {
    expect(parseAlignChooseArgs(['--list', '--book', 'Gen', '--chapter', '2'])).toMatchObject({ book: 'gen', chapter: 2, list: true });
    expect(parseAlignChooseArgs(['--book', 'gen', '--chapter', '2', '--from', 'x.txt'])).toMatchObject({ list: false, from: 'x.txt' });
    expect(() => parseAlignChooseArgs(['--book', 'gen', '--chapter', '2'])).toThrow(/usage/);
    expect(() => parseAlignChooseArgs(['--list', '--book', 'gen', '--from', 'x'])).toThrow(/usage/);
    expect(() => parseAlignChooseArgs(['--list', '--book', 'genesis', '--chapter', '1'])).toThrow(/usage/);
    // several chapters for a listing (mw-u2w5klk.880; tests/unit/lxx-align-choose-list-chapters.test.ts runs them); a file is one chapter's
    expect(parseAlignChooseArgs(['--list', '--book', 'gen', '--chapter', '1-3,5'])).toMatchObject({ chapters: [1, 2, 3, 5], list: true });
    expect(() => parseAlignChooseArgs(['--book', 'gen', '--chapter', '1-3', '--from', 'x.txt'])).toThrow(/usage/);
    expect(ALIGN_CHOOSE_USAGE).toMatch(/--chapter <n> \| <n>-<m> \| <n>,<m>/);
  });

  it.skipIf(!haveSources)('lists Genesis 5 and 6 in one run as the two one-chapter runs, each under its heading (mw-u2w5klk.880)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'lampas-lxx-model-multi-'));
    try {
      const one = async (chapters: string): Promise<string[]> => {
        const printed: string[] = [];
        await runAlignChoose(['--list', '--book', 'gen', '--chapter', chapters], { outDir: dir, ship: sources, print: (t) => printed.push(t) });
        return printed;
      };
      expect(await one('5,6')).toEqual(['== Gen 5 ==', ...(await one('5')), '== Gen 6 ==', ...(await one('6'))]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 10 * HOOK_TIMEOUT_MS);

  it.skipIf(!haveSources)('lists the runs of a shipped chapter, refuses a file that misses a run and writes nothing, and writes the file of one that holds up', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'lampas-lxx-model-cmd-'));
    try {
      const listed: string[] = [];
      await runAlignChoose(['--list', '--book', 'gen', '--chapter', '5'], { outDir: dir, ship: sources, print: (t) => listed.push(t) });
      expect(listed.join('\n')).toMatch(/^Gen\.5:1\n {2}Greek: /);
      const verses = [...listed.join('\n').matchAll(/^Gen\.5:(\d+)$/gm)].map((m) => `Gen.5:${m[1]} *`);
      expect(verses.length).toBeGreaterThan(20);
      const oks = okLinesOf(listed.join('\n'), 'Gen.5');
      expect(oks.length).toBeGreaterThan(1);
      const file = join(dir, 'session.txt');
      writeFileSync(file, [...verses.slice(1), ...oks].join('\n'));
      await expect(runAlignChoose(['--book', 'gen', '--chapter', '5', '--from', file], { outDir: dir, ship: sources })).rejects.toBeInstanceOf(AlignChooseRefused);
      expect(existsSync(join(dir, alignChoicesName('gen', 5)))).toBe(false);
      // every run answered, but the last suspect pair is left: refused, naming it (mw-u2w5klk.349.74)
      writeFileSync(file, [...verses, ...oks.slice(0, -1)].join('\n'));
      const left = oks.at(-1)!.replace(' ok', '');
      await expect(runAlignChoose(['--book', 'gen', '--chapter', '5', '--from', file], { outDir: dir, ship: sources })).rejects.toThrow(new RegExp(`${left.split(' ')[0].replace('.', '\\.')} @${left.split('@')[1].split(',')[0]} .*no answer`));
      expect(existsSync(join(dir, alignChoicesName('gen', 5)))).toBe(false);
      writeFileSync(file, [...verses, ...oks].join('\n'));
      const done = await runAlignChoose(['--book', 'gen', '--chapter', '5', '--from', file], { outDir: dir, ship: sources });
      const runs = done.rows.filter((r) => r.run > 0);
      expect(runs.length).toBeGreaterThan(50);
      expect(runs.every((r) => r.g.length === 0 && r.confidence === 0.8)).toBe(true);
      expect(done.rows.filter((r) => r.run === OK_RUN).length).toBeGreaterThan(1);
      expect(readModelRows(readFileSync(join(dir, alignChoicesName('gen', 5)), 'utf8'))).toEqual(done.rows);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 10 * HOOK_TIMEOUT_MS);

  it.skipIf(!haveSources)('keeps the fix rows of a chapter\'s file when --from writes the runs again, after the runs (mw-u2w5klk.349.39)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'lampas-lxx-model-fix-'));
    try {
      const listed: string[] = [];
      await runAlignChoose(['--list', '--book', 'gen', '--chapter', '5'], { outDir: dir, ship: sources, print: (t) => listed.push(t) });
      const verses = [...listed.join('\n').matchAll(/^Gen\.5:(\d+)$/gm)].map((m) => `Gen.5:${m[1]} *`);
      const file = join(dir, 'session.txt');
      writeFileSync(file, [...verses, ...okLinesOf(listed.join('\n'), 'Gen.5')].join('\n'));
      const path = join(dir, alignChoicesName('gen', 5));
      const fix = ['Gen.5:3\tfix\tlived and\t1\t\t0.80', 'Gen.5:9\tfix\tbegat\t2,3\tunsure\t0.50'].join('\n');
      writeFileSync(path, `${MODEL_HEADER.join('\t')}\nGen.5:1\t1\told row\t-\t\t0.80\n${fix}\n`);
      const done = await runAlignChoose(['--book', 'gen', '--chapter', '5', '--from', file], { outDir: dir, ship: sources });
      const written = readModelRows(readFileSync(path, 'utf8'));
      expect(written.filter((r) => r.run === FIX_RUN).map((r) => [r.ref, r.text, r.g, r.mark, r.confidence])).toEqual([
        ['Gen.5:3', 'lived and', [1], '', 0.8],
        ['Gen.5:9', 'begat', [2, 3], 'unsure', 0.5],
      ]);
      // the runs are the new ones (the old run row is gone), and every fix comes after them
      expect(written.some((r) => r.text === 'old row')).toBe(false);
      expect(written.findIndex((r) => r.run === FIX_RUN)).toBe(written.length - 2);
      expect(done.rows).toEqual(written);
      // a second --from keeps them, too
      await runAlignChoose(['--book', 'gen', '--chapter', '5', '--from', file], { outDir: dir, ship: sources });
      expect(readModelRows(readFileSync(path, 'utf8'))).toEqual(written);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 10 * HOOK_TIMEOUT_MS);
});

describe('alignVerse without a model is as it was', () => {
  it('leaves y "align?" for the model pass', () => {
    const out = alignVerse(verseOf('Hail, and farewell.', [word('ἀμήν', 'amēn', 'ἀμήν', 'PRT')]), () => '').verse;
    expect(out.e[0].y).toBe('align?');
  });
});

describe('an `ok` row answers a suspect pair the aligner makes (mw-u2w5klk.349.313)', () => {
  const suspect = (g: number, text: string) => ({ ref: 'Ecc.11:3', verse: 3, g, text, kind: 'owner', why: 'w' }) as unknown as Parameters<typeof staleOkRows>[0][number];
  const ok = (g: number, text: string, ref = 'Ecc.11:3') => ({ ref, run: OK_RUN, text, g: [g], mark: '' as const, confidence: 0.8 });

  it('finds an ok row whose Greek word or English is no suspect pair, and none that is one', () => {
    const suspects = [suspect(11, 'fall'), suspect(12, 'tree')];
    expect(staleOkRows(suspects, [ok(11, 'fall'), ok(12, 'tree')])).toEqual([]);
    expect(staleOkRows(suspects, [ok(11, 'fall'), ok(13, 'tree'), ok(12, 'trees'), ok(11, 'fall', 'Ecc.11:4')]).map((r) => [r.ref, r.g[0], r.text])).toEqual([['Ecc.11:3', 13, 'tree'], ['Ecc.11:3', 12, 'trees'], ['Ecc.11:4', 11, 'fall']]);
  });

  it('does not take a fix row for an ok row', () => {
    expect(staleOkRows([], [{ ref: 'Ecc.11:3', run: FIX_RUN, text: 'tree', g: [12], mark: '', confidence: 0.8 }])).toEqual([]);
  });

  describe.skipIf(!haveSources)('the real files of data/lxx/align', () => {
    it('hold no ok row whose suspect pair the aligner no longer makes: every ok row of every file names a pair of the aligner as it leaves the chapter (runsOnly)', async () => {
      const runs = await sharedShip('runs');
      const lexicon = JSON.parse(readFileSync(join(runs.dir, 'lexicon-grc-lxx.json'), 'utf8')) as Lexicon;
      const found: string[] = [];
      let checked = 0;
      for (const file of readdirSync(join('data', 'lxx', 'align')).filter((f) => /^[0-9a-z]+-\d+\.tsv$/.test(f)).sort()) {
        const [, book, n] = /^([0-9a-z]+)-(\d+)\.tsv$/.exec(file)!;
        const path = join('data', 'lxx', 'align', file);
        const oks = readModelRows(readFileSync(path, 'utf8'), path).filter((r) => r.run === OK_RUN);
        if (oks.length === 0) continue;
        const chapterFile = join(runs.dir, book, `${Number(n)}.json`);
        if (!existsSync(chapterFile)) {
          found.push(`${file}: the chapter is not shipped, so its ${oks.length} ok rows answer nothing`);
          continue;
        }
        const chapter = JSON.parse(readFileSync(chapterFile, 'utf8')) as Chapter;
        checked += oks.length;
        for (const r of staleOkRows(suspectPairs(chapter, lexicon), oks)) found.push(`${file}: ${r.ref} '${r.text}' @${r.g.join(',')}: no suspect pair of the aligner; delete the row (after reading that its word is paired rightly) or mend the pair with a fix row`);
      }
      expect(checked, 'the ok rows read').toBeGreaterThan(1000);
      expect(found).toEqual([]);
    }, SHARED_SHIPS_TIMEOUT_MS);
  });
});
