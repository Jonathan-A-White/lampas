// The short forms of ἐγώ and σύ lead their listing (story mw-u2w5klk.865, a finding of .239): Hos.13:14#24 μοῦ (after ὀφθαλμῶν) was listed P-1NS, P-2NS and P-NSM of a lemma μοῦ the rules made from the
// form itself, Morpheus's μής N-GSM, and the plain ἐγώ P-1GS only last with support 0, so a model read three invented lemmas before the pronoun. The pronoun is the first reading the listing prints, and
// the rules' lemma that is the form itself and Morpheus's reading of another lemma are `hidden` (still candidates for a choice an earlier session wrote, not printed: scripts/lxx/pending.ts).
// The candidates are the ones the real listing had before the rule (cut from `deriveBook` over the pinned sources), so no raw sources are needed here.
import { describe, expect, it } from 'vitest';
import { completeReadings } from '../../scripts/lxx/complete';
import type { WordCandidate } from '../../scripts/lxx/derive';

const nfc = (s: string): string => s.normalize('NFC');
const rule = (form: string, morph: string): WordCandidate => ({ lemma: nfc(form), morph, support: 1, share: 0.25, via: [`rule: ${form.replace(/[̀-ͯ]/g, '')}- as ${form.replace(/[̀-ͯ]/g, '')}- (1 lemma)`], stemSupport: 0 });
const morpheusJunk = (): WordCandidate => ({ lemma: nfc('μής'), morph: 'N-GSM', support: 0, share: 0, via: ['Morpheus: the second method, a build tool'], beside: true, source: 'morpheus' });

/** What the listing prints for a word (pending.ts candidatesText): its candidates but the hidden ones, as 'lemma morph'. */
function printed(form: string): string[] {
  const candidates = [rule(form, 'P-1NS'), rule(form, 'P-2NS'), rule(form, 'P-NSM'), morpheusJunk()];
  const word = { ref: 'Hos.13:14#24', candidates, notes: ['not in the New Testament: for the parser'] };
  const [got] = completeReadings([word], () => nfc(form), undefined, undefined, {});
  return got.candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
}

describe('the short pronoun leads its listing, with no lemma invented beside it', () => {
  it('Hos.13:14#24 μοῦ: ἐγώ P-1GS first, no μής N-GSM, no lemma μοῦ', () => {
    const got = printed('μοῦ');
    expect(got[0]).toBe(nfc('ἐγώ P-1GS'));
    expect(got).not.toContain(nfc('μής N-GSM'));
    expect(got.filter((s) => s.startsWith(nfc('μοῦ ')))).toEqual([]);
    expect(got).toEqual([nfc('ἐγώ P-1GS')]);
  });

  it.each([
    ['μου', 'ἐγώ P-1GS'],
    ['μοῦ', 'ἐγώ P-1GS'],
    ['μοι', 'ἐγώ P-1DS'],
    ['μοί', 'ἐγώ P-1DS'],
    ['με', 'ἐγώ P-1AS'],
    ['μέ', 'ἐγώ P-1AS'],
    ['σου', 'σύ P-2GS'],
    ['σοῦ', 'σύ P-2GS'],
    ['σοι', 'σύ P-2DS'],
    ['σοί', 'σύ P-2DS'],
    ['σε', 'σύ P-2AS'],
    ['σέ', 'σύ P-2AS'],
  ])('%s lists %s first and offers no lemma but the pronoun', (form, first) => {
    const got = printed(form);
    expect(got[0]).toBe(nfc(first));
    expect(got.every((s) => /^(ἐγώ|σύ) /u.test(nfc(s)))).toBe(true);
    expect(got.filter((s) => s === nfc(first))).toHaveLength(1);
  });

  it('keeps the candidates a word with TAGNT’s own reading has (the possessive ἐμός of μου), and the pronoun already listed stays first once', () => {
    const own: WordCandidate = { lemma: nfc('ἐμός'), morph: 'S-1SGSN', support: 3, share: 0.03, via: ['TAGNT'] };
    const pronoun: WordCandidate = { lemma: nfc('ἐγώ'), morph: 'S-1SGSN', support: 111, share: 0.97, via: ['TAGNT'] };
    const [got] = completeReadings([{ ref: 'a', candidates: [pronoun, own], notes: ['not in the New Testament: for the parser'] }], () => nfc('μου'), undefined, undefined, {});
    expect(got.candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`)).toEqual([nfc('ἐγώ P-1GS'), nfc('ἐμός S-1SGSN')]);
  });

  it('keeps the readings hidden rather than gone: a choice that names the rules’ lemma still finds it', () => {
    const word = { ref: 'Hos.13:14#24', candidates: [rule('μοῦ', 'P-1NS'), morpheusJunk()], notes: ['not in the New Testament: for the parser'] };
    const [got] = completeReadings([word], () => nfc('μοῦ'), undefined, undefined, {});
    expect(got.candidates.filter((c) => c.hidden).map((c) => `${c.lemma} ${c.morph}`)).toEqual([nfc('μοῦ P-1NS'), nfc('μής N-GSM')]);
  });
});
