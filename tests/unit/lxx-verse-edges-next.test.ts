// tests/unit/lxx-verse-edges-next.test.ts — Brenton's verse edges that hold the neighbouring Swete verse's words, in the chapters whose pairing pass comes next (bug mw-u2w5klk.349.465; the Governor's report of
// 2026-11-10: 'I tap removed and get this', so a word with no Greek of its own verse opened the Verse view). Each edge was read against Swete's verses (the Greek is named at its row, tvtms.ts LXX2012_SPLITS):
// the words stand in the Greek verse that has them and are gone from the other. When the pinned sources are not on the disk (tests/support/lxx-real-data.ts) the real-data part is skipped and the gate's log says so.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { parseUsfm, usfmFileOf, type UsfmBook } from '../../scripts/data/lxx2012';
import { englishByGreekVerse, usfmCodeOf } from '../../scripts/data/lxxChapter';
import { TVTMS_RAW, buildMaps, parseTvtms, refOf } from '../../scripts/data/tvtms';
import { lxxRealData } from '../support/lxx-real-data';
import { sharedShip } from '../support/lxx-shared-ship';
import { SHARED_SHIPS_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();

/** [book, the verse the words stood at, the verse whose Greek has them, the words, where they stand there] as `chapter:verse` of Swete's numbering. */
type Edge = [book: string, from: string, to: string, words: string, at: 'start' | 'end'];

const EDGES: readonly Edge[] = [
  ['2ki', '11:6', '11:5', "Let a third part of you go in on the sabbath-day, and keep you⌃ the watch of the king's house in the porch;", 'end'],
  ['2ki', '16:13', '16:14', 'that was before the Lord.', 'start'],
  ['deu', '6:3', '6:4', 'and these are the ordinances, and the judgments, which the Lord commanded the children of Israel in the wilderness, when they had gone forth from the land of Egypt.', 'start'],
  ['eze', '13:6', '13:5', 'In the day of the Lord, have not stood,', 'end'],
  ['isa', '1:14', '1:13', 'your fasting, and rest from work,', 'end'],
  ['isa', '9:15', '9:14', 'the old man, and them that respect persons, this is the head;', 'end'],
  ['isa', '10:23', '10:22', 'He will finish the work, and cut it short in righteousness:', 'end'],
  ['isa', '17:3', '17:4', 'thus says the Lord of hosts.', 'start'],
  ['isa', '21:8', '21:7', 'Listen with great attention,', 'end'],
  ['isa', '21:10', '21:11', 'THE VISION OF IDUMEA.', 'start'],
  ['isa', '22:24', '22:25', 'in that day.', 'start'],
  ['jer', '15:15', '15:16', 'from those who set at nothing your words;', 'start'],
  ['jer', '17:23', '17:22', 'But they listened not, and inclined not their ear,', 'end'],
  ['jer', '18:2', '18:1', 'Jeremias, saying,', 'end'],
  ['job', '17:2', '17:3', 'and strangers have stolen my goods.', 'start'],
  ['job', '18:12', '18:11', 'vex him with distressing hunger:', 'end'],
  ['job', '18:20', '18:19', 'But strangers shall dwell in his possessions:', 'end'],
  ['job', '21:11', '21:12', 'taking up the lute and harp;', 'start'],
  ['num', '9:18', '9:19', 'And whenever the cloud shall be drawn over the tabernacle for many days, then the children of Israel shall keep the charge of God, and they shall not remove.', 'start'],
  ['pro', '11:10', '11:11', 'but by the mouth of ungodly men it is overthrown.', 'start'],
  ['pro', '16:27', '16:26', 'But the perverse bears destruction upon his own mouth:', 'end'],
  // Swete's 73:5 ends ὡς ἐν δρυμῷ ξύλων ἀξίναις ἐξέκοψαν: 'they cut down' and 'with axes as in a wood of trees;' stand there, in that order
  ['psa', '73:6', '73:5', 'they cut down with axes as in a wood of trees;', 'end'],
];

const BOOKS = [...new Set(EDGES.map((e) => e[0]))];
const chapterOf = (ref: string): number => Number(ref.split(':')[0]);
const verseOf = (ref: string): number => Number(ref.split(':')[1]);
const CHAPTERS = [...new Set(EDGES.flatMap((e) => [`${e[0]} ${chapterOf(e[1])}`, `${e[0]} ${chapterOf(e[2])}`]))];
const wordsOf = (text: string): string[] => text.split(/\s+/).filter(Boolean);

describe.skipIf(!real.run)("the next pairing pass's verse edges (mw-u2w5klk.349.465)", () => {
  const shipped = new Map<string, Chapter>();
  const brenton = new Map<string, UsfmBook>();
  const chapter = (book: string, n: number): Chapter => shipped.get(`${book} ${n}`)!;
  const english = (book: string, ref: string): string => (chapter(book, chapterOf(ref)).verses.find((v) => v.n === verseOf(ref))?.e ?? []).map((c) => c.t).join(' ');

  beforeAll(async () => {
    // the whole Old Testament shipped with the model pass, once for the run (tests/support/lxx-shared-ship.ts)
    const ship = await sharedShip('model');
    for (const key of CHAPTERS) {
      const [book, n] = key.split(' ');
      shipped.set(key, JSON.parse(readFileSync(join(ship.dir, book, `${n}.json`), 'utf8')) as Chapter);
    }
    for (const book of BOOKS) brenton.set(book, parseUsfm(readFileSync(usfmFileOf(`${real.rawDir}/lxx/eng-lxx2012`, usfmCodeOf(book))!, 'utf8')));
  }, SHARED_SHIPS_TIMEOUT_MS);

  for (const [book, from, to, words, at] of EDGES) {
    it(`${book} ${from}: "${words}" stands at the ${at} of ${to} and no longer at ${from}`, () => {
      const there = english(book, to);
      expect(at === 'start' ? there.startsWith(words) : there.endsWith(words), there).toBe(true);
      expect(english(book, from)).not.toContain(words);
    });
  }

  it('drops no English word: each book holds the words Brenton has, and each changed chapter ships the words the maps place in it', () => {
    const maps = buildMaps(parseTvtms(readFileSync(join(real.rawDir, TVTMS_RAW), 'utf8')));
    for (const book of BOOKS) {
      const source = brenton.get(book)!;
      const { byGreek: placed, placedAt } = englishByGreekVerse(source, maps);
      // a verse or a title the maps put at no Greek verse (Jer 27:21 and 34:1) is in no chapter, with these rows or without them
      const verses = source.chapters.flatMap((c) => c.verses.filter((v) => placedAt.has(refOf(source.code, v.chapter, v.verse))));
      // a Psalm's title, without the number of the Psalm in the numbering it is not in (lxxChapter.ts titleWords)
      const titles = source.chapters.filter((c) => c.title !== undefined && placedAt.has(refOf(source.code, c.chapter, 'T'))).map((c) => c.title!.replace(/^\(\d+(?: in KJV)?\)\s*/, ''));
      const want = wordsOf([...titles, ...verses.map((v) => v.text)].join(' ')).sort();
      expect(wordsOf([...placed.values()].flat().map((s) => s.text).join(' ')).sort(), book).toEqual(want);
      for (const key of CHAPTERS.filter((k) => k.startsWith(`${book} `))) {
        const n = Number(key.split(' ')[1]);
        const inChapter = [...placed].filter(([ref]) => ref.startsWith(`${usfmCodeOf(book)} ${n}:`)).flatMap(([, segments]) => segments.map((s) => s.text));
        const got = chapter(book, n).verses.flatMap((v) => v.e.map((c) => c.t));
        expect(wordsOf(got.join(' ')).sort(), key).toEqual(wordsOf(inChapter.join(' ')).sort());
      }
    }
  });
});
