// tests/unit/lxx-align-pronouns.test.ts — the pronoun-agreement table of the aligner (story mw-u2w5klk.349.207, a fold of .153, .196, .197, .198 and .158): an English pronoun renders only a Greek pronoun of its
// person, case and number (scripts/lxx/align.ts pronounFits), and settlePronouns lets go of a pair the table refuses and gives the Greek word the English pronoun it fits. Hand-made verses: no real data.
import { describe, expect, it } from 'vitest';
import type { Chapter, EnglishChunk, GreekWord, Verse } from '../../src/data/chapter';
import { alignChapter, pronounFits, settlePronouns } from '../../scripts/lxx/align';

const word = (t: string, l: string, p: string): GreekWord => ({ t, tr: t, s: 'G1', l, p });
const chunk = (t: string, g: number[], y: EnglishChunk['y'] = 'align'): EnglishChunk => ({ t, g, y, ...(g.length > 0 ? { c: 0.7 } : {}) });
/** A verse whose Greek words point at the chunks that hold them, as the ship leaves it. */
const verseOf = (g: GreekWord[], e: EnglishChunk[]): Verse => {
  const out: Verse = { n: 1, g: g.map((w) => ({ ...w })), e };
  e.forEach((c, i) => c.g.forEach((k) => (out.g[k].e = i)));
  return out;
};
const held = (v: Verse, english: string): string[] => v.e.filter((c) => c.t === english).flatMap((c) => c.g.map((k) => v.g[k].t));

describe('pronounFits: the table', () => {
  it.each([
    ['he', 'P-NSM', true], ['he', 'P-GSM', false], ['he', 'P-DSM', false], ['he', 'P-NPM', false],
    ['she', 'P-NSF', true], ['she', 'P-GSF', false],
    ['they', 'P-NPM', true], ['they', 'P-NSM', false], ['they', 'P-DPM', false],
    ['it', 'P-NSN', true], ['it', 'P-ASN', true], ['it', 'P-DSF', true], ['it', 'P-GSN', false], ['it', 'P-APN', false],
    ['his', 'P-GSM', true], ['his', 'P-DSM', false], ['his', 'P-ASM', false], ['his', 'P-GPM', false],
    ['its', 'P-GSN', true], ['its', 'P-ASN', false],
    ['their', 'P-GPM', true], ['their', 'P-GSM', false], ['their', 'P-DPM', false],
    ['her', 'P-GSF', true], ['her', 'P-ASF', true], ['her', 'P-NSF', false], ['her', 'P-GPF', false],
    ['him', 'P-ASM', true], ['him', 'P-DSM', true], ['him', 'P-GSM', true], ['him', 'P-NSM', false], ['him', 'P-APM', false],
    ['them', 'P-APM', true], ['them', 'P-DPN', true], ['them', 'P-GPM', true], ['them', 'P-ASM', false], ['them', 'P-NPM', false],
    ['I', 'P-1NS', true], ['I', 'P-1GS', false], ['i', 'P-1AS', false],
    ['me', 'P-1AS', true], ['me', 'P-1DS', true], ['me', 'P-1NS', false], ['my', 'P-1GS', true], ['my', 'P-1DS', false], ['my', 'S-1SGSN', true], ['me', 'S-1SGSN', true], ['I', 'S-1SGSN', false], ['thy', 'S-1SGSN', false], ['our', 'S-1SGSN', false],
    ['we', 'P-1NP', true], ['we', 'P-1AP', false], ['us', 'P-1DP', true], ['our', 'P-1GP', true], ['our', 'P-1GS', false],
    ['thou', 'P-2NS', true], ['thou', 'P-2GS', false], ['thee', 'P-2AS', true], ['thy', 'P-2GS', true], ['thy', 'P-2GP', false],
    ['ye', 'P-2NP', true], ['ye', 'P-2NS', false], ['you', 'P-2NS', true], ['you', 'P-2AP', true], ['you', 'P-1AP', false], ['your', 'P-2GP', true], ['your', 'P-2DP', false],
  ])("lets '%s' stand for %s: %s", (english, parse, fits) => {
    expect(pronounFits(parse, english.toLowerCase())).toBe(fits);
  });

  it('judges a Greek pronoun of the wrong person: neither "I" nor "my" renders a second-person word', () => {
    expect(pronounFits('P-2NS', 'i')).toBe(false);
    expect(pronounFits('P-2GS', 'my')).toBe(false);
    expect(pronounFits('P-1GS', 'thy')).toBe(false);
  });

  it('leaves alone what is not a pronoun of the table or a Greek pronoun: a noun, an article, "himself", "the" with αὐτός', () => {
    expect(pronounFits('N-NSM', 'he')).toBe(true);
    expect(pronounFits('T-NSM', 'his')).toBe(true);
    expect(pronounFits('V-AAI-3S', 'they')).toBe(true);
    expect(pronounFits('P-GSM', 'himself')).toBe(true);
    expect(pronounFits('P-GSM', 'father')).toBe(true);
  });
});

