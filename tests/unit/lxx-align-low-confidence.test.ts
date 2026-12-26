// tests/unit/lxx-align-low-confidence.test.ts — the aligner's own low-confidence pairs of the chapters whose pairs were read (story mw-u2w5klk.349.33, Genesis 24 to 29; docs/lxx-align.md, 'A fix of the aligner's own pair'). The Tester's report on
// mw-u2w5klk.349.4: at 390x844, with the Weave on, a tap on 'it' (24:15), 'well.' (29:6), 'departed;' (25:34) and 'Peradventure' (27:12) opened the sheet of a WRONG Greek word (αὐτῆς, λαλοῦντος, ἐφαύλισεν,
// ψηλαφήσῃ). They are pairs the aligner made by place (c 0.3 to 0.5, y 'align'), which the model pass does not re-choose; a `fix` row of the chapter's file under data/lxx/align (applyFixes) moves the Greek word to the
// English that renders it. Here: the fixtures (what the oracle below flags, what the listing shows of a fix), and, when the pinned sources are on the disk (tests/support/lxx-real-data.ts), the real chapters: the pairs by place
// a chapter's sidecar (data/lxx/align/<book>.expect.json, `placePairs`, npm run lxx:align-expect; mw-u2w5klk.349.73) says were read by hand are the ones the ship gives.
import { readdirSync, readFileSync, rmSync, mkdtempSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Chapter, EnglishChunk, GreekWord, Verse } from '../../src/data/chapter';
import { alignVerse, FUNCTION_ENGLISH, lettersOf, settleLords } from '../../scripts/lxx/align';
import { checkPlacePairs, expectBooks, measureShipped, placePairs, readExpect } from '../../scripts/lxx/align-expect';
import { FUNCTION_REACH, GLOSS_REACH, placeKeys, suspectCountLine, suspectPairs, type Lexicon } from '../../scripts/lxx/align-suspect';
import { OLD_TESTAMENT } from '../../scripts/lxx/report';
import { FIX_RUN, listRemainders, previewFixes, runAlignChoose, type ModelRow } from '../../scripts/lxx/align-choose';
import { runShip } from '../../scripts/lxx/ship';
import { lxxRealData } from '../support/lxx-real-data';
import { sharedShip } from '../support/lxx-shared-ship';
import { HOOK_TIMEOUT_MS, SHARED_SHIPS_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();
const sources = { rawDir: real.rawDir, morpheusDir: real.morpheusDir };


const greek = (t: string, l: string, p: string): GreekWord => ({ t, tr: t, s: '', l, p, y: '1', c: 0.9 });
const LEXICON: Lexicon = { ψηλαφάω: { g: 'to touch', d: 'ψηλαφάω, to feel, handle, touch' }, πατήρ: { g: 'father', d: 'πατήρ, father' }, μή: { g: 'not', d: 'μή, negative particle' }, ποτέ: { g: 'ever', d: 'ποτέ, at some time' }, ἐξέρχομαι: { g: 'to go out', d: 'ἐξέρχομαι, to go or come out' } };
// Genesis 27:12 as the aligner leaves it: 'Peradventure' by place on ψηλαφήσῃ (c 0.4), μή and ποτε with no English, a remainder run of two words, 'father' by gloss, and 'I will' a lead chunk of supplied words
const fixture = (): Chapter => {
  const g = [greek('μή', 'μή', 'PRT'), greek('ποτε', 'ποτέ', 'ADV'), greek('ψηλαφήσῃ', 'ψηλαφάω', 'V-AAS-3S'), greek('πατήρ', 'πατήρ', 'N-NSM'), greek('ἐξελεύσομαι', 'ἐξέρχομαι', 'V-FDI-1S')];
  g[3].e = 2;
  g[2].e = 0;
  g[4].e = 4;
  const e: EnglishChunk[] = [
    { t: 'Peradventure', g: [2], c: 0.4, y: 'align' },
    { t: 'my', g: [], y: 'align?' },
    { t: 'father', g: [3], c: 0.85, y: 'align' },
    { t: 'I will', g: [4], c: 0.5, y: 'align', s: [0, 1] },
    { t: 'go', g: [4], c: 0.4, y: 'align' },
  ];
  const verse: Verse = { n: 12, g, e };
  return { book: 'Genesis', code: 'gen', chapter: 27, lang: 'grc', translation: 'LXX2012', edition: 'swete', lex: {}, parse: {}, verses: [verse] } as unknown as Chapter;
};
const row = (text: string, g: number[]): ModelRow => ({ ref: 'Gen.27:12', run: FIX_RUN, text, g, mark: '', confidence: 0.8 });

describe("the aligner's pairs by place, as the test reads them", () => {
  it("flags 'Peradventure' on ψηλαφήσῃ: a pair by place whose English the lexicon's entry does not say; not 'father' (0.85), not the lead chunk 'I will', not 'go' (the entry says go)", () => {
    expect(placePairs(fixture(), LEXICON)).toEqual(['27:12 Peradventure @2']);
  });

  it("does not flag a pair at 0.6 or above, a pair the definition of the lemma says ('feel' of ψηλαφάω), or a function word's", () => {
    const chapter = fixture();
    chapter.verses[0].e = [{ t: 'feel', g: [2], c: 0.4, y: 'align' }, { t: 'sure', g: [3], c: 0.65, y: 'align' }, { t: 'not', g: [0], c: 0.4, y: 'align' }];
    expect(placePairs(chapter, LEXICON)).toEqual([]);
  });

  it("does not flag a chunk the model or a fix made (y 'model'): the pass chose it", () => {
    const chapter = fixture();
    chapter.verses[0].e[0] = { t: 'Peradventure', g: [0, 1], c: 0.8, y: 'model' };
    expect(placePairs(chapter, LEXICON)).toEqual([]);
  });
});

// The three kinds of suspect pair (scripts/lxx/align-suspect.ts, mw-u2w5klk.349.74), each on a verse of four Greek words and twenty English: the one function that says which pair of the aligner a pass must answer.
describe('the suspect pairs of the aligner: by place, a function word under 0.6, a gloss pair outside its phrase', () => {
  const LEX: Lexicon = { ἀνήρ: { g: 'man', d: 'ἀνήρ, man, husband' }, αὐτός: { g: 'he', d: 'αὐτός, he, himself' }, καί: { g: 'and', d: '' } };
  const GR = (): GreekWord[] => [greek('ἀνήρ', 'ἀνήρ', 'N-NSM'), greek('καί', 'καί', 'CONJ'), greek('ἀνήρ', 'ἀνήρ', 'N-NSM'), greek('αὐτός', 'αὐτός', 'P-NSM')];
  const filler = (n: number): EnglishChunk => ({ t: Array.from({ length: n }, (_, i) => `w${i}`).join(' '), g: [], y: 'align?' });
  const chapterOf = (e: EnglishChunk[], g: GreekWord[] = GR()): Chapter =>
    ({ book: 'Genesis', code: 'gen', chapter: 9, lang: 'grc', translation: 'LXX2012', edition: 'swete', lex: {}, parse: {}, verses: [{ n: 1, g, e }] }) as unknown as Chapter;
  const kinds = (e: EnglishChunk[], g?: GreekWord[]): string[] => suspectPairs(chapterOf(e, g), LEX).map((x) => `${x.kind}:${x.text}@${x.g}`);

  it('place: a noun, adjective, verb or adverb under 0.6 whose English the lemma\'s entry does not say; not one it says, not a pair at 0.6 or above', () => {
    expect(kinds([{ t: 'child', g: [0], c: 0.4, y: 'align' }, filler(3)])).toEqual(['place:child@0']);
    expect(kinds([{ t: 'husband', g: [0], c: 0.4, y: 'align' }, filler(3)])).toEqual([]);
    expect(kinds([{ t: 'child', g: [0], c: 0.65, y: 'align' }, filler(3)])).toEqual([]);
  });

  it(`function: a pronoun, particle or conjunction under 0.6 whose English neither the entry nor the table renders ('when' on αὐτός), or more than ${FUNCTION_REACH} words from its place; an article is never one`, () => {
    expect(kinds([{ t: 'when', g: [3], c: 0.3, y: 'align' }, filler(3)])).toEqual(['function:when@3']);
    // 'he' is said by αὐτός, so it is a pair to read only where it sits far from its Greek word: the first of twenty words on the last of four
    expect(kinds([{ t: 'he', g: [3], c: 0.3, y: 'align' }, filler(3)])).toEqual([]);
    const far = kinds([{ t: 'he', g: [3], c: 0.3, y: 'align' }, filler(19)]);
    expect(far).toEqual(['function:he@3']);
    expect(kinds([{ t: 'and', g: [1], c: 0.7, y: 'align' }, filler(19)])).toEqual([]);
    expect(kinds([{ t: 'the', g: [3], c: 0.55, y: 'align' }, filler(19)], [...GR().slice(0, 3), greek('ὁ', 'ὁ', 'T-NSM')])).toEqual([]);
  });

  it(`gloss: a pair at 0.6 or above more than ${GLOSS_REACH} words from the place of its Greek word ('man' first of twenty on the last of four), not one near it`, () => {
    expect(kinds([{ t: 'man', g: [2], c: 0.85, y: 'align' }, filler(19)])).toEqual(['gloss:man@2']);
    expect(kinds([filler(17), { t: 'man', g: [2], c: 0.85, y: 'align' }, filler(2)])).toEqual([]);
    expect(kinds([{ t: 'man', g: [0], c: 0.85, y: 'align' }, filler(19)])).toEqual([]);
  });

  it('never a chunk the model or a fix made, a remainder, or a chunk of several Greek words; the count line names each kind', () => {
    expect(kinds([{ t: 'child', g: [0], c: 0.4, y: 'model' }, filler(3)])).toEqual([]);
    expect(kinds([{ t: 'child', g: [0, 2], c: 0.4, y: 'align' }, filler(3)])).toEqual([]);
    const all = suspectPairs(chapterOf([{ t: 'child', g: [0], c: 0.4, y: 'align' }, { t: 'when', g: [3], c: 0.3, y: 'align' }, filler(20)]), LEX);
    expect(suspectCountLine(all)).toMatch(/^suspect pairs: \d+ \(1 place, 1 function(, \d+ gloss)?\)$/);
    expect(suspectCountLine([])).toBe('suspect pairs: 0');
  });

  it('is the one function: the pairs by place of the sidecar (placePairs) are its place kind, in the same words', () => {
    const chapter = chapterOf([{ t: 'child', g: [0], c: 0.4, y: 'align' }, { t: 'when', g: [3], c: 0.3, y: 'align' }, filler(3)]);
    expect(placePairs(chapter, LEX)).toEqual(placeKeys(chapter, LEX));
    expect(placePairs(chapter, LEX)).toEqual(['9:1 child @0']);
  });
});

// The widened marking (story mw-u2w5klk.854, fold of mw-u2w5klk.349.54, .101, .102, .112, .113, .136): two more kinds, each the shape of members' examples the three kinds above did not mark. Each on a verse of Greek words and chunks as the aligner leaves it.
describe('the suspect pairs of the aligner: a neighbour may own the English (owner), the rest of its phrase stands unpaired next to it (phrase)', () => {
  const LEX: Lexicon = {
    ἵππος: { g: 'horse', d: 'ἵππος, a horse' },
    ἱππεύς: { g: 'horseman', d: 'ἱππεύς, a horseman' },
    ἐναντίος: { g: 'hostile', d: 'ἐναντίος, over against, hostile' },
    στρατιά: { g: 'army', d: 'στρατιά, an army, a host' },
    βοάω: { g: 'to cry out', d: 'βοάω, to cry, call out' },
    ἐκεῖθεν: { g: 'from there', d: 'ἐκεῖθεν adv., of place, thence' },
    ὑδρεύω: { g: 'to draw water', d: 'ὑδρεύω, to draw water' },
    αὐτός: { g: 'he, him, his, she, her, it, its, they, them, their', d: 'αὐτός, he' },
    χείρ: { g: 'hand', d: 'χείρ, the hand' },
  };
  const own = (t: string, g: number[], c: number): EnglishChunk => ({ t, g, c, y: 'align' });
  const rest = (t: string): EnglishChunk => ({ t, g: [], y: 'align?' });
  const chapterOf = (greekWords: GreekWord[], e: EnglishChunk[]): Chapter => {
    e.forEach((chunk, i) => chunk.g.forEach((k) => (greekWords[k].e = i)));
    return { book: 'Exodus', code: 'exo', chapter: 14, lang: 'grc', translation: 'LXX2012', edition: 'swete', lex: {}, parse: {}, verses: [{ n: 9, g: greekWords, e }] } as unknown as Chapter;
  };
  const found = (greekWords: GreekWord[], e: EnglishChunk[]): string[] => suspectPairs(chapterOf(greekWords, e), LEX).map((x) => `${x.kind}:${x.text}@${x.g}`);

  it("owner: 'horsemen,' on ἵππος while ἱππεύς has no English, 'host' on ἐναντίας while στρατιά has none (Exodus 14:9); not when each Greek word owns its own", () => {
    const g = () => [greek('ἵππος', 'ἵππος', 'N-NSM'), greek('ἱππεύς', 'ἱππεύς', 'N-NPM'), greek('στρατιὰ', 'στρατιά', 'N-NSF'), greek('ἐναντίας', 'ἐναντίος', 'A-GSF')];
    expect(found(g(), [own('horsemen,', [0], 0.6), rest('and'), own('host', [3], 0.65)])).toEqual(['owner:horsemen,@0', 'owner:host@3']);
    // each owns its English: nothing to read
    expect(found(g(), [own('horse', [0], 0.85), own('horsemen,', [1], 0.85), own('host', [2], 0.85), own('over against', [3], 0.4)])).toEqual([]);
  });

  it("owner: a function word under 0.6 on a Greek word whose twin of the lemma has no English and is nearer to it; two pairs of one lemma that run against the Greek's order", () => {
    const g = () => [greek('αὐτοῦ', 'αὐτός', 'P-GSM'), greek('ἀνήρ', 'ἀνήρ', 'N-NSM'), greek('ἐλθεῖν', 'ἔρχομαι', 'V-AAN'), greek('ἄρτον', 'ἄρτος', 'N-ASM'), greek('αὐτοῦ', 'αὐτός', 'P-GSM')];
    // 'his' near the end of the verse is on the first αὐτοῦ; the last αὐτοῦ, near it, holds no English
    expect(found(g(), [rest('w0 w1 w2 w3'), own('his', [0], 0.5), rest('and w5 w6')])).toEqual(['owner:his@0']);
    // the pair the Greek's order has first is later: both are marked, 'his' being the first by place
    const cross = found(g(), [own('his', [4], 0.5), rest('w0 w1'), own('he', [0], 0.5)]);
    expect(cross).toEqual(['owner:his@4', 'owner:he@0']);
    // in the Greek's order, each its own twin: nothing
    expect(found(g(), [own('he', [0], 0.5), rest('w0 w1'), own('his', [4], 0.5)])).toEqual([]);
  });

  it("phrase: 'out,' on the βοᾶτε of 'Cry not out' and 'from' on the ἐκεῖθεν of 'from thence' (Joshua 6:10, 4:5), the rest of the phrase a chunk with no Greek; not a word that does not end a phrase, not when the rest is paired", () => {
    const g = () => [greek('μή', 'μή', 'PRT-N'), greek('βοᾶτε', 'βοάω', 'V-PAM-2P'), greek('ἐκεῖθεν', 'ἐκεῖθεν', 'ADV'), greek('ὕδωρ', 'ὕδωρ', 'N-ASN')];
    expect(found(g(), [rest('Cry'), own('not', [0], 0.7), own('out,', [1], 0.85), rest('and')])).toEqual(['phrase:out,@1']);
    expect(found(g(), [own('from', [2], 0.8), rest('thence, let him carry')])).toEqual(['phrase:from@2']);
    expect(found(g(), [own('Cry', [1], 0.85), own('not', [0], 0.7), own('out,', [], 0.85)])).toEqual([]);
    // 'water' is not a particle of the English: 'to draw water' pairs it to ὑδρεύω with 'draw' left over (not marked by this)
    expect(found([greek('ὑδρεύσαι', 'ὑδρεύω', 'V-AAN')], [rest('to draw'), own('water.', [0], 0.85)])).toEqual([]);
    // the rest is paired to another Greek word: nothing is left over
    expect(found(g(), [own('Cry', [0], 0.85), own('out,', [1], 0.85)])).toEqual([]);
  });

  it("Joshua 8:18 'hands;' on a χεῖρα of the next clause: a gloss pair far from its place is marked (the member's verse no longer pairs so; the shape is)", () => {
    const g = [greek('χεῖράς', 'χείρ', 'N-APF'), ...Array.from({ length: 18 }, (_, i) => greek(`w${i}`, `w${i}`, 'V-AAI-3S')), greek('χεῖρα', 'χείρ', 'N-ASF')];
    expect(found(g, [own('hands;', [19], 0.8), rest(Array.from({ length: 30 }, (_, i) => `w${i}`).join(' '))])).toEqual(['gloss:hands;@19']);
  });

  it('the pairs by place of the sidecar (placePairs) stay the place kind: an owner or a phrase pair adds no name to it', () => {
    const g = [greek('μή', 'μή', 'PRT-N'), greek('βοᾶτε', 'βοάω', 'V-PAM-2P')];
    const chapter = chapterOf(g, [rest('Cry'), own('not', [0], 0.7), own('out,', [1], 0.85)]);
    expect(suspectPairs(chapter, LEX).map((x) => x.kind)).toEqual(['phrase']);
    expect(placePairs(chapter, LEX)).toEqual([]);
    expect(suspectCountLine(suspectPairs(chapter, LEX))).toBe('suspect pairs: 1 (1 phrase)');
  });
});

describe('the listing of lxx:align-choose with the fix rows of a chapter', () => {
  it("shows an aligner pair a fix moves on the Greek words the fix gives: 'Peradventure⟨0,1 fix⟩' for 'Peradventure⟨2⟩', and leaves the run numbers as the ship has them", () => {
    const chapter = fixture();
    const plain = listRemainders(chapter);
    expect(plain).toContain('Peradventure⟨2⟩ {#1 my} father⟨3⟩');
    const listed = listRemainders(chapter, [row('Peradventure', [0, 1])]);
    expect(listed).toContain('English: Peradventure⟨0,1 fix⟩ {#1 my} father⟨3⟩');
    expect(listed.replace('Peradventure⟨0,1 fix⟩', 'Peradventure⟨2⟩')).toBe(plain);
  });

  it('shows a fix of several aligner chunks at the first of them, one that names no Greek word as ⟨-⟩, and no fix of another verse', () => {
    const chapter = fixture();
    expect(listRemainders(chapter, [row('I will go', [4])])).toContain('father⟨3⟩ I will go⟨4 fix⟩');
    expect(listRemainders(chapter, [row('go', [])])).toContain('go⟨- fix⟩');
    expect(listRemainders(chapter, [{ ...row('Peradventure', [0, 1]), ref: 'Gen.27:13' }])).toBe(listRemainders(chapter));
  });

  it("does not show a fix whose English takes in a remainder (the ship applies it after the model's chunks), one found twice, or one found nowhere", () => {
    const chapter = fixture();
    const verse = chapter.verses[0];
    expect(previewFixes(verse, 'Gen.27:12', [row('Peradventure my', [0, 1, 2])]).size).toBe(0);
    expect(previewFixes(verse, 'Gen.27:12', [row('father', [3]), row('nothing of it', [3])]).size).toBe(1);
    verse.e.push({ t: 'father', g: [], c: 0.4, y: 'align' });
    expect(previewFixes(verse, 'Gen.27:12', [row('father', [3])]).size).toBe(0);
  });
});

// The four taps of the Tester's report on mw-u2w5klk.349.4, each `[chapter, verse, the English word, the chunk it is in, the Greek words of that chunk]`.
const TAPS: Array<[number, number, string, string, string[]]> = [
  [24, 15, 'it', 'it came to pass', ['ἐγένετο']],
  [29, 6, 'well.', 'He is well.', ['Ὑγιαίνει.']],
  [25, 34, 'departed;', 'departed;', ['ᾤχετο·']],
  [27, 12, 'Peradventure', 'Peradventure', ['μή', 'ποτε']],
];

// The fold mw-u2w5klk.349.263 (of .94, .95 and .206; .113 is not in it, see the story's closing comment): the aligner gave 'God' a κύριος word while a θεός word of the verse had no English, left a 'Lord' with no Greek though its verse had a κύριος word,
// and the `gloss` reach flagged a run of correct pairs after a long supplied lead. Fixtures here; the real chapters are read in the describe further down.
describe("'God' belongs to θεός before κύριος, a 'Lord' may share a κύριος word with a 'God', and the reach is measured by the pair's neighbours (mw-u2w5klk.349.94, .95, .206)", () => {
  const GLOSS: Readonly<Record<string, string>> = { κύριος: 'lord, God', θεός: 'God', φυτεύω: 'to plant', παράδεισος: 'garden', λέγω: 'to say', θύω: 'to sacrifice' };
  const gloss = (lemma: string): string => GLOSS[lemma] ?? '';
  const verseOf = (text: string, g: GreekWord[]): Verse => ({ n: 1, g, e: [{ t: text, g: [] }] });
  const heldBy = (verse: Verse, english: string): number[] => verse.e.find((c) => c.t === english)?.g ?? [];

  it("Genesis 2:8: 'God' takes θεός, not the nearer Κύριος whose gloss also says God ('And the Lord God planted' is 'And God planted' in Brenton)", () => {
    const g = [greek('Καὶ', 'καί', 'CONJ'), greek('ἐφύτευσεν', 'φυτεύω', 'V-AAI-3S'), greek('Κύριος', 'κύριος', 'N-NSM'), greek('ὁ', 'ὁ', 'T-NSM'), greek('θεὸς', 'θεός', 'N-NSM'), greek('παράδεισον', 'παράδεισος', 'N-ASM')];
    const out = alignVerse(verseOf('And God planted a garden', g), gloss).verse;
    expect(heldBy(out, 'God').map((k) => g[k].t)).toEqual(['θεὸς']);
  });

  it("Exodus 8:26: 'Lord' takes Κυρίῳ and 'God' takes θεῷ, however the words stand", () => {
    const g = [greek('θύσομεν', 'θύω', 'V-FAI-1P'), greek('Κυρίῳ', 'κύριος', 'N-DSM'), greek('τῷ', 'ὁ', 'T-DSM'), greek('θεῷ', 'θεός', 'N-DSM')];
    const out = alignVerse(verseOf('we shall sacrifice to the Lord our God', g), gloss).verse;
    expect(heldBy(out, 'Lord').map((k) => g[k].t)).toEqual(['Κυρίῳ']);
    expect(heldBy(out, 'God').map((k) => g[k].t)).toEqual(['θεῷ']);
  });

  it("keeps 'God' on a κύριος word when the verse has no θεός word at all (Genesis 4:13 'the Lord God' for τὸν κύριον)", () => {
    const g = [greek('εἶπεν', 'λέγω', 'V-AAI-3S'), greek('κύριον', 'κύριος', 'N-ASM')];
    const out = alignVerse(verseOf('said the Lord God', g), gloss).verse;
    expect(heldBy(out, 'God').map((k) => g[k].t)).toEqual(['κύριον']);
  });

  it("keeps 'God' on a κύριος word when the English has more 'God' than the verse has θεός words", () => {
    const g = [greek('Κύριος', 'κύριος', 'N-NSM'), greek('ὁ', 'ὁ', 'T-NSM'), greek('θεὸς', 'θεός', 'N-NSM')];
    const out = alignVerse(verseOf('God, the God', g), gloss).verse;
    expect(out.e.filter((c) => c.t.startsWith('God')).map((c) => c.g.length)).toEqual([1, 1]);
  });

  // Genesis 4:13 and 30:30: the Greek has one κύριος word and Brenton two English words for it ('the Lord God'); the aligner gave it to 'God' and the model left 'Lord' with no Greek word. settleLords lets the 'Lord' hold it too.
  const lordGod = (): Verse => ({
    n: 13,
    g: [greek('εἶπεν', 'λέγω', 'V-AAI-3S'), greek('κύριον', 'κύριος', 'N-ASM')].map((w, i) => ({ ...w, e: i === 0 ? 0 : 2 })),
    e: [{ t: 'said', g: [0], c: 0.85, y: 'align' }, { t: 'the Lord', g: [], c: 0.8, y: 'model' }, { t: 'God,', g: [1], c: 0.85, y: 'align' }],
  });

  it("settleLords gives a 'Lord' with no Greek the κύριος word a neighbouring 'God' holds, when the verse has no free κύριος word, and the 'God' keeps it", () => {
    const out = settleLords(lordGod());
    expect(out.e.map((c) => c.g)).toEqual([[0], [1], [1]]);
    expect(out.g[1].e).toBe(2);
    expect(out.g[0].e).toBe(0);
  });

  it("settleLords leaves the verse alone where the Lord already has its Greek, and where a κύριος word is free it is that word that is given", () => {
    const held = lordGod();
    held.e[1] = { ...held.e[1], g: [1] };
    expect(settleLords(held)).toBe(held);
    const free = lordGod();
    free.g.push({ ...greek('Κύριε', 'κύριος', 'N-VSM') });
    expect(settleLords(free).e.map((c) => c.g)).toEqual([[0], [2], [1]]);
  });

  // The reach (mw-u2w5klk.349.206): 'and' of Genesis 37:32 stands 11 words from the place the Greek's words spread evenly over the English would give it, because a long supplied lead pushes the English on; it is where its neighbours put it.
  const filler = (n: number): EnglishChunk => ({ t: Array.from({ length: n }, (_, i) => `w${i}`).join(' '), g: [], y: 'align?' });
  const LEX: Lexicon = { καί: { g: 'and', d: '' }, λέγω: { g: 'to say', d: '' }, οὐ: { g: 'not', d: '' } };
  const reachChapter = (e: EnglishChunk[]): Chapter =>
    ({ book: 'Genesis', code: 'gen', chapter: 37, lang: 'grc', translation: 'LXX2012', edition: 'swete', lex: {}, parse: {}, verses: [{ n: 32, g: [greek('καὶ', 'καί', 'CONJ'), greek('εἶπεν', 'λέγω', 'V-AAI-3S'), greek('οὔ', 'οὐ', 'PRT')], e }] }) as unknown as Chapter;

  it("a run of correct pairs after a long supplied lead is not flagged: the reach is measured from the place the neighbours' Greek words put it", () => {
    const e: EnglishChunk[] = [filler(12), { t: 'and', g: [0], c: 0.7, y: 'align' }, { t: 'said', g: [1], c: 0.85, y: 'align' }, { t: 'no.', g: [2], c: 0.7, y: 'align' }];
    expect(suspectPairs(reachChapter(e), LEX).map((x) => `${x.kind}:${x.text}`)).toEqual([]);
  });

  it("still flags a pair far from where its neighbours put it ('and', the first Greek word, twenty words after the verb that follows it)", () => {
    const e: EnglishChunk[] = [{ t: 'said', g: [1], c: 0.85, y: 'align' }, filler(20), { t: 'and', g: [0], c: 0.7, y: 'align' }, { t: 'no.', g: [2], c: 0.7, y: 'align' }];
    expect(suspectPairs(reachChapter(e), LEX).map((x) => `${x.kind}:${x.text}`)).toContain('gloss:and');
  });
});

// The sidecar names the pairs by place of every chapter of Genesis, 1 to 50 (stories mw-u2w5klk.349.91 for 12 to 23, .349.245 for 1 to 11 and 37 to 50): a chapter with no `placePairs` is one the real-data test below does not hold.
// This one needs no sources, so a chapter that loses its list fails in every gate; each pair is marked 'read'.
describe('the sidecar of Genesis names the pairs by place of chapters 1 to 50 as read', () => {
  const expectGen = readExpect('gen')!;
  it.each(Array.from({ length: 50 }, (_, i) => i + 1))('chapter %i has a placePairs list, each pair marked read', (n) => {
    const list = expectGen.chapters[String(n)].placePairs;
    expect(list, `gen.expect.json chapter ${n} has no placePairs: npm run lxx:align-expect -- --book gen, then read each pair`).toBeDefined();
    expect(list!.filter(([, why]) => why !== 'read').map(([k]) => k)).toEqual([]);
  });
});

// The examples of the six members of mw-u2w5klk.854 (.54, .101, .102, .112, .113, .136), each `[book, chapter, verse, English, Greek position, the kind it is marked as]`, as the aligner leaves the real chapter (no model pass, no fix row).
// Which cause marked each is in the closing comment of the story: all but four were marked by the three kinds of mw-u2w5klk.349.74 once it landed; the four (Exodus 14:9 'horsemen,' and 'host', Joshua 4:5 'from' for 'thence', 6:10 'out,' for 'Cry') are the owner and the phrase kinds.
// Exodus 8:26 'Lord' on ῥῆμα (by place, c 0.4) is not in the aligner's chapter any more either: 'God' no longer takes Κυρίῳ (mw-u2w5klk.349.94), so 'Lord' does, and the fixture above holds its shape.
// Joshua 8:18 'hands' on χεῖρα of the next clause is not in the aligner's chapter any more (its 'hand' and 'hands;' sit on their own χείρ): the fixture above holds its shape.
// Numbers 2:9 'forces.' on ἐξαροῦσιν, 3:15 'upwards.' on ἐπισκέψασθε and Isaiah 8:8 'camp' on πληρῶσαι (by place) are not in the aligner's chapter any more: the pass by place gives a finite verb or an infinitive no
// English word that cannot be a verb (mw-u2w5klk.349.264, verbFits), and NO_LONGER below holds that each of those Greek words is left with no English by the aligner.
const MEMBERS: Array<[string, number, number, string, number, string]> = [
  ['gen', 29, 6, 'he', 16, 'function'], ['gen', 29, 6, 'them,', 31, 'function'], ['gen', 29, 6, 'they', 23, 'function'],
  ['gen', 24, 14, 'she', 36, 'function'], ['gen', 24, 14, 'you', 22, 'function'],
  ['exo', 8, 22, 'I', 13, 'function'], ['exo', 14, 9, 'horsemen,', 16, 'owner'], ['exo', 14, 9, 'host', 32, 'owner'],
  ['jos', 3, 16, 'heap', 11, 'place'], ['jos', 4, 5, 'from', 14, 'phrase'], ['jos', 6, 10, 'out,', 7, 'phrase'],
  ['num', 1, 51, 'Levites', 5, 'place'],
  ['isa', 6, 11, 'deserted', 26, 'gloss'],
];

/** The members' examples the aligner no longer makes (mw-u2w5klk.349.264): `[book, chapter, verse, the English it held, the Greek position]`; in the aligner's chapter the Greek word has no English and the English is in a remainder. */
const NO_LONGER: Array<[string, number, number, string, number]> = [
  ['num', 2, 9, 'forces.', 18], ['num', 3, 15, 'upwards.', 17], ['isa', 8, 8, 'camp', 20],
];

describe.skipIf(!real.run)("the members' examples of the aligner's pairs on a neighbour's Greek word, as the aligner leaves the real chapters", () => {
  let runsDir = '';
  let lexicon: Lexicon;
  const chapters = new Map<string, Chapter>();
  beforeAll(async () => {
    runsDir = mkdtempSync(join(tmpdir(), 'lampas-lxx-members-'));
    await runShip(['--out', runsDir], { ...sources, alignDir: '', runsOnly: true, books: OLD_TESTAMENT.filter(([code]) => ['Gen', 'Exo', 'Jos', 'Num', 'Isa'].includes(code)), log: () => undefined });
    lexicon = JSON.parse(readFileSync(join(runsDir, 'lexicon-grc-lxx.json'), 'utf8')) as Lexicon;
    for (const key of new Set([...MEMBERS, ...NO_LONGER].map(([b, c]) => `${b} ${c}`))) {
      const [book, n] = key.split(' ');
      chapters.set(key, JSON.parse(readFileSync(join(runsDir, book, `${n}.json`), 'utf8')) as Chapter);
    }
  }, 20 * HOOK_TIMEOUT_MS);
  afterAll(() => rmSync(runsDir, { recursive: true, force: true }), HOOK_TIMEOUT_MS);

  it.each(MEMBERS)("%s %i:%i: '%s' on Greek word %i is a suspect pair (%s)", (book, n, v, english, at, kind) => {
    const found = suspectPairs(chapters.get(`${book} ${n}`)!, lexicon).filter((x) => x.verse === v && x.g === at);
    expect(found.map((x) => [x.text, x.kind]), `${book} ${n}:${v} @${at} is not a suspect pair`).toEqual([[english, kind]]);
  });

  it.each(NO_LONGER)("%s %i:%i: '%s' is no longer on Greek word %i, which the aligner leaves with no English (mw-u2w5klk.349.264)", (book, n, v, english, at) => {
    const verse = chapters.get(`${book} ${n}`)!.verses.find((x) => x.n === v)!;
    expect(verse.g[at].e, `${book} ${n}:${v} @${at}`).toBeUndefined();
    expect(verse.e.some((c) => c.g.includes(at)), `${book} ${n}:${v} @${at}`).toBe(false);
    expect(verse.e.find((c) => c.t.split(' ').includes(english))?.y, `${book} ${n}:${v} '${english}'`).toBe('align?');
    expect(suspectPairs(chapters.get(`${book} ${n}`)!, lexicon).filter((x) => x.verse === v && x.g === at)).toEqual([]);
  });

  it('lists a chapter of each of exo, jos, num and isa with suspect pairs, the count line saying how many, as --list prints it', () => {
    for (const [book, n] of [['exo', 8], ['jos', 4], ['num', 1], ['isa', 6]] as const) {
      const line = suspectCountLine(suspectPairs(chapters.get(`${book} ${n}`)!, lexicon));
      expect(line, `${book} ${n}`).toMatch(/^suspect pairs: [1-9]\d* \(/);
    }
  });
});

describe.skipIf(!real.run)('the real chapters with the model pass and the fix rows', () => {
  const dirs: string[] = [];
  const chapters = new Map<number, Chapter>();
  let shippedDir = '';
  let stale: string[] = [];
  beforeAll(async () => {
    // the whole Old Testament shipped with the model pass, once for the run, whichever file asks first (tests/support/lxx-shared-ship.ts)
    const model = await sharedShip('model');
    const dir = model.dir;
    shippedDir = dir;
    // the chapters of the Tester's four taps (mw-u2w5klk.349.4)
    for (const n of new Set(TAPS.map((t) => t[0]))) chapters.set(n, JSON.parse(readFileSync(join(dir, 'gen', `${n}.json`), 'utf8')) as Chapter);
    stale = model.log.filter((l) => /model pass/.test(l) && /stale|kept|is no run of this chapter/.test(l));
  }, SHARED_SHIPS_TIMEOUT_MS);
  afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

  const chunkWith = (n: number, v: number, w: string): { chunk: EnglishChunk; verse: Verse } => {
    const verse = chapters.get(n)!.verses.find((x) => x.n === v)!;
    return { chunk: verse.e.find((c) => c.t.split(/\s+/).includes(w))!, verse };
  };

  // mw-u2w5klk.349.94: no chunk of 'God' alone sits on a κύριος word while a θεός word of its verse has no English, in any book the ship ships (the model pass's own rows included)
  it("gives no 'God' chunk a κύριος word while a θεός word of its verse has no English, in any shipped chapter of the Old Testament", async () => {
    const dir = (await sharedShip('model')).dir;
    const found: string[] = [];
    for (const book of readdirSync(dir)) {
      if (!/^[0-9a-z]+$/.test(book) || !statSync(join(dir, book)).isDirectory()) continue;
      for (const file of readdirSync(join(dir, book)).filter((f) => /^\d+\.json$/.test(f))) {
        const chapter = JSON.parse(readFileSync(join(dir, book, file), 'utf8')) as Chapter;
        for (const verse of chapter.verses) {
          const held = new Set(verse.e.flatMap((c) => c.g));
          const freeTheos = verse.g.some((w, k) => w.l.normalize('NFC') === 'θεός' && !held.has(k));
          if (!freeTheos) continue;
          for (const c of verse.e) {
            const words = c.t.split(/\s+/).map(lettersOf).filter(Boolean);
            if (c.g.length === 1 && verse.g[c.g[0]].l.normalize('NFC') === 'κύριος' && words.includes('god') && words.every((w) => w === 'god' || FUNCTION_ENGLISH.has(w))) found.push(`${book} ${chapter.chapter}:${verse.n} '${c.t}'`);
          }
        }
      }
    }
    expect(found).toEqual([]);
  }, SHARED_SHIPS_TIMEOUT_MS);

  // mw-u2w5klk.349.206: Genesis 37:32 listed ten correct pairs as `gloss` pairs (`and` to `no.`, 11 to 24 words from their place); it lists at most 3 now
  it('lists at most 3 gloss pairs for Genesis 37:32, as lxx:align-choose --list --book gen --chapter 37 reads the aligner', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'lampas-lxx-reach-'));
    dirs.push(dir);
    await runShip(['--out', dir], { ...sources, alignDir: '', runsOnly: true, books: OLD_TESTAMENT.filter(([code]) => code === 'Gen'), log: () => undefined });
    const lexicon = JSON.parse(readFileSync(join(dir, 'lexicon-grc-lxx.json'), 'utf8')) as Lexicon;
    const chapter = JSON.parse(readFileSync(join(dir, 'gen', '37.json'), 'utf8')) as Chapter;
    const glossPairs = suspectPairs(chapter, lexicon).filter((x) => x.verse === 32 && x.kind === 'gloss');
    expect(glossPairs.length, glossPairs.map((x) => x.key).join('; ')).toBeLessThanOrEqual(3);
  }, 10 * HOOK_TIMEOUT_MS);

  // The aligner's chunks with c below 0.6 whose Greek word the English does not render, of each chapter whose sidecar names its pairs by place (`placePairs`): the pairs a Builder read against the verse and the lexicon, the rest
  // fixed with a `fix` row. A pair nobody has read fails, and so does a name no chunk has any more, in one line that names the command (scripts/lxx/align-expect.ts checkPlacePairs).
  it('leaves no aligner chunk with c below 0.6 whose Greek word the English does not render, in a chapter whose pairs by place were read, but those named read in its sidecar; none is stale', () => {
    expect(expectBooks().length).toBeGreaterThan(0);
    const problems = expectBooks().flatMap((code) => {
      const expect = readExpect(code)!;
      const named = Object.entries(expect.chapters).filter(([, c]) => c.placePairs !== undefined).map(([n]) => Number(n));
      return checkPlacePairs(code, expect, measureShipped(shippedDir, code, named));
    });
    expect(problems).toEqual([]);
    expect(stale).toEqual([]);
  });

  // Recall (mw-u2w5klk.349.74): the pairs mw-u2w5klk.349.33 read in Genesis 24 to 29 and found wrong (33 of its 212) are the pairs by place the sidecar no longer names, the rest being named 'read': a fix row mended them.
  // Shipped without the model pass and the fix rows (`alignDir ''`, the stage `--list` reads), the listing must mark at least 30 of them (all 51 on the aligner of this commit, which has since changed).
  it('marks at least 30 of the wrong pairs of Genesis 24 to 29 as suspect, before their fixes; names the misses', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'lampas-lxx-recall-'));
    dirs.push(dir);
    await runShip(['--out', dir], { ...sources, alignDir: '', runsOnly: true, books: OLD_TESTAMENT.filter(([code]) => code === 'Gen'), log: () => undefined });
    const lexicon = JSON.parse(readFileSync(join(dir, 'lexicon-grc-lxx.json'), 'utf8')) as Lexicon;
    const expectGen = readExpect('gen')!;
    const wrong: string[] = [];
    const marked = new Set<string>();
    for (const n of [24, 25, 26, 27, 28, 29]) {
      const chapter = JSON.parse(readFileSync(join(dir, 'gen', `${n}.json`), 'utf8')) as Chapter;
      const read = (expectGen.chapters[String(n)].placePairs ?? []).map(([k]) => k);
      // the pairs by place of the unfixed chapter that the sidecar does not name: a fix row moved them
      const left = [...read];
      for (const key of placePairs(chapter, lexicon)) {
        const at = left.indexOf(key);
        if (at >= 0) left.splice(at, 1);
        else wrong.push(key);
      }
      for (const x of suspectPairs(chapter, lexicon)) marked.add(x.key);
    }
    const missed = wrong.filter((k) => !marked.has(k));
    expect(wrong.length, 'the wrong pairs of mw-u2w5klk.349.33 (33 then)').toBeGreaterThanOrEqual(30);
    expect(wrong.length - missed.length, `suspect pairs miss: ${missed.join('; ')}`).toBeGreaterThanOrEqual(30);
  }, 10 * HOOK_TIMEOUT_MS);

  it.each(TAPS)("Genesis %i:%i: a tap on '%s' opens %s's own Greek word, never another: %s", (n, v, english, text, greekWords) => {
    const { chunk, verse } = chunkWith(n, v, english);
    expect(chunk.t).toBe(text);
    expect(chunk.y).toBe('model');
    expect(chunk.g.map((i) => verse.g[i].t)).toEqual(greekWords);
  });

  it("lists Genesis 27 with 'Peradventure' on μή ποτε, as lxx:align-choose --list --book gen --chapter 27 prints it", async () => {
    const printed: string[] = [];
    await runAlignChoose(['--list', '--book', 'gen', '--chapter', '27'], { ship: sources, print: (t) => printed.push(t) });
    const verse = printed.join('\n').split('\n').findIndex((l) => l === 'Gen.27:12');
    expect(verse).toBeGreaterThanOrEqual(0);
    const lines = printed.join('\n').split('\n').slice(verse, verse + 4);
    expect(lines[1]).toContain('0:μή* 1:ποτε* 2:ψηλαφήσῃ');
    expect(lines[3]).toContain('Peradventure⟨0,1 fix⟩');
    expect(lines[3]).not.toContain('Peradventure⟨2⟩');
  }, 10 * HOOK_TIMEOUT_MS);
});

