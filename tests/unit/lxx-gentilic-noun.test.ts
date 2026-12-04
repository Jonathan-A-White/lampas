// A gentilic a lexicon or Morpheus reads as an adjective (story mw-u2w5klk.542: Ἀμορραῖος A-GPM, Jos.2:10#26 τῶν Ἀμορραίων) is also the noun for the man: a capital in the middle of a clause says it is
// used as a name, so the masculine readings are offered as N- beside the A- ones (scripts/lxx/parser.ts `nameFromAdjective`, called by `completeReadings`).
import { describe, expect, it } from 'vitest';
import { completeReadings, type CompleteContext } from '../../scripts/lxx/complete';
import { type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');

describe('a capitalised gentilic read as an adjective is offered as a noun too (mw-u2w5klk.542)', () => {
  const parser = { lexicon: readTbesg(''), ntPos: new Map<string, Set<string>>() };
  const morph = (lemma: string, code: string): WordCandidate => ({ lemma: nfc(lemma), morph: code, support: 0, share: 0, via: ['Morpheus'], source: 'morpheus' });
  const lexicon = (lemma: string, code: string): WordCandidate => ({ lemma: nfc(lemma), morph: code, support: 3, share: 1, via: ['rule'] });
  const listed = (form: string, candidates: WordCandidate[], context: CompleteContext): string[] => {
    const word: PendingWord = { ref: 'Jos.2:10#26', candidates, notes: [] };
    return completeReadings([word], () => nfc(form), undefined, parser, context)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };
  const GPM = ['A-GPF', 'A-GPM', 'A-GPN'].map((m) => morph('Ἀμορραῖος', m));

  it('offers Ἀμορραίων the masculine genitive plural noun beside Morpheus\'s adjective readings', () => {
    const got = listed('Ἀμορραίων', GPM, { capital: () => true });
    expect(got).toContain(nfc('Ἀμορραῖος N-GPM'));
    expect(got).toContain(nfc('Ἀμορραῖος A-GPM'));
    expect(got).not.toContain(nfc('Ἀμορραῖος N-GPF'));
  });

  it('offers Ἀμορραίῳ the masculine dative singular noun', () => {
    expect(listed('Ἀμορραίῳ', [morph('Ἀμορραῖος', 'A-DSM'), morph('Ἀμορραῖος', 'A-DSN')], { capital: () => true })).toContain(nfc('Ἀμορραῖος N-DSM'));
  });

  it('offers it where the lexicon reads the adjective, not only Morpheus', () => {
    const got = listed('Ἀμορραίων', [lexicon('Ἀμορραῖος', 'A-GPM')], { capital: () => true });
    expect(got).toContain(nfc('Ἀμορραῖος N-GPM'));
  });

  it('marks the noun as beside, from the form', () => {
    const word: PendingWord = { ref: 'Jos.2:10#26', candidates: GPM, notes: [] };
    const c = completeReadings([word], () => nfc('Ἀμορραίων'), undefined, parser, { capital: () => true })[0].candidates.find((x) => x.morph === 'N-GPM');
    expect(c?.beside).toBe(true);
    expect(c?.source).toBe('form');
  });

  it('adds none to a capital that only opens a clause', () => {
    expect(listed('Ἀμορραίων', GPM, { capital: () => false, opening: () => true })).not.toContain(nfc('Ἀμορραῖος N-GPM'));
  });

  it('adds none where Swete writes the form in lower case somewhere', () => {
    expect(listed('Ἀμορραίων', GPM, { capital: () => true, lowerCase: () => true })).not.toContain(nfc('Ἀμορραῖος N-GPM'));
  });

  it('adds none to a lower-case adjective', () => {
    expect(listed('ἁγίων', [morph('ἅγιος', 'A-GPM')], { capital: () => true })).not.toContain(nfc('ἅγιος N-GPM'));
  });
});
