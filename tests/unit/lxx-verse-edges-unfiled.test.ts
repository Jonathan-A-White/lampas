// tests/unit/lxx-verse-edges-unfiled.test.ts — Brenton's verse edges that hold the neighbouring Swete verse's words, in the chapters with no pairing pass yet or filed (bug mw-u2w5klk.349.474; the Governor's report of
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
  ['1ki', '13:8', '13:9', "for thus the Lord charged me by his word, saying,", 'start'],
  ['1ki', '13:29', '13:30', "to bury him in his own tomb,", 'start'],
  ['1ki', '16:12', '16:11', "that he struck all the house of Baasa,", 'end'],
  ['1ki', '22:27', '22:26', "and tell Joas the king's son", 'end'],
  ['2ch', '30:19', '30:18', "The good Lord be merciful", 'end'],
  ['2sa', '23:31', '23:30', "Gadabiel son of the Arabothaeite.", 'end'],
  ['2sa', '23:29', '23:31', "Asmoth the Bardiamite;", 'start'],
  ['2sa', '23:29', '23:32', "Emasu the Salabonite:", 'start'],
  ['2sa', '23:36', '23:37', "Elie the Ammanite.", 'start'],
  ['deu', '18:11', '18:10', "a sorcerer", 'end'],
  ['deu', '20:15', '20:16', "which the Lord your God gives you to inherit their land.", 'start'],
  ['est', '9:10', '9:11', "on the same day:", 'start'],
  ['exo', '31:17', '31:16', "It is a perpetual covenant", 'end'],
  ['eze', '21:14', '21:15', "lest the heart should faint", 'start'],
  ['eze', '21:25', '21:26', "thus says the Lord;", 'start'],
  ['eze', '29:15', '29:14', "and it shall be a base kingdom", 'end'],
  ['eze', '39:11', '39:12', "and there they shall bury Gog and all his multitude: and the place shall then be called the burial-place of Gog.", 'start'],
  ['eze', '39:12', '39:13', "And the house of Israel shall bury them, that the land may be cleansed in the space of seven months.", 'start'],
  ['ezr', '8:35', '8:34', "At that time", 'end'],
  ['hos', '10:4', '10:3', "and what should a king do for us,", 'end'],
  ['isa', '27:5', '27:4', "I am burnt up;", 'end'],
  ['isa', '34:11', '34:10', "and for a long time", 'end'],
  ['isa', '37:2', '37:3', "And they said to him, Thus says Ezekias,", 'start'],
  ['isa', '46:1', '46:2', "exhausted, hungry, and at the same time helpless man;", 'start'],
  ['isa', '48:2', '48:3', "The former things I have already declared;", 'start'],
  ['jer', '27:41', '27:42', "holding bow and dagger:", 'start'],
  ['jer', '33:9', '33:8', "You shall surely die,", 'end'],
  ['jer', '38:14', '38:15', "thus says the Lord.", 'start'],
  ['jer', '39:13', '39:14', "Thus says the Lord Almighty;", 'start'],
  ['jer', '49:16', '49:15', "If you⌃ set your face toward Egypt, and go in there to dwell;", 'end'],
  ['job', '33:8', '33:9', "because you say, I am pure, not having sinned;", 'start'],
  ['job', '36:17', '36:16', "there is a deep gulf and a rushing stream beneath it, and your table came down full of fatness.", 'end'],
  ['job', '38:26', '38:27', "so as to feed the untrodden and uninhabited land,", 'start'],
  ['jos', '21:21', '21:20', "out of the tribe of Ephraim;", 'end'],
  ['lam', '3:52', '3:53', "destroyed my life in a pit", 'start'],
  ['lam', '4:17', '4:18', "TSADE. We looked to a nation that could not save.", 'start'],
  ['lam', '4:18', '4:19', "KOPH. Our time has drawn near, our days are fulfilled, our time is come.", 'start'],
  ['mal', '3:10', '3:9', "The year is completed,", 'end'],
  ['nah', '3:4', '3:3', "because of the abundance of fornication:", 'end'],
  ['neh', '6:13', '6:12', "and Tobias and Sanaballat had hired", 'end'],
  ['neh', '10:15', '10:14', "the sons of Bani,", 'end'],
  ['num', '15:19', '15:20', "the first fruits of your dough.", 'start'],
  ['num', '16:38', '16:37', "of these sinners against their own souls,", 'end'],
  ['pro', '23:30', '23:31', "Be not drunk with wine; but converse with just men, and converse with them openly.", 'start'],
  ['pro', '24:71', '24:72', "Do all things with counsel: drink wine with counsel.", 'start'],
  ['pro', '25:9', '25:8', "Whenever your friend shall reproach you,", 'end'],
  ['pro', '29:43', '29:44', "She puts on strength and honor; and rejoices in the last days.", 'start'],
  ['psa', '89:15', '89:14', "let us rejoice in all our days,", 'end'],
  ['psa', '100:4', '100:3', "A perverse heart has not cleaved to me;", 'end'],
  ['psa', '101:8', '101:7', "I have become like an owl in a ruined house.", 'end'],
  ['psa', '107:7', '107:8', "God has spoken in his sanctuary;", 'start'],
  ['psa', '145:8', '145:9', "the Lord preserves the strangers;", 'start'],
  ['sol', '6:12', '7:1', "What will you⌃ see in the Sunamite? She comes as bands of armies.", 'start'],
  // the sweep of the same chapters (one-word and short edges)
  ['jdg', '5:10', '5:11', "declare", 'start'],
  ['eze', '21:22', '21:21', "On his right", 'end'],
  ['num', '16:14', '16:13', "You are a prince,", 'end'],
  // mw-u2w5klk.349.485 (with .486 and .487)
  ['psa', '89:12', '89:11', "and who knows how to number his days because of the fear of your wrath?", 'end'],
  ['sol', '6:11', '6:10', "There I will give you my breasts:", 'end'],
  ['pro', '29:46', '29:45', "And her kindness to them", 'end'],
  // its sweep. 'But she opens her mouth wisely' is 29:45's τὸ στόμα δὲ ἀνοίγει σοφοῖς νομοθέσμως, not 29:43 as mw-u2w5klk.349.474 had it; 29:43's own Greek is the 'heedfully ... tongue' clause
  ['pro', '29:43', '29:45', "But she opens her mouth wisely, and according to law.", 'start'],
  ['pro', '29:42', '29:43', "she opens her mouth heedfully and with propriety, and controls her tongue.", 'start'],
  ['psa', '93:19', '93:18', "your mercy, O Lord, helped me.", 'end'],
  ['psa', '125:3', '125:2', "The Lord has done great things among them.", 'end'],
];

const BOOKS = [...new Set(EDGES.map((e) => e[0]))];
const chapterOf = (ref: string): number => Number(ref.split(':')[0]);
const verseOf = (ref: string): number => Number(ref.split(':')[1]);
const CHAPTERS = [...new Set(EDGES.flatMap((e) => [`${e[0]} ${chapterOf(e[1])}`, `${e[0]} ${chapterOf(e[2])}`]))];
const wordsOf = (text: string): string[] => text.split(/\s+/).filter(Boolean);

describe.skipIf(!real.run)("the verse edges of the chapters with no pairing pass filed (mw-u2w5klk.349.474)", () => {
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

  it('pro 29:45: "kindness" is paired to ἐλεημοσύνη (mw-u2w5klk.349.487)', () => {
    const verse = chapter('pro', 29).verses.find((v) => v.n === 45)!;
    const chunk = verse.e.find((c) => c.t.includes('kindness'));
    expect((chunk?.g ?? []).map((i) => verse.g![i].t.normalize('NFC'))).toContain('ἐλεημοσύνη'.normalize('NFC'));
  });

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
