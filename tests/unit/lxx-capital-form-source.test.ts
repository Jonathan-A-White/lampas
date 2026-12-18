// A capital word's reading Morpheus gives and a host with no cache offers too (mw-u2w5klk.934, a follow-up of .890): it is the rules' own, so it carries the rules' source
// and lxx:rechoose no longer calls a guess row naming it cache-only; a reading only the cache has stays Morpheus's.
import { describe, expect, it } from 'vitest';
import { rulesOwnReadings, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';

const nfc = (s: string): string => s.normalize('NFC');
const cand = (lemma: string, morph: string, source?: WordCandidate['source']): WordCandidate => ({ lemma: nfc(lemma), morph, support: 0, share: 0, via: [source ?? 'rule'], ...(source ? { source } : {}) });
const word = (ref: string, ...candidates: WordCandidate[]): PendingWord => ({ ref, candidates, notes: [] });
const sourceOf = (w: PendingWord, lemma: string, morph: string): string | undefined => w.candidates.find((c) => c.lemma === nfc(lemma) && c.morph === morph)?.source;
const formOf = (forms: Record<string, string>) => (ref: string): string => nfc(forms[ref] ?? '');

describe('a capital word’s reading a host with no cache offers too is the rules’ (mw-u2w5klk.934)', () => {
  it('gives Morpheus’s Γάλγαλα N-NSF (Amo.5:5#19) the source the rules give it, and keeps the reading only the cache has', () => {
    const withCache = [word('Amo.5:5#19', cand('Γάλγαλα', 'N-NSF', 'morpheus'), cand('Γάλγαλα', 'N-VSF', 'morpheus'), cand('Γάλγαλα', 'N-GSF', 'form'))];
    const without = [word('Amo.5:5#19', cand('Γάλγαλα', 'N-NSF', 'form'), cand('Γάλγαλα', 'N-GSF', 'form'))];
    const [got] = rulesOwnReadings(withCache, formOf({ 'Amo.5:5#19': 'Γάλγαλα' }), without);
    expect(sourceOf(got, 'Γάλγαλα', 'N-NSF')).toBe('form');
    expect(sourceOf(got, 'Γάλγαλα', 'N-VSF')).toBe('morpheus');
    expect(got.candidates).toHaveLength(3);
  });

  it('takes a reading the parser gives (no source) as it is: the source is dropped', () => {
    const [got] = rulesOwnReadings([word('A.1:1#1', cand('Σιών', 'N-NSF', 'morpheus'))], formOf({ 'A.1:1#1': 'Σιών' }), [word('A.1:1#1', cand('Σιών', 'N-NSF'))]);
    expect(got.candidates[0].source).toBeUndefined();
    expect('source' in got.candidates[0]).toBe(false);
  });

  it('leaves a name only Morpheus’s lexicon knows (Κάρμηλος N-GSM, Amo.1:2#24) as Morpheus’s: the other host reads no such word', () => {
    const [got] = rulesOwnReadings([word('Amo.1:2#24', cand('Κάρμηλος', 'N-GSM', 'morpheus'))], formOf({ 'Amo.1:2#24': 'Καρμήλου' }), [word('Amo.1:2#24')]);
    expect(sourceOf(got, 'Κάρμηλος', 'N-GSM')).toBe('morpheus');
  });

  it('leaves a lemma the other host spells another way as Morpheus’s', () => {
    const [got] = rulesOwnReadings([word('A.1:1#1', cand('Κάρμηλος', 'N-GSM', 'morpheus'))], formOf({ 'A.1:1#1': 'Καρμήλου' }), [word('A.1:1#1', cand('Καρμήλος', 'N-GSM', 'form'))]);
    expect(sourceOf(got, 'Κάρμηλος', 'N-GSM')).toBe('morpheus');
  });

  it('leaves a word in lower case alone (a common word is Morpheus’s, a host with no cache reads it too or not)', () => {
    const w = word('A.1:1#2', cand('πένης', 'N-APM', 'morpheus'));
    expect(rulesOwnReadings([w], formOf({ 'A.1:1#2': 'πένητας' }), [word('A.1:1#2', cand('πένης', 'N-APM', 'form'))])).toEqual([w]);
  });

  it('leaves a word with no counterpart as it is', () => {
    const w = word('A.1:1#3', cand('Χεβρών', 'N-NSM', 'morpheus'));
    expect(rulesOwnReadings([w], formOf({ 'A.1:1#3': 'Χεβρών' }), [])).toEqual([w]);
  });
});
