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
    ['it', 'P-NSN', true], ['it', 'P-ASN', true], ['it', 'P-DSF', true], ['it', 'P-GSN', false], ['it', 'P-GSN', true, 'PREP'], ['it', 'P-GSN', false, 'V-AAN'], ['they', 'P-APM', true, 'V-AAN'], ['they', 'P-APM', false, 'V-AAP-NSM'], ['they', 'P-DPM', false, 'V-AAN'], ['they', 'P-APM', false], ['it', 'P-APN', false],
    ['his', 'P-GSM', true], ['his', 'P-DSM', false], ['his', 'P-ASM', false], ['his', 'P-GPM', false],
    ['its', 'P-GSN', true], ['its', 'P-ASN', false],
    ['their', 'P-GPM', true], ['their', 'P-GSM', false], ['their', 'P-DPM', false],
    ['her', 'P-GSF', true], ['her', 'P-ASF', true], ['her', 'P-NSF', false], ['her', 'P-GPF', false],
    ['him', 'P-ASM', true], ['him', 'P-DSM', true], ['him', 'P-GSM', true], ['him', 'P-NSM', false], ['him', 'P-APM', false],
    ['them', 'P-APM', true], ['them', 'P-DPN', true], ['them', 'P-GPM', true], ['them', 'P-ASM', false], ['them', 'P-NPM', false],
    ['I', 'P-1NS', true], ['I', 'P-1GS', false], ['i', 'P-1AS', false],
    ['me', 'P-1AS', true], ['me', 'P-1DS', true], ['me', 'P-1NS', false], ['my', 'P-1GS', true], ['my', 'P-1DS', false], ['my', 'S-1SGSN', true], ['me', 'S-1SGSN', true], ['I', 'S-1SGSN', false], ['thy', 'S-1SGSN', false], ['our', 'S-1SGSN', false], ['mine', 'P-1GS', true], ['mine', 'P-1DS', true], ['mine', 'P-1AS', false], ['mine', 'P-1NS', false],
    ['we', 'P-1NP', true], ['we', 'P-1AP', false], ['us', 'P-1DP', true], ['our', 'P-1GP', true], ['our', 'P-1GS', false],
    ['thou', 'P-2NS', true], ['thou', 'P-2GS', false], ['thee', 'P-2AS', true], ['thy', 'P-2GS', true], ['thy', 'P-2GP', false],
    ['ye', 'P-2NP', true], ['ye', 'P-2NS', false], ['you', 'P-2NS', true], ['you', 'P-2AP', true], ['you', 'P-1AP', false], ['your', 'P-2GP', true], ['your', 'P-2DP', false],
  ] as Array<[string, string, boolean, string?]>)("lets '%s' stand for %s: %s", (english, parse, fits, before) => {
    expect(pronounFits(parse, english.toLowerCase(), before)).toBe(fits);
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

  // mw-u2w5klk.349.210: the model pass cut chunks of its own (Gen 29:6 'He' on αὐτοῦ, Lev 6:9 'it,' on αὐτοῦ, Deu 1:6 'your' on ἡμῶν), and the table judges them as it does the aligner's
  it("lets go of a model 'he' that holds the genitive αὐτοῦ, as it does the aligner's", () => {
    const v = verseOf(greek, [chunk('he', [3], 'model'), chunk('sent', [0])]);
    const out = settlePronouns(v);
    expect(held(out, 'he')).toEqual([]);
    expect(out.e[0].y).toBe('model');
    expect(out.g[3].e).toBeUndefined();
  });

  it("lets go of a model 'your' on ἡμῶν, a Greek 'our' that no English 'your' renders", () => {
    const v = verseOf([word('ἡμῶν', 'ἐγώ', 'P-1GP'), word('θεός', 'θεός', 'N-NSM')], [chunk('your', [0], 'model'), chunk('God', [1], 'model')]);
    const out = settlePronouns(v);
    expect(held(out, 'your')).toEqual([]);
    expect(held(out, 'God')).toEqual(['θεός']);
  });

  it("gives the Greek a model chunk let go of to the pronoun it fits: the 'it' on αὐτοῦ lets it go to the 'its' with none", () => {
    const g = [word('θυσιαστηρίου', 'θυσιαστήριον', 'N-GSN'), word('αὐτοῦ', 'αὐτός', 'P-GSN')];
    const v = verseOf(g, [chunk('altar', [0], 'model'), chunk('it,', [1], 'model'), chunk('its', [], 'model')]);
    const out = settlePronouns(v);
    expect(held(out, 'it,')).toEqual([]);
    expect(held(out, 'its')).toEqual(['αὐτοῦ']);
  });

  it("keeps the model's confidence on a chunk it lets go of, and the aligner's gone", () => {
    const v = verseOf(greek, [chunk('he', [3], 'model'), chunk('sent', [0])]);
    expect(settlePronouns(v).e[0].c).toBe(0.7);
    expect(settlePronouns(verseOf(greek, [chunk('he', [3]), chunk('sent', [0])])).e[0].c).toBeUndefined();
  });

  it("keeps the 'they' of 'because they pursued' on the accusative αὐτούς, the subject of the infinitive διῶξαι (Amo 1:11)", () => {
    const g = [word('τοῦ', 'ὁ', 'T-GSN'), word('διῶξαι', 'διώκω', 'V-AAN'), word('αὐτοὺς', 'αὐτός', 'P-APM')];
    const v = verseOf(g, [chunk('because', [0], 'model'), chunk('they', [2], 'model'), chunk('pursued', [1], 'model')]);
    expect(settlePronouns(v)).toBe(v);
    const mine = verseOf(g, [chunk('because', [0]), chunk('they', [2]), chunk('pursued', [1])]);
    expect(held(settlePronouns(mine), 'they')).toEqual([]);
  });

  it("keeps the 'it' of 'burn on it' on the genitive αὐτοῦ of ἐπ᾽ αὐτοῦ (Lev 6:9), but not an 'it' after no preposition", () => {
    const g = [word('καυθήσεται', 'καίω', 'V-FPI-3S'), word('ἐπ᾽', 'ἐπί', 'PREP'), word('αὐτοῦ', 'αὐτός', 'P-GSN')];
    const on = verseOf(g, [chunk('shall burn', [0], 'model'), chunk('on', [1], 'model'), chunk('it,', [2], 'model')]);
    expect(settlePronouns(on)).toBe(on);
    const bare = verseOf([word('καυθήσεται', 'καίω', 'V-FPI-3S'), word('αὐτοῦ', 'αὐτός', 'P-GSN')], [chunk('shall burn', [0], 'model'), chunk('it,', [1], 'model')]);
    expect(held(settlePronouns(bare), 'it,')).toEqual([]);
  });

  it("keeps a model pair that agrees: 'mine' renders the dative ἐμοί of 'shall be mine' (Gen 48:5)", () => {
    const v = verseOf([word('ἐμοί', 'ἐγώ', 'P-1DS'), word('ἔσονται', 'εἰμί', 'V-FMI-3P')], [chunk('mine;', [0], 'model'), chunk('shall be', [1], 'model')]);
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

// mw-u2w5klk.349.226: the table had no gender, so the aligner's 'he' of Gen 29:6 ('Is he well?') stood on αὐτὴ (P-NSF, Rachel's 'she')
describe('pronounFits: gender', () => {
  it.each([
    ['he', 'P-NSF', false], ['he', 'P-NSM', true], ['he', 'P-NSN', true],
    ['his', 'P-GSF', false], ['his', 'P-GSM', true], ['him', 'P-ASF', false], ['him', 'P-DSF', false], ['him', 'P-DSM', true],
    ['she', 'P-NSM', false], ['she', 'P-NSF', true], ['her', 'P-GSM', false], ['her', 'P-ASM', false], ['her', 'P-ASF', true], ['hers', 'P-DSM', false], ['hers', 'P-DSF', true],
    ['they', 'P-NPF', true], ['they', 'P-NPM', true], ['them', 'P-APF', true], ['their', 'P-GPF', true], ['it', 'P-NSF', true], ['it', 'P-ASM', true],
  ] as Array<[string, string, boolean]>)("lets '%s' stand for %s: %s", (english, parse, fits) => {
    expect(pronounFits(parse, english)).toBe(fits);
  });

  it("lets go of the 'he' of 'Is he well?' that holds the feminine αὐτὴ, and gives αὐτὴ to the 'she' the verse lacks (Gen 29:6)", () => {
    const g = [word('ὑγιαίνει', 'ὑγιαίνω', 'V-PAI-3S'), word('αὐτὴ', 'αὐτός', 'P-NSF')];
    const v = verseOf(g, [chunk('Is', [0]), chunk('he', [1], 'model'), chunk('she', [], 'model')]);
    const out = settlePronouns(v);
    expect(held(out, 'he')).toEqual([]);
    expect(held(out, 'she')).toEqual(['αὐτὴ']);
  });

  it("lets go of a 'she' on a masculine word and an aligner 'him' on a feminine one", () => {
    const m = verseOf([word('αὐτὸς', 'αὐτός', 'P-NSM'), word('εἶπεν', 'λέγω', 'V-AAI-3S')], [chunk('she', [0]), chunk('said', [1])]);
    expect(held(settlePronouns(m), 'she')).toEqual([]);
    const f = verseOf([word('εἶδεν', 'ὁράω', 'V-AAI-3S'), word('αὐτήν', 'αὐτός', 'P-ASF')], [chunk('saw', [0]), chunk('him', [1])]);
    expect(held(settlePronouns(f), 'him')).toEqual([]);
  });
});

// mw-u2w5klk.349.221: Brenton writes "our's" (Gen 31:16, 'all the wealth shall be our's', ἡμῖν); lettersOf takes the 's off, so it read as 'our' (a genitive) and let go of the dative ἡμῖν
describe('settlePronouns: the absolute possessives', () => {
  it("keeps \"our's\" on ἡμῖν (P-1DP), and \"ours?\" on a dative or genitive of the first person plural", () => {
    for (const english of ["our's", 'ours?', 'ours']) {
      const v = verseOf([word('ἡμῖν', 'ἐγώ', 'P-1DP'), word('ἔσται', 'εἰμί', 'V-FMI-3S')], [chunk(english, [0]), chunk('shall be', [1])]);
      expect(settlePronouns(v)).toBe(v);
    }
  });

  it("still lets go of \"our's\" on a Greek word of another person or number", () => {
    const v = verseOf([word('ὑμῖν', 'σύ', 'P-2DP'), word('ἔσται', 'εἰμί', 'V-FMI-3S')], [chunk("our's", [0]), chunk('shall be', [1])]);
    expect(held(settlePronouns(v), "our's")).toEqual([]);
  });

  it.each([
    ['ours', 'P-1DP', true], ['ours', 'P-1GP', true], ['ours', 'P-1AP', false], ['ours', 'P-1DS', false], ['yours', 'P-2DP', true], ['yours', 'P-2NP', false],
    ['hers', 'P-DSF', true], ['hers', 'P-NSF', false], ['theirs', 'P-GPM', true], ['theirs', 'P-DSM', false],
  ] as Array<[string, string, boolean]>)("lets '%s' stand for %s: %s", (english, parse, fits) => {
    expect(pronounFits(parse, english)).toBe(fits);
  });
});
