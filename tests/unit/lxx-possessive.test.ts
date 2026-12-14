// The possessive adjective's genders and numbers (story mw-u2w5klk.462; scripts/lxx/complete.ts `possessiveReadings`): TAGNT tags σός, ἐμός, ἡμέτερος and ὑμέτερος
// only in the genders and numbers it has for that exact form (σόν as S-2SASN alone), so the Septuagint's masculine or feminine use of the same form had no right candidate and was a guess
// (Pro.1:14#3 σὸν is S-2SASM, Pro.3:22#21 σοῖς is S-2SDPN). Each reading the form's ending allows is added beside the candidates, in the possessor's person the lemma has.
import { describe, expect, it } from 'vitest';
import { completeReadings } from '../../scripts/lxx/complete';
import { NOTE_NO_CANDIDATE, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');

describe('the possessive adjective in every gender and number its form has (mw-u2w5klk.462)', () => {
  const parser = { lexicon: readTbesg(''), ntPos: new Map<string, Set<string>>() };
  const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['rule: an ending'], ...extra });
  const listed = (form: string, candidates: WordCandidate[]): WordCandidate[] => {
    const word: PendingWord = { ref: 'x', candidates, notes: candidates.length ? [] : [NOTE_NO_CANDIDATE] };
    return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates;
  };
  const names = (got: WordCandidate[]): string[] => got.map((c) => `${c.lemma} ${c.morph}`);

  it('offers σόν its masculine: Pro.1:14#3 σὸν is σός S-2SASM beside the neuter TAGNT has', () => {
    const got = listed('σὸν', [cand('σός', 'S-2SASN', { support: 2 }), cand('σός', 'S-2SNSN', { support: 2 }), cand('σός', 'S-2SVSN', { support: 0 })]);
    expect(names(got)).toEqual(expect.arrayContaining([nfc('σός S-2SASM'), nfc('σός S-2SASN'), nfc('σός S-2SNSN')]));
    expect(got.find((c) => c.morph === 'S-2SASM')?.beside).toBe(true);
    // the readings that were there are kept as they were, once each
    expect(got.filter((c) => c.morph === 'S-2SASN')).toHaveLength(1);
    expect(got.find((c) => c.morph === 'S-2SASN')?.beside).toBeUndefined();
  });

  it('offers σοῖς the dative plural of the neuter and the masculine: Pro.3:22#21 is σός S-2SDPN, in the second person the lemma has, not the rule\'s S-1', () => {
    const got = listed('σοῖς', [cand('σός', 'S-1PDPM'), cand('σός', 'S-1SDPN')]);
    expect(names(got)).toEqual(expect.arrayContaining([nfc('σός S-2SDPN'), nfc('σός S-2SDPM')]));
    // the feminine dative plural is σαῖς, another form
    expect(names(got)).not.toContain(nfc('σός S-2SDPF'));
  });

  it('does it for ἐμός, ἡμέτερος and ὑμέτερος in their own person and number', () => {
    expect(names(listed('ἐμῶν', [cand('ἐμός', 'S-1SGPN')]))).toEqual(expect.arrayContaining([nfc('ἐμός S-1SGPM'), nfc('ἐμός S-1SGPF'), nfc('ἐμός S-1SGPN')]));
    expect(names(listed('ἡμετέρας', [cand('ἡμέτερος', 'S-1PAPF')]))).toEqual(expect.arrayContaining([nfc('ἡμέτερος S-1PGSF'), nfc('ἡμέτερος S-1PAPF')]));
    expect(names(listed('ὑμετέρους', [cand('ὑμέτερος', 'S-2PAPM')]))).toContain(nfc('ὑμέτερος S-2PAPM'));
    expect(names(listed('ὑμέτερον', [cand('ὑμέτερος', 'S-2PASN')]))).toEqual(expect.arrayContaining([nfc('ὑμέτερος S-2PASM'), nfc('ὑμέτερος S-2PNSN')]));
  });

  it('adds nothing for a form that is not the lemma\'s stem and an ending, nor for another lemma, nor for a code that is not a possessive', () => {
    expect(names(listed('λόγον', [cand('σός', 'S-2SASN')]))).toEqual([nfc('σός S-2SASN')]);
    expect(names(listed('ἐμοῦ', [cand('ἐγώ', 'P-1GS')]))).toEqual([nfc('ἐγώ P-1GS')]);
    // the neuter's nominative and vocative are its accusative's form (mw-u2w5klk.630); no masculine, no other code
    expect(names(listed('σόν', [cand('σός', 'A-ASN')]))).toEqual([nfc('σός A-ASN'), nfc('σός A-NSN'), nfc('σός A-VSN')]);
  });
});

