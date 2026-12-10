// Swete's spellings the candidate listing missed, and a second lemma it hid (story mw-u2w5klk.746, a fold of .396 and .676): a pluperfect written without its augment (ἱστήκει for the
// New Testament's εἱστήκει, Eze.8:11#16), -ερα for -αρα (τέσσερα, Eze.10:11#7), a velar written ν before κ (Ἐνκαταλέλοιπεν, Eze.9:9#29), and a lemma the listing hides (`hidden`) that a line
// naming no lemma still counted as a second one ('has more than one lemma', Dan.8:4#9 ἀνατολάς N-APF: ἀνατολή shown, ἀνατολάς hidden).
import { describe, expect, it } from 'vitest';
import { checkChoices, parseModelLines } from '../../scripts/lxx/choose';
import { NOTE_OWN_SPELLING, deriveWord, type DerivedWord, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { trainParser } from '../../scripts/lxx/parser';
import { spellings } from '../../scripts/lxx/swete';
import { formIndex, readTagnt } from '../../scripts/lxx/tagnt';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');
const spelt = (form: string): Array<[string, string]> => spellings(nfc(form)).map(([why, alt]) => [why, nfc(alt)]);

describe("Swete's other spellings of a form (mw-u2w5klk.746)", () => {
  it('adds the augment to a pluperfect written without it: ἱστήκει as εἱστήκει, ἱστήκεισαν as εἱστήκεισαν', () => {
    expect(spelt('ἱστήκει')).toContainEqual(['augment added to a pluperfect', nfc('εἱστήκει')]);
    expect(spelt('ἱστήκεισαν')).toContainEqual(['augment added to a pluperfect', nfc('εἱστήκεισαν')]);
    // the first thing tried: the ει read as ι would offer ἱστήκι
    expect(spelt('ἱστήκει')[0][0]).toBe('augment added to a pluperfect');
    // a word that merely begins with the letters, or already has the augment, is left alone
    expect(spelt('εἱστήκει').map(([why]) => why)).not.toContain('augment added to a pluperfect');
    expect(spelt('ἵστανται').map(([why]) => why)).not.toContain('augment added to a pluperfect');
  });

  it('reads -ερ- for -αρ- in τέσσαρες: τέσσερα, τέσσερες, τεσσέρων', () => {
    expect(spelt('τέσσερα')).toContainEqual(['ερ written αρ', nfc('τέσσαρα')]);
    expect(spelt('τεσσέρων')).toContainEqual(['ερ written αρ', nfc('τεσσάρων')]);
    expect(spelt('τέσσαρα').map(([why]) => why)).not.toContain('ερ written αρ');
  });

  it('reads ν before a velar as γ at the start of a word: Ἐνκαταλέλοιπεν, σύνκαμψον', () => {
    expect(spelt('Ἐνκαταλέλοιπεν')).toContainEqual(['ν written before a velar', nfc('Ἐγκαταλέλοιπεν')]);
    expect(spelt('σύνκαμψον')).toContainEqual(['ν written before a velar', nfc('σύγκαμψον')]);
    expect(spelt('ἐνθυμέομαι').map(([why]) => why)).not.toContain('ν written before a velar');
  });

  const tagnt = readTagnt([
    'Jhn.1.35#04=NKO\tεἱστήκει (heistēkei)\thad stood\tG2476=V-LAI-3S\tἵστημι=to stand\tNA28+NA27',
    'Act.9.7#07=NKO\tεἱστήκεισαν (heistēkeisan)\thad stood\tG2476=V-LAI-3P\tἵστημι=to stand\tNA28+NA27',
    'Jhn.19.23#14=NKO\tτέσσαρα (tessara)\tfour\tG5064=A-APN\tτέσσαρες=four\tNA28+NA27',
    'Act.1.1#01=NKO\tἐγκαταλέλοιπας (egkataleloipas)\thave forsaken\tG1459=V-RAI-2S\tἐγκαταλείπω=to forsake\tNA28+NA27',
  ]);
  const parser = trainParser(tagnt, readTbesg(''));
  const index = formIndex(tagnt);
  const word = (form: string) => ({ ref: 'Eze.1:1#1', form: nfc(form), display: nfc(form) });

  const has = (w: PendingWord | DerivedWord, lemma: string, morph: string): boolean => w.candidates.some((c) => c.lemma === nfc(lemma) && c.morph === morph);

  it('lists ἵστημι V-LAI-3S for ἱστήκει and V-LAI-3P for ἱστήκεισαν, and A-APN τέσσαρες for τέσσερα, for the model: none is settled', () => {
    const a = deriveWord(word('ἱστήκει'), index, parser);
    expect(has(a, 'ἵστημι', 'V-LAI-3S')).toBe(true);
    expect(a.notes).toContain('spelling: augment added to a pluperfect');
    expect('layer' in a).toBe(false);
    const b = deriveWord(word('ἱστήκεισαν'), index, parser);
    expect(has(b, 'ἵστημι', 'V-LAI-3P')).toBe(true);
    expect('layer' in b).toBe(false);
    const c = deriveWord(word('τέσσερα'), index, parser);
    expect(has(c, 'τέσσαρες', 'A-APN')).toBe(true);
    expect(c.notes).toContain('spelling: er written ar');
    expect('layer' in c).toBe(false);
    expect(c.notes).toContain(NOTE_OWN_SPELLING);
  });

  it('lists ἐγκαταλείπω for a form whose ν stands before κ', () => {
    // the fixture has ἐγκαταλέλοιπας only: Ἐνκαταλέλοιπας is that word with Swete's spelling
    const w = deriveWord(word('Ἐνκαταλέλοιπας'), index, parser);
    expect(has(w, 'ἐγκαταλείπω', 'V-RAI-2S')).toBe(true);
    expect('layer' in w).toBe(false);
    expect(w.notes).toContain('spelling: nu written before a velar');
  });
});

describe('a lemma the listing hides is not a second lemma for a line that names none (mw-u2w5klk.746, Dan.8:4#9)', () => {
  const cand = (lemma: string, morph: string, hidden?: true): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, ...(hidden ? { hidden } : {}) });
  const pending = (candidates: WordCandidate[]): PendingWord => ({ ref: 'Dan.8:4#9', candidates, notes: [] });

  it('takes the shown lemma', () => {
    const w = pending([cand('ἀνατολάς', 'N-APF', true), cand('ἀνατολή', 'N-APF')]);
    const checked = checkChoices([w], parseModelLines('Dan.8:4#9 N-APF').lines);
    expect(checked.offences).toEqual([]);
    expect(checked.rows[0]).toMatchObject({ parsing: 'N-APF', lemma: nfc('ἀνατολή') });
  });

  it('still takes the hidden lemma when the line names it, and still refuses two shown lemmas', () => {
    const w = pending([cand('ἀνατολάς', 'N-APF', true), cand('ἀνατολή', 'N-APF')]);
    const named = checkChoices([w], parseModelLines('Dan.8:4#9 N-APF ἀνατολάς').lines);
    expect(named.offences).toEqual([]);
    expect(named.rows[0].lemma).toBe(nfc('ἀνατολάς'));
    const two = pending([cand('α', 'N-NSM'), cand('β', 'N-NSM')]);
    expect(checkChoices([two], parseModelLines('Dan.8:4#9 N-NSM').lines).offences[0]).toMatch(/more than one lemma/);
  });
});
