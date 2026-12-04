// A name Morpheus reads only as a lower-case lemma it makes up (story mw-u2w5klk.519: Job.42:17#56 Ζάρε is listed as ζάρος N-VSM alone; scripts/lxx/complete.ts `completeReadings`):
// a capital in the middle of a clause says a name, and the name's ending here is none a rule knows (-ε after a consonant, the accent earlier), so the form is offered as the name's own lemma.
import { describe, expect, it } from 'vitest';
import { completeReadings, type CompleteContext } from '../../scripts/lxx/complete';
import { type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');

describe('a capital whose only candidate is a lower-case lemma Morpheus makes up (mw-u2w5klk.519)', () => {
  const parser = { lexicon: readTbesg(''), ntPos: new Map<string, Set<string>>() };
  const morph = (lemma: string, code: string): WordCandidate => ({ lemma: nfc(lemma), morph: code, support: 0, share: 0, via: ['Morpheus'], source: 'morpheus' });
  const listed = (form: string, candidates: WordCandidate[], context: CompleteContext, known = parser): string[] => {
    const word: PendingWord = { ref: 'Job.42:17#56', candidates, notes: [] };
    return completeReadings([word], () => nfc(form), undefined, known, context)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };

  it('offers Ζάρε its own name, every case of every gender, beside ζάρος', () => {
    const got = listed('Ζάρε', [morph('ζάρος', 'N-VSM')], { capital: () => true });
    expect(got).toEqual(expect.arrayContaining([nfc('Ζάρε N-NSM'), nfc('Ζάρε N-GSM'), nfc('Ζάρε N-DSM'), nfc('Ζάρε N-ASM'), nfc('Ζάρε N-VSM')]));
    // what Morpheus gave is kept
    expect(got).toContain(nfc('ζάρος N-VSM'));
  });

  it('marks the name as beside, from the form, so no choice that named a candidate is refused', () => {
    const word: PendingWord = { ref: 'Job.42:17#56', candidates: [morph('ζάρος', 'N-VSM')], notes: [] };
    const got = completeReadings([word], () => nfc('Ζάρε'), undefined, parser, { capital: () => true })[0].candidates;
    const name = got.find((c) => c.lemma === nfc('Ζάρε') && c.morph === 'N-NSM');
    expect(name?.beside).toBe(true);
    expect(name?.source).toBe('form');
  });

  it('adds no name to a capital that only opens a clause', () => {
    expect(listed('Ζάρε', [morph('ζάρος', 'N-VSM')], { capital: () => false, opening: () => true })).toEqual([nfc('ζάρος N-VSM')]);
  });

  it('adds none where Swete writes the form in lower case somewhere', () => {
    expect(listed('Ζάρε', [morph('ζάρος', 'N-VSM')], { capital: () => true, lowerCase: () => true })).toEqual([nfc('ζάρος N-VSM')]);
  });

  it('adds none where the lower-case lemma is a word the New Testament has', () => {
    const known = { lexicon: parser.lexicon, ntPos: new Map([[nfc('ζάρος'), new Set(['N'])]]) };
    expect(listed('Ζάρε', [morph('ζάρος', 'N-VSM')], { capital: () => true }, known)).toEqual([nfc('ζάρος N-VSM')]);
  });

  it('adds none to a verb Morpheus reads', () => {
    expect(listed('Ζάρε', [morph('ζαρέω', 'V-PAM-2S')], { capital: () => true })).toEqual([nfc('ζαρέω V-PAM-2S')]);
  });
});