// mw-u2w5klk.349.314: the verbFits rule of mw-u2w5klk.349.264 freed a Greek word in 113 verses whose old model rows put its English in a chunk that renders no Greek ('tree shall fall,' @- in Ecc 11:3 left πεσεῖται and ξύλον bare).
// The verses are those the rule changed (the stale ones plus the 'has no choice' ones); a finite verb of them with no English is a freed word nobody re-chose.
const FREED_BY_THE_VERB_RULE =
  '1Sa 6:10; 2Sa 1:9 1:19 1:25 1:27 6:22; Amo 2:7 4:8 7:9 7:16; Deu 5:11; Ecc 8:3 11:3 12:3; Exo 15:4 18:23; Eze 1:21 3:8 5:7 8:11 10:17 10:22; Gen 4:3 4:5 6:9 7:11 7:20 9:2 12:13 14:10 14:16 23:6 24:45 25:18 25:23 26:18 31:30 32:8 32:16 34:19 34:22 35:16 40:1 41:32 42:28 47:4 47:15 47:21; Hos 5:13; Isa 4:5 5:10 5:15 7:22 8:1 8:8 13:16; Jer 2:7 2:14 2:24 4:13 7:12 7:23 7:32 9:4 9:21; Job 2:4 2:6 5:5 7:6 9:19 9:24 9:31 10:14; Joe 1:11 1:17 2:7; Jos 2:16 6:13 7:12 13:7; Jdg 1:25; Lev 7:8 8:35; Mic 2:4 4:10 6:16 7:2 7:3 7:5 7:8; Num 1:51 2:9 3:15; Oba 1:1; Pro 1:25 3:1 3:31 4:11 4:17 4:20 5:21 7:23; Psa 6:2 7:17 30:14 31:8 34:20 36:20; Rut 2:7 2:21 3:9 3:18 4:17';