describe('the possessives TAGNT has no row for: σφέτερος and Morpheus\'s ἡμός and ὑμός (mw-u2w5klk.631, from .489)', () => {
  const parser = { lexicon: readTbesg(''), ntPos: new Map<string, Set<string>>() };
  const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 0, share: 0, via: ['Morpheus: the second method, a build tool'], source: 'morpheus', beside: true, ...extra });
  const listed = (form: string, candidates: WordCandidate[]): string[] => {
    const word: PendingWord = { ref: 'x', candidates, notes: candidates.length ? [] : [NOTE_NO_CANDIDATE] };
    return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates.map((c) => `${c.lemma} ${c.morph}`);
  };

  it('lists ἡμῶν as ἡμός in each gender of the genitive plural, and ὑμῶν as ὑμός', () => {
    expect(listed('ἡμῶν', [cand('ἡμός', 'A-GPM')])).toEqual(expect.arrayContaining([nfc('ἡμός A-GPM'), nfc('ἡμός A-GPF'), nfc('ἡμός A-GPN')]));
    expect(listed('ὑμῶν', [cand('ὑμός', 'A-GPN')])).toEqual(expect.arrayContaining([nfc('ὑμός A-GPM'), nfc('ὑμός A-GPF'), nfc('ὑμός A-GPN')]));
  });

  it('lists σφετέρων as σφέτερος in each gender, in the Morpheus code (A-) and in a possessive\'s (S-3P)', () => {
    expect(listed('σφετέρων', [cand('σφέτερος', 'A-GPM')])).toEqual(expect.arrayContaining([nfc('σφέτερος A-GPF'), nfc('σφέτερος A-GPN')]));
    expect(listed('σφετέρων', [cand('σφέτερος', 'S-3PGPM', { source: undefined, beside: undefined })])).toEqual(expect.arrayContaining([nfc('σφέτερος S-3PGPF'), nfc('σφέτερος S-3PGPN')]));
    expect(listed('σφετέρᾳ', [cand('σφέτερος', 'S-3PDSM', { source: undefined, beside: undefined })])).toEqual(expect.arrayContaining([nfc('σφέτερος S-3PDSF')]));
  });

  it('adds no gender a form has not: σφετέρους is the masculine accusative plural alone', () => {
    const got = listed('σφετέρους', [cand('σφέτερος', 'A-APM')]);
    expect(got).not.toContain(nfc('σφέτερος A-APF'));
    expect(got).not.toContain(nfc('σφέτερος A-APN'));
  });
});


describe('the possessives Morpheus codes A- are offered the S- codes the choices use (mw-u2w5klk.857, from .631)', () => {
  const parser = { lexicon: readTbesg(''), ntPos: new Map<string, Set<string>>() };
  const cand = (lemma: string, morph: string): WordCandidate => ({ lemma: nfc(lemma), morph, support: 0, share: 0, via: ['Morpheus: the second method, a build tool'], source: 'morpheus', beside: true });
  const listed = (form: string, candidates: WordCandidate[]): string[] => {
    const word: PendingWord = { ref: 'x', candidates, notes: [] };
    return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates.map((c) => `${c.lemma} ${c.morph}`);
  };

  it('offers ἡμέτερα, whose only candidate is Morpheus\'s ἡμέτερος A-NPN, S-1PNPN beside it', () => {
    const got = listed('ἡμέτερα', [cand('ἡμέτερος', 'A-NPN')]);
    expect(got).toContain(nfc('ἡμέτερος S-1PNPN'));
    expect(got).toContain(nfc('ἡμέτερος A-NPN'));
  });

  it('does it for ὑμέτερος and ἐμός in their own person and number', () => {
    expect(listed('ὑμετέρων', [cand('ὑμέτερος', 'A-GPM')])).toEqual(expect.arrayContaining([nfc('ὑμέτερος S-2PGPM'), nfc('ὑμέτερος S-2PGPF'), nfc('ὑμέτερος S-2PGPN')]));
    expect(listed('ἐμῶν', [cand('ἐμός', 'A-GPN')])).toEqual(expect.arrayContaining([nfc('ἐμός S-1SGPM'), nfc('ἐμός S-1SGPF'), nfc('ἐμός S-1SGPN')]));
  });

  it('adds no S- code for σός\'s A- code or for an adjective that is no possessive', () => {
    expect(listed('σόν', [cand('σός', 'A-ASN')]).filter((r) => r.includes(' S-'))).toEqual([]);
    expect(listed('καθαρόν', [cand('καθαρός', 'A-ASN')]).filter((r) => r.includes(' S-'))).toEqual([]);
  });
});
