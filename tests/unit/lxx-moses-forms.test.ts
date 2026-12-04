// The Moses forms (story mw-u2w5klk.543): a form rule's reading of a name the lexicon lists under two spellings ('Μωϋσῆς, Μωσῆς', TAGNT's) is offered under the lexicon's lemma, not a second lemma Μωσῆς;
// Μωσεῖ (Exo.4:27#9, 16:22#24, 31:18#3) is the dative of Μωσῆς; and Μωυσῆ, which the lexicon reads as a dative alone (its Μωϋσῇ with the iota dropped), is the genitive too.
import { describe, expect, it } from 'vitest';
import { completeReadings, type CompleteContext } from '../../scripts/lxx/complete';
import { type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');
const MOSES = nfc('Μωϋσῆς, Μωσῆς');

describe('a name the lexicon lists under two spellings keeps the lexicon\'s lemma (mw-u2w5klk.543)', () => {
  const parserWith = (names: string[]) => ({ lexicon: readTbesg(''), ntPos: new Map<string, Set<string>>(names.map((n) => [nfc(n), new Set(['N:M'])])) });
  const lexicon = (lemma: string, code: string): WordCandidate => ({ lemma: nfc(lemma), morph: code, support: 3, share: 1, via: ['rule'] });
  const morph = (lemma: string, code: string): WordCandidate => ({ lemma: nfc(lemma), morph: code, support: 0, share: 0, via: ['Morpheus'], source: 'morpheus' });
  const mid: CompleteContext = { capital: () => true };
  const listed = (form: string, candidates: WordCandidate[], names: string[] = [MOSES], context: CompleteContext = mid): string[] => {
    const word: PendingWord = { ref: 'Exo.4:27#9', candidates, notes: [] };
    return completeReadings([word], () => nfc(form), undefined, parserWith(names), context)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };

  it('offers Μωσῆν (Exo.15:24#6) under the lexicon\'s lemma, not a second Μωσῆς', () => {
    const got = listed('Μωσῆν', []);
    expect(got).toContain(`${MOSES} N-ASM`);
    expect(got.filter((c) => c.startsWith(`${nfc('Μωσῆς')} `))).toEqual([]);
  });

  it('offers Μωσῆς (Exo.10:29#3) and Μωσῇ (Exo.12:28#11) the same way', () => {
    expect(listed('Μωσῆς', [])).toContain(`${MOSES} N-NSM`);
    expect(listed('Μωσῇ', [])).toEqual([`${MOSES} N-DSM`]);
  });

  it('reads Μωσεῖ (Exo.4:27#9, 16:22#24, 31:18#3) as the dative of Moses', () => {
    expect(listed('Μωσεῖ', [])).toEqual([`${MOSES} N-DSM`]);
  });

  it('keeps a Greek name\'s own lemma where the lexicon does not list it', () => {
    expect(listed('Μωσεῖ', [], [])).toEqual([nfc('Μωσῆς N-DSM')]);
    expect(listed('Μωσῆν', [], [])).toContain(nfc('Μωσῆς N-ASM'));
  });

  it('gives Μωυσῆ the genitive beside the lexicon\'s dative (Exo.18:1#9)', () => {
    const got = listed('Μωυσῆ', [morph('Μωυσῆς', 'N-VSM'), lexicon(MOSES, 'N-DSM')]);
    expect(got).toContain(`${MOSES} N-GSM`);
    expect(got).toContain(`${MOSES} N-DSM`);
  });

  it('gives no genitive to the dative Μωυσῇ, whose iota is written', () => {
    expect(listed('Μωυσῇ', [lexicon(MOSES, 'N-DSM')])).not.toContain(`${MOSES} N-GSM`);
  });

  it('offers a Hebrew form of another two-spelling name under the lexicon\'s lemma too (Ναζαρά)', () => {
    const name = nfc('Ναζαρέθ, Ναζαρά');
    const got = listed('Ναζαρά', [], [name]);
    expect(got.length).toBeGreaterThan(0);
    expect(got.every((c) => c.startsWith(`${name} `))).toBe(true);
  });

  it('leaves a lemma that is not a name\'s spelling alone', () => {
    expect(listed('Μωσῆν', [], [nfc('Κιλικία, Κιλικία')])).toContain(nfc('Μωσῆς N-ASM'));
  });
});