const freedVerses = (): Array<[string, number, number]> => {
  const out: Array<[string, number, number]> = [];
  let book = '';
  for (const part of FREED_BY_THE_VERB_RULE.split(/[;\s]+/)) {
    const ref = /^(\d+):(\d+)$/.exec(part);
    if (!ref) book = part.toLowerCase();
    else out.push([book, Number(ref[1]), Number(ref[2])]);
  }
  return out;
};

/** A finite verb (indicative, subjunctive, optative or imperative) by its parsing: V-FDI-3S, V-2AAS-3S; not V-PAP-GSF (a participle) or V-PAN (an infinitive). */
const isFiniteVerb = (p: string): boolean => /^V-[0-9A-Z]*[ISOM]-/.test(p);

describe.skipIf(!real.run)('the verses the verb rule of the pass by place changed keep their Greek verbs paired (mw-u2w5klk.349.314)', () => {
  const verses = new Map<string, Verse>();
  beforeAll(async () => {
    const dir = (await sharedShip('model')).dir;
    for (const [book, n, v] of freedVerses()) {
      const chapter = JSON.parse(readFileSync(join(dir, book, `${n}.json`), 'utf8')) as Chapter;
      verses.set(`${book} ${n}:${v}`, chapter.verses.find((x) => x.n === v)!);
    }
  }, SHARED_SHIPS_TIMEOUT_MS);

  it('names the 113 verses', () => {
    expect(freedVerses().length).toBe(113);
  });

  it('leaves no finite verb of those verses with no English', () => {
    const bare: string[] = [];
    for (const [ref, verse] of verses) verse.g.forEach((w, i) => { if (isFiniteVerb(w.p) && !verse.e.some((c) => c.g.includes(i))) bare.push(`${ref} @${i} ${w.t} ${w.p}`); });
    expect(bare).toEqual([]);
  });

  it("Ecclesiastes 11:3: the first 'tree' and 'fall' sit on ξύλον and πέσῃ, the second 'tree' on ξύλον (25) and 'shall fall,' on πεσεῖται (23)", () => {
    const verse = verses.get('ecc 11:3')!;
    const chunkOf = (text: string, at: number) => verse.e.filter((c) => c.t === text)[at];
    expect(verse.e.filter((c) => c.t === 'tree').map((c) => c.g.map((i) => verse.g[i].t))).toEqual([['ξύλον'], ['ξύλον']]);
    expect(chunkOf('tree', 0).g).toEqual([12]);
    expect(chunkOf('fall', 0).g).toEqual([11]);
    expect(chunkOf('tree', 1).g).toEqual([25]);
    expect(verse.e.find((c) => c.t === 'shall fall,')?.g).toEqual([23]);
    expect(verse.g[23].e).toBeDefined();
    expect(verse.g[25].e).toBeDefined();
  });
});
