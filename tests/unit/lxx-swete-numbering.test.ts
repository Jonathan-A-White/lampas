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
import { buildMaps, parseTvtms, SWETE_ENGLISH_SECTIONS } from '../../scripts/data/tvtms';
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

// mw-u2w5klk.531: the other half of the sweep. Where the table's Greek column differs from the English, Swete follows it, Rahlfs' numbering, except in the sections named in SWETE_ENGLISH_SECTIONS.
// Read against Swete's own verses (data/raw, the Laptop's copy): his Numbers 1:24-25 are Judah ('Τοῖς υἱοῖς Ἰούδα') and his 1:36-37 Gad ('Τοῖς υἱοῖς Γὰδ'), the English 1:26-27 and 1:24-25; his 26:15-23 are Judah, Issachar and
// Zebulun (the English 26:19-27) and his 26:24-27 Gad (the English 26:15-18); his 13:1 ('καὶ μετὰ ταῦτα ἐξῆρεν ὁ λαὸς ἐξ Ἁσηρώθ') is the English 12:16 and his 13:34 the English 13:33; his 29 ends at 39 and his 30:1 ('Καὶ ἐλάλησεν
// Μωυσῆς τοῖς υἱοῖς Ἰσραὴλ') is the English 29:40; his 1 Samuel 24:1 ('καὶ ἀνέστη Δαυεὶδ ἐκεῖθεν') is the English 23:29. The first scoring (Numbers 1: 0.21 against 0.17, Numbers 26: 0.10 against 0.04) was too small a signal
// to say; the verses say so. These sections stay as they are, and this test fails if a story folds them into SWETE_ENGLISH_SECTIONS.
const rahlfs = buildMaps(parseTvtms(readFileSync('tests/fixtures/lxx/tvtms-swete-rahlfs-numbering.txt', 'utf8')));
const COUNTS_RAHLFS: LampasVerses = { num: Array<number>(36).fill(100), '1sa': Array<number>(31).fill(100) };
const rahlfsRef = (code: string, chapter: number, verse: number): string[] => lampasRefs(code, chapter, verse, rahlfs, COUNTS_RAHLFS).map((r) => `${r.book} ${r.chapter}:${r.verse}`);

describe("Swete's Numbers 1, 13, 26 and 30 and 1 Samuel 24 keep the table's Greek numbering", () => {
  it("puts Swete's Numbers 1:24-25 (Judah) and 1:26-37 at the English verses of Judah and the tribes after, and his 1:36-37 (Gad) at 1:24-25", () => {
    expect(rahlfsRef('num', 1, 24)).toEqual(['num 1:26']);
    expect(rahlfsRef('num', 1, 25)).toEqual(['num 1:27']);
    expect(rahlfsRef('num', 1, 35)).toEqual(['num 1:37']);
    expect(rahlfsRef('num', 1, 36)).toEqual(['num 1:24']);
    expect(rahlfsRef('num', 1, 37)).toEqual(['num 1:25']);
  });

  it("puts Swete's Numbers 26:15-23 (Judah, Issachar, Zebulun) at the English 26:19-27 and his 26:24-27 (Gad) at 26:15-18", () => {
    expect(rahlfsRef('num', 26, 15)).toEqual(['num 26:19']);
    expect(rahlfsRef('num', 26, 23)).toEqual(['num 26:27']);
    for (let v = 24; v <= 27; v++) expect(rahlfsRef('num', 26, v)).toEqual([`num 26:${v - 9}`]);
    expect(rahlfsRef('num', 26, 28)).toEqual(['num 26:44']);
    expect(rahlfsRef('num', 26, 32)).toEqual(['num 26:28']);
    expect(rahlfsRef('num', 26, 47)).toEqual(['num 26:43']);
  });

  it("puts Swete's Numbers 13:1 at the English 12:16 and his 13:2-34 at 13:1-33, and his 30:1 at the English 29:40 and 30:2-17 at 30:1-16", () => {
    expect(rahlfsRef('num', 13, 1)).toEqual(['num 12:16']);
    expect(rahlfsRef('num', 13, 2)).toEqual(['num 13:1']);
    expect(rahlfsRef('num', 13, 34)).toEqual(['num 13:33']);
    expect(rahlfsRef('num', 30, 1)).toEqual(['num 29:40']);
    expect(rahlfsRef('num', 30, 2)).toEqual(['num 30:1']);
    expect(rahlfsRef('num', 30, 17)).toEqual(['num 30:16']);
  });

  it("puts Swete's 1 Samuel 24:1 at the English 23:29 and his 24:2-23 at 24:1-22", () => {
    expect(rahlfsRef('1sa', 24, 1)).toEqual(['1sa 23:29']);
    expect(rahlfsRef('1sa', 24, 2)).toEqual(['1sa 24:1']);
    expect(rahlfsRef('1sa', 24, 23)).toEqual(['1sa 24:22']);
  });

  it('is not one of the sections whose Greek is the English number', () => {
    for (const section of ['Num.1:24-1:37', 'Num.12:16--13:33', 'Num.26:1-26:47', 'Num.29:40--30:16', '1Sa.23:29--24:22']) expect(SWETE_ENGLISH_SECTIONS.has(section), section).toBe(false);
  });
});

