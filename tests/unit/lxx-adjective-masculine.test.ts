// The masculine of an adjective's form (story mw-u2w5klk.485, a fold of .473 and .465; scripts/lxx/complete.ts `adjectiveReadings`, called from `shapeReadings`): the neuter and the masculine of a
// second-declension adjective share their ending in the accusative singular (καθαρόν, ἄγριον, ἀδύνατον), the genitive, the dative and the dative plural, and a comparative's contracted -ους is the
// nominative and the accusative plural. TAGNT shows a form in one of its genders (καθαρόν is A-ASN, A-NSN), so Job.22:25#9 had no masculine to answer with; and Morpheus's masculine noun βλαστός
// (Job.30:12#3 βλαστοῦ) was left out because the name Βλάστος has the same letters.
import { describe, expect, it } from 'vitest';
import { completeReadings } from '../../scripts/lxx/complete';
import { NOTE_NO_CANDIDATE, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { type MorpheusCache } from '../../scripts/lxx/morpheus';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');

describe("an adjective's masculine beside the neuter (mw-u2w5klk.485)", () => {
  const parser = { lexicon: readTbesg(''), ntPos: new Map<string, Set<string>>() };
  const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['rule: an ending'], ...extra });
  const listed = (form: string, candidates: WordCandidate[], morpheus?: MorpheusCache): WordCandidate[] => {
    const word: PendingWord = { ref: 'x#1', candidates, notes: candidates.length ? [] : [NOTE_NO_CANDIDATE] };
    return completeReadings([word], () => nfc(form), morpheus, parser)[0].candidates;
  };
  const names = (got: WordCandidate[]): string[] => got.map((c) => `${c.lemma} ${c.morph}`);

  it('offers καθαρόν the masculine accusative: Job.22:25#9 is καθαρός A-ASM beside the neuter TAGNT shows', () => {
    const got = listed('καθαρὸν', [cand('καθαρός', 'A-ASN', { support: 4 }), cand('καθαρός', 'A-NSN', { support: 4 }), cand('καθαρός', 'A-VSN', { support: 0 })]);
    expect(names(got)).toEqual(expect.arrayContaining([nfc('καθαρός A-ASM')]));
    expect(got.find((c) => c.morph === 'A-ASM')?.beside).toBe(true);
    // what was there is kept as it was, once each
    expect(got.filter((c) => c.morph === 'A-ASN')).toHaveLength(1);
    expect(got.find((c) => c.morph === 'A-ASN')?.beside).toBeUndefined();
  });

  it('does it for ἀδύνατον and ἄγριον (Job.31:34#15, Job.39:5#7) and for a candidate of the rules, not only TAGNT\'s', () => {
    expect(names(listed('ἀδύνατον', [cand('ἀδύνατος', 'A-NSN', { support: 6 }), cand('ἀδύνατος', 'A-ASN', { support: 1 })]))).toContain(nfc('ἀδύνατος A-ASM'));
    expect(names(listed('ἄγριον', [cand('ἄγριος', 'A-ASN'), cand('ἄγριος', 'A-NSN')]))).toContain(nfc('ἄγριος A-ASM'));
  });

  it('gives the masculine of the other endings neuter and masculine share: the genitive, dative and dative plural', () => {
    expect(names(listed('καθαροῦ', [cand('καθαρός', 'A-GSN')]))).toContain(nfc('καθαρός A-GSM'));
    expect(names(listed('καθαρῷ', [cand('καθαρός', 'A-DSN')]))).toContain(nfc('καθαρός A-DSM'));
    expect(names(listed('καθαρῶν', [cand('καθαρός', 'A-GPN')]))).toContain(nfc('καθαρός A-GPM'));
    expect(names(listed('καθαροῖς', [cand('καθαρός', 'A-DPN')]))).toContain(nfc('καθαρός A-DPM'));
  });

  it('gives the neuter beside a masculine alone, the same form the other way', () => {
    expect(names(listed('καθαρόν', [cand('καθαρός', 'A-ASM')]))).toEqual(expect.arrayContaining([nfc('καθαρός A-ASN'), nfc('καθαρός A-NSN')]));
  });

  it('gives a comparative in -ους its nominative and accusative plural: Job.42:15#8 βελτίους is A-NPF beside Morpheus\'s accusatives', () => {
    const got = listed('βελτίους', [cand('βελτίων', 'A-APF', { source: 'morpheus', beside: true }), cand('βελτίων', 'A-APM', { source: 'morpheus', beside: true })]);
    expect(names(got)).toEqual(expect.arrayContaining([nfc('βελτίων A-NPF'), nfc('βελτίων A-NPM'), nfc('βελτίων A-APF'), nfc('βελτίων A-APM')]));
    expect(got.find((c) => c.morph === 'A-NPF')?.beside).toBe(true);
    expect(got.filter((c) => c.morph === 'A-APF')).toHaveLength(1);
  });

  it('adds nothing for a form that is not the lemma\'s stem and an ending, a lemma that is no adjective in -ος or -ων, nor a noun', () => {
    // no masculine, and no other lemma: the neuter's own nominative and vocative, which are its accusative's form (mw-u2w5klk.630), are all it gets
    expect(names(listed('λόγον', [cand('καθαρός', 'A-ASN')]))).toEqual([nfc('καθαρός A-ASN'), nfc('καθαρός A-NSN'), nfc('καθαρός A-VSN')]);
    expect(names(listed('λόγον', [cand('λόγος', 'N-ASM')]))).toEqual([nfc('λόγος N-ASM')]);
    expect(names(listed('ἀληθές', [cand('ἀληθής', 'A-ASN')]))).not.toContain(nfc('ἀληθής A-ASM'));
  });

  it('keeps Morpheus\'s masculine noun βλαστός beside the name Βλάστος that has the same letters: Job.30:12#3 βλαστοῦ', () => {
    const morpheus: MorpheusCache = new Map([[nfc('βλαστοῦ'), { analyses: [{ lemma: nfc('βλαστός'), code: 'N-GSM' }, { lemma: nfc('βλαστόν'), code: 'N-GSN' }], unmapped: 0 }]]);
    // the New Testament shows the name (Acts 12:20): a known lemma, whose letters the common word shares
    const named = { lexicon: parser.lexicon, ntPos: new Map([[nfc('Βλάστος'), new Set(['N'])]]) };
    const word: PendingWord = { ref: 'x#1', candidates: [cand('Βλάστος', 'N-GSM', { support: 161 }), cand('βλαστός', 'A-GSN', { support: 35 })], notes: [] };
    const got = completeReadings([word], () => nfc('βλαστοῦ'), morpheus, named)[0].candidates;
    expect(names(got)).toEqual(expect.arrayContaining([nfc('Βλάστος N-GSM'), nfc('βλαστός N-GSM'), nfc('βλαστός A-GSN')]));
    const noun = got.find((c) => c.lemma === nfc('βλαστός') && c.morph === 'N-GSM');
    expect(noun?.source).toBe('morpheus');
    // not hidden as another ending of the name's stem: the listing prints it
    expect(noun?.hidden).toBeUndefined();
  });

  it('keeps the common noun βλαστός N-NSM when the form is its own letters, beside the name Βλάστος: 1Ki.7:12#9 βλαστὸς (mw-u2w5klk.706)', () => {
    const morpheus: MorpheusCache = new Map([[nfc('βλαστός'), { analyses: [{ lemma: nfc('βλαστός'), code: 'N-NSM' }], unmapped: 0 }]]);
    const named = { lexicon: parser.lexicon, ntPos: new Map([[nfc('Βλάστος'), new Set(['N'])]]) };
    const word: PendingWord = { ref: 'x#1', candidates: [cand('Βλάστος', 'N-NSM', { support: 429 })], notes: [] };
    const got = completeReadings([word], () => nfc('βλαστὸς'), morpheus, named)[0].candidates;
    const noun = got.find((c) => c.lemma === nfc('βλαστός') && c.morph === 'N-NSM');
    expect(noun).toBeDefined();
    expect(noun?.hidden).toBeUndefined();
    expect(got.find((c) => c.lemma === nfc('Βλάστος') && c.morph === 'N-NSM')?.hidden).toBeUndefined();
  });
});
