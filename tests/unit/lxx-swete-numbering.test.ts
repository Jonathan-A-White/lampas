// tests/unit/lxx-swete-numbering.test.ts — Swete's Joel, Hosea 2, Micah 5, Isaiah 9 and 64 and Daniel 6 are numbered as the English Bible numbers them (mw-u2w5klk.518).
// TVTMS's Greek column follows the Hebrew (Rahlfs) there (Greek Joel 3:1-5 is the English 2:28-32, and its 4:1-21 the English 3:1-21), but Swete's Joel has three chapters of 20, 32 and 21 verses, his 3:1 'Διότι ἰδοὺ ἐγὼ ἐν
// ταῖς ἡμέραις ἐκείναις' is the English 3:1, and the map gave it the refs 2:28-32, which Greek 2:28-32 hold: the Lampas Joel 2 showed those verses twice and Joel 3 began at its sixth Greek verse.
// The fixture is the real sections of the table (tests/fixtures/lxx/tvtms-swete-numbering.txt); Swete's verse counts and Lampas's are the shipped indexes'.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../src/data/db';
import { loadChapter, type VerseRef } from '../../src/data/chapter';
import { setSetting } from '../../src/settings/store';
import { septuagintSetting } from '../../src/settings/definitions/septuagint';
import { stubChapterFetch } from '../support/chapter-fetch';
import { buildMaps, parseTvtms } from '../../scripts/data/tvtms';
import { buildLxxBook, lampasRefs, type LampasVerses } from '../../scripts/data/lxxChapter';
import type { SweteWord } from '../../scripts/lxx/swete';

const maps = buildMaps(parseTvtms(readFileSync('tests/fixtures/lxx/tvtms-swete-numbering.txt', 'utf8')));
/** Lampas's verse counts (public/data/index.json) of the books the fixture's sections are in */
const COUNTS: LampasVerses = { jol: [20, 32, 21], hos: [11, 23], mic: [16, 13, 12, 13, 15], isa: [...Array<number>(8).fill(10), 21, ...Array<number>(53).fill(10), 19, 12], dan: [21, 49, 30, 37, 31, 28], '1sa': [...Array<number>(19).fill(10), 42, 15], num: [...Array<number>(5).fill(10), 27, ...Array<number>(3).fill(10), 36], jos: [...Array<number>(23).fill(10), 33] };
const refOf = (code: string, chapter: number, verse: number): string[] => lampasRefs(code === 'jol' ? 'joe' : code, chapter, verse, maps, COUNTS).map((r) => `${r.book} ${r.chapter}:${r.verse}`);

describe("Swete's English-numbered chapters keep their own numbers in Lampas", () => {
  it('gives Greek Joel 3:1-5 the Lampas refs 3:1-5, and Greek 2:28-32 and 3:6-21 their own', () => {
    for (let v = 1; v <= 21; v++) expect(refOf('jol', 3, v), `Joel 3:${v}`).toEqual([`jol 3:${v}`]);
    for (let v = 28; v <= 32; v++) expect(refOf('jol', 2, v), `Joel 2:${v}`).toEqual([`jol 2:${v}`]);
  });

  it('gives no two Greek verses of one chapter the same ref in Joel, Hosea 1-2, Micah 5, Isaiah 9 and 63-64 and Daniel 5-6', () => {
    const verses: Array<[string, string, number, number]> = [['jol', 'joe', 2, 32], ['jol', 'joe', 3, 21], ['hos', 'hos', 2, 23], ['mic', 'mic', 5, 15], ['isa', 'isa', 9, 21], ['isa', 'isa', 64, 12], ['dan', 'dan', 6, 28]];
    for (const [code, , chapter, count] of verses) {
      for (let v = 1; v <= count; v++) expect(refOf(code, chapter, v), `${code} ${chapter}:${v}`).toEqual([`${code} ${chapter}:${v}`]);
    }
  });

  it('keeps Hosea 1:10-11, Daniel 5:31, Micah 5:15, Isaiah 9:21 and 64:12 at the one Greek verse that is each, and Isaiah 63:19 at its own', () => {
    expect(refOf('hos', 1, 10)).toEqual(['hos 1:10']);
    expect(refOf('hos', 1, 11)).toEqual(['hos 1:11']);
    expect(refOf('dan', 5, 31)).toEqual(['dan 5:31']);
    expect(refOf('mic', 5, 15)).toEqual(['mic 5:15']);
    expect(refOf('isa', 9, 21)).toEqual(['isa 9:21']);
    expect(refOf('isa', 64, 12)).toEqual(['isa 64:12']);
    expect(refOf('isa', 63, 19)).toEqual(['isa 63:19']);
  });

  it("puts Swete's second half of 1 Samuel 20:42 (his 20:43) with the English 20:42, and his 21:1-15 at 21:1-15", () => {
    expect(refOf('1sa', 20, 42)).toEqual(['1sa 20:42']);
    expect(refOf('1sa', 20, 43)).toEqual(['1sa 20:42']);
    for (let v = 1; v <= 15; v++) expect(refOf('1sa', 21, v)).toEqual([`1sa 21:${v}`]);
  });

  it("keeps Swete's Numbers 6:24-27, 10:34-36 and Joshua 24:29-33 in the English order, not turned about as the table's Greek column has them", () => {
    for (let v = 24; v <= 27; v++) expect(refOf('num', 6, v)).toEqual([`num 6:${v}`]);
    for (let v = 34; v <= 36; v++) expect(refOf('num', 10, v)).toEqual([`num 10:${v}`]);
    for (let v = 29; v <= 33; v++) expect(refOf('jos', 24, v)).toEqual([`jos 24:${v}`]);
  });

  it('answers the Greek verse of a Lampas verse the same way', () => {
    expect(maps.toGreek('jol 2:28').refs).toEqual(['jol 2:28']);
    expect(maps.toGreek('jol 3:1').refs).toEqual(['jol 3:1']);
    expect(maps.toGreek('hos 1:10').refs).toEqual(['hos 1:10']);
    expect(maps.toGreek('hos 2:1').refs).toEqual(['hos 2:1']);
  });
});