// mw-u2w5klk.544: Swete's Greek 1 Kings 10:30-33, Nehemiah 7:73 and Solomon (the Song) 5:17 were given the ref none, as verses past the end of Lampas's chapter, and the verses round them the wrong Lampas verse.
// Read against Swete's verses, Brenton's English and the table's own rows (the fixture is the real sections, tests/fixtures/lxx/tvtms-swete-last-verses.txt):
// - 1 Kings 10: Swete numbers the Greek's added 'arrangement of the provision' (Rahlfs' 10:22a-c, the English 9:15, 17-22 told again) as 10:23-25, so his 10:26-33 are the English 10:23-29, his 10:29 ('four thousand mares')
//   and 10:30 ('and he was ruler over all the kings from the river') both the English 10:26. The table's Greek column, which has no 10:22a-c verses numbered, put his 10:23-25 and 10:26-29 three verses early.
// - Nehemiah 7:73 ('the priests and the Levites dwelt in their cities') is the English 7:73: Lampas's Nehemiah 7 has no 7:68 (its Hebrew has none), so its 72 verses end at the number 73, which is not past its end.
// - Song of Solomon 5:17 ('Where has your beloved gone, fairest of women?') is the English 6:1: Swete numbers the chapters 5 to 7 as the table's Latin column (his 6 has 12 verses and his 7 13), not as its Greek.
// None of the six verses is Greek-only: each has the Lampas verse it is, so there is no Greek-only list.
const last = buildMaps(parseTvtms(readFileSync('tests/fixtures/lxx/tvtms-swete-last-verses.txt', 'utf8')));
const COUNTS_LAST: LampasVerses = {
  '1ki': [...Array<number>(8).fill(50), 28, 29],
  neh: [...Array<number>(6).fill(20), 72],
  sng: [17, 17, 11, 16, 16, 13, 13, 14],
};
const lastRef = (code: string, chapter: number, verse: number): string[] => lampasRefs(code, chapter, verse, last, COUNTS_LAST).map((r) => `${r.book} ${r.chapter}:${r.verse}`);

describe("Swete's 1 Kings 10:30-33, Nehemiah 7:73 and Song of Solomon 5:17 have the Lampas verse each is", () => {
  it('puts 1 Kings 10:30, 10:31, 10:32 and 10:33 at the English 10:26 (with 10:29), 10:27, 10:28 and 10:29', () => {
    expect(lastRef('1ki', 10, 30)).toEqual(['1ki 10:26']);
    expect(lastRef('1ki', 10, 31)).toEqual(['1ki 10:27']);
    expect(lastRef('1ki', 10, 32)).toEqual(['1ki 10:28']);
    expect(lastRef('1ki', 10, 33)).toEqual(['1ki 10:29']);
  });

  it("puts the verses before them at the English verses they are: Swete's 10:26-29 the English 10:23-26, his 10:23-25 the English 9:15-22 told again", () => {
    expect(lastRef('1ki', 10, 22)).toEqual(['1ki 10:22']);
    expect(lastRef('1ki', 10, 26)).toEqual(['1ki 10:23']);
    expect(lastRef('1ki', 10, 27)).toEqual(['1ki 10:24']);
    expect(lastRef('1ki', 10, 28)).toEqual(['1ki 10:25']);
    expect(lastRef('1ki', 10, 29)).toEqual(['1ki 10:26']);
    expect(lastRef('1ki', 10, 23)).toEqual(['1ki 9:15', '1ki 9:17', '1ki 9:18', '1ki 9:19']);
    expect(lastRef('1ki', 10, 24)).toEqual(['1ki 9:20', '1ki 9:21']);
    expect(lastRef('1ki', 10, 25)).toEqual(['1ki 9:22']);
  });

  it("gives the English 10:26 both of Swete's verses and the English 9:15-22 their Greek verses", () => {
    expect(last.toGreek('1ki 10:26').refs).toEqual(['1ki 10:29', '1ki 10:30']);
    expect(last.toGreek('1ki 10:23').refs).toEqual(['1ki 10:26']);
    expect(last.toGreek('1ki 10:29').refs).toEqual(['1ki 10:33']);
    expect(last.toGreek('1ki 9:15').refs).toEqual(['1ki 10:23']);
    expect(last.toGreek('1ki 9:22').refs).toEqual(['1ki 10:25']);
  });

  it("puts Nehemiah 7:73 at the English 7:73, though Lampas's chapter has 72 verses (it has no 7:68)", () => {
    expect(lastRef('neh', 7, 73)).toEqual(['neh 7:73']);
    expect(lastRef('neh', 7, 72)).toEqual(['neh 7:72']);
    // a verse past the number of the last verse is still past the end
    expect(lastRef('neh', 7, 74)).toEqual([]);
  });

  it("puts Song of Solomon 5:17 at the English 6:1, Swete's 6:1-12 at the English 6:2-13 and his 7:1-13 at 7:1-13", () => {
    expect(lastRef('sol', 5, 16)).toEqual(['sng 5:16']);
    expect(lastRef('sol', 5, 17)).toEqual(['sng 6:1']);
    expect(lastRef('sol', 6, 1)).toEqual(['sng 6:2']);
    expect(lastRef('sol', 6, 11)).toEqual(['sng 6:12']);
    expect(lastRef('sol', 6, 12)).toEqual(['sng 6:13']);
    expect(lastRef('sol', 7, 1)).toEqual(['sng 7:1']);
    expect(lastRef('sol', 7, 13)).toEqual(['sng 7:13']);
    expect(last.toGreek('sng 6:1').refs).toEqual(['sng 5:17']);
  });

  it('gives none of the six verses the ref none', () => {
    const six: Array<[string, number, number]> = [['1ki', 10, 30], ['1ki', 10, 31], ['1ki', 10, 32], ['1ki', 10, 33], ['neh', 7, 73], ['sol', 5, 17]];
    for (const [code, c, v] of six) expect(lastRef(code, c, v), `${code} ${c}:${v}`).not.toEqual([]);
  });
});
