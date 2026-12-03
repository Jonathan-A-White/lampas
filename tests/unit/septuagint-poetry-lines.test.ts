// tests/unit/septuagint-poetry-lines.test.ts — mw-u2w5klk.508 (the Governor's word, 2026-12-03: "Can you add the poetry formatting to The Septuagint (English, Greek, weave)?"). Neither Swete nor Brenton marks poetry
// lines, so a Septuagint verse whose Lampas verse is poetry in the English (BSB) table borrows that verse's lines (withSeptuagintLines, src/data/lxxChapter.ts): the English lines are cut into Brenton's chunks and the Greek
// lines into Swete's words, each by proportion of the letters of the BSB's lines. The chapters are real shipped ones (tests/fixtures/lxx-poetry: Greek Isaiah 6, Psalm 1 and Psalm 3, aligned as `lxx:ship` writes them; not in tests/fixtures/data-lxx, whose files other tests read as the whole of what is shipped).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fillChapter, type Chapter, type Verse } from '../../src/data/chapter';
import { withSeptuagintLines } from '../../src/data/lxxChapter';
import { hebrewLinesOf, poetryLinesOf } from '../../src/data/poetry';
import { chunkOrder, type WovenVerse } from '../../src/data/weave';
import { linesShown } from '../../src/reader/poetryText';

const read = <T,>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const laid = (code: string, greek: number, n: number): Chapter =>
  withSeptuagintLines(read<Chapter>(`tests/fixtures/lxx-poetry/${code}/${greek}.json`), fillChapter(read<Chapter>(`public/data/${code}/${n}.json`)), code, n);
const isaiah = laid('isa', 6, 6);
const psalm = laid('psa', 1, 1);
const psalm3 = laid('psa', 3, 3);
// the Greek Psalm 72 is Lampas's Psalm 73, and Psalm 150 is the same in both
const psalm73 = laid('psa', 72, 73);
const psalm150 = laid('psa', 150, 150);
/** Lampas's Joel 2 as loadSeptuagintChapter joins it: Greek 2 and the verses of Greek 3 that answer Lampas 2, each numbered as Lampas numbers it (Greek 2:28-32 and 3:1-5 answer the same Lampas verses) */
const joel = ((): Chapter => {
  const files = [2, 3].map((g) => read<Chapter>(`tests/fixtures/lxx-poetry/joe/${g}.json`));
  const verses = files.flatMap((file, i) =>
    file.verses.flatMap((v) => (v.ref && v.ref !== 'none' && v.ref.book === 'jol' && v.ref.chapter === 2 ? [{ ...v, n: v.ref.verse, greek: { chapter: i + 2, verse: v.n } }] : [])),
  );
  return withSeptuagintLines({ ...files[0], verses: verses.sort((a, b) => a.n - b.n) }, fillChapter(read<Chapter>('public/data/jol/2.json')), 'jol', 2);
})();
/** Micah 5: Greek 5:14 and 5:15 both answer Lampas 5:15 */
const micah = (() => {
  const file = read<Chapter>('tests/fixtures/lxx-poetry/mic/5.json');
  const verses = file.verses.map((v) => ({ ...v, greek: { chapter: 5, verse: v.n } }));
  return withSeptuagintLines({ ...file, verses }, fillChapter(read<Chapter>('public/data/mic/5.json')), 'mic', 5);
})();
const verse = (chapter: Chapter, n: number): Verse => chapter.verses.find((v) => v.n === n)!;

/** the lines of a verse in each place it is drawn: the English tab, the Greek tab, a Weave in the English order and a Weave in the Greek order */
const english = (v: Verse) => linesShown(v, 'english', null, true);
const greek = (v: Verse) => linesShown(v, 'greek', null, true);
const weaveEnglish = (v: Verse) => linesShown(v, 'english', Object.assign([], { order: undefined }) as WovenVerse, true);
const weaveGreek = (v: Verse) => linesShown(v, 'english', Object.assign([], { order: chunkOrder(v, 'greek') }) as WovenVerse, true);