// a Joel of one word a verse, built as the ship builds a book: Greek 2:28-32 and 3:1-5, with the counts of the shipped Lampas Joel
const joel = (): ReturnType<typeof buildLxxBook> => {
  const verses = [...[28, 29, 30, 31, 32].map((v) => [2, v] as const), ...[1, 2, 3, 4, 5].map((v) => [3, v] as const)];
  const words: SweteWord[] = verses.map(([c, v], i) => ({ ref: `Joe.${c}:${v}#1`, verse: `Joe.${c}:${v}`, line: i + 1, display: 'λόγος', form: 'λόγος' }));
  const annotations = new Map(words.map((w) => [w.ref, { ref: w.ref, lemma: 'λόγος', parsing: 'N-NSM', layer: '1', confidence: 0.97 }]));
  return buildLxxBook({ code: 'joe', words, translit: new Map(words.map((w) => [w.line, 'logos'])), annotations }, maps, COUNTS);
};

const refOfVerse = (v: { ref?: unknown }): string => (typeof v.ref === 'object' && v.ref !== null ? `${(v.ref as VerseRef).book} ${(v.ref as VerseRef).chapter}:${(v.ref as VerseRef).verse}` : String(v.ref));

describe('Joel 3 with the Septuagint on', () => {
  beforeEach(async () => {
    await db.open();
    await db.settings.clear();
    stubChapterFetch();
    await setSetting(septuagintSetting, 'on');
    const book = joel();
    const json = (body: unknown): Response => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
    const base = globalThis.fetch;
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input).replace(/\?v=.*/, '');
      if (url === '/data-lxx/index.json') return json({ sources: {}, books: [book.info] });
      const file = book.chapters.find((c) => `/data-lxx/${c.path}` === url);
      return file ? json(file.chapter) : base(input);
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is the Greek 3:1-5, each at its English verse', async () => {
    const chapter = await loadChapter('jol', 3);
    expect(chapter).toMatchObject({ code: 'jol', chapter: 3, lang: 'grc' });
    expect(chapter.verses.map((v) => refOfVerse(v))).toEqual(['jol 3:1', 'jol 3:2', 'jol 3:3', 'jol 3:4', 'jol 3:5']);
  });

  it('leaves Joel 2 the Greek 2:28-32 alone, with none of the Greek 3:1-5 beside them again', async () => {
    const chapter = await loadChapter('jol', 2);
    expect(chapter.verses.map((v) => refOfVerse(v))).toEqual(['jol 2:28', 'jol 2:29', 'jol 2:30', 'jol 2:31', 'jol 2:32']);
  });
});
