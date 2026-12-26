// tests/unit/lxx-align-choose-apart.test.ts — a fix row never joins two Greek words that stand apart under one English phrase (story mw-u2w5klk.349.320, from mw-u2w5klk.349.279).
// The Governor met it on Jos 2:8: tapping 'the spies' opened two sheets, αὐτοὶ and αὐτούς, because a fix row paired the phrase with both. mw-u2w5klk.349.279 found 365 fix rows whose Greek words are not
// consecutive; nearly all are real phrases ('began to come' on two verbs) and stay. This story read the 59 that were a pronoun said twice, a conjunction left apart, or more than five Greek words between.
// Each pinned verse is read from the shared ship of the whole Old Testament with the model pass (tests/support/lxx-shared-ship.ts), and its chunks read: a phrase opens only the Greek it renders.
// Rows read and kept, each a phrase the English really renders as one (the closing comment of the story has the reasons): Gen 19:35 'they made their father drink', 30:35 'all the spotted', 41:54 'began to come,';
// Jdg 2:1 'I will never break my' (never = οὐ ... εἰς τὸν αἰῶνα); Rut 2:23 'joined herself to' (the aligner holds αὐτῆς 22 and Brenton has no English for it); 2Sa 1:4 'have fallen'; Job 10:11 twice;
// Pro 6:22 'with you;' (σε 14 has no English of its own); Amo 7:13 'for it is' and 'and it is' (the two 'it is' cannot be told apart by a row); Ecc 9:2 'impure; both to him that'; Ecc 9:9 'of your vanity,'
// (Brenton gives the doubled Greek once); Eze 2:6 'nor be dismayed at their' (a negative wrapped round 'countenance').
// When the pinned sources are not on the disk (tests/support/lxx-real-data.ts) the real-data part is skipped and the gate's log says so.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Chapter, EnglishChunk, Verse } from '../../src/data/chapter';
import { lxxRealData } from '../support/lxx-real-data';
import { sharedShip } from '../support/lxx-shared-ship';
import { SHARED_SHIPS_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();

/** The pinned verses: book code, chapter, verse, then what each phrase of the verse is to hold (its text as shipped, and the Greek words' positions in the verse). */
interface Pin {
  n: number;
  v: number;
  /** a phrase of the verse, by its exact text, with the positions of the Greek words it renders */
  chunks: Array<[text: string, g: number[]]>;
  /** Greek words that no phrase of the verse holds (a word Brenton does not render: a repeated pronoun) */
  free?: number[];
}

const PINS: Record<string, Pin[]> = {
  Gen: [
    { n: 17, v: 7, chunks: [['my covenant', [3, 4]], ['between', [5, 6, 7, 9, 10]]] },
    { n: 40, v: 1, chunks: [['trespassed against', [6]], ['their lord', [16, 17]]] },
    { n: 42, v: 3, chunks: [['went down', [0]], ['to buy', [7]]] },
    // 'and they and their father' held the καὶ (20) of 'and saw' beside the αὐτοὶ (27) that begins the clause: 'saw' now holds καὶ ἴδον, the phrase the five words that stand side by side
    { n: 42, v: 35, chunks: [['saw', [20, 21]], ['and they and their father', [27, 28, 29, 30, 31]]] },
    { n: 49, v: 24, chunks: [['But', [0]], ['their bow and arrows', [4, 5, 6]]] },
  ],
  Lev: [
    { n: 1, v: 10, chunks: [['And if', [0, 1]], ['his gift', [6, 7]]] },
    { n: 6, v: 27, chunks: [['whoever’s', [8]], ['garment', [16, 17]]] },
    { n: 7, v: 13, chunks: [['You⌃ shall eat', [11, 12]], ['no fat', [4, 5]]] },
    // 'put on him' held the αὐτοὺς of the coat (1, 2) and the αὐτὸν and ἐν of the last Greek clause (31, 32); Brenton ends the verse at 'the ephod;', so the Greek of the clause after it (23, 27, 31, 32,
    // which the aligner holds, so a chunk must keep them) goes to the phrase of the ephod, and 'put on him' renders ἐνέδυσεν αὐτοὺς alone
    { n: 8, v: 7, chunks: [['put on him', [1, 2]], ['put on him the ephod;', [16, 17, 18, 19, 20, 23, 27, 31, 32]]] },
  ],
  Jos: [
    { n: 6, v: 21, chunks: [['young man', [15, 16]], ['and old,', [17, 18, 19]]] },
    { n: 6, v: 26, chunks: [['foundation of it', [23]], ['in his firstborn,', [18, 20, 21]]] },
    { n: 13, v: 8, chunks: [['Moses the', [24]], ['beyond', [14, 15, 16]]] },
  ],
  '1Sa': [{ n: 5, v: 9, chunks: [['comes upon', [6, 7]], ['small and great,', [22, 23, 24]]] }],
  '2Sa': [
    { n: 6, v: 6, chunks: [['took hold of it;', [19, 20]], ['to keep it steady,', [16, 17, 26, 27, 28]]] },
    { n: 7, v: 12, chunks: [['days shall have been fulfilled,', [3, 4, 5]], ['even your own issue,', [20, 21, 22, 23, 24, 25]]] },
    { n: 7, v: 29, chunks: [['the house of your servant', [29, 30, 31, 32, 33]], ['with your blessing so as', [25, 26, 27]]] },
  ],
  Job: [
    { n: 5, v: 2, chunks: [['For', [0, 1]], ['and', [6]]] },
    { n: 7, v: 15, chunks: [['my bones from death.', [7, 9, 10, 11, 12]]] },
    { n: 8, v: 16, chunks: [['shall come forth out of', [12]], ['his dung-heap.', [6, 7]]] },
    { n: 10, v: 12, chunks: [['And', [1]], ['you did bestow upon me', [4, 5, 6]]] },
  ],
  Psa: [
    { n: 30, v: 23, chunks: [['cast', [7, 8]], ['therefore', [14, 15]]] },
    { n: 33, v: 18, chunks: [['them', [15]], ['out of all their', [9, 10, 11, 13]]] },
  ],
  Pro: [
    { n: 5, v: 21, chunks: [['he looks', [15]], ['on', [9]]] },
    { n: 6, v: 22, chunks: [['when', [9]], ['you wake.', [16]]] },
    { n: 8, v: 3, chunks: [['and', [6]], ['sings', [8]]] },
  ],
  Ecc: [
    { n: 6, v: 2, chunks: [['shall give', [2, 3]], ['for his soul', [16, 17]]] },
    { n: 6, v: 3, chunks: [['one hundred children,', [3]], ['however abundant', [9, 10, 11]]] },
    { n: 6, v: 4, chunks: [['For', [0]], ['he came', [3]]] },
    { n: 7, v: 22, chunks: [['Also', [0, 1]], ['take no heed', [8, 9, 10]]] },
    { n: 8, v: 16, chunks: [['for', [19]], ['there is that', [29, 30]]] },
    { n: 9, v: 1, chunks: [['that knows', [21]], ['either love', [15]]] },
    { n: 9, v: 10, chunks: [['for', [14]], ['there is', [16]]] },
  ],
  Jer: [
    // 'mocked you.' held the σε (16) of 'that you forsake me', which Brenton does not render; the aligner holds it, so it joins the other σύ of the verse's phrase ('you.' σου 9 and σε 16, one entry), and 'mocked' opens κατέπαιζον alone
    { n: 2, v: 16, chunks: [['mocked', [8]], ['you.', [9, 16]]] },
    { n: 5, v: 28, chunks: [['nor have they judged', [10, 11]], ['the cause of the widow.', [7, 8, 9]]] },
  ],
  Eze: [
    // 'my' held μέ (3), the 'to me' of 'And he said to me' (which Brenton ends the verse before), and μου (30) of 'my mouth': μέ now goes with its πρὸς, on the phrase the aligner held it with
    { n: 3, v: 3, chunks: [['my', [30]], ['shall be filled with', [2, 3, 14]]] },
    { n: 7, v: 6, chunks: [['for', [8]], ['I will recompense', [14]]] },
    { n: 7, v: 8, chunks: [['for', [8]], ['I will recompense', [14]]] },
    { n: 7, v: 15, chunks: [['and famine and pestilence shall destroy', [24, 25, 26, 27]], ['them that', [19, 20]]] },
    { n: 10, v: 19, chunks: [['were also', [18]], ['beside', [21]]] },
  ],
  Amo: [
    { n: 5, v: 22, chunks: [['neither', [10]], ['will I have respect to', [14, 15]]] },
    { n: 8, v: 14, chunks: [['and,', [14]], ['Your', [18]]] },
  ],
  Mic: [
    { n: 2, v: 1, chunks: [['with the daylight;', [11, 12, 13]], ['for they', [16]]] },
    { n: 6, v: 11, chunks: [['or', [5]], ['deceitful weights', [8, 9]]] },
  ],
};

const textOf = (c: EnglishChunk): string => c.t;

describe.skipIf(!real.run).each(Object.entries(PINS))('%s: the phrases of the verses read in story mw-u2w5klk.349.320', (code, pins) => {
  const verses = new Map<string, Verse>();
  let log: string[] = [];
  beforeAll(async () => {
    const model = await sharedShip('model');
    log = model.log;
    for (const pin of pins) {
      const chapter = JSON.parse(readFileSync(join(model.dir, code.toLowerCase(), `${pin.n}.json`), 'utf8')) as Chapter;
      verses.set(`${pin.n}:${pin.v}`, chapter.verses.find((v) => v.n === pin.v)!);
    }
  }, SHARED_SHIPS_TIMEOUT_MS);

  it(`${code}: no pinned verse is stale in the model pass, so its rows were applied`, () => {
    const named = pins.map((pin) => `${code}.${pin.n}:${pin.v}`);
    const stale = log.filter((l) => /model pass/.test(l) && /stale|kept|finds them in several places/.test(l) && named.some((ref) => l.toLowerCase().includes(`${ref.toLowerCase()} `)));
    expect(stale).toEqual([]);
  });

  for (const pin of pins) {
    it(`${code} ${pin.n}:${pin.v}: each phrase opens only the Greek it renders`, () => {
      const verse = verses.get(`${pin.n}:${pin.v}`)!;
      for (const [text, g] of pin.chunks) {
        const found = verse.e.filter((c) => textOf(c) === text);
        expect(found, `'${text}' is one phrase of the verse`).toHaveLength(1);
        expect(found[0].g, `'${text}'`).toEqual(g);
      }
      for (const w of pin.free ?? []) expect(verse.e.filter((c) => c.g.includes(w)), `Greek word ${w}`).toEqual([]);
    });
  }
});
