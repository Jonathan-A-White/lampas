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
import { buildLxxBook, englishByGreekVerse, lampasRefs, type LampasVerses } from '../../scripts/data/lxxChapter';
import { parseUsfm, usfmFileOf } from '../../scripts/data/lxx2012';
import { SWETE, SWETE_VERSIFICATION, SWETE_WORDS, pinnedPath } from '../../scripts/lxx/sources';
import { sweteVerses, verseSetGaps } from '../../scripts/lxx/versesets';
import { lxxRawData } from '../support/lxx-real-data';
import { chapterFingerprint } from '../../scripts/data/chapterWriter';
import type { SweteWord } from '../../scripts/lxx/swete';

const maps = buildMaps(parseTvtms(readFileSync('tests/fixtures/lxx/tvtms-swete-numbering.txt', 'utf8')));
/** Lampas's verse counts (public/data/index.json) of the books the fixture's sections are in */
const COUNTS: LampasVerses = { jol: [20, 32, 21], hos: [11, 23], mic: [16, 13, 12, 13, 15], isa: [...Array<number>(8).fill(10), 21, ...Array<number>(53).fill(10), 19, 12], dan: [21, 49, 30, 37, 31, 28], '1sa': [...Array<number>(19).fill(10), 42, 15], '2sa': [...Array<number>(17).fill(10), 33, 43, 26], num: [...Array<number>(5).fill(10), 27, ...Array<number>(3).fill(10), 36], jos: [...Array<number>(23).fill(10), 33], gen: [31, 25, 24], ezk: [...Array<number>(19).fill(10), 49, 32, 31], '2ki': [...Array<number>(10).fill(10), 21, 21], '1ch': [54, 55, 24, 43, 26, 81, 40, 40, 44, 14, 47, 40], '2ch': [17, 18, 17, 22, 14, 42, 22, 18, 31, 19, 23, 16, 22, 15], neh: [11, 20, 32, 23], est: [...Array<number>(8).fill(10), 32] };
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

  // mw-u2w5klk.570: the table's Greek column ends Genesis 2 at 25 (Rahlfs), but Swete's Genesis 2 has 24 verses (his 3:1 'καὶ ἦσαν οἱ δύο γυμνοί ... Ὁ δὲ ὄφις ἦν φρονιμώτατος' holds the English 2:25 and 3:1): he follows the section's Greek2 (NETS) column
  it("puts Swete's Genesis 2:24 at the English 2:24 and his 3:1 at the English 2:25 and 3:1", () => {
    expect(refOf('gen', 2, 24)).toEqual(['gen 2:24']);
    expect(refOf('gen', 3, 1)).toEqual(['gen 2:25', 'gen 3:1']);
    expect(refOf('gen', 3, 2)).toEqual(['gen 3:2']);
  });

  // mw-u2w5klk.571: the table's Greek column ends 2 Samuel 19 at 44 (Rahlfs' 18:33 is his 19:1), but Swete numbers 2 Samuel 18:33 ('καὶ ἐταράχθη ὁ βασιλεύς ... Υἱέ μου υἱέ μου Ἀβεσσαλώμ') and 19:1-43 as the English does (his 19:1 'Καὶ ἀνηγγέλη τῷ Ἰωὰβ' is the English 19:1, his 19:43 the English 19:43), so he has 43 verses in chapter 19
  it("puts Swete's 2 Samuel 18:33 and 19:1-43 at the English verses of the same number", () => {
    expect(refOf('2sa', 18, 32)).toEqual(['2sa 18:32']);
    expect(refOf('2sa', 18, 33)).toEqual(['2sa 18:33']);
    expect(refOf('2sa', 19, 1)).toEqual(['2sa 19:1']);
    expect(refOf('2sa', 19, 2)).toEqual(['2sa 19:2']);
    expect(refOf('2sa', 19, 43)).toEqual(['2sa 19:43']);
    expect(refOf('2sa', 20, 1)).toEqual(['2sa 20:1']);
  });

  it('gives each of 2 Samuel 19\'s 43 verses one Lampas verse, none twice, and none the ref none', () => {
    const seen = new Set<string>();
    for (let v = 1; v <= 43; v++) {
      const refs = refOf('2sa', 19, v);
      expect(refs, `2 Samuel 19:${v}`).toHaveLength(1);
      expect(seen.has(refs[0]), refs[0]).toBe(false);
      seen.add(refs[0]);
    }
    expect(refOf('2sa', 19, 44)).toEqual([]);
    expect(maps.toGreek('2sa 19:43').refs).toEqual(['2sa 19:43']);
    expect(maps.toGreek('2sa 18:33').refs).toEqual(['2sa 18:33']);
  });

  // mw-u2w5klk.581: the table's Greek column ends Ezekiel 21 at 37 (Rahlfs: its 21:1-5 are the English 20:45-49), but Swete's Ezekiel 20 has 49 verses and his 21 has 32: his 20:45 'Καὶ ἐγένετο λόγος Κυρίου πρὸς μέ' and
  // 20:46 'Υἱὲ ἀνθρώπου, στήρισον τὸ πρόσωπόν σου' (Teman, the forest of Negeb) are the English 20:45-46, his 21:1 'Καὶ ἐγένετο λόγος Κυρίου' the English 21:1 and his 21:32 the English 21:32; Brenton numbers the same
  it("puts Swete's Ezekiel 20:45-49 and 21:1-32 at the English verses of the same number", () => {
    for (let v = 45; v <= 49; v++) expect(refOf('ezk', 20, v), `Ezekiel 20:${v}`).toEqual([`ezk 20:${v}`]);
    for (let v = 1; v <= 32; v++) expect(refOf('ezk', 21, v), `Ezekiel 21:${v}`).toEqual([`ezk 21:${v}`]);
    expect(refOf('ezk', 21, 33)).toEqual([]);
    expect(refOf('ezk', 21, 37)).toEqual([]);
    expect(refOf('ezk', 22, 1)).toEqual(['ezk 22:1']);
  });

  it('gives each of Ezekiel 20:45-49 and 21\'s 32 verses one Lampas verse, none twice, and answers the Greek verse of each', () => {
    const seen = new Set<string>();
    for (let v = 1; v <= 32; v++) {
      const refs = refOf('ezk', 21, v);
      expect(refs, `Ezekiel 21:${v}`).toHaveLength(1);
      expect(seen.has(refs[0]), refs[0]).toBe(false);
      seen.add(refs[0]);
    }
    expect(maps.toGreek('ezk 20:45').refs).toEqual(['ezk 20:45']);
    expect(maps.toGreek('ezk 21:1').refs).toEqual(['ezk 21:1']);
    expect(maps.toGreek('ezk 21:32').refs).toEqual(['ezk 21:32']);
    expect(maps.lxx2012ToGreek('ezk 21:1').refs).toEqual(['ezk 21:1']);
    expect(maps.lxx2012ToGreek('ezk 20:46').refs).toEqual(['ezk 20:46']);
  });

  // mw-u2w5klk.574: the table's Greek column ends 2 Kings 12 at 22 (Rahlfs' 12:1 is the English 11:21), but Swete's 2 Kings 12 has 21 verses: his 11:21 ('Υἱὸς ἐτῶν ἐπτὰ Ἰωὰς ἐν τῷ βασιλεύειν') and his 12:1 ('ἐν ἔτει ἑβδόμῳ τῷ Εἰοὺ ἐβασίλευσεν Ἰωάς')
  // are the English 11:21 and 12:1, as Brenton numbers them, and his 12:21 ('καὶ Ἰεζειχὰρ υἱὸς Ἰεμουὰθ ... ἐπάταξαν αὐτόν') the English 12:21: he follows the section's Latin column.
  it("puts Swete's 2 Kings 11:21 and 12:1-21 at the English verses of the same number", () => {
    expect(refOf('2ki', 11, 20)).toEqual(['2ki 11:20']);
    expect(refOf('2ki', 11, 21)).toEqual(['2ki 11:21']);
    for (let v = 1; v <= 21; v++) expect(refOf('2ki', 12, v), `2 Kings 12:${v}`).toEqual([`2ki 12:${v}`]);
    expect(refOf('2ki', 12, 22)).toEqual([]);
  });

  it("gives each of 2 Kings 12's 21 verses one Lampas verse, none twice, and answers the Greek verse of each", () => {
    const seen = new Set<string>();
    for (let v = 1; v <= 21; v++) {
      const refs = refOf('2ki', 12, v);
      expect(refs, `2 Kings 12:${v}`).toHaveLength(1);
      expect(seen.has(refs[0]), refs[0]).toBe(false);
      seen.add(refs[0]);
    }
    expect(maps.toGreek('2ki 11:21').refs).toEqual(['2ki 11:21']);
    expect(maps.toGreek('2ki 12:1').refs).toEqual(['2ki 12:1']);
    expect(maps.toGreek('2ki 12:21').refs).toEqual(['2ki 12:21']);
    expect(maps.lxx2012ToGreek('2ki 12:1').refs).toEqual(['2ki 12:1']);
    expect(maps.lxx2012ToGreek('2ki 12:21').refs).toEqual(['2ki 12:21']);
  });

  // mw-u2w5klk.575: the table's Greek column ends 1 Chronicles 6 at 66 and 12 at 41 (Rahlfs: its Greek 5:27-41 are the English 6:1-15, its 6:1-66 the English 6:16-81, and its 12:4-5 the English 12:4), but Swete's 6 has 81 verses
  // and his 12 has 40, as Brenton's: his 6:1 ('Υἱοὶ Λευεί· Γεδσών, Καὰθ καὶ Μαραρεί') and 6:16 (the same line again) are the English 6:1 and 6:16, his 6:81 ('καὶ τὴν Ἑσεβὼν ... καὶ τὴν Γαζέρ') the English 6:81, his 12:4
  // ('Σαμαίας ὁ Γαβαωνείτης') and 12:5 ('Ἀζαὶ καὶ Ἀρειμοὺθ') the English 12:4 and 12:5 and his 12:40 the English 12:40: he follows the section's Latin column.
  it("puts Swete's 1 Chronicles 6:1-81 and 12:1-40 at the English verses of the same number", () => {
    for (let v = 1; v <= 81; v++) expect(refOf('1ch', 6, v), `1 Chronicles 6:${v}`).toEqual([`1ch 6:${v}`]);
    for (let v = 1; v <= 40; v++) expect(refOf('1ch', 12, v), `1 Chronicles 12:${v}`).toEqual([`1ch 12:${v}`]);
    expect(refOf('1ch', 6, 82)).toEqual([]);
    expect(refOf('1ch', 12, 41)).toEqual([]);
  });

  it("answers the Greek verse of each of 1 Chronicles 6's 81 and 12's 40 Lampas verses as itself, and Brenton's too", () => {
    for (const [chapter, count] of [[6, 81], [12, 40]] as const) {
      for (let v = 1; v <= count; v++) {
        expect(maps.toGreek(`1ch ${chapter}:${v}`).refs, `1ch ${chapter}:${v}`).toEqual([`1ch ${chapter}:${v}`]);
        expect(maps.lxx2012ToGreek(`1ch ${chapter}:${v}`).refs, `Brenton 1ch ${chapter}:${v}`).toEqual([`1ch ${chapter}:${v}`]);
      }
    }
  });

  // mw-u2w5klk.576: the table's Greek column ends 2 Chronicles 2 at 17 and 14 at 14 (Rahlfs: its Greek 2:1-17 are the English 2:2-18 and its 14:1-14 the English 14:2-15; the English 2:1 and 14:1 are the end of Greek 1 and 13),
  // but Swete's 2 has 18 verses and his 14 has 15, as Brenton's: his 2:1 ('Καὶ εἶπεν Σαλωμὼν τοῦ οἰκοδομῆσαι οἶκον τῷ ὀνόματι Κυρίου') is the English 2:1, his 2:18 ('καὶ ἐποίησεν ἐξ αὐτῶν ἑβδομήκοντα χιλιάδας νωτοφόρων')
  // the English 2:18, his 14:1 ('Καὶ ἀπέθανεν Ἀβιὰ μετὰ τῶν πατέρων αὐτοῦ') the English 14:1 and his 14:15 ('καί γε σκηνὰς κτήσεων') the English 14:15: he follows the section's Latin column.
  it("puts Swete's 2 Chronicles 2:1-18 and 14:1-15 at the English verses of the same number", () => {
    for (let v = 1; v <= 18; v++) expect(refOf('2ch', 2, v), `2 Chronicles 2:${v}`).toEqual([`2ch 2:${v}`]);
    for (let v = 1; v <= 15; v++) expect(refOf('2ch', 14, v), `2 Chronicles 14:${v}`).toEqual([`2ch 14:${v}`]);
    expect(refOf('2ch', 2, 19)).toEqual([]);
    expect(refOf('2ch', 14, 16)).toEqual([]);
  });

  it("answers the Greek verse of each of 2 Chronicles 2's 18 and 14's 15 Lampas verses as itself, and Brenton's too", () => {
    for (const [chapter, count] of [[2, 18], [14, 15]] as const) {
      for (let v = 1; v <= count; v++) {
        expect(maps.toGreek(`2ch ${chapter}:${v}`).refs, `2ch ${chapter}:${v}`).toEqual([`2ch ${chapter}:${v}`]);
        expect(maps.lxx2012ToGreek(`2ch ${chapter}:${v}`).refs, `Brenton 2ch ${chapter}:${v}`).toEqual([`2ch ${chapter}:${v}`]);
      }
    }
  });

  // mw-u2w5klk.577: the table's Greek column ends Nehemiah 3 at 37 and 4 at 17 (Rahlfs: its Greek 3:33-37 are the English 4:1-5 and its 4:1-17 the English 4:7-23), but Swete's 3 has 32 verses and his 4 has 23, as Brenton's:
  // his 3:32 ('καὶ ἀνὰ μέσον ἀναβάσεως τῆς πύλης τῆς προβατικῆς') is the English 3:32, his 4:1 ('Καὶ ἐγένετο ἡνίκα ἤκουσεν Ἀναβαλλὰτ') the English 4:1 and his 4:7 ('Καὶ ἐγένετο ὡς ἤκουσεν Σαναβαλλὰτ') the English 4:7.
  // His 4:4-6 are the English 4:4-5 in three: 4:4 'ἄκουσον ὁ θεὸς ἡμῶν' and 4:5 'καὶ ἐπίστρεψον ὀνειδισμὸν αὐτῶν' are the English 4:4 (Brenton's 4:4), 4:6 'καὶ μὴ καλύψῃς ἐπὶ ἀνομίαν' the English 4:5 (Brenton's 4:5-6); the English 4:6 has no Greek.
  it("puts Swete's Nehemiah 3:30-32 and 4:1-23 at the English verses, his 4:4-6 at the English 4:4-5", () => {
    for (let v = 1; v <= 32; v++) expect(refOf('neh', 3, v), `Nehemiah 3:${v}`).toEqual([`neh 3:${v}`]);
    for (let v = 1; v <= 4; v++) expect(refOf('neh', 4, v), `Nehemiah 4:${v}`).toEqual([`neh 4:${v}`]);
    expect(refOf('neh', 4, 5)).toEqual(['neh 4:4']);
    expect(refOf('neh', 4, 6)).toEqual(['neh 4:5']);
    for (let v = 7; v <= 23; v++) expect(refOf('neh', 4, v), `Nehemiah 4:${v}`).toEqual([`neh 4:${v}`]);
    expect(refOf('neh', 3, 33)).toEqual([]);
    expect(refOf('neh', 4, 24)).toEqual([]);
  });

  // mw-u2w5klk.623: the sweep of every Swete verse of Nehemiah 3 and 4 (mw-u2w5klk.569 found his 4:12-17 and 4:18-23 sharing Lampas 4:18-23 and Lampas 4:1-6 with no Greek verse): each Swete verse stands at one Lampas verse, none at no verse,
  // and the only Lampas verse with two Greek verses is 4:4 (his 4:4 and 4:5 are the one English verse in two), the only one with none 4:6 (the English 4:6 has no Greek).
  it("sweeps Swete's Nehemiah 3 and 4: every verse at one Lampas verse, none unmatched, 4:4 the one verse with two and 4:6 the one with none", () => {
    const holders = new Map<string, string[]>();
    for (const [chapter, count] of [[3, 32], [4, 23]] as const) {
      for (let v = 1; v <= count; v++) {
        const refs = refOf('neh', chapter, v);
        expect(refs, `Swete Nehemiah ${chapter}:${v}`).toHaveLength(1);
        holders.set(refs[0], [...(holders.get(refs[0]) ?? []), `${chapter}:${v}`]);
      }
    }
    expect([...holders].filter(([, swete]) => swete.length > 1)).toEqual([['neh 4:4', ['4:4', '4:5']]]);
    const missing: string[] = [];
    for (const [chapter, count] of [[3, 32], [4, 23]] as const) {
      for (let v = 1; v <= count; v++) if (!holders.has(`neh ${chapter}:${v}`)) missing.push(`${chapter}:${v}`);
    }
    expect(missing).toEqual(['4:6']);
  });

  it("answers the Greek verse of each Lampas Nehemiah 3:30-32 and 4:1-23 as itself but the English 4:4-6, which stand at Swete's 4:4-6", () => {
    for (let v = 30; v <= 32; v++) expect(maps.toGreek(`neh 3:${v}`).refs, `neh 3:${v}`).toEqual([`neh 3:${v}`]);
    for (const v of [1, 2, 3, 7, 8, 23]) expect(maps.toGreek(`neh 4:${v}`).refs, `neh 4:${v}`).toEqual([`neh 4:${v}`]);
    expect(maps.toGreek('neh 4:4').refs).toEqual(['neh 4:4', 'neh 4:5']);
    expect(maps.toGreek('neh 4:5').refs).toEqual(['neh 4:6']);
    expect(maps.toGreek('neh 4:6').refs).toEqual([]);
  });

  // mw-u2w5klk.578: the table's Greek column ends Esther 9 at 32 (Rahlfs, Hebrew's numbers), but Swete's has 31 verses, as Brenton's (Brenton's 9:29-30 is one verse): his 9:29 ('καὶ ἔγραψεν Ἐσθὴρ ἡ βασίλισσα ... τῶν Φρουραί') holds the English 9:29 and 9:30,
  // his 9:30 ('καὶ Μαρδοχαῖος καὶ Ἐσθὴρ ἡ βασίλισσα ἔστησαν ἑαυτοῖς') is the English 9:31 and his 9:31 ('καὶ Ἐσθὴρ λόγῳ ἔστησεν εἰς τὸν αἰῶνα') the English 9:32: he follows the section's Greek2 (NETS) column
  it("puts Swete's Esther 9:29-31 at the English 9:29-30, 9:31 and 9:32", () => {
    expect(refOf('est', 9, 29)).toEqual(['est 9:29']);
    expect(refOf('est', 9, 30)).toEqual(['est 9:31']);
    expect(refOf('est', 9, 31)).toEqual(['est 9:32']);
    for (let v = 1; v <= 28; v++) expect(refOf('est', 9, v), `Esther 9:${v}`).toEqual([`est 9:${v}`]);
  });

  // the sweep of every Swete verse of Esther 9: each stands at one Lampas verse, and the one Lampas verse with no Greek is 9:30 (the English 9:30 has none: the Greek's 9:29 holds it with 9:29)
  it("sweeps Swete's Esther 9: every verse at one Lampas verse, none shared, 9:30 the one Lampas verse with none", () => {
    const holders = new Map<string, number[]>();
    for (let v = 1; v <= 31; v++) {
      const refs = refOf('est', 9, v);
      expect(refs, `Swete Esther 9:${v}`).toHaveLength(1);
      holders.set(refs[0], [...(holders.get(refs[0]) ?? []), v]);
    }
    expect([...holders].filter(([, swete]) => swete.length > 1)).toEqual([]);
    const missing: number[] = [];
    for (let v = 1; v <= 32; v++) if (!holders.has(`est 9:${v}`)) missing.push(v);
    expect(missing).toEqual([30]);
  });

  it("answers the Greek verse of each Lampas Esther 9:29-32 as Swete's, the English 9:30 as none, and Brenton's own 9:29-32 as Swete's too", () => {
    expect(maps.toGreek('est 9:29').refs).toEqual(['est 9:29']);
    expect(maps.toGreek('est 9:30').refs).toEqual([]);
    expect(maps.toGreek('est 9:31').refs).toEqual(['est 9:30']);
    expect(maps.toGreek('est 9:32').refs).toEqual(['est 9:31']);
    expect(maps.lxx2012ToGreek('est 9:28').refs).toEqual(['est 9:28']);
    expect(maps.lxx2012ToGreek('est 9:29').refs).toEqual(['est 9:29']);
    expect(maps.lxx2012ToGreek('est 9:31').refs).toEqual(['est 9:30']);
    expect(maps.lxx2012ToGreek('est 9:32').refs).toEqual(['est 9:31']);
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

// mw-u2w5klk.545: Swete's Greek Proverbs 24 has 77 verses and his 29 has 49, and Lampas's Hebrew-order Proverbs 24 has 34 and 29 has 27, so Greek 24:35-77 and 29:28-49 had the ref none, and the verses before them (24:24-34) took the
// Lampas verses of the same number, which are other words. The Greek puts the Hebrew Proverbs 30:1-14 and 24:23-34 and 30:15-31:9 after 24:22 (his 24:24-77) and the woman of worth (31:10-31) after 29:27 (his 29:28-49); Swete's own verses say so:
// his 24:24 'Τοὺς ἐμοὺς λόγους, υἱέ' is the English 30:1, his 24:38 'Ταῦτα δὲ λέγω ὑμῖν τοῖς σοφοῖς' the English 24:23, his 24:50 'Τῇ βδέλλῃ τρεῖς θυγατέρες' the English 30:15, his 24:69 'Οἱ ἐμοὶ λόγοι εἴρηνται ὑπὸ θεοῦ' the English
// 31:1 and his 29:28 'Γυναῖκα ἀνδρείαν τίς εὑρήσει;' the English 31:10. The table (TVTMS) has no Pro.24, Pro.29, Pro.30 or Pro.31 section at all, so SUPPLEMENT_ROWS places them (tvtms.ts).
// Greek-only: Swete's 24:23 is a verse number with no word under it (his 24:22 holds the Greek's added lines, in his own [1]-[5]), so it has no Lampas verse.
const pro = buildMaps([]);
const SWETE_PRO: readonly number[] = [33, 22, 35, 27, 23, 35, 27, 36, 18, 32, 31, 28, 25, 35, 29, 33, 28, 23, 26, 24, 31, 29, 35, 77, 28, 28, 27, 28, 49];
const LAMPAS_PRO: readonly number[] = [33, 22, 35, 27, 23, 35, 27, 36, 18, 32, 31, 28, 25, 35, 33, 33, 28, 24, 29, 30, 31, 29, 35, 34, 28, 28, 27, 28, 27, 33, 31];
const COUNTS_PRO: LampasVerses = { pro: LAMPAS_PRO };
const proRef = (chapter: number, verse: number): string[] => lampasRefs('pro', chapter, verse, pro, COUNTS_PRO).map((r) => `${r.book} ${r.chapter}:${r.verse}`);
/** the Greek verses of Proverbs 24 and 29 that have no Lampas verse, each with its reason */
const GREEK_ONLY_PRO: Readonly<Record<string, string>> = { 'pro 24:23': 'a verse number with no word under it in Swete (24:22 holds the added lines); no Hebrew verse stands there' };

describe("Swete's Greek Proverbs 24:35-77 and 29:28-49 are the Hebrew Proverbs 30, 31 and 24:23-34", () => {
  it('puts the Greek 24:24-37 at the English 30:1-14', () => {
    expect(proRef(24, 24)).toEqual(['pro 30:1']);
    expect(proRef(24, 27)).toEqual(['pro 30:4']);
    expect(proRef(24, 35)).toEqual(['pro 30:12']);
    expect(proRef(24, 37)).toEqual(['pro 30:14']);
  });

  it('puts the Greek 24:38-49 at the English 24:23-34, where Lampas has them, and the English 24:22 at 24:22', () => {
    expect(proRef(24, 22)).toEqual(['pro 24:22']);
    expect(proRef(24, 38)).toEqual(['pro 24:23']);
    expect(proRef(24, 45)).toEqual(['pro 24:30']);
    expect(proRef(24, 49)).toEqual(['pro 24:34']);
  });

  it('puts the Greek 24:50-68 at the English 30:15-33 and 24:69-77 at 31:1-9', () => {
    expect(proRef(24, 50)).toEqual(['pro 30:15']);
    expect(proRef(24, 56)).toEqual(['pro 30:21']);
    expect(proRef(24, 68)).toEqual(['pro 30:33']);
    expect(proRef(24, 69)).toEqual(['pro 31:1']);
    expect(proRef(24, 77)).toEqual(['pro 31:9']);
  });

  it('puts the Greek 29:28-49 at the English 31:10-31, and 29:27 at 29:27', () => {
    expect(proRef(29, 27)).toEqual(['pro 29:27']);
    expect(proRef(29, 28)).toEqual(['pro 31:10']);
    expect(proRef(29, 39)).toEqual(['pro 31:21']);
    expect(proRef(29, 48)).toEqual(['pro 31:30']);
    expect(proRef(29, 49)).toEqual(['pro 31:31']);
  });

  it('gives no verse of Greek Proverbs 24 and 29 the ref none but the Greek-only ones named', () => {
    const none: string[] = [];
    for (const chapter of [24, 29]) for (let v = 1; v <= SWETE_PRO[chapter - 1]; v++) if (proRef(chapter, v).length === 0) none.push(`pro ${chapter}:${v}`);
    expect(none).toEqual(Object.keys(GREEK_ONLY_PRO));
  });

  it('gives each Lampas verse of Proverbs 24:23-34, 30 and 31 one Greek verse, and no two Greek verses of 24 and 29 one Lampas verse', () => {
    const seen = new Map<string, string>();
    for (const chapter of [24, 29]) {
      for (let v = 1; v <= SWETE_PRO[chapter - 1]; v++) {
        for (const ref of proRef(chapter, v)) {
          expect(seen.get(ref), `${ref} is at Greek ${chapter}:${v} and at ${seen.get(ref)}`).toBeUndefined();
          seen.set(ref, `${chapter}:${v}`);
        }
      }
    }
    for (let v = 23; v <= 34; v++) expect(seen.has(`pro 24:${v}`), `pro 24:${v}`).toBe(true);
    for (let v = 1; v <= 33; v++) expect(seen.has(`pro 30:${v}`), `pro 30:${v}`).toBe(true);
    for (let v = 1; v <= 31; v++) expect(seen.has(`pro 31:${v}`), `pro 31:${v}`).toBe(true);
  });

  it('answers the Greek verse of a Lampas verse the same way', () => {
    expect(pro.toGreek('pro 30:1').refs).toEqual(['pro 24:24']);
    expect(pro.toGreek('pro 24:23').refs).toEqual(['pro 24:38']);
    expect(pro.toGreek('pro 24:34').refs).toEqual(['pro 24:49']);
    expect(pro.toGreek('pro 31:1').refs).toEqual(['pro 24:69']);
    expect(pro.toGreek('pro 31:31').refs).toEqual(['pro 29:49']);
    expect(pro.toGreek('pro 24:22').refs).toEqual(['pro 24:22']);
  });

  // mw-u2w5klk.552: Brenton's English (LXX2012) numbers Proverbs in the Hebrew's numbers set in the Greek's order (its 24 has 34 verses; its 30:1 is 'These things says the man to them that trust in God' and its 31:1
  // 'My words have been spoken by God'), so lxx2012ToGreek had no row for them and fell back to 'same': Brenton 24:23 stood at Swete's empty 24:23 and 30:1 and 31:1 at chapters Swete's Proverbs does not have.
  it("stands Brenton's Proverbs at the Greek verses Swete numbers their words as", () => {
    const at = (ref: string): string[] => pro.lxx2012ToGreek(ref).refs;
    expect(at('pro 24:22')).toEqual(['pro 24:22']);
    expect(at('pro 24:23')).toEqual(['pro 24:38']);
    expect(at('pro 24:34')).toEqual(['pro 24:49']);
    expect(at('pro 30:1')).toEqual(['pro 24:24']);
    expect(at('pro 30:14')).toEqual(['pro 24:37']);
    expect(at('pro 30:15')).toEqual(['pro 24:50']);
    expect(at('pro 30:33')).toEqual(['pro 24:68']);
    expect(at('pro 31:1')).toEqual(['pro 24:69']);
    expect(at('pro 31:9')).toEqual(['pro 24:77']);
    expect(at('pro 31:10')).toEqual(['pro 29:28']);
    expect(at('pro 31:31')).toEqual(['pro 29:49']);
    expect(at('pro 29:27')).toEqual(['pro 29:27']);
  });

  it("gives every verse of Brenton's Proverbs 24, 29, 30 and 31 a Greek verse Swete has words under, and no two the same", () => {
    const seen = new Map<string, string>();
    const brenton: Array<[number, number]> = [];
    for (let v = 23; v <= 34; v++) brenton.push([24, v]);
    for (let v = 1; v <= 33; v++) brenton.push([30, v]);
    for (let v = 1; v <= 31; v++) brenton.push([31, v]);
    for (const [c, v] of brenton) {
      const refs = pro.lxx2012ToGreek(`pro ${c}:${v}`).refs;
      expect(refs, `pro ${c}:${v}`).toHaveLength(1);
      expect(Object.keys(GREEK_ONLY_PRO), `pro ${c}:${v} at ${refs[0]}`).not.toContain(refs[0]);
      expect(seen.get(refs[0]), `${refs[0]} is the Greek of pro ${c}:${v} and of ${seen.get(refs[0])}`).toBeUndefined();
      seen.set(refs[0], `${c}:${v}`);
      const [, chapter, verse] = /^pro (\d+):(\d+)$/.exec(refs[0]) as RegExpExecArray;
      expect(Number(verse), refs[0]).toBeLessThanOrEqual(SWETE_PRO[Number(chapter) - 1]);
    }
  });
});

// mw-u2w5klk.549: Daniel 4's table section (Dan.4:4-37) gives the Greek column's verses 30 and 34 as sub-verses (Dan.4:30.0-3, Dan.4:34.0-3: Rahlfs' 30a-c and 34a-c), and mw-u2w5klk.531 checked them only by Swete's verse count (34).
// Read here verse by verse against Swete's words (data/raw, the Laptop's copy), Brenton's English and the English Bible. Swete's Daniel 4 is the Old Greek numbered as Theodotion's is, so it has 34 verses, and where the Old Greek has
// no verse of the Theodotion's he keeps the number with no word under it (his 4:3-6, 4:31 and 4:32). His [1], [2], [3] are his own marks inside a verse, not verses, so the table's sub-verses 30.1-3 and 34.1-3 are no Greek verse of his:
// - 4:1 ('Ἔτους ὀκτωκαιδεκάτου τῆς βασιλείας Ναβουχοδονοσὸρ ... Εἰρηνεύων ἤμην ἐν τῷ οἴκῳ μου') is the English 4:4 ('Nebuchadnezzar was at rest in mine house'), Brenton's 4:1; his 4:1-29 are the English 4:4-32.
// - 4:30 ('ἕως δὲ πρωὶ πάντα τελεσθήσεται ἐπὶ σέ ... [1] ἑπτὰ ἔτη ἐπεδήθην· χόρτον ὡς βοῦν ἐψώμισάν με ... [2] αἱ τρίχες μου ἐγένοντο ὡς πτέρυγες ἀετοῦ, οἱ ὄνυχές μου ὡσεὶ λέοντος') is the English 4:33 (the hair like eagles' feathers,
//   the nails like birds' claws; Brenton's 4:30); its [3] (the seven years ended, the angel's call) is where the English 4:34 (the end of the days) stands, and his 4:31 and 4:32 are numbers with no word, the English 4:34 and 4:35.
// - 4:33 ('ἐν ἐκείνῳ τῷ καιρῷ ἀποκατεστάθη ἡ βασιλεία μου ἐμοὶ') is the English 4:36 ('At the same time my reason returned unto me'), Brenton's 4:33.
// - 4:34 ('τῷ ὑψίστῳ ἀνθομολογοῦμαι καὶ αἰνῶ ... [2] Ἔγραψε δὲ ὁ βασιλεὺς Ναβουχοδονοσὸρ ἐπιστολὴν ἐγκύκλιον') is the English 4:37 ('Now I Nebuchadnezzar praise and extol'), Brenton's 4:34; the letter after it is the Greek's added 34a-c.
// So the table's rows are right for Swete as they are: the Greek column's numbers are his, and a Greek verse's sub-verse refs have no Lampas verse (lampasRefs drops them), so Dan 4 is not one of SWETE_ENGLISH_SECTIONS.
const dan4 = buildMaps(parseTvtms(readFileSync('tests/fixtures/lxx/tvtms-swete-dan-4.txt', 'utf8')));
const COUNTS_DAN4: LampasVerses = { dan: [21, 49, 30, 37, 31, 28] };
const dan4Ref = (verse: number): string[] => lampasRefs('dan', 4, verse, dan4, COUNTS_DAN4).map((r) => `${r.book} ${r.chapter}:${r.verse}`);
/** the Greek verses of Swete's Daniel 4 that carry no word (the Old Greek has no verse of the Theodotion's there); each still has the English verse it is the number of */
const SWETE_DAN4_EMPTY: readonly number[] = [3, 4, 5, 6, 31, 32];

describe("Swete's Daniel 4:30-34 are the English 4:33-37, the sub-verses of the table's Greek cells having no Lampas verse", () => {
  it('puts Swete 4:1-29 at the English 4:4-32', () => {
    for (let v = 1; v <= 29; v++) expect(dan4Ref(v), `Daniel 4:${v}`).toEqual([`dan 4:${v + 3}`]);
  });

  it("puts Swete's 4:30 (hair like eagles' feathers) at the English 4:33, 4:33 at 4:36 and 4:34 at 4:37, and drops the table's sub-verses 30.1-3 and 34.1-3", () => {
    expect(dan4Ref(30)).toEqual(['dan 4:33']);
    expect(dan4Ref(33)).toEqual(['dan 4:36']);
    expect(dan4Ref(34)).toEqual(['dan 4:37']);
    expect(dan4.toLampas('dan 4:30.2').refs).toEqual(['dan 4:33']);
  });

  it("puts Swete's wordless 4:31 and 4:32 at the English 4:34 and 4:35", () => {
    expect(dan4Ref(31)).toEqual(['dan 4:34']);
    expect(dan4Ref(32)).toEqual(['dan 4:35']);
    expect(SWETE_DAN4_EMPTY).toEqual(expect.arrayContaining([31, 32]));
  });

  it('gives each of the 34 Greek verses one Lampas verse and each of the English 4:4-37 one Greek verse, none twice', () => {
    const seen = new Map<string, number>();
    for (let v = 1; v <= 34; v++) {
      const refs = dan4Ref(v);
      expect(refs, `Daniel 4:${v}`).toHaveLength(1);
      expect(seen.get(refs[0]), `${refs[0]} at Greek ${v} and ${seen.get(refs[0])}`).toBeUndefined();
      seen.set(refs[0], v);
    }
    for (let e = 4; e <= 37; e++) expect(seen.has(`dan 4:${e}`), `dan 4:${e}`).toBe(true);
  });

  it('answers the Greek verse of the English 4:33 and 4:37 as the whole verse and its sub-verses, and the rest by their number', () => {
    expect(dan4.toGreek('dan 4:33').refs[0]).toBe('dan 4:30');
    expect(dan4.toGreek('dan 4:37').refs[0]).toBe('dan 4:34');
    expect(dan4.toGreek('dan 4:34').refs).toEqual(['dan 4:31']);
    expect(dan4.toGreek('dan 4:36').refs).toEqual(['dan 4:33']);
  });

  it('is not one of the sections whose Greek is the English number', () => {
    expect(SWETE_ENGLISH_SECTIONS.has('Dan.4:4-37')).toBe(false);
  });
});

// mw-u2w5klk.573: Swete's 1 Kings 4, 5 and 6 have 33, 17 and 34 verses, where the table's Greek (Rahlfs) has 19, 32 and 36, so every Greek verse after 4:19 stood at a Lampas verse that exists but is other words
// (Swete's 5:1 'Καὶ ἀπέστειλεν Χειρὰμ βασιλεὺς Τύρου' at the English 4:27-28, his 6:2 'καὶ αἴρουσιν λίθους μεγάλους τιμίους' at 6:2, which is the porch). Read against Swete's verses and Brenton's English (the fixture is the real
// sections, tests/fixtures/lxx/tvtms-swete-1ki-4-6.txt):
// - 4:1-19 are the table's (4:17-19 are the English 4:18, 4:19 and 4:17); 4:20-30 are Rahlfs' 4:27-34 with the English 4:22-24 between (the English 4:20-21 and 4:25-26 stand inside his 2:46); 4:31-33 are the Greek's added
//   'Solomon took Pharaoh's daughter' (the English 3:1), 'Pharaoh went up and took Gezer' (9:16) and 'Solomon built Gezer' (9:17);
// - 5 is numbered as the English: his 5:1-16 are the English 5:1-16 and his 5:17 'And they prepared the stones and the timber three years' is the end of the English 5:18;
// - 6:1 is the English 6:1, his 6:2-5 the English 5:17, 5:18 (hewing the stones), 6:37 and 6:38 (the foundation, the year the house was finished); his 6:6-34 are the English 6:2-36, his 6:8 ('And he built the house and finished it',
//   which Brenton's 6:3 ends with) and 6:14 both told of the English 6:9, and his 6:18, 6:21 and 6:31 hold two English verses each.
const kings = buildMaps(parseTvtms(readFileSync('tests/fixtures/lxx/tvtms-swete-1ki-4-6.txt', 'utf8')));
const COUNTS_KINGS: LampasVerses = { '1ki': [53, 46, 28, 34, 18, 38, 51, 66, 28, 29] };
const kingsRef = (chapter: number, verse: number): string[] => lampasRefs('1ki', chapter, verse, kings, COUNTS_KINGS).map((r) => `${r.chapter}:${r.verse}`);
/** Swete's verse of 1 Kings 4 to 6 against the Lampas verses (chapter:verse) it is */
const KINGS: Readonly<Record<string, readonly string[]>> = {
  '4:16': ['4:16'], '4:17': ['4:18'], '4:18': ['4:19'], '4:19': ['4:17'],
  '4:20': ['4:27'], '4:21': ['4:28'], '4:22': ['4:22'], '4:23': ['4:23'], '4:24': ['4:24'], '4:25': ['4:29'], '4:26': ['4:30'], '4:27': ['4:31'], '4:28': ['4:32'], '4:29': ['4:33'], '4:30': ['4:34'],
  '4:31': ['3:1'], '4:32': ['9:16'], '4:33': ['9:17'],
  '5:1': ['5:1'], '5:2': ['5:2'], '5:3': ['5:3'], '5:4': ['5:4'], '5:5': ['5:5'], '5:8': ['5:8'], '5:9': ['5:9'], '5:12': ['5:12'], '5:13': ['5:13'], '5:14': ['5:14'], '5:15': ['5:15'], '5:16': ['5:16'], '5:17': ['5:18'],
  '6:1': ['6:1'], '6:2': ['5:17'], '6:3': ['5:18'], '6:4': ['6:37'], '6:5': ['6:38'], '6:6': ['6:2'], '6:7': ['6:3'], '6:8': ['6:3'],
  '6:9': ['6:4'], '6:10': ['6:5'], '6:11': ['6:6'], '6:12': ['6:7'], '6:13': ['6:8'], '6:14': ['6:9'], '6:15': ['6:10'], '6:16': ['6:15'], '6:17': ['6:16'], '6:18': ['6:17', '6:19'], '6:19': ['6:20'], '6:20': ['6:20'],
  '6:21': ['6:21', '6:22'], '6:22': ['6:23'], '6:23': ['6:24'], '6:24': ['6:25'], '6:25': ['6:26'], '6:26': ['6:27'], '6:27': ['6:28'], '6:28': ['6:29'], '6:29': ['6:30'], '6:30': ['6:31'], '6:31': ['6:32', '6:33'],
  '6:32': ['6:34'], '6:33': ['6:35'], '6:34': ['6:36'],
};

describe("Swete's 1 Kings 4, 5 and 6 end at 33, 17 and 34, and every verse of them is the Lampas verse it is", () => {
  it("puts the last verse of each chapter at the English verse it is: 4:33 'Solomon built Gezer', 5:17 the stones and timber prepared, 6:34 the inner court", () => {
    expect(kingsRef(4, 33)).toEqual(['9:17']);
    expect(kingsRef(5, 17)).toEqual(['5:18']);
    expect(kingsRef(6, 34)).toEqual(['6:36']);
  });

  it('puts every verse Swete numbers in chapters 4 to 6 at the Lampas verse(s) it is', () => {
    for (const [key, want] of Object.entries(KINGS)) {
      const [c, v] = key.split(':').map(Number);
      expect(kingsRef(c, v).sort(), `1 Kings ${key}`).toEqual([...want].sort());
    }
  });

  it("gives 4:1-16 and 5:5-16 their own numbers, as the English has them", () => {
    for (let v = 1; v <= 16; v++) expect(kingsRef(4, v), `1 Kings 4:${v}`).toEqual([`4:${v}`]);
    for (let v = 5; v <= 16; v++) expect(kingsRef(5, v), `1 Kings 5:${v}`).toEqual([`5:${v}`]);
  });

  it('gives none of the 84 verses the ref none, and no verse past the end of its chapter', () => {
    for (let v = 1; v <= 33; v++) expect(kingsRef(4, v), `1 Kings 4:${v}`).not.toEqual([]);
    for (let v = 1; v <= 17; v++) expect(kingsRef(5, v), `1 Kings 5:${v}`).not.toEqual([]);
    for (let v = 1; v <= 34; v++) expect(kingsRef(6, v), `1 Kings 6:${v}`).not.toEqual([]);
  });

  it('puts the English verses at the Swete verses they are in, the other way', () => {
    expect(kings.toGreek('1ki 4:27').refs).toEqual(['1ki 4:20']);
    expect(kings.toGreek('1ki 4:34').refs).toEqual(['1ki 4:30']);
    expect(kings.toGreek('1ki 3:1').refs).toEqual(['1ki 4:31']);
    expect(kings.toGreek('1ki 9:16').refs).toEqual(['1ki 4:32']);
    expect(kings.toGreek('1ki 5:1').refs).toEqual(['1ki 5:1']);
    expect(kings.toGreek('1ki 5:16').refs).toEqual(['1ki 5:16']);
    expect(kings.toGreek('1ki 5:17').refs).toEqual(['1ki 6:2']);
    expect(kings.toGreek('1ki 5:18').refs.sort()).toEqual(['1ki 5:17', '1ki 6:3']);
    expect(kings.toGreek('1ki 6:2').refs).toEqual(['1ki 6:6']);
    expect(kings.toGreek('1ki 6:3').refs.sort()).toEqual(['1ki 6:7', '1ki 6:8']);
    expect(kings.toGreek('1ki 6:9').refs).toEqual(['1ki 6:14']);
    expect(kings.toGreek('1ki 6:36').refs).toEqual(['1ki 6:34']);
    expect(kings.toGreek('1ki 6:37').refs).toEqual(['1ki 6:4']);
    expect(kings.toGreek('1ki 6:38').refs).toEqual(['1ki 6:5']);
    // the English 6:11-14 (the word of the Lord to Solomon) and 6:18 (the carved cedar) are not in Swete's Greek
    for (const v of [11, 12, 13, 14, 18]) expect(kings.toGreek(`1ki 6:${v}`).state, `1 Kings 6:${v}`).toBe('none');
  });
});

// mw-u2w5klk.607: Brenton's English (LXX2012) numbers 1 Kings 4 to 6 as the Hebrew does, not as Swete's Greek (above) does, and the table has no Brenton column for these sections, so lxx2012ToGreek fell back to 'same': Brenton 6:2 (the
// house's size) stood at Swete's 6:2 (the stones), and Brenton 4:29 ('the Lord gave understanding to Solomon') at Swete's 4:29, 'Solomon rebuilt Gazer'. Read against Brenton's USFM (data/raw/lxx/eng-lxx2012/12-1KIeng-lxx2012.usfm) and Swete's verses:
// 4:17-19 are Swete 4:19, 4:17, 4:18; the USFM range 4:24-28 is Swete 4:24; 4:29-34 are Swete 4:25-30; 5:17 (Alexandrian) is Swete 6:2 and 5:18 is 5:17; 6:1 holds Swete 6:1-5; 6:2-9 are 6:6-14 (6:3 holds 6:7-8);
// 6:10-14 (one USFM verse) is 6:15; 6:15-18 are 6:16-18; 6:19-36 follow the English rows above.
describe("Brenton's 1 Kings 4 to 6 stand at the Swete verses their words are", () => {
  const brenton = buildMaps([]);
  const at = (ref: string): string[] => brenton.lxx2012ToGreek(ref).refs;
  const BRENTON_KINGS: Readonly<Record<string, readonly string[]>> = {
    '4:16': ['4:16'], '4:17': ['4:19'], '4:18': ['4:17'], '4:19': ['4:18'],
    '4:20': ['4:20'], '4:21': ['4:21'], '4:22': ['4:22'], '4:23': ['4:23'], '4:24': ['4:24'], '4:25': ['4:24'], '4:26': ['4:24'], '4:27': ['4:24'], '4:28': ['4:24'],
    '4:29': ['4:25'], '4:30': ['4:26'], '4:31': ['4:27'], '4:32': ['4:28'], '4:33': ['4:29'], '4:34': ['4:30', '4:31', '4:32', '4:33'],
    '5:16': ['5:16'], '5:17': ['6:2'], '5:18': ['5:17'],
    '6:1': ['6:1', '6:2', '6:3', '6:4', '6:5'], '6:2': ['6:6'], '6:3': ['6:7', '6:8'], '6:4': ['6:9'], '6:5': ['6:10'], '6:6': ['6:11'], '6:7': ['6:12'], '6:8': ['6:13'], '6:9': ['6:14'],
    '6:10': ['6:15'], '6:11': ['6:15'], '6:12': ['6:15'], '6:13': ['6:15'], '6:14': ['6:15'], '6:15': ['6:16'], '6:16': ['6:17'], '6:17': ['6:18'], '6:18': ['6:18'], '6:19': ['6:18'],
    '6:20': ['6:19', '6:20'], '6:21': ['6:21'], '6:22': ['6:21'], '6:23': ['6:22'], '6:24': ['6:23'], '6:25': ['6:24'], '6:26': ['6:25'], '6:27': ['6:26'], '6:28': ['6:27'], '6:29': ['6:28'], '6:30': ['6:29'],
    '6:31': ['6:30'], '6:32': ['6:31'], '6:33': ['6:31'], '6:34': ['6:32'], '6:35': ['6:33'], '6:36': ['6:34'],
  };

  it("puts Brenton 6:2 (the house's size) at Swete 6:6 and Brenton 4:29 (the Lord gave Solomon understanding) at Swete 4:25", () => {
    expect(at('1ki 6:2')).toEqual(['1ki 6:6']);
    expect(at('1ki 4:29')).toEqual(['1ki 4:25']);
  });

  it('puts every verse of Brenton 4 to 6 at the Swete verse(s) it is', () => {
    for (const [key, want] of Object.entries(BRENTON_KINGS)) expect(at(`1ki ${key}`).map((r) => r.slice(4)).sort(), `Brenton 1 Kings ${key}`).toEqual([...want].sort());
  });

  it("leaves no Brenton verse of chapters 4 to 6 at a Swete verse past the end of its chapter (33, 17 and 34 verses)", () => {
    const last: Record<number, number> = { 4: 33, 5: 17, 6: 34 };
    for (const c of [4, 5, 6]) {
      for (let v = 1; v <= (c === 4 ? 34 : c === 5 ? 18 : 36); v++) {
        for (const r of at(`1ki ${c}:${v}`)) {
          const [, chapter, verse] = /^1ki (\d+):(\d+)$/.exec(r) as RegExpExecArray;
          expect(Number(verse), `Brenton ${c}:${v} at ${r}`).toBeLessThanOrEqual(last[Number(chapter)] ?? Infinity);
        }
      }
    }
  });

  // Brenton's 3:1 holds Swete's 2:35-46 and his 7:1-12 are empty (mw-u2w5klk.663, below), so they are no longer on their own numbers
  it('leaves Brenton 1 Kings 1 and 2 and 3:2-28 on their own numbers', () => {
    expect(at('1ki 2:35')).toEqual(['1ki 2:35']);
    expect(at('1ki 3:2')).toEqual(['1ki 3:2']);
    expect(at('1ki 3:28')).toEqual(['1ki 3:28']);
  });
});

// mw-u2w5klk.569 (folds .564, .565, .566; all found by .549): Swete's Jeremiah, read verse by verse against Brenton's English and the English Bible (the Laptop's data/raw, his versification and words).
// The table's Greek column is Rahlfs' for Jeremiah 25-51 and Swete follows it, in the Greek's order (Elam 25:14-19, Egypt 26, the Philistines and Edom 29, Ammon, Kedar and Damascus 30, then 31-51 the English 30-51 less the rest), except where it is
// not Swete's number:
// - Ammon: his 30:1-5 ('Τοῖς υἱοῖς Ἀμμών. Οὕτως εἶπεν Κύριος Μὴ υἱοὶ οὐκ εἰσὶν τῷ Ἰσραήλ;') are the English 49:1-5 and stand before Kedar (his 30:6-11, the English 49:28-33) and Damascus (30:12-16, the English 49:23-27); the table's Greek puts Ammon
//   at 30:17-21 (Rahlfs), which Swete's chapter of 16 verses lacks, so his 30:1-5 had no row and took the number of the English 30:1-5, which his 37:1-5 (the word of the Lord to Jeremiah, 'Ὁ λόγος ὁ γενόμενος πρὸς Ἰερεμίαν') are.
// - Egypt's defeat at Carchemish: his 46:4-13 are numbers with no word under them (the Greek lacks the English 39:4-13, the fall of the city); the table's Greek says 'Absent [Jer.46:4-13]', and they took the number of his 26:4-13, the Egypt verses.
// - Jeremiah 9: his chapter has 26 verses as the English Bible numbers them ('Τίς δώσει κεφαλῇ μου ὕδωρ' at 9:1 is the English 9:1, Brenton's 9:1; his 9:23 'Τάδε λέγει Κύριος Μὴ καυχάσθω ὁ σοφὸς' the English 9:23, 9:25 'ἰδοὺ ἡμέραι ἔρχονται' the English 9:25 and 9:26
//   'ἐπ᾽ Αἴγυπτον καὶ ἐπὶ Ἰδουμαίαν' the English 9:26), where the table's Greek has the Hebrew's numbers (its Greek 9:1 is the English 9:2 and the English 9:1 is its 8:23).
// - Jeremiah 2:36 holds the English 2:36 and 2:37 ('ὅτι κατεφρόνησας σφόδρα ... καὶ αἱ χεῖρές σου ἐπὶ τῆς κεφαλῆς σου'): his chapter has 36 verses, Brenton's 37.
const jer = buildMaps(parseTvtms(readFileSync('tests/fixtures/lxx/tvtms-swete-jer.txt', 'utf8')));
/** Swete's verse count of each chapter of Jeremiah 1-52 (his versification file) */
const SWETE_JER: readonly number[] = [19, 36, 25, 31, 31, 30, 34, 22, 26, 25, 23, 17, 27, 22, 21, 21, 27, 23, 15, 18, 14, 30, 40, 10, 19, 28, 46, 64, 23, 16, 44, 24, 24, 18, 17, 32, 24, 40, 44, 13, 22, 19, 32, 21, 28, 18, 16, 18, 22, 13, 35, 34];
/** Lampas's verse count of each chapter of Jeremiah (public/data/index.json) */
const LAMPAS_JER: readonly number[] = [19, 37, 25, 31, 31, 30, 34, 22, 26, 25, 23, 17, 27, 22, 21, 21, 27, 23, 15, 18, 14, 30, 40, 10, 38, 24, 22, 17, 32, 24, 40, 44, 26, 22, 19, 32, 21, 28, 18, 16, 18, 22, 13, 30, 5, 28, 7, 47, 39, 46, 64, 34];
const COUNTS_JER: LampasVerses = { jer: [...LAMPAS_JER] };
const jerRef = (chapter: number, verse: number): string[] => lampasRefs('jer', chapter, verse, jer, COUNTS_JER).map((r) => `${r.book} ${r.chapter}:${r.verse}`);
/** the Greek verses of Swete's Jeremiah that have no Lampas verse, each with its reason */
const GREEK_ONLY_JER: Readonly<Record<string, string>> = Object.fromEntries(
  Array.from({ length: 10 }, (_, k) => [`jer 46:${k + 4}`, 'a verse number with no word under it in Swete (the Greek lacks the English 39:4-13); no Lampas verse stands there']),
);
/** the Lampas verses of Jeremiah that no Greek verse of Swete's has, each with its reason: the Hebrew has them and the Greek does not */
const LAMPAS_ONLY_JER: Readonly<Record<string, string>> = {
  'jer 25:14': 'the table gives the Greek Absent',
  'jer 27:1': 'the table gives the Greek Absent',
  'jer 27:7': 'the table gives the Greek Absent',
  'jer 27:13': 'the table gives the Greek Absent',
  'jer 27:21': 'the table gives the Greek Absent (Brenton has an empty 27:21)',
  ...Object.fromEntries(Array.from({ length: 13 }, (_, k) => [`jer 33:${k + 14}`, 'the table gives the Greek Absent (the Hebrew promise of the Branch is not in the Greek)'])),
  ...Object.fromEntries(Array.from({ length: 10 }, (_, k) => [`jer 39:${k + 4}`, 'the table gives the Greek Absent (the fall of the city is not in the Greek)'])),
  ...Object.fromEntries(Array.from({ length: 3 }, (_, k) => [`jer 48:${k + 45}`, 'the table gives the Greek Absent'])),
  'jer 49:6': 'the table gives the Greek 30:22, which Swete lacks (empty in the table too)',
};

describe("Swete's Jeremiah is read against the English: Ammon, Egypt, chapter 9 and 2:36", () => {
  it("puts Swete's Jeremiah 30:1-5 (Ammon) at the English 49:1-5, and Kedar and Damascus after them at 49:28-33 and 49:23-27", () => {
    for (let v = 1; v <= 5; v++) expect(jerRef(30, v), `Jeremiah 30:${v}`).toEqual([`jer 49:${v}`]);
    for (let v = 6; v <= 11; v++) expect(jerRef(30, v), `Jeremiah 30:${v}`).toEqual([`jer 49:${v + 22}`]);
    for (let v = 12; v <= 16; v++) expect(jerRef(30, v), `Jeremiah 30:${v}`).toEqual([`jer 49:${v + 11}`]);
  });

  it("puts Swete's Jeremiah 37:1-5 (the word of the Lord to Jeremiah) at the English 30:1-5, with nothing else there", () => {
    for (let v = 1; v <= 5; v++) expect(jerRef(37, v), `Jeremiah 37:${v}`).toEqual([`jer 30:${v}`]);
    expect(jer.toGreek('jer 30:1').refs).toEqual(['jer 37:1']);
    expect(jer.toGreek('jer 49:1').refs).toEqual(['jer 30:1']);
    expect(jer.toGreek('jer 49:5').refs).toEqual(['jer 30:5']);
  });

  it("gives Swete's wordless Jeremiah 46:4-13 no Lampas verse, and his 26:4-13 (Egypt) the English 46:4-13", () => {
    for (let v = 4; v <= 13; v++) {
      expect(jerRef(46, v), `Jeremiah 46:${v}`).toEqual([]);
      expect(jerRef(26, v), `Jeremiah 26:${v}`).toEqual([`jer 46:${v}`]);
    }
    expect(jerRef(46, 3)).toEqual(['jer 39:3']);
    expect(jerRef(46, 14)).toEqual(['jer 39:14']);
    expect(jer.toGreek('jer 46:4').refs).toEqual(['jer 26:4']);
    expect(jer.toGreek('jer 39:4').refs).toEqual([]);
  });

  it("puts Swete's Jeremiah 9:1-26 at the English 9:1-26, and the English Bible's 9:23 'Let not the wise man boast' at his 9:23", () => {
    for (let v = 1; v <= 26; v++) expect(jerRef(9, v), `Jeremiah 9:${v}`).toEqual([`jer 9:${v}`]);
    expect(jer.toGreek('jer 9:1').refs).toEqual(['jer 9:1']);
    expect(jer.toGreek('jer 9:25').refs).toEqual(['jer 9:25']);
    expect(jerRef(8, 22)).toEqual(['jer 8:22']);
    expect(SWETE_ENGLISH_SECTIONS.has('Jer.9:1-9:26')).toBe(true);
  });

  it("puts Swete's Jeremiah 2:36 at the English 2:36 and 2:37, and Brenton's 2:37 at the Greek 2:36", () => {
    expect(jerRef(2, 35)).toEqual(['jer 2:35']);
    expect(jerRef(2, 36)).toEqual(['jer 2:36', 'jer 2:37']);
    expect(jer.toGreek('jer 2:37').refs).toEqual(['jer 2:36']);
    expect(jer.lxx2012ToGreek('jer 2:36').refs).toEqual(['jer 2:36']);
    expect(jer.lxx2012ToGreek('jer 2:37').refs).toEqual(['jer 2:36']);
  });

  it('gives no two Greek verses of Jeremiah one Lampas verse, and no verse the ref none but the Greek-only ones named', () => {
    const seen = new Map<string, string>();
    const none: string[] = [];
    for (let chapter = 1; chapter <= SWETE_JER.length; chapter++) {
      for (let v = 1; v <= SWETE_JER[chapter - 1]; v++) {
        const refs = jerRef(chapter, v);
        if (refs.length === 0) none.push(`jer ${chapter}:${v}`);
        for (const ref of refs) {
          expect(seen.get(ref), `${ref} is at Greek ${chapter}:${v} and at ${seen.get(ref)}`).toBeUndefined();
          seen.set(ref, `${chapter}:${v}`);
        }
      }
    }
    expect(none).toEqual(Object.keys(GREEK_ONLY_JER));
    // the Lampas verses no Greek verse has are exactly the ones named: a Lampas verse that is one Greek verse's and was missed shows here
    const unmatched: string[] = [];
    for (let chapter = 1; chapter <= LAMPAS_JER.length; chapter++) for (let v = 1; v <= LAMPAS_JER[chapter - 1]; v++) if (!seen.has(`jer ${chapter}:${v}`)) unmatched.push(`jer ${chapter}:${v}`);
    expect(unmatched).toEqual(Object.keys(LAMPAS_ONLY_JER));
  });

  it('answers each Lampas verse of Jeremiah that has a Greek verse with a Greek verse that answers it back', () => {
    for (let chapter = 1; chapter <= LAMPAS_JER.length; chapter++) {
      for (let v = 1; v <= LAMPAS_JER[chapter - 1]; v++) {
        const ref = `jer ${chapter}:${v}`;
        if (ref in LAMPAS_ONLY_JER) continue;
        const greek = jer.toGreek(ref).refs;
        expect(greek.length, ref).toBeGreaterThan(0);
        for (const g of greek) {
          const [, c, gv] = /^jer (\d+):(\d+)$/.exec(g) as RegExpExecArray;
          expect(jerRef(Number(c), Number(gv)), `${ref} is answered by the Greek ${g}`).toContain(ref);
        }
      }
    }
  });
});

// mw-u2w5klk.569 (the sweep of every Swete book, Hos 12-14 named in the tvtms.ts comment on SWETE_ENGLISH_SECTIONS): Swete's Hosea 12 has 14 verses numbered as the English does. His 11:12 ('Ἐκύκλωσέν με ἐν ψεύδει Ἐφράιμ, καὶ ἐν ἀσεβείᾳ οἶκος
// Ἰσραὴλ καὶ Ἰούδα ... λαὸς ἅγιος κεκλήσεται θεοῦ') is the whole of Brenton's and the English 11:12, and his 12:1 ('ὁ δὲ Ἐφράιμ πονηρὸν πνεῦμα') is the English 12:1, his 12:12-14 (Jacob in Syria, the prophet, 'ἐθύμωσεν Ἐφράιμ')
// the English 12:12-14; the table's Greek (Rahlfs) has 15 verses, its 12:1 the end of the English 11:12, so Swete's 12:1 shared the English 11:12 with his 11:12 and the English 12:14 had no Greek verse. His 13 and 14 are the table's
// Greek: 13:1-15 are the English 13:1-15 and 14:1 ('ἀφανισθήσεται Σαμάρεια') the English 13:16.
const hos = buildMaps(parseTvtms(readFileSync('tests/fixtures/lxx/tvtms-swete-hos.txt', 'utf8')));
const HOS_COUNTS: LampasVerses = { hos: [...Array(10).fill(10), 12, 14, 16, 9] };
const hosRef = (chapter: number, verse: number): string[] => lampasRefs('hos', chapter, verse, hos, HOS_COUNTS).map((r) => `${r.book} ${r.chapter}:${r.verse}`);

describe("Swete's Hosea 12 is numbered as the English Bible, and his 13 and 14 as the table's Greek", () => {
  it("puts Swete's Hosea 11:12 and 12:1-14 at the English 11:12 and 12:1-14, one Greek verse each", () => {
    expect(hosRef(11, 12)).toEqual(['hos 11:12']);
    for (let v = 1; v <= 14; v++) expect(hosRef(12, v), `Hosea 12:${v}`).toEqual([`hos 12:${v}`]);
    expect(hos.toGreek('hos 11:12').refs).toEqual(['hos 11:12']);
    expect(hos.toGreek('hos 12:14').refs).toEqual(['hos 12:14']);
    expect(SWETE_ENGLISH_SECTIONS.has('Hos.11:12--12:14')).toBe(true);
  });

  it("leaves Swete's Hosea 13:1-15 at the English 13:1-15 and his 14:1-10 at the English 13:16 and 14:1-9", () => {
    for (let v = 1; v <= 15; v++) expect(hosRef(13, v), `Hosea 13:${v}`).toEqual([`hos 13:${v}`]);
    expect(hosRef(14, 1)).toEqual(['hos 13:16']);
    for (let v = 2; v <= 10; v++) expect(hosRef(14, v), `Hosea 14:${v}`).toEqual([`hos 14:${v - 1}`]);
  });
});

// mw-u2w5klk.591: Swete's Job 10 has 21 verses and Brenton's (and the English's) 22: his 10:21 ('πρὸ τοῦ με πορευθῆναι ὅθεν οὐκ ἀναστρέψω, εἰς γῆν σκοτινὴν καὶ γνοφεράν, εἰς γῆν σκότους αἰωνίου, οὗ οὐκ ἔστιν φέγγος οὐδὲ ὁρᾷν ζωὴν βροτῶν')
// holds the English 10:21 and 10:22, so LXX2012's 10:22 had no Greek verse to stand at. The table has no Job 10 section.
const job = buildMaps([]);
const JOB_COUNTS: LampasVerses = { job: [...Array<number>(9).fill(10), 22, 20] };
const jobRef = (chapter: number, verse: number): string[] => lampasRefs('job', chapter, verse, job, JOB_COUNTS).map((r) => `${r.book} ${r.chapter}:${r.verse}`);

describe("Swete's Job 10:21 holds the English 10:21 and 10:22", () => {
  it("puts Swete's Job 10:20 at the English 10:20 and his 10:21 at the English 10:21 and 10:22", () => {
    expect(jobRef(10, 20)).toEqual(['job 10:20']);
    expect(jobRef(10, 21)).toEqual(['job 10:21', 'job 10:22']);
    expect(jobRef(11, 1)).toEqual(['job 11:1']);
  });

  it("stands LXX2012's Job 10:21 and 10:22 both at Swete's 10:21, and the English 10:22 too", () => {
    expect(job.lxx2012ToGreek('job 10:20').refs).toEqual(['job 10:20']);
    expect(job.lxx2012ToGreek('job 10:21').refs).toEqual(['job 10:21']);
    expect(job.lxx2012ToGreek('job 10:22').refs).toEqual(['job 10:21']);
    expect(job.toGreek('job 10:22').refs).toEqual(['job 10:21']);
  });
});

// mw-u2w5klk.601: the last verses of Swete's Micah 4, Nahum 1 and 2, Haggai 1 and 2 and Zechariah 1 and 2 (the table's Greek column ends them at 14, 14, 14 and 17, 15 and 15, 17; Swete's end at 13, 15 and 14, 14 and 23, 13).
// Read against Swete's words and Brenton's English (LXX2012):
// - Mic 4: Swete's 4:13 ('καὶ κατακόψεις λαοὺς πολλούς') ends the chapter as the English 4:13 does, and his 5:1 is the English 5:1; the table's Greek 4:14 is the English 5:1 (Mic.5:1-5:15 is SWETE_ENGLISH_SECTIONS, .518).
// - Nah: Swete's 1:15 ('ἰδοὺ ἐπὶ τὰ ὄρη οἱ πόδες εὐαγγελιζομένου') and his two-word 2:1 ('Συντετέλεσται, ἐξῆρται') are the English 1:15 (KJV 'he is utterly cut off'), his 2:2-14 the English 2:1-13. Brenton's 1:15 ends 'to your decay'
//   (Swete's 1:15), and his 2:1 ('It is all over with him, he has been removed, one who has been delivered from affliction has come up panting') holds Swete's 2:1 and 2:2, so his 2:2-13 are Swete's 2:3-14.
// - Hag: Swete's Haggai 1 ends at 14 and his 2:1 ('τῇ τετράδι καὶ εἰκάδι τοῦ μηνὸς τοῦ ἕκτου ... Τῷ μηνὶ τῷ ἑβδόμῳ μιᾷ καὶ εἰκάδι') holds the English 1:15 and 2:1; his 2:2-23 are the English 2:2-23. Brenton's 1:15 is the first
//   sentence of Swete's 2:1, his 2:2 ('In the seventh month, on the twenty-first day') the rest; Brenton has no 2:1, so his 2:3-24 are Swete's 2:2-23 (the table's Brenton column is not this).
// - Zec: Swete's Zechariah 1 has 21 verses and his 2 has 13, numbered as the English (his 2:1 'Καὶ ἦρα τοὺς ὀφθαλμούς μου καὶ εἶδον, καὶ ἰδοὺ ἀνήρ' the English 2:1, as Brenton's); the table's Greek (Rahlfs) has the English 1:18-21 at 2:1-4.
const endMaps = buildMaps(parseTvtms(readFileSync('tests/fixtures/lxx/tvtms-swete-numbering.txt', 'utf8')));
const END_COUNTS: LampasVerses = { mic: [16, 13, 12, 13, 15, 16, 20], nam: [15, 13, 19], hag: [15, 23], zec: [21, 13, 10, 14, 11, 15, 14, 23, 17, 12, 17, 14, 9, 21] };
const endRef = (code: string, chapter: number, verse: number): string[] => lampasRefs(code, chapter, verse, endMaps, END_COUNTS).map((r) => `${r.book} ${r.chapter}:${r.verse}`);

describe("Swete's Micah 4 ends at 13, and his Micah 5 begins at the English 5:1", () => {
  it('puts Mic 4:13 at the English 4:13 and Mic 5:1 at the English 5:1', () => {
    for (let v = 1; v <= 13; v++) expect(endRef('mic', 4, v), `Micah 4:${v}`).toEqual([`mic 4:${v}`]);
    expect(endRef('mic', 4, 14)).toEqual([]);
    expect(endRef('mic', 5, 1)).toEqual(['mic 5:1']);
    expect(endMaps.toGreek('mic 4:13').refs).toEqual(['mic 4:13']);
    expect(endMaps.toGreek('mic 5:1').refs).toEqual(['mic 5:1']);
  });
});

describe("Swete's Nahum 1:15 and 2:1 are the English 1:15, his 2:2-14 the English 2:1-13", () => {
  it('puts both of Swete 1:15 and 2:1 at the English 1:15, and 2:2-14 at 2:1-13', () => {
    for (let v = 1; v <= 15; v++) expect(endRef('nah', 1, v), `Nahum 1:${v}`).toEqual(['nam 1:' + v]);
    expect(endRef('nah', 2, 1)).toEqual(['nam 1:15']);
    for (let v = 2; v <= 14; v++) expect(endRef('nah', 2, v), `Nahum 2:${v}`).toEqual([`nam 2:${v - 1}`]);
  });

  it('answers the Greek verses of the English 1:15 as Swete 1:15 and 2:1, and of the English 2:1-13 as 2:2-14', () => {
    expect(endMaps.toGreek('nam 1:14').refs).toEqual(['nam 1:14']);
    expect(endMaps.toGreek('nam 1:15').refs).toEqual(['nam 1:15', 'nam 2:1']);
    for (let v = 1; v <= 13; v++) expect(endMaps.toGreek(`nam 2:${v}`).refs, `English Nahum 2:${v}`).toEqual([`nam 2:${v + 1}`]);
  });

  it("stands Brenton's Nahum 1:15 at Swete 1:15, his 2:1 at Swete 2:1 and 2:2, and his 2:2-13 at Swete 2:3-14", () => {
    expect(endMaps.lxx2012ToGreek('nam 1:15').refs).toEqual(['nam 1:15']);
    expect(endMaps.lxx2012ToGreek('nam 2:1').refs).toEqual(['nam 2:1', 'nam 2:2']);
    for (let v = 2; v <= 13; v++) expect(endMaps.lxx2012ToGreek(`nam 2:${v}`).refs, `Brenton Nahum 2:${v}`).toEqual([`nam 2:${v + 1}`]);
  });
});

describe("Swete's Haggai 2:1 holds the English 1:15 and 2:1, and his 2:2-23 the English 2:2-23", () => {
  it('puts Swete 1:1-14 at the English 1:1-14, 2:1 at the English 1:15 and 2:1, and 2:2-23 at 2:2-23', () => {
    for (let v = 1; v <= 14; v++) expect(endRef('hag', 1, v), `Haggai 1:${v}`).toEqual([`hag 1:${v}`]);
    expect(endRef('hag', 1, 15)).toEqual([]);
    expect(endRef('hag', 2, 1)).toEqual(['hag 1:15', 'hag 2:1']);
    for (let v = 2; v <= 23; v++) expect(endRef('hag', 2, v), `Haggai 2:${v}`).toEqual([`hag 2:${v}`]);
  });

  it('answers the Greek verse of the English 1:15 and 2:1 as Swete 2:1, and of 2:2-23 as itself', () => {
    expect(endMaps.toGreek('hag 1:14').refs).toEqual(['hag 1:14']);
    expect(endMaps.toGreek('hag 1:15').refs).toEqual(['hag 2:1']);
    expect(endMaps.toGreek('hag 2:1').refs).toEqual(['hag 2:1']);
    for (let v = 2; v <= 23; v++) expect(endMaps.toGreek(`hag 2:${v}`).refs, `English Haggai 2:${v}`).toEqual([`hag 2:${v}`]);
  });

  it("stands Brenton's Haggai 1:15 and 2:2 at Swete 2:1 and his 2:3-24 at Swete 2:2-23", () => {
    expect(endMaps.lxx2012ToGreek('hag 1:14').refs).toEqual(['hag 1:14']);
    expect(endMaps.lxx2012ToGreek('hag 1:15').refs).toEqual(['hag 2:1']);
    expect(endMaps.lxx2012ToGreek('hag 2:2').refs).toEqual(['hag 2:1']);
    for (let v = 3; v <= 24; v++) expect(endMaps.lxx2012ToGreek(`hag 2:${v}`).refs, `Brenton Haggai 2:${v}`).toEqual([`hag 2:${v - 1}`]);
  });
});

describe("Swete's Zechariah 1:18-21 and 2:1-13 are the English verses of the same number", () => {
  it('puts every verse of Zechariah 1:18-21 and 2:1-13 at the English verse of its number', () => {
    for (let v = 17; v <= 21; v++) expect(endRef('zec', 1, v), `Zechariah 1:${v}`).toEqual([`zec 1:${v}`]);
    for (let v = 1; v <= 13; v++) expect(endRef('zec', 2, v), `Zechariah 2:${v}`).toEqual([`zec 2:${v}`]);
    expect(endRef('zec', 2, 14)).toEqual([]);
  });

  it("answers the Greek verse of each as itself, and Brenton's too", () => {
    for (let v = 18; v <= 21; v++) {
      expect(endMaps.toGreek(`zec 1:${v}`).refs, `zec 1:${v}`).toEqual([`zec 1:${v}`]);
      expect(endMaps.lxx2012ToGreek(`zec 1:${v}`).refs, `Brenton zec 1:${v}`).toEqual([`zec 1:${v}`]);
    }
    for (let v = 1; v <= 13; v++) {
      expect(endMaps.toGreek(`zec 2:${v}`).refs, `zec 2:${v}`).toEqual([`zec 2:${v}`]);
      expect(endMaps.lxx2012ToGreek(`zec 2:${v}`).refs, `Brenton zec 2:${v}`).toEqual([`zec 2:${v}`]);
    }
  });
});

// mw-u2w5klk.625: the sweep of the finding "Zec 2, Nah 1-2, 2Ch 2 and 14 doubled or unnamed" (found while .569 was in flight; .576 and .601 had fixed all three): every Swete verse of these chapters, with Swete's own verse counts,
// reaches its own Lampas verse, and every Lampas verse of them is reached. The one Lampas verse two Swete verses share is Nahum 1:15 (Swete's 1:15 and his two-word 2:1 are the English 1:15), named here.
describe('a sweep of the Swete verses of Zechariah 1:17-2:13, Nahum 1-2 and 2 Chronicles 2 and 14 over the Lampas verses', () => {
  type Sweep = { code: string; swete: Array<[number, number]>; lampas: Array<[number, number]>; at: (c: string, ch: number, v: number) => string[] };
  const upTo = (chapter: number, from: number, to: number): Array<[number, number]> => Array.from({ length: to - from + 1 }, (_, i): [number, number] => [chapter, from + i]);
  const sweeps: Sweep[] = [
    { code: 'zec', swete: [...upTo(1, 17, 21), ...upTo(2, 1, 13)], lampas: [...upTo(1, 17, 21), ...upTo(2, 1, 13)], at: endRef },
    { code: 'nah', swete: [...upTo(1, 1, 15), ...upTo(2, 1, 14)], lampas: [...upTo(1, 1, 15), ...upTo(2, 1, 13)], at: endRef },
    { code: '2ch', swete: [...upTo(2, 1, 18), ...upTo(14, 1, 15)], lampas: [...upTo(2, 1, 18), ...upTo(14, 1, 15)], at: refOf },
  ];
  const NAMED_DOUBLED = new Set(['nam 1:15']);

  for (const { code, swete, lampas, at } of sweeps) {
    it(`gives each Lampas verse of ${code} one Swete verse (Nahum 1:15 two), and no Swete verse none`, () => {
      const reached = new Map<string, string[]>();
      for (const [chapter, verse] of swete) {
        const refs = at(code, chapter, verse);
        expect(refs.length, `${code} ${chapter}:${verse} has a Lampas verse`).toBeGreaterThan(0);
        for (const ref of refs) reached.set(ref, [...(reached.get(ref) ?? []), `${chapter}:${verse}`]);
      }
      const lampasCode = code === 'nah' ? 'nam' : code;
      for (const [chapter, verse] of lampas) {
        const ref = `${lampasCode} ${chapter}:${verse}`;
        const from = reached.get(ref) ?? [];
        expect(from.length, `Lampas ${ref} has a Swete verse (${from.join(', ')})`).toBeGreaterThan(0);
        if (!NAMED_DOUBLED.has(ref)) expect(from, `Lampas ${ref} has one Swete verse`).toHaveLength(1);
      }
      expect(reached.get('nam 1:15') ?? [], 'Nahum 1:15').toEqual(code === 'nah' ? ['1:15', '2:1'] : []);
    });
  }
});

// mw-u2w5klk.632: the sweep of Swete's Exodus 28 and 35-40 (the second finding mw-u2w5klk.569 left past its first two: 20 Greek verses at a Lampas verse another Greek verse had, and 41 Lampas verses with no Greek).
// The Greek of the tabernacle's making is cut and ordered differently from the Hebrew (his 36:8-40 are the English 39:1-31, his 37 the curtains' end and the court, his 38 the furniture and the metal, his 39 the weighing and the bringing),
// so a verse that two Greek verses share, or that no Greek verse reaches, is by design where the Greek says it so: each is named below with its reason, and the sweep fails on a verse not named and on a name that no longer holds.
// Read against Swete's own verses and Lampas's English (the Laptop's data/raw; docs/lxx-tvtms-last-verse-audit.md).
describe('a sweep of the Swete verses of Exodus 28 and 35-40 over the Lampas verses', () => {
  const EXO_COUNTS: LampasVerses = { exo: [22, 25, 22, 31, 23, 30, 25, 32, 35, 29, 10, 51, 22, 31, 27, 36, 16, 27, 25, 26, 36, 31, 33, 18, 40, 37, 21, 43, 46, 38, 18, 35, 23, 35, 35, 38, 29, 31, 43, 38] };
  const exoRef = (chapter: number, verse: number): string[] => lampasRefs('exo', chapter, verse, maps, EXO_COUNTS).map((r) => `${r.chapter}:${r.verse}`);
  const range = (chapter: number, from: number, to: number): string[] => Array.from({ length: to - from + 1 }, (_, i) => `${chapter}:${from + i}`);
  // Swete's verse counts (his 00-Swete_versification.csv)
  const SWETE: Array<[number, number]> = [[28, 39], [35, 35], [36, 40], [37, 21], [38, 27], [39, 23], [40, 32]];
  // the Lampas chapters these Greek chapters reach: 28, 35-40 whole
  const LAMPAS = [28, 35, 36, 37, 38, 39, 40];

  // a Lampas verse two Swete verses answer, and why
  const DOUBLED: Record<string, { from: string[]; why: string }> = {
    '37:18': { from: ['38:14', '38:15'], why: "Swete cuts the lampstand's six branches in two verses: his 38:14 the reeds on both sides, his 38:15 the shoots, three and three" },
    '37:28': { from: ['38:17', '38:18'], why: "the table's Greek 38:17 runs on through the first half of the English 37:28 (SWETE_GREEK_CELLS, mw-u2w5klk.546) and his 38:18 is its second half (mw-u2w5klk.529)" },
    '38:19': { from: ['37:17', '38:19', '38:20'], why: "the Greek tells the court's pillars, rings and bases twice: his 37:17 once, and again in the 'οὗτος ἐποίησεν' list of his 38:19-20" },
    '38:20': { from: ['37:18', '38:21'], why: "the court's bronze pegs, told in his 37:18 and again in his 38:21 'οὗτος ἐποίησεν καὶ τοὺς πασσάλους'" },
    '38:27': { from: ['39:4', '39:5'], why: "Swete cuts the hundred talents for the hundred bases in two verses: his 39:4 the casting, his 39:5 the hundred bases, a talent each" },
    '39:1': { from: ['36:8', '39:13'], why: "the Greek has the English 39:1 in two places: the wise men making the garments (his 36:8) and the left-over blue, purple and scarlet made into Aaron's garments (his 39:13)" },
    '39:16': { from: ['36:23', '36:24'], why: "Swete cuts the English 39:16 in two verses: his 36:23 makes the two settings and rings, his 36:24 puts the rings on the breastpiece's ends" },
    '39:30': { from: ['36:38', '36:39'], why: "Swete cuts the plate of the holy crown in two verses: his 36:38 makes it, his 36:39 writes on it 'Ἁγίασμα Κυρίῳ'" },
    '39:32': { from: ['39:11', '39:12'], why: "his 39:12, the left-over gold made into vessels for the ministry, is a Greek plus after the English 39:32 (the table's Greek 39:10,11 are the English 39:32)" },
    '40:10': { from: ['40:8', '40:9'], why: "Swete cuts the anointing of the altar of burnt offerings in two verses: his 40:8 anoints it and its vessels, his 40:9 makes it holy" },
  };
  // a Lampas verse no Swete verse answers, and why
  const UNMATCHED: Record<string, string> = {
    '28:26': "the Greek has no gold rings at the breastpiece's inner corners, on the ephod's shoulder pieces or the blue cord (the English 28:26-28): his 28:25 goes on to the breastpiece's judgment (28:30)",
    '28:27': 'as 28:26: the Greek lacks the English 28:26-28',
    '28:28': 'as 28:26: the Greek lacks the English 28:26-28',
    ...Object.fromEntries(range(36, 10, 34).map((r) => [r, "the Greek has no verse for the curtains' clasps, goats'-hair covers, frames, bars and the rest of the English 36:10-34: his 37:2 passes from the curtain's length (36:9) to the veil (his 37:3, the English 36:35)"])),
    '37:12': "the Greek has no rim and molding for the table (the English 37:12): his 38:9 makes the table and his 38:10 the rings",
    '40:7': "the Greek's command to set up the tabernacle has no basin (the English 40:7, 40:11) and no court (40:8): the basin comes at his 38:27 and the court at his 40:27",
    '40:8': 'as 40:7: no court in the Greek command',
    '40:11': 'as 40:7: no anointing of the basin in the Greek command',
    '40:28': "the Greek has no curtain at the tabernacle's entrance (the English 40:28): his 40:26 sets only the altar of burnt offerings at the doors",
  };

  const reached = (): Map<string, string[]> => {
    const map = new Map<string, string[]>();
    for (const [chapter, count] of SWETE) {
      for (let verse = 1; verse <= count; verse++) {
        const refs = exoRef(chapter, verse);
        expect(refs.length, `Swete Exo ${chapter}:${verse} has a Lampas verse`).toBeGreaterThan(0);
        for (const ref of refs) map.set(ref, [...(map.get(ref) ?? []), `${chapter}:${verse}`]);
      }
    }
    return map;
  };

  it('gives no two Swete verses one Lampas verse but the ones named, each with its reason', () => {
    const map = reached();
    const found: Record<string, string[]> = {};
    for (const [ref, from] of map) if (from.length > 1) found[ref] = from;
    expect(found).toEqual(Object.fromEntries(Object.entries(DOUBLED).map(([ref, { from }]) => [ref, from])));
    for (const [ref, { why }] of Object.entries(DOUBLED)) expect(why.length, `a reason for ${ref}`).toBeGreaterThan(20);
  });

  it('leaves no Lampas verse of Exodus 28 and 35-40 with no Swete verse but the ones named, each with its reason', () => {
    const map = reached();
    const none: string[] = [];
    for (const chapter of LAMPAS) for (let verse = 1; verse <= EXO_COUNTS.exo[chapter - 1]; verse++) if (!map.has(`${chapter}:${verse}`)) none.push(`${chapter}:${verse}`);
    expect(none).toEqual(Object.keys(UNMATCHED).sort((a, b) => Number(a.split(':')[0]) - Number(b.split(':')[0]) || Number(a.split(':')[1]) - Number(b.split(':')[1])));
    for (const [ref, why] of Object.entries(UNMATCHED)) expect(why.length, `a reason for ${ref}`).toBeGreaterThan(10);
  });

  it("puts Swete's Exodus 28:23-25 at the English 28:29 (Aaron bears the names) and 28:23-25, not three of them at 28:29", () => {
    expect(exoRef(28, 22)).toEqual(['28:22']);
    expect(exoRef(28, 23)).toEqual(['28:29']);
    expect(exoRef(28, 24)).toEqual(['28:23', '28:24']);
    expect(exoRef(28, 25)).toEqual(['28:25']);
    expect(exoRef(28, 26)).toEqual(['28:30']);
    expect(exoRef(28, 39)).toEqual(['28:43']);
  });

  it("puts Swete's 38:9-16 at the table and the lampstand's English verses their words are, and 39:12 only at 39:32", () => {
    expect(exoRef(38, 9)).toEqual(['37:10', '37:11']);
    expect(exoRef(38, 10)).toEqual(['37:13', '37:14']);
    expect(exoRef(38, 11)).toEqual(['37:15']);
    expect(exoRef(38, 12)).toEqual(['37:16']);
    expect(exoRef(38, 13)).toEqual(['37:17']);
    expect(exoRef(38, 16)).toEqual(['37:19', '37:20', '37:21', '37:22']);
    expect(exoRef(39, 12)).toEqual(['39:32']);
    expect(exoRef(39, 17)).toEqual(['39:37']);
  });

  it("puts Swete's 40:10-13 at the English 40:12-15, one each", () => {
    expect(exoRef(40, 10)).toEqual(['40:12']);
    expect(exoRef(40, 11)).toEqual(['40:13']);
    expect(exoRef(40, 12)).toEqual(['40:14']);
    expect(exoRef(40, 13)).toEqual(['40:15']);
    expect(exoRef(40, 14)).toEqual(['40:16']);
  });

  it('answers the Greek verse of the English verses it moved, and none for the ones the Greek lacks', () => {
    expect(maps.toGreek('exo 28:29').refs).toEqual(['exo 28:23']);
    expect(maps.toGreek('exo 28:24').refs).toEqual(['exo 28:24']);
    expect(maps.toGreek('exo 28:26').refs).toEqual([]);
    expect(maps.toGreek('exo 37:10').refs).toEqual(['exo 38:9']);
    expect(maps.toGreek('exo 37:14').refs).toEqual(['exo 38:10']);
    expect(maps.toGreek('exo 37:21').refs).toEqual(['exo 38:16']);
    expect(maps.toGreek('exo 40:14').refs).toEqual(['exo 40:12']);
  });

  // mw-u2w5klk.632: Exodus is shipped, and a phone keeps the chapter file it fetched (?v=<fingerprint>) until the index names a new one. The chapter's shape does not move (the same keys on a verse, `ref` and `refs` read as before); only
  // the refs of a verse do, so the fingerprint, which is the chapter's own, must.
  it('ships Exodus 28 in the shape the Reader already reads, with a new fingerprint for the verses that moved', () => {
    const verses = [22, 23, 24, 25, 26];
    const words: SweteWord[] = verses.map((v, i) => ({ ref: `Exo.28:${v}#1`, verse: `Exo.28:${v}`, line: i + 1, display: 'λόγος', form: 'λόγος' }));
    const annotations = new Map(words.map((w) => [w.ref, { ref: w.ref, lemma: 'λόγος', parsing: 'N-NSM', layer: '1', confidence: 0.97 }]));
    const book = buildLxxBook({ code: 'exo', words, translit: new Map(words.map((w) => [w.line, 'logos'])), annotations }, maps, EXO_COUNTS);
    const file = book.chapters.find((c) => c.path === 'exo/28.json');
    expect(file, 'exo/28.json is shipped').toBeDefined();
    const chapter = file!.chapter;
    // yesterday's chapter: Swete 28:23-25 all at the English 28:29
    const yesterday = { ...chapter, verses: chapter.verses.map((v) => (v.n >= 23 && v.n <= 25 ? { ...v, ref: { book: 'exo', chapter: 28, verse: 29 }, refs: undefined } : v)) };
    expect(chapter.verses.map((v) => Object.keys(v).filter((k) => k !== 'refs').sort())).toEqual(yesterday.verses.map((v) => Object.keys(v).filter((k) => k !== 'refs').sort()));
    expect(chapter.verses.map((v) => refOfVerse(v))).toEqual(['exo 28:22', 'exo 28:29', 'exo 28:23', 'exo 28:25', 'exo 28:30']);
    expect(book.info.fingerprints[27]).toBe(chapterFingerprint(chapter));
    expect(chapterFingerprint(chapter)).not.toBe(chapterFingerprint(yesterday as typeof chapter));
  });
});

// mw-u2w5klk.579: the table's Greek column ends Proverbs 18 at 22 (Rahlfs), and Swete's has 23 verses: his 18:23 ('ἀφροσύνη ἀνδρὸς λυμαίνεται τὰς ὁδοὺς αὐτοῦ') is Brenton's 19:3 ('The folly of a man spoils his ways'), the Hebrew 19:3, which Rahlfs numbers 19:3
// and Swete numbers as the end of 18. Swete's 19 then runs three verses below the Hebrew's, to 26 where Brenton's (the Hebrew's numbers) ends at 29: his 19:1 'πλοῦτος προστίθησιν φίλους πολλούς' is Brenton's 19:4, his 19:14 'δανίζει θεῷ ὁ ἐλεῶν πτωχόν'
// Brenton's 19:17 and his 19:26 'ἑτοιμάζονται ἀκολάστοις μάστιγες' Brenton's 19:29. The table's Greek column has no verse for the English 18:23-24 and 19:1-2 (Absent), so the map gave Swete's 18:23 the Lampas 18:23 ('The poor use entreaties', the Hebrew's, which the Greek lacks)
// and each Greek 19:n the Lampas 19:n, three Hebrew verses early; SUPPLEMENT_ROWS and LXX2012_ROWS set them right. The fixture holds the table's real Pro.18:8-24 section.
describe("Swete's Greek Proverbs 18:23 is the Hebrew 19:3, and his 19:1-26 are the Hebrew 19:4-29", () => {
  const table = buildMaps(parseTvtms(readFileSync('tests/fixtures/lxx/tvtms-swete-numbering.txt', 'utf8')));
  const COUNTS_P18: LampasVerses = { pro: LAMPAS_PRO };
  const at = (chapter: number, verse: number): string[] => lampasRefs('pro', chapter, verse, table, COUNTS_P18).map((r) => `${r.book} ${r.chapter}:${r.verse}`);

  it('keeps Swete\'s Proverbs 18:1-22 at the Lampas 18:1-22, the English 18:22 with its Greek-only second half', () => {
    for (let v = 1; v <= 22; v++) expect(at(18, v), `Swete Pro 18:${v}`).toEqual([`pro 18:${v}`]);
  });

  it("puts Swete's 18:23 ('ἀφροσύνη ἀνδρὸς') at the Lampas 19:3, where Brenton has it", () => {
    expect(at(18, 23)).toEqual(['pro 19:3']);
  });

  it("puts Swete's 19:1-26 at the Lampas 19:4-29", () => {
    expect(at(19, 1)).toEqual(['pro 19:4']);
    expect(at(19, 2)).toEqual(['pro 19:5']);
    expect(at(19, 14)).toEqual(['pro 19:17']);
    expect(at(19, 23)).toEqual(['pro 19:26']);
    expect(at(19, 26)).toEqual(['pro 19:29']);
    for (let v = 1; v <= 26; v++) expect(at(19, v), `Swete Pro 19:${v}`).toEqual([`pro 19:${v + 3}`]);
  });

  it("sweeps Swete's Proverbs 18 and 19: every verse at one Lampas verse, none shared, and 18:23-24 and 19:1-2 the Lampas verses with no Greek", () => {
    const holders = new Map<string, string>();
    for (const [chapter, count] of [[18, 23], [19, 26]] as const) {
      for (let v = 1; v <= count; v++) {
        const refs = at(chapter, v);
        expect(refs, `Swete Pro ${chapter}:${v}`).toHaveLength(1);
        expect(holders.get(refs[0]), `${refs[0]} is at Swete ${chapter}:${v} and at ${holders.get(refs[0])}`).toBeUndefined();
        holders.set(refs[0], `${chapter}:${v}`);
      }
    }
    const missing: string[] = [];
    for (const [chapter, count] of [[18, 24], [19, 29]] as const) for (let v = 1; v <= count; v++) if (!holders.has(`pro ${chapter}:${v}`)) missing.push(`pro ${chapter}:${v}`);
    expect(missing).toEqual(['pro 18:23', 'pro 18:24', 'pro 19:1', 'pro 19:2']);
  });

  it("answers the Greek verse of each Lampas Proverbs 18:22-24 and 19:1-4, 19:17 and 19:29, and of Brenton's own 19:3-29", () => {
    expect(table.toGreek('pro 18:22').refs).toEqual(['pro 18:22']);
    expect(table.toGreek('pro 18:23').refs).toEqual([]);
    expect(table.toGreek('pro 18:24').refs).toEqual([]);
    expect(table.toGreek('pro 19:1').refs).toEqual([]);
    expect(table.toGreek('pro 19:2').refs).toEqual([]);
    expect(table.toGreek('pro 19:3').refs).toEqual(['pro 18:23']);
    expect(table.toGreek('pro 19:4').refs).toEqual(['pro 19:1']);
    expect(table.toGreek('pro 19:17').refs).toEqual(['pro 19:14']);
    expect(table.toGreek('pro 19:29').refs).toEqual(['pro 19:26']);
    expect(table.lxx2012ToGreek('pro 18:22').refs).toEqual(['pro 18:22']);
    expect(table.lxx2012ToGreek('pro 19:3').refs).toEqual(['pro 18:23']);
    expect(table.lxx2012ToGreek('pro 19:4').refs).toEqual(['pro 19:1']);
    expect(table.lxx2012ToGreek('pro 19:17').refs).toEqual(['pro 19:14']);
    expect(table.lxx2012ToGreek('pro 19:29').refs).toEqual(['pro 19:26']);
  });
});

// mw-u2w5klk.634: the ship listed Brenton's Proverbs 15:32-33, 19:27-29 (before .579) and 20:25-30 as having no Greek verse to stand at. Swete's Proverbs 15 has 29 verses, his 16 has 33 and his 20 has 24, where Brenton's (the Hebrew's numbers in
// the Greek's order) end 15 at 33 and 20 at 30. Read against Swete's verses: his 15:29 ends 'ἢ πολλὰ γενήματα μετὰ ἀδικίας', and the sentences Brenton's 15:29 goes on with ('Let the heart of a man think justly', 'The eye that sees rightly rejoices the
// heart') are his 16:1 and 16:2, Brenton's 15:32 ('He that rejects instruction hates himself') his 16:3 and 15:33 ('The fear of the Lord is instruction and wisdom') his 16:4; his 16:5 ('All the works of the humble') is Brenton's 16:2 and his 16:6-9 are
// Brenton's 16:5 ('Every one that is proud in heart ... All of the works of the Lord are done with righteousness'). His 20:10-12 ('κακολογοῦντος πατέρα', 'μερὶς ἐπισπουδαζομένη', 'μὴ εἴπῃς Τίσομαι') are Brenton's 20:20-22, his 20:13-16 ('στάθμιον μέγα',
// 'καὶ ὁ ποιῶν αὐτά', 'οὖς ἀκούει', 'μὴ ἀγάπα καταλαλεῖν') Brenton's 20:10-13 (his 20:10 ends with the 'ὁ ποιῶν αὐτά' that is the start of Swete's 20:14) and his 20:17-24 Brenton's 20:23-30; the Hebrew's 20:14-19 have no Greek.
describe("Swete's Greek Proverbs 15:29-16:4 and 20:10-24 stand at the Lampas verses Brenton has their words at", () => {
  const table = buildMaps(parseTvtms(readFileSync('tests/fixtures/lxx/tvtms-swete-numbering.txt', 'utf8')));
  const COUNTS_P20: LampasVerses = { pro: LAMPAS_PRO };
  const at = (chapter: number, verse: number): string[] => lampasRefs('pro', chapter, verse, table, COUNTS_P20).map((r) => `${r.book} ${r.chapter}:${r.verse}`);

  it("puts Swete's 15:29 and 16:1-4 at the Lampas verses 15:29, 15:29, 15:30, 15:32 and 15:33, where Brenton has their words", () => {
    expect(at(15, 29)).toEqual(['pro 15:29']);
    expect(at(16, 1)).toEqual(['pro 15:29']);
    expect(at(16, 2)).toEqual(['pro 15:30']);
    expect(at(16, 3)).toEqual(['pro 15:32']);
    expect(at(16, 4)).toEqual(['pro 15:33']);
  });

  it("puts Swete's 20:10-12 at the Lampas 20:20-22 and his 20:13-16 at 20:10-13, and gives the Lampas 20:14-19 no Greek verse", () => {
    for (const [swete, lampas] of [[10, 20], [11, 21], [12, 22], [13, 10], [14, 11], [15, 12], [16, 13]]) expect(at(20, swete), `Swete Pro 20:${swete}`).toEqual([`pro 20:${lampas}`]);
    for (let v = 14; v <= 19; v++) expect(table.toGreek(`pro 20:${v}`).refs, `Lampas pro 20:${v}`).toEqual([]);
  });

  it("puts Swete's 20:17-24 at the Lampas 20:23-30, where Brenton's 20:25-30 stand", () => {
    for (let v = 17; v <= 24; v++) expect(at(20, v), `Swete Pro 20:${v}`).toEqual([`pro 20:${v + 6}`]);
  });

  it("gives every Swete verse of Proverbs 20 one Lampas verse, none shared, and the Lampas 20:14-19 the only verses with no Greek", () => {
    const holders = new Map<string, number>();
    for (let v = 1; v <= 24; v++) {
      const refs = at(20, v);
      expect(refs, `Swete Pro 20:${v}`).toHaveLength(1);
      expect(holders.get(refs[0]), `${refs[0]} is at Swete 20:${v} and at ${holders.get(refs[0])}`).toBeUndefined();
      holders.set(refs[0], v);
    }
    const missing: string[] = [];
    for (let v = 1; v <= 30; v++) if (!holders.has(`pro 20:${v}`)) missing.push(`pro 20:${v}`);
    expect(missing).toEqual(['pro 20:14', 'pro 20:15', 'pro 20:16', 'pro 20:17', 'pro 20:18', 'pro 20:19']);
  });

  it("answers the Greek verse of each Lampas Proverbs 15:29-33, 16:1-4 and 20:10-30", () => {
    expect(table.toGreek('pro 15:29').refs).toEqual(['pro 15:29', 'pro 16:1']);
    expect(table.toGreek('pro 15:30').refs).toEqual(['pro 16:2']);
    expect(table.toGreek('pro 15:31').refs).toEqual([]);
    expect(table.toGreek('pro 15:32').refs).toEqual(['pro 16:3']);
    expect(table.toGreek('pro 15:33').refs).toEqual(['pro 16:4']);
    // Lampas 16:2 holds Swete's 16:5 (mw-u2w5klk.704): the Lampas 16:1, 16:3 and 16:4 have no Greek verse
    for (const v of [1, 3, 4]) expect(table.toGreek(`pro 16:${v}`).refs, `Lampas pro 16:${v}`).toEqual([]);
    expect(table.toGreek('pro 16:2').refs).toEqual(['pro 16:5']);
    for (const [lampas, swete] of [[10, 13], [11, 14], [12, 15], [13, 16], [20, 10], [21, 11], [22, 12], [23, 17], [26, 20], [30, 24]]) expect(table.toGreek(`pro 20:${lampas}`).refs, `Lampas pro 20:${lampas}`).toEqual([`pro 20:${swete}`]);
  });

  it("stands Brenton's Proverbs 15:29, 15:32-33, 16:2, 16:5 and 20 at the Greek verses Swete numbers their words as, and none at a verse Swete lacks", () => {
    expect(table.lxx2012ToGreek('pro 15:29').refs).toEqual(['pro 15:29', 'pro 16:1', 'pro 16:2']);
    expect(table.lxx2012ToGreek('pro 15:32').refs).toEqual(['pro 16:3']);
    expect(table.lxx2012ToGreek('pro 15:33').refs).toEqual(['pro 16:4']);
    expect(table.lxx2012ToGreek('pro 16:2').refs).toEqual(['pro 16:5']);
    expect(table.lxx2012ToGreek('pro 16:5').refs).toEqual(['pro 16:6', 'pro 16:7', 'pro 16:8', 'pro 16:9']);
    expect(table.lxx2012ToGreek('pro 16:10').refs).toEqual(['pro 16:10']);
    expect(table.lxx2012ToGreek('pro 20:9').refs).toEqual(['pro 20:9']);
    expect(table.lxx2012ToGreek('pro 20:10').refs).toEqual(['pro 20:13', 'pro 20:14']);
    expect(table.lxx2012ToGreek('pro 20:11').refs).toEqual(['pro 20:14']);
    expect(table.lxx2012ToGreek('pro 20:12').refs).toEqual(['pro 20:15']);
    expect(table.lxx2012ToGreek('pro 20:13').refs).toEqual(['pro 20:16']);
    for (let v = 20; v <= 30; v++) expect(table.lxx2012ToGreek(`pro 20:${v}`).refs, `Brenton pro 20:${v}`).toEqual([`pro 20:${v <= 22 ? v - 10 : v - 6}`]);
    // Brenton's 19:26-29 are Swete's 19:23-26 (mw-u2w5klk.579)
    for (let v = 26; v <= 29; v++) expect(table.lxx2012ToGreek(`pro 19:${v}`).refs, `Brenton pro 19:${v}`).toEqual([`pro 19:${v - 3}`]);
  });

  it("gives every verse of Brenton's Proverbs 15, 16, 19 and 20 a Greek verse Swete has words under", () => {
    const BRENTON: Readonly<Record<number, readonly number[]>> = {
      15: [...Array.from({ length: 29 }, (_, i) => i + 1), 32, 33],
      16: [2, 5, ...Array.from({ length: 24 }, (_, i) => i + 10)],
      19: Array.from({ length: 27 }, (_, i) => i + 3),
      20: [...Array.from({ length: 13 }, (_, i) => i + 1), ...Array.from({ length: 11 }, (_, i) => i + 20)],
    };
    for (const [chapter, verses] of Object.entries(BRENTON)) {
      for (const v of verses) {
        const refs = table.lxx2012ToGreek(`pro ${chapter}:${v}`).refs;
        expect(refs.length, `Brenton pro ${chapter}:${v}`).toBeGreaterThan(0);
        for (const ref of refs) {
          const [c, n] = ref.replace('pro ', '').split(':').map(Number);
          expect(n, `Brenton pro ${chapter}:${v} stands at ${ref}`).toBeLessThanOrEqual(SWETE_PRO[c - 1]);
        }
      }
    }
  });
});

// mw-u2w5klk.663 (folds .651, .652, .653; found by .607): Brenton's 1 Kings 2, 4, 7 and 10 (LXX2012) put the Greek's added passages where the Hebrew does, so Swete's verses there were hit by no Brenton verse or by the wrong one.
// Read against Swete's verses (the fixture is the real chapters 2-4, 7, 8 and 10 of the USFM, tests/fixtures/lxx/lxx2012-1ki-2-10.usfm):
// - 2:35-46: Brenton's 3:1 holds, after its own sentence, the Greek's 2:35a-46 as unnumbered paragraphs (its \vp 36) to 46) are Swete's 2:36-46, and the paragraphs after 46) the Greek's 2:46a-l), so it is the Greek 2:35-46 and each of 2:36-46 has its sentence;
// - 4:31-33: Brenton's 4:34 ends with an unnumbered paragraph, 'Solomon took Pharao's daughter', three sentences that are Swete's 4:31, 4:32 and 4:33 (his 4:30 is 'And all the nations came');
// - 7: Brenton's 7:1-12 are empty and its 7:13-51 are Swete's 7:1-37 (7:18 holds Swete's 6-7, 7:25 and 7:26 are Swete's 13 and 12, 7:31-32 are his 18 and 7:47 his 32-33); the paragraphs after 7:51 (\vp 1) to 12)) are Swete's 7:38-50;
// - 10: Brenton's 10:22 holds Swete's 10:22-25, his 10:23-25 are Swete's 10:26-28, 10:26 holds 10:29-30 ('and he ruled over all the kings from the river') and 10:27-29 are 10:31-33;
// - 8: Swete numbers 8:12-13 and puts no word under them (the table's Greek 8:53.1: his 8:53 holds 'Then spoke Solomon concerning the house', which Brenton's 8:53 holds too), so there is nothing to put at them.
describe("Brenton's 1 Kings 2, 4, 7 and 10 stand at the Swete verses their words are (mw-u2w5klk.663)", () => {
  const book = parseUsfm(readFileSync('tests/fixtures/lxx/lxx2012-1ki-2-10.usfm', 'utf8'));
  const brenton = buildMaps([]);
  const { byGreek, placedAt } = englishByGreekVerse(book, brenton);
  const text = (ref: string): string => (byGreek.get(ref) ?? []).map((s) => s.text).join(' ');
  const at = (ref: string): string[] => brenton.lxx2012ToGreek(ref).refs.map((r) => r.slice(4));

  it("mw-u2w5klk.651: gives Swete 4:30 only 'And all the nations came', and 4:31, 4:32 and 4:33 each their sentence of Brenton's tail paragraph", () => {
    expect(text('1ki 4:30')).toBe('And all the nations came to hear the wisdom of Solomon, and ambassadors from all the kings of the earth, as many as heard of his wisdom.');
    expect(text('1ki 4:31')).toBe('And Solomon took to himself the daughter of Pharao to wife, and brought her into the city of David until he had finished the house of the Lord, and his own house, and the wall of Jerusalem.');
    expect(text('1ki 4:32')).toBe('Then went up Pharao the king of Egypt, and took Gazer, and burnt it and the Chananite dwelling in Mergab; and Pharao gave them as a dowry to his daughter the wife of Solomon:');
    expect(text('1ki 4:33')).toBe('and Solomon rebuilt Gazer.');
  });

  it("mw-u2w5klk.652: maps Brenton 3:1 (the Greek 2:35a-46) to Swete 2:35-46 and gives each of 2:36-46 its sentence", () => {
    expect(at('1ki 3:1')).toEqual(Array.from({ length: 12 }, (_, i) => `2:${35 + i}`));
    expect(at('1ki 3:2')).toEqual(['3:2']);
    const SENTENCES: Readonly<Record<number, string>> = {
      36: 'And the king called Semei, and said to him, Build you a house in Jerusalem, and dwell there, and you shall not go out thence any whither.',
      37: 'And it shall come to pass in the day that you shall go forth and cross over the brook Kedron, know assuredly that you shall certainly die: your blood shall be upon your head. And the king caused him to swear in that day.',
      38: 'And Semei said to the king, Good is the word that you have spoken, my lord O king: thus will your servant do. And Semei lived in Jerusalem three years.',
      39: 'And it came to pass after the three years, that two servants of Semei ran away to Anchus son of Maacha king of Geth: and it was told Semei, saying, Behold, your servants are in Geth.',
      40: 'And Semei rose up, and saddled his ass, and went to Geth to Anchus to seek out his servants: and Semei went, and brought his servants out of Geth.',
      41: 'And it was told Solomon, saying, Semei is gone out of Jerusalem to Geth, and has brought back his servants.',
      42: 'And the king sent and called Semei, and said to him, Did I not adjure you by the Lord, and testify to you, saying, In whatever day you shall go out of Jerusalem, and go to the right or left, know certainly that you shall assuredly die?',
      43: 'And why have you not kept the oath of the Lord, and the commandment which I commanded you?',
      44: 'And the king said to Semei, You know all your mischief which your heart knows, which you did to David my father: and the Lord has recompensed your mischief on your own head.',
      45: 'And king Solomon is blessed, and the throne of David shall be established before the Lord for ever.',
    };
    for (const [verse, sentence] of Object.entries(SENTENCES)) expect(text(`1ki 2:${verse}`), `Swete 2:${verse}`).toBe(sentence);
    expect(text('1ki 2:46')).toMatch(/^And Solomon commanded Banaeas the son of Jodae, and he went forth and killed him\. And king Solomon was very prudent and wise.* And these were the princes of Solomon.* And Solomon had forty thousand brood mares.* so Solomon the son of David reigned over Israel and Juda in Jerusalem\. And Solomon son of David reigned over Israel and Juda in Jerusalem:$/);
    // (the last sentence is Brenton's second printing of it, out of his 2:35: mw-u2w5klk.349.483)
    // Brenton's own 2:35 and the first paragraphs of 3:1 (the wisdom, the building, David's charge about Semei) are Swete's 2:35
    expect(text('1ki 2:35')).toMatch(/^And the king appointed Banaeas son of Jodae in his place.* as the sand by the sea-shore\. And the wisdom of Solomon abounded.* and you shall bring down his grey hairs with blood to the grave\.$/);
    expect(byGreek.has('1ki 3:1')).toBe(false);
    expect(placedAt.get('1ki 3:1')).toBe('1ki 2:35');
  });

  it('mw-u2w5klk.653: stands Brenton 7:13-51 at Swete 7:1-37 and the paragraphs after 7:51 at 7:38-50, none at a verse past 7:50', () => {
    expect(at('1ki 7:1')).toEqual([]);
    expect(at('1ki 7:12')).toEqual([]);
    const AT: Readonly<Record<number, readonly string[]>> = {
      13: ['7:1'], 14: ['7:2'], 15: ['7:3'], 16: ['7:4'], 17: ['7:5'], 18: ['7:6', '7:7'], 19: ['7:8'], 20: ['7:9'], 21: ['7:9'], 22: ['7:9'], 23: ['7:10'], 24: ['7:11'],
      25: ['7:13'], 26: ['7:12'], 27: ['7:14'], 28: ['7:15'], 29: ['7:16'], 30: ['7:17'], 31: ['7:18'], 32: ['7:18'], 33: ['7:19'], 34: ['7:20'], 35: ['7:21'], 36: ['7:22'], 37: ['7:23'],
      38: ['7:24'], 39: ['7:25'], 40: ['7:26'], 41: ['7:27'], 42: ['7:28'], 43: ['7:29'], 44: ['7:30'], 45: ['7:31'], 47: ['7:32', '7:33'], 48: ['7:34'], 49: ['7:35'], 50: ['7:36'],
      51: Array.from({ length: 14 }, (_, i) => `7:${37 + i}`),
    };
    for (const [verse, want] of Object.entries(AT)) expect(at(`1ki 7:${verse}`), `Brenton 7:${verse}`).toEqual([...want]);
    for (let v = 1; v <= 51; v++) for (const r of at(`1ki 7:${v}`)) expect(Number(r.split(':')[1]), `Brenton 7:${v} at ${r}`).toBeLessThanOrEqual(50);
    expect(text('1ki 7:1')).toBe('And king Solomon sent, and took Chiram out of Tyre,');
    expect(text('1ki 7:6')).toMatch(/^And hanging work, two rows of brazen pomegranates.* for the second chapiter\.$/);
    expect(text('1ki 7:7')).toBe('And he set up the pillars of the porch of the temple: and he set up the one pillar, and called its name Jachum: and he set up the second pillar, and called its name Boloz.');
    expect(text('1ki 7:12')).toMatch(/^and its rim was as the work of the rim of a cup/);
    expect(text('1ki 7:13')).toMatch(/^And there were twelve oxen under the sea/);
    expect(text('1ki 7:18')).toBe('And there were axles in the wheels under the base. And the height of one wheel was a cubit and a half.');
    expect(text('1ki 7:32')).toMatch(/^There was no reckoning of the brass .* there was no end of the weight of the brass\.$/);
    expect(text('1ki 7:33')).toBe('In the country round about Jordan did he cast them, in the clay land between Socchoth and Sira.');
    expect(text('1ki 7:37')).toMatch(/^So the work of the house of the Lord which Solomon wrought was finished.* into the treasures of the house of the Lord\.$/);
    expect(text('1ki 7:38')).toBe('And Solomon built a house for himself in thirteen years.');
    expect(text('1ki 7:41')).toBe('and there were three chambers, and space against space in three rows.');
    expect(text('1ki 7:46')).toBe('All these were of costly stones, sculptured at intervals within even from the foundation even to the top, and outward to the great court,');
    expect(text('1ki 7:47')).toBe('founded with large costly stones, stones of ten cubits and eight cubits long.');
    expect(text('1ki 7:49')).toBe('There were three rows of hewn stones round about the great hall, and a row of sculptured cedar:');
    expect(text('1ki 7:50')).toBe('and Solomon finished all his house.');
    for (let v = 1; v <= 50; v++) expect(byGreek.has(`1ki 7:${v}`), `Swete 7:${v} has Brenton's English`).toBe(true);
  });

  it("mw-u2w5klk.653: stands Brenton 10:22 at Swete 10:22-25, 10:23-29 at 10:26-33 (10:30 'and he ruled over all the kings from the river'), each Swete verse 10:22-33 with English", () => {
    expect(at('1ki 10:21')).toEqual(['10:21']);
    expect(at('1ki 10:22')).toEqual(['10:22', '10:23', '10:24', '10:25']);
    expect(at('1ki 10:23')).toEqual(['10:26']);
    expect(at('1ki 10:24')).toEqual(['10:27']);
    expect(at('1ki 10:25')).toEqual(['10:28']);
    expect(at('1ki 10:26')).toEqual(['10:29', '10:30']);
    expect(at('1ki 10:27')).toEqual(['10:31']);
    expect(at('1ki 10:28')).toEqual(['10:32']);
    expect(at('1ki 10:29')).toEqual(['10:33']);
    for (let v = 22; v <= 33; v++) expect(byGreek.has(`1ki 10:${v}`), `Swete 10:${v} has Brenton's English`).toBe(true);
    expect(text('1ki 10:22')).toMatch(/^For Solomon had a ship of Tharsis.* wrought stones, and hewn stones\.$/);
    expect(text('1ki 10:23')).toMatch(/^This was the arrangement of the provision which king Solomon fetched.* and all the cities of the horsemen,$/);
    expect(text('1ki 10:24')).toMatch(/^and the fortification of Solomon which he purposed to build.* and Solomon made them tributaries until this day\.$/);
    expect(text('1ki 10:25')).toMatch(/^But of the children of Israel Solomon made nothing.* and his horsemen\.$/);
    expect(text('1ki 10:26')).toBe('And Solomon increased beyond all the kings of the earth in wealth and wisdom.');
    expect(text('1ki 10:29')).toBe('And Solomon had four thousand mares for his chariots, and twelve thousand horsemen: and he put them in the cities of his chariots, and with the king in Jerusalem:');
    expect(text('1ki 10:30')).toBe('and he ruled over all the kings from the river to the land of the Philistines, and to the borders of Egypt.');
    expect(text('1ki 10:31')).toBe('And the king made gold and silver in Jerusalem as stones, and he made cedars as the sycamores in the plain for multitude.');
    expect(text('1ki 10:33')).toMatch(/^And that which proceeded out of Egypt went up thus/);
  });

  it("mw-u2w5klk.653: leaves Brenton 8 on its own numbers: Swete's 8:12 and 8:13 have no word (his 8:53 holds 'Then spoke Solomon concerning the house'), and Brenton's 8:53 is at Swete's 8:53", () => {
    for (let v = 14; v <= 66; v++) expect(at(`1ki 8:${v}`), `Brenton 8:${v}`).toEqual([`8:${v}`]);
    expect(text('1ki 8:53')).toMatch(/^Because you have set them apart.*Then spoke Solomon concerning the house.* is not this written in the book of the song\?$/);
    expect(byGreek.has('1ki 8:12')).toBe(false);
    expect(byGreek.has('1ki 8:13')).toBe(false);
  });
});

// mw-u2w5klk.718 (found by .663): Brenton's 1 Kings 11:2-8 against Swete's 11:2-8 (the fixture is the real chapter 11 of the USFM, tests/fixtures/lxx/lxx2012-1ki-11.usfm). Swete's 11:2 is Brenton's 2-3 ('of the nations concerning whom the Lord forbade'), but his 11:3 (old age),
// 11:4 (the strange women turned away his heart) and 11:5 (the high place for Chamos) are the three sentences of Brenton's 11:4 (the last two as unnumbered paragraphs, \vp 3 and \vp 7), his 11:6 (Astarte) is Brenton's 11:5 and his 11:7 and 11:8 are the two sentences of
// Brenton's 11:6-8 ('And thus he acted ...', and the paragraph 'And Solomon did that which was evil'); his 11:9 on are Brenton's 11:9 on. Each Brenton verse stood at the Swete verse of its own number, so 11:5 'Astarte' stood under Swete's 'Chamos'.
describe("Brenton's 1 Kings 11:2-8 stand at the Swete verses their words are (mw-u2w5klk.718)", () => {
  const book = parseUsfm(readFileSync('tests/fixtures/lxx/lxx2012-1ki-11.usfm', 'utf8'));
  const brenton = buildMaps([]);
  const { byGreek } = englishByGreekVerse(book, brenton);
  const text = (ref: string): string => (byGreek.get(ref) ?? []).map((s) => s.text).join(' ');
  const at = (ref: string): string[] => brenton.lxx2012ToGreek(ref).refs.map((r) => r.slice(4));

  it('stands Brenton 11:2-3 at Swete 11:2, 11:4 at 11:3-5, 11:5 at 11:6, 11:6-8 at 11:7-8, and 11:9 on at their own numbers', () => {
    expect(at('1ki 11:1')).toEqual(['11:1']);
    expect(at('1ki 11:2')).toEqual(['11:2']);
    expect(at('1ki 11:3')).toEqual(['11:2']);
    expect(at('1ki 11:4')).toEqual(['11:3', '11:4', '11:5']);
    expect(at('1ki 11:5')).toEqual(['11:6']);
    expect(at('1ki 11:6')).toEqual(['11:7', '11:8']);
    expect(at('1ki 11:7')).toEqual(['11:7', '11:8']);
    expect(at('1ki 11:8')).toEqual(['11:7', '11:8']);
    for (const v of [9, 10, 11, 12, 13, 14]) expect(at(`1ki 11:${v}`), `Brenton 11:${v}`).toEqual([`11:${v}`]);
  });

  it("gives Swete 11:3, 11:4 and 11:5 each its sentence of Brenton's 11:4, 11:6 'Astarte', 11:7 and 11:8 their sentences", () => {
    expect(text('1ki 11:2')).toMatch(/^of the nations concerning whom the Lord forbade.* Solomon clave to these in love\.$/);
    expect(text('1ki 11:3')).toBe('And it came to pass in the time of the old age of Solomon, that his heart was not perfect with the Lord his God, as was the heart of David his father.');
    expect(text('1ki 11:4')).toBe('And the strange women turned away his heart after their gods.');
    expect(text('1ki 11:5')).toMatch(/^Then Solomon built a high place to Chamos the idol of Moab, and to their king the .*idol of the children of Ammon,$/);
    expect(text('1ki 11:6')).toBe('and to Astarte the abomination of the Sidonians.');
    expect(text('1ki 11:7')).toBe('And thus he acted towards all his strange wives, who burnt incense and sacrificed to their idols.');
    expect(text('1ki 11:8')).toBe('And Solomon did that which was evil in the sight of the Lord: he went not after the Lord, as David his father.');
    expect(text('1ki 11:9')).toMatch(/^And the Lord was angry with Solomon/);
  });
});

// mw-u2w5klk.719 (found by .663): Brenton's 1 Kings 22:4-5 against Swete's 22:4-5 (the fixture is the real chapter 22 of the USFM, tests/fixtures/lxx/lxx2012-1ki-22.usfm). Swete's 22:4 is the king's question and Josaphat's answer ('Καθὼς ἐγώ, καὶ σὺ οὕτως'), his 22:5 Josaphat's 'Ἐπερωτήσατε δὴ σήμερον τὸν κύριον'
// (13 words); Brenton's 22:4 is the question only and his 22:5 holds the answer ('As I am, so are you also ...') and then the 'Enquire, I pray you, of the Lord today', so the answer stood at Swete's 22:5 and 22:4 had no answer.
describe("Brenton's 1 Kings 22:4-5 stand at the Swete verses their words are (mw-u2w5klk.719)", () => {
  const book = parseUsfm(readFileSync('tests/fixtures/lxx/lxx2012-1ki-22.usfm', 'utf8'));
  const brenton = buildMaps([]);
  const { byGreek } = englishByGreekVerse(book, brenton);
  const text = (ref: string): string => (byGreek.get(ref) ?? []).map((s) => s.text).join(' ');

  it("gives Swete 22:4 the question and Josaphat's answer, and 22:5 his 'Enquire, I pray you, of the Lord today'", () => {
    expect(text('1ki 22:4')).toBe('And the king of Israel said to Josaphat, Will you go up with us to Remmath Galaad to battle? And Josaphat said, As I am, so are you also; as my people, so is your people; as my horses, so are your horses.');
    expect(text('1ki 22:5')).toBe('And Josaphat king of Juda said to the king of Israel, Enquire, I pray you, of the Lord today.');
  });

  it('leaves 22:3 and 22:6 at their own numbers', () => {
    expect(text('1ki 22:3')).toMatch(/^And the king of Israel said to his servants, Know you.* that Remmath Galaad is ours/);
    expect(text('1ki 22:6')).toMatch(/^And the king of Israel gathered all the prophets together/);
  });
});

// mw-u2w5klk.737 (found by .718): Brenton's Esther 8:13 holds the Greek's Addition E (the king's letter, unnumbered in his bracket) as well as the Hebrew's 13, 723 words where Swete's 8:13 has 23. Swete puts the letter in his 8:12, after the Hebrew's 12
// ('on one day in all the kingdom of Artaxerxes ... Adar', 20 words, then 'Ὧν ἐστιν ἀντίγραφον τῆς ἐπιστολῆς τὰ ὑπογεγραμμένα', 486 words in all) and ends his 8:13 with the sentence 'τὰ δὲ ἀντίγραφα ἐκτιθέσθωσαν ...' (23 words). Brenton's 8:13 reads that sentence, 'And the following is the copy of
// the letter of the orders.', the bracketed letter and the sentence again, so the letter stood at 8:13 and 8:12 had a fifth of its Greek's English (the length correlation of the English against Swete's verses was -0.08 at shift 0, the verses' counts below are Swete's own).
describe("Brenton's Esther 8:13 stands at the Swete verses its words are: the letter at 8:12 (mw-u2w5klk.737)", () => {
  const book = parseUsfm(readFileSync('tests/fixtures/lxx/lxx2012-est-8.usfm', 'utf8'));
  const brenton = buildMaps([]);
  const { byGreek } = englishByGreekVerse(book, brenton);
  const text = (ref: string): string => (byGreek.get(ref) ?? []).map((s) => s.text).join(' ');
  const words = (ref: string): number => text(ref).split(/\s+/).filter(Boolean).length;
  /** the words Swete's file puts under each verse of 8:1-17 (8:12 holds the letter) */
  const SWETE_WORDS_OF: readonly number[] = [27, 21, 23, 15, 28, 19, 29, 30, 48, 16, 25, 486, 23, 19, 22, 7, 34];
  const COPIES = 'And let the copies be posted in conspicuous places throughout the kingdom';

  it("gives no verse of Swete's Esther 8 more than twice the words of its Greek, and none of the 17 without English", () => {
    SWETE_WORDS_OF.forEach((greek, i) => {
      const english = words(`est 8:${i + 1}`);
      expect(english, `Swete 8:${i + 1} has an English`).toBeGreaterThan(0);
      expect(english, `Swete 8:${i + 1}: ${english} English words against ${greek} Greek`).toBeLessThanOrEqual(2 * greek);
    });
  });

  it("stands Brenton's 8:12 and the letter of 8:13 (its bracketed Addition E and the line that brings it in) at Swete's 8:12, and the copies sentence at 8:13", () => {
    expect(text('est 8:12')).toMatch(/^on one day in all the kingdom of Artaxerxes, on the thirteenth day of the twelfth month, which is Adar\. And let the copies be posted .* to fight against their enemies\. And the following is the copy of the letter of the orders\. \[The great king Artaxerxes sends greetings .* birds for ever\.\]$/);
    expect(text('est 8:13')).toBe(`${COPIES} and let all the Jews be ready against this day, to fight against their enemies.`);
    expect(text('est 8:14')).toMatch(/^So the horsemen went forth with haste/);
    expect(text('est 8:11')).toMatch(/^wherein he charged them to use their own laws in every city/);
  });

  it("leaves Brenton's 8:1-11 and 8:14-17 at their own numbers", () => {
    for (let v = 1; v <= 17; v++) if (v !== 12 && v !== 13) expect(byGreek.has(`est 8:${v}`), `Swete 8:${v}`).toBe(true);
    expect(brenton.lxx2012ToGreek('est 8:13').refs).toEqual(['est 8:13']);
  });
});

// mw-u2w5klk.663: the verse-set sweep of the whole of Brenton's 1 Kings against Swete's (scripts/lxx/versesets.ts, the real files). Before the rows it found, in chapters 2-10: 1ki 2 Swete 36-46 with no English, 1ki 3 Brenton 3:1 at Swete's 3:1 (no word), 1ki 4 Swete 31-33 with no English,
// 1ki 7 Brenton 7:51 where Swete has no verse and Swete 46 with no English, 1ki 10 Swete 30-33 with no English; after them no Swete verse with words lacks English and no Brenton verse stands past a Swete chapter's end. What is left is Brenton's verses at Swete verses
// his file numbers and puts no word under (the English stands at the number, the Greek is in the verse named): each is named with its reason.
describe.skipIf(!lxxRawData().run)("the verse-set sweep of Brenton's 1 Kings finds no Swete verse without English and no Brenton verse past a Swete chapter's end (mw-u2w5klk.663)", () => {
  const real = lxxRawData();
  const NO_WORD: Readonly<Record<string, string>> = {
    '1ki 13': 'Swete numbers 13:27 and puts no word under it; Brenton has a verse at it',
    '1ki 14': 'Swete numbers 14:1-20 and puts no word under them (his Greek has that story at 12:24); Brenton has them as the Hebrew does',
    '1ki 15': 'Swete numbers 15:32 and puts no word under it; Brenton has a verse at it',
    '1ki 20': 'Swete numbers 20:11-12 and puts no word under them; Brenton has verses at them',
  };
  it('lists no verse of Swete without English and no Brenton verse past the end of a chapter, and names each Brenton verse at a Swete verse with no word', () => {
    const swete = sweteVerses(readFileSync(pinnedPath(real.rawDir, SWETE, SWETE_VERSIFICATION), 'utf8'), readFileSync(pinnedPath(real.rawDir, SWETE, SWETE_WORDS), 'utf8'));
    const book = parseUsfm(readFileSync(usfmFileOf(`${real.rawDir}/lxx/eng-lxx2012`, '1ki')!, 'utf8'));
    const gaps = verseSetGaps(book, buildMaps([]), swete);
    expect(gaps.flatMap((g) => g.noEnglish.map((v) => `${g.chapter}:${v}`))).toEqual([]);
    expect(gaps.flatMap((g) => g.noSuchVerse.map((v) => `${g.chapter}:${v}`))).toEqual([]);
    expect(gaps.map((g) => g.chapter)).toEqual(Object.keys(NO_WORD));
    expect(Object.fromEntries(gaps.map((g) => [g.chapter, g.noWord.join(',')]))).toEqual({
      '1ki 13': '27', '1ki 14': Array.from({ length: 20 }, (_, i) => i + 1).join(','), '1ki 15': '32', '1ki 20': '11,12',
    });
  });

  // mw-u2w5klk.720: a Brenton verse that is one USFM range (\v 23-25) with the words of the first verse is put at that verse, not at each number of the range: before it, the sweep found each later number of the range at a Swete verse with no word.
  it("stands the ranges 9:14-25, 11:23-25, 11:38-39, 12:1-2, 12:16-17, 15:5-6 and 22:46-50 at the Swete verse that holds their words, and leaves the numbers after the first of each with no English", () => {
    const book = parseUsfm(readFileSync(usfmFileOf(`${real.rawDir}/lxx/eng-lxx2012`, '1ki')!, 'utf8'));
    const { byGreek } = englishByGreekVerse(book, buildMaps([]));
    const text = (ref: string): string => (byGreek.get(ref) ?? []).map((s) => s.text).join(' ');
    expect(text('1ki 11:22')).toMatch(/^And Pharao said to Ader.* By all means let me go\. So Ader returned to his country;.* he reigned in the land of Edom\.$/);
    for (const ref of ['1ki 11:23', '1ki 11:24', '1ki 11:25']) expect(text(ref), ref).toBe('');
    expect(text('1ki 11:38')).toMatch(/^And it shall come to pass, if you will keep all the commandments.*as I built to David\.$/);
    for (const [first, rest] of [['1ki 9:14', ['1ki 9:15', '1ki 9:25']], ['1ki 12:1', ['1ki 12:2']], ['1ki 12:16', ['1ki 12:17']], ['1ki 15:5', ['1ki 15:6']], ['1ki 22:46', ['1ki 22:47', '1ki 22:50']], ['1ki 11:38', ['1ki 11:39']]] as const) {
      expect(text(first), first).not.toBe('');
      for (const ref of rest) expect(text(ref), ref).toBe('');
    }
  });
});

// mw-u2w5klk.704 (folds .687, .702 and .703): Swete's Proverbs 16 and the verses of Brenton's English (the Hebrew's numbers in the Greek's order) that hold more than one of his. Read against Swete's verses (the fixture is the real chapters 15, 16 and 20 of the USFM,
// tests/fixtures/lxx/lxx2012-pro-15-16-20.usfm):
// - .703: Brenton's 15:29 holds, after its own two sentences (Swete's 15:29), 'Let the heart of a man think justly, that his steps may be rightly ordered of God.' (Swete's 16:1 καρδία δὲ ἀνδρὸς λογιζέσθω δίκαια) and 'The eye that sees rightly rejoices the heart;
//   and a good report fattens the bones.' (his 16:2 θεωρῶν ὀφθαλμὸς καλὰ εὐφραίνει καρδίαν), so Swete's 16:1 and 16:2 had no English of their own and were drawn alone;
// - .702: Swete's 16:5 ('All the works of the humble are manifest with God') is Brenton's 16:2 and Swete's 16:6-9 are the four sentences of Brenton's 16:5 (the Hebrew's numbers for 'Every one that is proud in heart'); Swete's 16:5-9 stood at the Lampas 16:5-9 by number, where
//   the Lampas 16:2 and 16:5 are the verses that hold their words, and Swete's 16:7-9 had no English of their own;
// - .687: Swete's Proverbs 20 and 21 were read against Brenton's: every verse of 21 stands at the Lampas verse of its own number and has its English, and Swete's 20:13 and 20:14 divide Brenton's 20:10 ('... unclean before the Lord; and so is he that makes them').
describe("Swete's Greek Proverbs 16:1-9 and 20:13-14 stand where Brenton has their words (mw-u2w5klk.704)", () => {
  const table = buildMaps(parseTvtms(readFileSync('tests/fixtures/lxx/tvtms-swete-numbering.txt', 'utf8')));
  const at = (chapter: number, verse: number): string[] => lampasRefs('pro', chapter, verse, table, COUNTS_PRO).map((r) => `${r.book} ${r.chapter}:${r.verse}`);
  const book = parseUsfm(readFileSync('tests/fixtures/lxx/lxx2012-pro-15-16-20.usfm', 'utf8'));
  const { byGreek } = englishByGreekVerse(book, buildMaps([]));
  const text = (ref: string): string => (byGreek.get(ref) ?? []).map((s) => s.text).join(' ');

  it("mw-u2w5klk.702: stands Swete's 16:5 at the Lampas 16:2 and his 16:6-9 at the Lampas 16:5, where Brenton has their words, and his 16:10-33 at their own numbers", () => {
    expect(at(16, 5)).toEqual(['pro 16:2']);
    for (let v = 6; v <= 9; v++) expect(at(16, v), `Swete Pro 16:${v}`).toEqual(['pro 16:5']);
    for (let v = 10; v <= 33; v++) expect(at(16, v), `Swete Pro 16:${v}`).toEqual([`pro 16:${v}`]);
  });

  it("mw-u2w5klk.702: answers the Greek verses of the Lampas Proverbs 16:1-9 as Brenton's 16:2 and 16:5 hold them, and gives the Lampas 16:1, 16:3-4 and 16:6-9 none", () => {
    expect(table.toGreek('pro 16:2').refs).toEqual(['pro 16:5']);
    expect(table.toGreek('pro 16:5').refs).toEqual(['pro 16:6', 'pro 16:7', 'pro 16:8', 'pro 16:9']);
    for (const v of [1, 3, 4, 6, 7, 8, 9]) expect(table.toGreek(`pro 16:${v}`).refs, `Lampas pro 16:${v}`).toEqual([]);
    expect(table.toGreek('pro 16:10').refs).toEqual(['pro 16:10']);
  });

  it("gives every Swete verse of Proverbs 16 a Lampas verse and the Lampas verses with no Greek verse are 16:1, 16:3, 16:4 and 16:6-9", () => {
    const holders = new Set<string>();
    for (let v = 1; v <= 33; v++) for (const ref of at(16, v)) holders.add(ref);
    for (let v = 1; v <= 33; v++) expect(at(16, v), `Swete Pro 16:${v}`).not.toEqual([]);
    expect(Array.from({ length: 33 }, (_, i) => `pro 16:${i + 1}`).filter((r) => !holders.has(r))).toEqual(['pro 16:1', 'pro 16:3', 'pro 16:4', 'pro 16:6', 'pro 16:7', 'pro 16:8', 'pro 16:9']);
  });

  it("mw-u2w5klk.703: gives Swete's 16:1 and 16:2 their sentences of Brenton's 15:29, after his own two for 15:29", () => {
    expect(text('pro 15:29')).toBe('God is far from the ungodly; but he hearkens to the prayers of the righteous. Better are small receipts with righteousness, than abundant fruits with unrighteousness.');
    expect(text('pro 16:1')).toBe('Let the heart of a man think justly, that his steps may be rightly ordered of God.');
    expect(text('pro 16:2')).toBe('The eye that sees rightly rejoices the heart; and a good report fattens the bones.');
  });

  it("mw-u2w5klk.702: gives Swete's 16:5 Brenton's 16:2 and his 16:6-9 the four sentences of Brenton's 16:5, one each", () => {
    expect(text('pro 16:5')).toBe('All the works of the humble man are manifest with God; but the ungodly shall perish in an evil day.');
    expect(text('pro 16:6')).toBe('Every one that is proud in heart is unclean before God, and he that unjustly strikes hands with hand shall not be held guiltless.');
    expect(text('pro 16:7')).toBe('The beginning of a good way is to do justly; and it is more acceptable with God than to offer sacrifices.');
    expect(text('pro 16:8')).toBe('He that seeks the Lord shall find knowledge with righteousness: and they that rightly seek him shall find peace.');
    expect(text('pro 16:9')).toBe('All of the works of the Lord are done with righteousness; and the ungodly man is kept for the evil day.');
    expect(text('pro 16:10')).toBe('There is an oracle upon the lips of a king; and his mouth shall not err in judgment.');
  });

  it("mw-u2w5klk.687: gives Swete's 20:13 the two clauses of Brenton's 20:10 that are Swete's 20:13, and his 20:14 'and so is he that makes them' before Brenton's 20:11", () => {
    expect(text('pro 20:13')).toBe('A large and small weight, and various measures, are even both of them unclean before the Lord;');
    expect(text('pro 20:14')).toBe('and so is he that makes them. A youth when in company with a godly man, will be restrained in his devices, and then his way will be straight.');
    expect(text('pro 20:15')).toBe("The ear hears, and the eye sees: even both of them are the Lord's work.");
  });

  it("mw-u2w5klk.687: stands every Swete verse of Proverbs 21 at the Lampas verse of its number, and none at another", () => {
    for (let v = 1; v <= 31; v++) expect(at(21, v), `Swete Pro 21:${v}`).toEqual([`pro 21:${v}`]);
    for (let v = 1; v <= 31; v++) expect(table.toGreek(`pro 21:${v}`).refs, `Lampas pro 21:${v}`).toEqual([`pro 21:${v}`]);
  });
});

// mw-u2w5klk.704: the verse-set sweep of the whole of Brenton's Proverbs against Swete's (scripts/lxx/versesets.ts, the real files). Swete's Greek verses that no Brenton verse stands at (the ship's 'Greek verses with no English') are the six he numbers and puts no word under
// (4:7, 13:6, 21:5, 22:6, 23:23, 24:23: the Hebrew's verse is not in his Greek; Brenton has no verse at them either); no Swete verse with words is without English, and no Brenton verse stands past a Swete chapter's end.
describe.skipIf(!lxxRawData().run)("the verse-set sweep of Brenton's Proverbs finds no Swete verse with words and without English (mw-u2w5klk.704)", () => {
  const real = lxxRawData();
  it('lists no Swete verse with words that no Brenton verse stands at, and no Brenton verse at a Swete verse with no word or past a chapter end', () => {
    const swete = sweteVerses(readFileSync(pinnedPath(real.rawDir, SWETE, SWETE_VERSIFICATION), 'utf8'), readFileSync(pinnedPath(real.rawDir, SWETE, SWETE_WORDS), 'utf8'));
    const book = parseUsfm(readFileSync(usfmFileOf(`${real.rawDir}/lxx/eng-lxx2012`, 'pro')!, 'utf8'));
    const gaps = verseSetGaps(book, buildMaps([]), swete);
    expect(gaps.flatMap((g) => g.noEnglish.map((v) => `${g.chapter}:${v}`))).toEqual([]);
    expect(gaps.flatMap((g) => g.noSuchVerse.map((v) => `${g.chapter}:${v}`))).toEqual([]);
    // Swete numbers 1:16, 8:33 and 11:4 (verses of the Hebrew his Greek lacks) and puts no word under them; Brenton has a verse at each, which the ship names unplaced
    expect(gaps.flatMap((g) => g.noWord.map((v) => `${g.chapter}:${v}`))).toEqual(['pro 1:16', 'pro 8:33', 'pro 11:4']);
  });
});

// mw-u2w5klk.738 (found by .718): Brenton's Tobit 5:8-6:17 against Swete's 5:8-6:18 (the fixture is the real chapters 5 to 7 of the USFM, tests/fixtures/lxx/lxx2012-tob-5-7.usfm). Swete's Tobit (the text of his 'Tob', a shorter Greek than Brenton's long English
// in places) has a verse for each sentence where Brenton's 5:8 holds two: Brenton's 5:8 is Swete's 5:8 ('Go and wait not') and 5:9 ('So he went in and said to his father'), so his 5:9-21 are Swete's 5:10-22 and his 5:22 ('Then she made an end of weeping') is
// Swete's 6:1 (καὶ ἐπαύσατο κλαίουσα); his 6:1-9 are Swete's 6:2-10, his 6:10 is Swete's 6:11 and, as its last sentence, the start of his 6:12 (λαλήσω περὶ αὐτῆς), his 6:11 the middle of Swete's 6:12 and the first words of his 6:12 ('And the maid is fair and wise:')
// the end of it, so the rest of his 6:12 is Swete's 6:13, and his 6:13-17 are Swete's 6:14-18. Each stood at the Swete verse of its own number, one verse early from 5:8 (the length correlation of the English against Swete's verses read -0.10 at shift 0 and 0.90 at -1 in
// chapter 5, 0.00 and 0.94 in chapter 6).
describe("Brenton's Tobit 5:8-6:17 stand at the Swete verses their words are (mw-u2w5klk.738)", () => {
  const book = parseUsfm(readFileSync('tests/fixtures/lxx/lxx2012-tob-5-7.usfm', 'utf8'));
  const brenton = buildMaps([]);
  const { byGreek } = englishByGreekVerse(book, brenton);
  const text = (ref: string): string => (byGreek.get(ref) ?? []).map((s) => s.text).join(' ');
  const at = (ref: string): string[] => brenton.lxx2012ToGreek(ref).refs.map((r) => r.slice(4));

  it("stands Brenton's 5:1-7 at their own numbers, 5:8 at Swete's 5:8-9, 5:9-21 at 5:10-22 and 5:22 at 6:1", () => {
    for (let v = 1; v <= 7; v++) expect(at(`tob 5:${v}`), `Brenton 5:${v}`).toEqual([`5:${v}`]);
    expect(at('tob 5:8')).toEqual(['5:8', '5:9']);
    for (let v = 9; v <= 21; v++) expect(at(`tob 5:${v}`), `Brenton 5:${v}`).toEqual([`5:${v + 1}`]);
    expect(at('tob 5:22')).toEqual(['6:1']);
  });

  it("stands Brenton's 6:1-9 at Swete's 6:2-10, 6:10 at 6:11-12, 6:11 at 6:12, 6:12 at 6:13 (its first words 'And the maid is fair and wise:' stand at 6:12) and 6:13-17 at 6:14-18", () => {
    for (let v = 1; v <= 9; v++) expect(at(`tob 6:${v}`), `Brenton 6:${v}`).toEqual([`6:${v + 1}`]);
    expect(at('tob 6:10')).toEqual(['6:11', '6:12']);
    expect(at('tob 6:11')).toEqual(['6:12']);
    expect(at('tob 6:12')).toEqual(['6:13']);
    for (let v = 13; v <= 17; v++) expect(at(`tob 6:${v}`), `Brenton 6:${v}`).toEqual([`6:${v + 1}`]);
  });

  it("gives Swete's 5:8 and 5:9 the two sentences of Brenton's 5:8, and 5:10-13 the verses of Brenton's 5:9-12", () => {
    expect(text('tob 5:7')).toBe('Then Tobias said to him, Tarry for me, till I tell my father.');
    expect(text('tob 5:8')).toBe('Then he said to him, Go and wait not.');
    expect(text('tob 5:9')).toBe('So he went in and said to his father, Behold, I have found one which will go with me. Then he said, Call him to me, that I may know of what tribe he is, and whether he be a trusty man to go with you.');
    expect(text('tob 5:10')).toBe('So he called him, and he came in, and they saluted one another.');
    expect(text('tob 5:11')).toBe('Then Tobit said to him, Brother, show me of what tribe and family you are.');
    expect(text('tob 5:13')).toBe('Then he said, I am Azarias, the son of Ananias the great, and of your brethren.');
    expect(text('tob 5:14')).toMatch(/^Then Tobit said, You are welcome, brother;.* my brother, you are of a good stock\.$/);
    expect(text('tob 5:22')).toBe('For the good angel will keep him company, and his journey shall be prosperous, and he shall return safe.');
  });

  it("gives Swete's 6:1 'Then she made an end of weeping' and his 6:2 the journey to the river Tigris", () => {
    expect(text('tob 6:1')).toBe('Then she made an end of weeping.');
    expect(text('tob 6:2')).toMatch(/^And as they went on their journey, they came in the evening to the river Tigris/);
    expect(text('tob 6:3')).toMatch(/^And when the young man went down to wash himself, a fish leaped out of the river/);
    expect(text('tob 6:7')).toMatch(/^Then the young man said to the angel, Brother Azarias, to what use is the heart and the liver/);
    expect(text('tob 6:9')).toMatch(/^As for the gall, it is good to anoint a man/);
    expect(text('tob 6:10')).toBe('And when they were come near to Rages,');
  });

  it("divides Swete's 6:11-13 as the Greek does: Raguel and his daughter, 'I will speak for her', the right of her inheritance and 'the maid is fair and wise', then 'now therefore hear me'", () => {
    expect(text('tob 6:11')).toBe('The angel said to the young man, Brother, to day we shall lodge with Raguel, who is your cousin; he also has one only daughter, named Sara;');
    expect(text('tob 6:12')).toBe('I will speak for her, that she may be given you for a wife. For to you does the right of her appertain, seeing you only are of her kindred. And the maid is fair and wise:');
    expect(text('tob 6:13')).toMatch(/^now therefore hear me, and I will speak to her father;.* than to any other\.$/);
    expect(text('tob 6:14')).toBe('Then the young man answered the angel, I have heard, brother Azarias that this maid has been given to seven men, who all died in the marriage chamber.');
    expect(text('tob 6:15')).toMatch(/^And now I am the only son of my father/);
    expect(text('tob 6:16')).toMatch(/^Then the angel said to him, Do you not remember the precepts/);
    expect(text('tob 6:17')).toMatch(/^And when you shall come into the marriage chamber/);
    expect(text('tob 6:18')).toMatch(/^And the devil shall smell it, and flee away.* his heart was effectually joined to her\.$/);
  });

  // the sweep's tob 7 (the correlation read 0.29 at shift 0, 0.42 at +1): Brenton's 7:8 holds Swete's 7:8 and 7:9 (the ram and 'Then said Tobias to Raphael'), his 7:9-10 are Swete's 7:10, his 7:11-12 Swete's 7:11 and his 7:13-18 are Swete's 7:12-17 (Brenton has 18 verses, Swete 17)
  it("stands Brenton's Tobit 7:1-7 at their own numbers, 7:8 at Swete's 7:8-9, 7:9-10 at 7:10, 7:11-12 at 7:11 and 7:13-18 at 7:12-17", () => {
    for (let v = 1; v <= 7; v++) expect(at(`tob 7:${v}`), `Brenton 7:${v}`).toEqual([`7:${v}`]);
    expect(at('tob 7:8')).toEqual(['7:8', '7:9']);
    expect(at('tob 7:9')).toEqual(['7:10']);
    expect(at('tob 7:10')).toEqual(['7:10']);
    expect(at('tob 7:11')).toEqual(['7:11']);
    expect(at('tob 7:12')).toEqual(['7:11']);
    for (let v = 13; v <= 18; v++) expect(at(`tob 7:${v}`), `Brenton 7:${v}`).toEqual([`7:${v - 1}`]);
  });

  it("gives Swete's 7:8 and 7:9 the sentences of Brenton's 7:8, 7:10 his 7:9-10, 7:11 his 7:11-12 and 7:17 his 7:18", () => {
    expect(text('tob 7:8')).toBe('And likewise Edna his wife and Sara his daughter wept. Moreover they entertained them cheerfully;');
    expect(text('tob 7:9')).toMatch(/^and after that they had killed a ram of the flock, they set store of meat on the table\. Then said Tobias to Raphael.* let this business be dispatched\.$/);
    expect(text('tob 7:10')).toBe('So he communicated the matter with Raguel: and Raguel said to Tobias, Eat and drink, and make merry: For it is meet that you should marry my daughter: nevertheless I will declare to you the truth.');
    expect(text('tob 7:11')).toMatch(/^I have given my daughter in marriage to seven men.* But Tobias said, I will eat nothing here.* Raguel said, Then take her from henceforth.* success in all things\.$/);
    expect(text('tob 7:12')).toMatch(/^Then he called his daughter Sara/);
    expect(text('tob 7:15')).toMatch(/^After Raguel called his wife Edna/);
    expect(text('tob 7:17')).toMatch(/^Be of good comfort, my daughter; the Lord of heaven and earth/);
  });
});

// mw-u2w5klk.738 (found by .718): Brenton's 1 Esdras 6:8-34 against Swete's 6:8-33 (the fixture is the real chapter 6 of the USFM, tests/fixtures/lxx/lxx2012-1es-1-6.usfm). Brenton's 6:8 and 6:9 divide the one sentence that is Swete's 6:8 ('... the ancients of the Jews that were of the
// captivity' and 'Building an house to the Lord, great and new', οἰκοδομοῦντας οἶκον τῷ κυρίῳ μέγαν καινόν), so his 6:10-34 are Swete's 6:9-33, one verse early (the length correlation of the English against Swete's verses read 0.36 at shift 0 and 0.73 at +1).
describe("Brenton's 1 Esdras 6:8-34 stand at the Swete verses their words are (mw-u2w5klk.738)", () => {
  const book = parseUsfm(readFileSync('tests/fixtures/lxx/lxx2012-1es-1-6.usfm', 'utf8'));
  const brenton = buildMaps([]);
  const { byGreek } = englishByGreekVerse(book, brenton);
  const text = (ref: string): string => (byGreek.get(ref) ?? []).map((s) => s.text).join(' ');
  const at = (ref: string): string[] => brenton.lxx2012ToGreek(ref).refs.map((r) => r.slice(4));

  it("stands Brenton's 6:1-7 at their own numbers, 6:8-9 at Swete's 6:8 and 6:10-34 at 6:9-33", () => {
    for (let v = 1; v <= 7; v++) expect(at(`1es 6:${v}`), `Brenton 6:${v}`).toEqual([`6:${v}`]);
    expect(at('1es 6:8')).toEqual(['6:8']);
    expect(at('1es 6:9')).toEqual(['6:8']);
    for (let v = 10; v <= 34; v++) expect(at(`1es 6:${v}`), `Brenton 6:${v}`).toEqual([`6:${v - 1}`]);
  });

  it("gives Swete's 6:8 both of Brenton's 6:8 and 6:9, and 6:9-33 the verses of Brenton's 6:10-34", () => {
    expect(text('1es 6:7')).toMatch(/^The copy of the letters which Sisinnes/);
    expect(text('1es 6:8')).toMatch(/^Let all things be known to our lord the king.* that were of the captivity Building an house to the Lord, great and new, of hewn and costly stones, and the timber already laid upon the walls\.$/);
    expect(text('1es 6:9')).toMatch(/^And those works are done with great speed/);
    expect(text('1es 6:10')).toMatch(/^Then asked we these elders, saying, By whose commandment build you.* this house/);
    expect(text('1es 6:14')).toMatch(/^But when our fathers provoked God to wrath/);
    expect(text('1es 6:18')).toMatch(/^With commandment that he should carry away the same vessels/);
    expect(text('1es 6:22')).toMatch(/^Then commanded king Darius to seek among the records at Babylon/);
    expect(text('1es 6:26')).toMatch(/^And also he commanded that Sisinnes the governor of Syria and Phenice/);
    expect(text('1es 6:31')).toMatch(/^And he commanded that whoever should transgress/);
    expect(text('1es 6:32')).toMatch(/^The Lord therefore, whose name is there called upon, utterly destroy every king and nation/);
    expect(text('1es 6:33')).toMatch(/^I Darius the king have ordained that according to these things it be done with diligence\.$/);
  });
});

// mw-u2w5klk.738 (found by .718): Brenton's 1 Esdras 1 against Swete's 1 (the fixture is the real chapters 1 and 6 of the USFM, tests/fixtures/lxx/lxx2012-1es-1-6.usfm). Brenton has 58 verses and Swete 55: Brenton's 1:5 begins with the end of Swete's 1:4 ('According as David the king of Israel
// prescribed, and according to the magnificence of Solomon his son:' is καὶ κατὰ τὴν μεγαλειότητα Σαλωμὼν τοῦ υἱοῦ αὐτοῦ), his 1:10-11 are Swete's 1:10, his 1:12 is Swete's 1:11 with the first words of his 1:13 ('And set them before all the people:', ἀπήνεγκαν πᾶσι τοῖς ἐκ τοῦ λαοῦ),
// so his 1:13-16 are Swete's 1:12-15, his 1:17-18 are Swete's 1:16, his 1:19-50 are Swete's 1:17-48, his 1:51-52 are Swete's 1:49 and his 1:53-58 Swete's 1:50-55 (the length correlation read 0.04 at shift 0 and 0.66 at +2).
describe("Brenton's 1 Esdras 1 stands at the Swete verses its words are (mw-u2w5klk.738)", () => {
  const book = parseUsfm(readFileSync('tests/fixtures/lxx/lxx2012-1es-1-6.usfm', 'utf8'));
  const brenton = buildMaps([]);
  const { byGreek } = englishByGreekVerse(book, brenton);
  const text = (ref: string): string => (byGreek.get(ref) ?? []).map((s) => s.text).join(' ');
  const at = (ref: string): string[] => brenton.lxx2012ToGreek(ref).refs.map((r) => r.slice(4));

  it("stands Brenton's 1:1-9 at their own numbers and the later verses at the Swete verses they are", () => {
    for (let v = 1; v <= 9; v++) expect(at(`1es 1:${v}`), `Brenton 1:${v}`).toEqual([`1:${v}`]);
    expect(at('1es 1:10')).toEqual(['1:10']);
    expect(at('1es 1:11')).toEqual(['1:10']);
    for (let v = 12; v <= 14; v++) expect(at(`1es 1:${v}`), `Brenton 1:${v}`).toEqual([`1:${v - 1}`]);
    expect(at('1es 1:15')).toEqual(['1:14']);
    expect(at('1es 1:16')).toEqual(['1:15']);
    expect(at('1es 1:17')).toEqual(['1:16']);
    expect(at('1es 1:18')).toEqual(['1:16']);
    for (let v = 19; v <= 50; v++) expect(at(`1es 1:${v}`), `Brenton 1:${v}`).toEqual([`1:${v - 2}`]);
    expect(at('1es 1:51')).toEqual(['1:49']);
    expect(at('1es 1:52')).toEqual(['1:49']);
    for (let v = 53; v <= 58; v++) expect(at(`1es 1:${v}`), `Brenton 1:${v}`).toEqual([`1:${v - 3}`]);
  });

  it("gives Swete's 1:4 and 1:5 the words of Brenton's 1:4-5 that are theirs, and 1:11 and 1:12 the words of Brenton's 1:12-13", () => {
    expect(text('1es 1:4')).toMatch(/^And said, You.* shall no more bear the ark upon your shoulders.* prepare you after your families and kindred, According as David the king of Israel prescribed, and according to the magnificence of Solomon his son:$/);
    expect(text('1es 1:5')).toMatch(/^and standing in the temple according to the several dignity of the families of you the Levites.* the children of Israel,$/);
    expect(text('1es 1:10')).toMatch(/^And when these things were done, the priests and Levites.* kindred, And according to the several dignities of the fathers.* thus did they in the morning\.$/);
    expect(text('1es 1:11')).toMatch(/^And they roasted the passover with fire.* a good savor, And set them before all the people:$/);
    expect(text('1es 1:12')).toBe('and afterward they prepared for themselves, and for the priests their brethren, the sons of Aaron.');
    expect(text('1es 1:13')).toMatch(/^For the priests offered the fat until night/);
  });

  it("gives Swete's 1:16 Brenton's 1:17-18, 1:17 his 1:19 and 1:48 his 1:50, and 1:49 his 1:51-52 and 1:50-55 his 1:53-58", () => {
    expect(text('1es 1:15')).toMatch(/^Moreover the porters were at every gate/);
    expect(text('1es 1:16')).toMatch(/^Thus were the things that belonged to the sacrifices of the Lord accomplished in that day.* And offer sacrifices upon the altar of the Lord.* king Josias\.$/);
    expect(text('1es 1:17')).toMatch(/^So the children of Israel which were present held the passover at that time/);
    expect(text('1es 1:19')).toMatch(/^Yes, all the kings of Israel held not such a passover as Josias/);
    expect(text('1es 1:31')).toMatch(/^These things are written in the book of the stories of the kings of Judah/);
    expect(text('1es 1:33')).toMatch(/^And he reigned in Judea and in Jerusalem three months/);
    expect(text('1es 1:48')).toMatch(/^Nevertheless the God of their fathers sent by his messenger/);
    expect(text('1es 1:49')).toMatch(/^But they had his messengers in derision.* So far forth, that he, being angry with his people.* commanded the kings of the Chaldees to come up against them;$/);
    expect(text('1es 1:50')).toMatch(/^Who killed their young men with the sword/);
    expect(text('1es 1:52')).toMatch(/^As for the house of the Lord, they burnt it/);
  });
});

// mw-u2w5klk.349.253 (found by .183): six Brenton verses of Jeremiah carry the English of a neighbouring Swete verse (the fixture is the real chapters 2, 4, 5, 6, 7 and the first verses of 17 of the USFM, tests/fixtures/lxx/lxx2012-jer-2-4-7-17.usfm).
// Brenton's 2:1 ('And he said, Thus says the Lord,') and 7:27 ('Therefore you shall speak this word to them;') are the first Greek words of Swete's 2:2 (Καὶ εἶπεν Τάδε λέγει Κύριος) and 7:28 (Καὶ ἐρεῖς αὐτοῖς τὸν λόγον τοῦτον), and Swete's 2:1 and 7:27 have no word;
// his 4:1 ends 'and swear,' (Swete's 4:2 begins καὶ ὀμόσῃ), his 4:19 ends 'and of distress: it calls on destruction;' (Swete's 4:20 begins καὶ ταλαιπωρίαν συντριμμὸν ἐπικαλεῖται), his 5:17 begins 'and they shall devour your harvest,' (the end of Swete's 5:16, καὶ κατέδονται τὸν θερισμὸν ὑμῶν)
// and his 6:8 holds 'with pain and the scourge,' (the end of Swete's 6:7, πόνῳ καὶ μάστιγι).
describe("Brenton's Jeremiah 2:1, 4:1, 4:19, 5:17, 6:8 and 7:27 stand at the Swete verses their words are (mw-u2w5klk.349.253)", () => {
  const book = parseUsfm(readFileSync('tests/fixtures/lxx/lxx2012-jer-2-4-7-17.usfm', 'utf8'));
  const brenton = buildMaps([]);
  const { byGreek } = englishByGreekVerse(book, brenton);
  const text = (ref: string): string => (byGreek.get(ref) ?? []).map((s) => s.text).join(' ');

  it("stands Brenton's 2:1 and 7:27 at the start of Swete's 2:2 and 7:28, and leaves Swete's 2:1 and 7:27 with no English", () => {
    expect(text('jer 2:2')).toMatch(/^And he said, Thus says the Lord, I remember the kindness of your youth/);
    expect(text('jer 7:28')).toMatch(/^Therefore you shall speak this word to them; /);
    expect(text('jer 2:1')).toBe('');
    expect(text('jer 7:27')).toBe('');
  });

  it("stands Brenton's 17:1 ('Cursed is the man who trusts in man') at Swete's 17:5 (the sweep of Jeremiah 11 to 52), his 17:6 at 17:6", () => {
    expect(text('jer 17:5')).toMatch(/^Cursed is the man who trusts in man, and will lean his arm of flesh upon him/);
    expect(text('jer 17:1')).toBe('');
    expect(text('jer 17:6')).toMatch(/^And he shall be as the wild tamarisk/);
  });

  it("stands 'and swear,' of Brenton's 4:1 and 'and of distress: it calls on destruction;' of his 4:19 at the start of Swete's 4:2 and 4:20", () => {
    expect(text('jer 4:1')).toBe('If Israel will return to me, says the Lord, he shall return: and if he will remove his abominations out of his mouth, and fear before me,');
    expect(text('jer 4:2')).toMatch(/^and swear, /);
    expect(text('jer 4:19')).toMatch(/the cry of war,$/);
    expect(text('jer 4:20')).toMatch(/^and of distress: it calls on destruction; /);
  });

  it("stands the first words of Brenton's 5:17 at the end of Swete's 5:16 and 'with pain and the scourge,' of his 6:8 at the end of Swete's 6:7", () => {
    expect(text('jer 5:16')).toBe('They are all mighty men: and they shall devour your harvest,');
    expect(text('jer 5:17')).toMatch(/^and your bread; /);
    expect(text('jer 6:7')).toMatch(/continually before her\. with pain and the scourge,$/);
    expect(text('jer 6:8')).toBe('You shall be chastened, O Jerusalem, lest my soul depart from you; lest I make you a desert land, which shall not be inhabited.');
  });
});