describe('a Septuagint verse of poetry is drawn in lines in English, Greek and Weave (mw-u2w5klk.508)', () => {
  it.each([
    ['Isaiah 6:3', isaiah, 3],
    ['Isaiah 6:5', isaiah, 5],
    ['Psalm 1:1', psalm, 1],
    ['Psalm 1:2', psalm, 2],
    ['Psalm 1:3', psalm, 3],
  ] as const)('%s has more than one line in each', (_name, chapter, n) => {
    const v = verse(chapter, n);
    for (const lines of [english(v), greek(v), weaveEnglish(v), weaveGreek(v)]) {
      expect(lines).not.toBeNull();
      expect(lines!.length).toBeGreaterThan(1);
    }
  });

  it('leaves Isaiah 6:1, a verse of prose, as running text in all of them', () => {
    const v = verse(isaiah, 1);
    expect(english(v)).toBeNull();
    expect(greek(v)).toBeNull();
    expect(weaveEnglish(v)).toBeNull();
    expect(weaveGreek(v)).toBeNull();
  });

  it('gives every line the words it has: the lines run from the first chunk and word to the last, none twice, none left out', () => {
    for (const v of [verse(isaiah, 3), verse(isaiah, 5), verse(psalm, 1), verse(psalm, 3)]) {
      const g = hebrewLinesOf(v)!;
      expect(g[0].from).toBe(0);
      expect(g.at(-1)!.to).toBe(v.g.length);
      g.slice(1).forEach((s, k) => expect(s.from).toBe(g[k].to));
      const e = poetryLinesOf(v)!;
      expect(e.at(-1)!.to).toBe(v.e.length);
      e.slice(1).forEach((s, k) => expect(s.from).toBe(e[k].to));
    }
  });

  it('has the BSB\'s number of lines in English, and in Greek that or one fewer where a line would be one small word alone (Isaiah 6:5: a lead-in and the cry, as the Hebrew-side English sets it)', () => {
    const v = verse(isaiah, 5);
    expect(poetryLinesOf(v)!.length).toBe(7);
    expect(hebrewLinesOf(v)!.length).toBe(6);
    // 'Then I said:' is the lead-in in the BSB, flush left in both; no Greek line is the lone ὅτι
    expect(hebrewLinesOf(v)!.every((l) => l.to - l.from > 1)).toBe(true);
    expect(poetryLinesOf(v)![0].continued).toBe(true);
    expect(hebrewLinesOf(v)![0].continued).toBe(true);
  });

  it('keeps the table\'s depth and its lead-in: Isaiah 6:3 is the lead-in (\'And they were calling out to one another:\'), the cry one level in and its second half two', () => {
    const lines = poetryLinesOf(verse(isaiah, 3))!;
    expect(lines.map((l) => l.indent)).toEqual([0, 1, 2]);
    expect(lines[0].text.length).toBeGreaterThan(10);
  });

  it('draws the words of the verse in the Weave of the Greek order in the Greek lines (a line starts at a chunk, in the source\'s order)', () => {
    const lines = weaveGreek(verse(isaiah, 3))!;
    expect(lines.length).toBeGreaterThan(1);
  });

  it('shares a Lampas verse\'s lines among the Greek verses that answer it: Psalm 3\'s title (Greek 3:1) is running text and the verse after it (Greek 3:2, also Lampas 3:1) has the BSB\'s lines', () => {
    expect(verse(psalm3, 1).ref).toEqual(verse(psalm3, 2).ref);
    for (const lines of [english, greek, weaveEnglish, weaveGreek]) {
      expect(lines(verse(psalm3, 1))).toBeNull();
      expect(lines(verse(psalm3, 2))!.length).toBeGreaterThan(1);
    }
    expect(poetryLinesOf(verse(psalm3, 2))!.map((l) => l.indent)).toEqual([1, 2]);
  });

  it.each([
    ['Joel 2:29', 29],
    ['Joel 2:30', 30],
    ['Joel 2:31', 31],
    ['Joel 2:32', 32],
  ] as const)('%s, answered by two Greek verses (Greek 2 and Greek 3), is in lines in the one that carries the BSB\'s lines and plain in the other (mw-u2w5klk.514)', (_name, n) => {
    const answering = joel.verses.filter((v) => v.n === n);
    expect(answering.length).toBe(2);
    const laidIn = answering.filter((v) => english(v) !== null);
    expect(laidIn.length).toBe(1);
    // the verse of Greek 2 (Swete's own, the one the BSB's verse is) is the one
    expect(laidIn[0].greek!.chapter).toBe(2);
    for (const lines of [english, greek, weaveEnglish, weaveGreek]) expect(lines(laidIn[0])!.length).toBeGreaterThan(1);
  });

  it('shares nothing between two Greek verses that each hold the whole of a BSB verse: Micah 5:15 is in lines in one of its two (mw-u2w5klk.514)', () => {
    const answering = micah.verses.filter((v) => v.ref !== 'none' && v.ref?.verse === 15);
    expect(answering.length).toBe(2);
    const laidIn = answering.filter((v) => english(v) !== null);
    expect(laidIn.length).toBe(1);
    for (const lines of [english, greek, weaveEnglish, weaveGreek]) expect(lines(laidIn[0])!.length).toBeGreaterThan(1);
  });

  it('leaves a chapter as it is when there is no Hebrew-side chapter to borrow from', () => {
    const plain = read<Chapter>('tests/fixtures/lxx-poetry/isa/6.json');
    expect(withSeptuagintLines(plain, null, 'isa', 6)).toBe(plain);
  });

  // mw-u2w5klk.513: a Greek line whose first word no chunk stands at or after (Psalm 150:6, the line 'ἁλληλουιά.', a word Brenton gives no English) was not placed, and the Greek-order Weave drew one line
  it.each([
    ['Psalm 150:6', psalm150, 6],
    ['Psalm 73:3 (Greek 72:3)', psalm73, 3],
  ] as const)('%s keeps its lines in a Weave in the Greek order, as the English and Greek tabs have them', (_name, chapter, n) => {
    const v = verse(chapter, n);
    expect(english(v)!.length).toBeGreaterThan(1);
    expect(greek(v)!.length).toBeGreaterThan(1);
    expect(weaveGreek(v)!.length).toBeGreaterThan(1);
  });

  it('puts a Greek line no chunk stands at last, where the Greek words no chunk holds are drawn (from -1), and never twice', () => {
    const lines = weaveGreek(verse(psalm150, 6))!;
    expect(lines.map((l) => l.from)).toEqual([0, -1]);
    expect(lines.map((l) => l.text)).toEqual(['πᾶσα πνοὴ αἰνεσάτω τὸν κύριον.', 'ἁλληλουιά.']);
  });
});