describe('settlePronouns', () => {
  // 'he sent his servant', Greek ἀπέστειλεν τὸν δοῦλον αὐτοῦ: the aligner paired 'he' (by the gloss of αὐτός, by place) to αὐτοῦ, and 'his' nothing
  const greek = [word('ἀπέστειλεν', 'ἀποστέλλω', 'V-AAI-3S'), word('τὸν', 'ὁ', 'T-ASM'), word('δοῦλον', 'δοῦλος', 'N-ASM'), word('αὐτοῦ', 'αὐτός', 'P-GSM')];

  it("lets go of a 'he' that holds the genitive αὐτοῦ, and gives αὐτοῦ to the 'his' that has no Greek", () => {
    const v = verseOf(greek, [chunk('he', [3]), chunk('sent', [0]), chunk('the', [1]), chunk('servant', [2]), chunk('his', [], 'model')]);
    const out = settlePronouns(v);
    expect(held(out, 'he')).toEqual([]);
    expect(held(out, 'his')).toEqual(['αὐτοῦ']);
    expect(out.e[4].c).toBe(0.4);
    expect(out.e[0].c).toBeUndefined();
    expect(out.g[3].e).toBe(4);
    expect(out.e.map((c) => c.t)).toEqual(v.e.map((c) => c.t));
  });

  it('leaves a Greek word with no English where no English pronoun fits it, and says nothing else changed', () => {
    const v = verseOf(greek, [chunk('he', [3]), chunk('sent', [0]), chunk('the', [1]), chunk('servant', [2])]);
    const out = settlePronouns(v);
    expect(held(out, 'he')).toEqual([]);
    expect(out.g[3].e).toBeUndefined();
    expect(out.e.slice(1)).toEqual(v.e.slice(1));
  });

  it('keeps a pair that agrees, and a verse with none to mend is returned as it is', () => {
    const v = verseOf([word('αὐτὸς', 'αὐτός', 'P-NSM'), word('εἶπεν', 'λέγω', 'V-AAI-3S')], [chunk('he', [0]), chunk('said', [1])]);
    expect(settlePronouns(v)).toBe(v);
  });

  it("touches no chunk the model chose: a model 'he' on αὐτοῦ stays", () => {
    const v = verseOf(greek, [chunk('he', [3], 'model'), chunk('sent', [0])]);
    expect(settlePronouns(v)).toBe(v);
  });

  it('gives a Greek word a pronoun the model settled as having none, the way Jonah 1:10 reads: "he" let go of αὐτοῖς, "them." takes it', () => {
    const g = [word('ὅτι', 'ὅτι', 'CONJ'), word('ἀπήγγειλεν', 'ἀπαγγέλλω', 'V-AAI-3S'), word('αὐτοῖς.', 'αὐτός', 'P-DPM')];
    const v = verseOf(g, [chunk('because', [0]), chunk('he', [2]), chunk('had told', [1], 'model'), chunk('them.', [], 'model')]);
    const out = settlePronouns(v);
    expect(held(out, 'he')).toEqual([]);
    expect(held(out, 'them.')).toEqual(['αὐτοῖς.']);
  });

  it("gives a remainder of the aligner ('align?') no Greek word: it is the model pass's to settle, and the runs keep their numbers", () => {
    const v = verseOf(greek, [chunk('he', [3]), chunk('sent', [0]), chunk('his', [], 'align?')]);
    const out = settlePronouns(v);
    expect(out.e[2]).toEqual(v.e[2]);
    expect(out.e[0].g).toEqual([]);
    expect(out.g[3].e).toBeUndefined();
  });

  it('reads the Greek of a verse as its words: a possessive adjective (S-1SGSN) is a pronoun too', () => {
    const v = verseOf([word('ἐμοῦ', 'ἐγώ', 'S-1SGSN'), word('πατήρ', 'πατήρ', 'N-NSM')], [chunk('he', [0]), chunk('father', [1]), chunk('my', [], 'model')]);
    expect(held(settlePronouns(v), 'my')).toEqual(['ἐμοῦ']);
  });
});

describe('alignChapter: the stage runs after the aligner', () => {
  it('releases a pronoun the aligner paired against its case, in a chapter with no model rows', () => {
    const lemmaGloss = (lemma: string): string => ({ αὐτός: 'he, she, it', ἀποστέλλω: 'to send', δοῦλος: 'servant' })[lemma] ?? '';
    const g = [word('ἀπέστειλεν', 'ἀποστέλλω', 'V-AAI-3S'), word('δοῦλον', 'δοῦλος', 'N-ASM'), word('αὐτοῦ', 'αὐτός', 'P-GSM')];
    const chapter: Chapter = { book: 'Test', code: 'tst', chapter: 1, verses: [{ n: 1, g, e: [{ t: 'He sent his servant', g: [] }] }] } as unknown as Chapter;
    const out = alignChapter(chapter, lemmaGloss).chapter.verses[0];
    for (const c of out.e) {
      const words = c.t.split(/\s+/);
      if (words.length === 1 && /^he$/i.test(words[0])) expect(c.g.map((k) => out.g[k].p)).not.toContain('P-GSM');
    }
  });
});
