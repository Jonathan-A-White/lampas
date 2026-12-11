// A lemma Swete prints in the case the lexicon and the rules do not have (story mw-u2w5klk.602, a finding of .557): Jos.12:13#2 Δαβείρ (the name; the listing had only δαβείρ),
// Psa.90:2#4 ἀντιλήμπτωρ (the common noun; the listing had only Ἀντιλήμπτωρ, a name read from the capital), Num.11:3#8 Ἐμπυρισμός (the name of a place; the listing had only ἐμπυρισμός). A choice that
// names the lemma in the right case was a guess because no candidate had that case, and a chosen row would ship the listing's case, the worse one. scripts/lxx/complete.ts `completeReadings` offers
// the other case beside the listing's, so the row names a candidate and is chosen, and ships the lemma it wrote.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyChoices, readChoices } from '../../scripts/lxx/choices';
import { completeReadings, OTHER_CASE_LEMMAS, VIA_OTHER_CASE } from '../../scripts/lxx/complete';
import { type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');
const parser = { lexicon: readTbesg(''), ntPos: new Map<string, Set<string>>() };
const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 0, share: 0, via: ['rule'], ...extra });
// Swete prints each of these forms in lower case somewhere (context.lowerCase), which is why the capital rules add no name of their own
const listed = (form: string, candidates: WordCandidate[]): WordCandidate[] => {
  const word: PendingWord = { ref: 'Jos.12:13#2', candidates, notes: [] };
  return completeReadings([word], () => nfc(form), undefined, parser, { capital: () => true, lowerCase: () => true })[0].candidates;
};
const readings = (cs: WordCandidate[]): string[] => cs.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);

describe('the other case of a lemma Swete prints so (mw-u2w5klk.602)', () => {
  it('offers the name Δαβείρ beside δαβείρ, in each reading the lower-case lemma has', () => {
    const got = listed('Δαβείρ', [cand('δαβείρ', 'N-GSF'), cand('δαβείρ', 'N-ASF')]);
    expect(readings(got)).toEqual(expect.arrayContaining([nfc('δαβείρ N-GSF'), nfc('δαβείρ N-ASF'), nfc('Δαβείρ N-GSF'), nfc('Δαβείρ N-ASF')]));
    const other = got.find((c) => c.lemma === nfc('Δαβείρ') && c.morph === 'N-GSF');
    expect(other?.beside).toBe(true);
    expect(other?.via).toEqual([VIA_OTHER_CASE]);
  });

  it('offers the common noun ἀντιλήμπτωρ beside the Ἀντιλήμπτωρ a capital gave', () => {
    const got = listed('Ἀντιλήμπτωρ', [cand('Ἀντιλήμπτωρ', 'N-NSM', { source: 'form' })]);
    expect(readings(got)).toEqual(expect.arrayContaining([nfc('Ἀντιλήμπτωρ N-NSM'), nfc('ἀντιλήμπτωρ N-NSM')]));
  });

  it('offers the name Ἐμπυρισμός beside ἐμπυρισμός for a form with a capital, and none for the common noun in lower case', () => {
    expect(readings(listed('Ἐνπυρισμός', [cand('ἐμπυρισμός', 'N-NSM', { beside: true })]))).toContain(nfc('Ἐμπυρισμός N-NSM'));
    expect(readings(listed('ἐνπυρισμός', [cand('ἐμπυρισμός', 'N-NSM', { beside: true })]))).toEqual([nfc('ἐμπυρισμός N-NSM')]);
  });

  it('puts the lemma\'s other case last, so a choice that names no lemma still takes the first reading', () => {
    const got = listed('Δαβείρ', [cand('δαβείρ', 'N-GSF')]);
    expect(got.findIndex((c) => c.lemma === nfc('δαβείρ') && c.morph === 'N-GSF')).toBeLessThan(got.findIndex((c) => c.lemma === nfc('Δαβείρ') && c.morph === 'N-GSF'));
  });

  it('adds nothing to any other lemma, and holds only the three words (αριήλ left it for `missedReadings`, story mw-u2w5klk.788)', () => {
    expect(readings(listed('Σίν', [cand('Σίν', 'N-NSF')]))).toEqual([nfc('Σίν N-NSF')]);
    expect([...OTHER_CASE_LEMMAS.keys()].sort()).toEqual([nfc('δαβείρ'), nfc('ἐμπυρισμός'), nfc('Ἀντιλήμπτωρ')].sort());
  });

  it('settles a row that names the right case as a chosen row that ships the lemma it wrote', () => {
    const word: PendingWord = { ref: 'Jos.12:13#2', candidates: listed('Δαβείρ', [cand('δαβείρ', 'N-GSF')]), notes: [] };
    const choices = readChoices('ref\tparsing\tlemma\tmark\nJos.12:13#2\tN-GSF\tΔαβείρ\t\n');
    const got = applyChoices([word], choices);
    expect(got.refused).toEqual([]);
    expect(got.chosen.map((w) => [w.lemma, w.morph, w.confidence])).toEqual([[nfc('Δαβείρ'), 'N-GSF', 0.8]]);
  });
});

describe('the five guess rows of story mw-u2w5klk.602 are chosen rows in the committed choices files', () => {
  const rows = (file: string, refs: string[]): string[] => readFileSync(join('data', 'lxx', 'choices', file), 'utf8').split('\n').filter((l) => refs.includes(l.split('\t')[0]));

  it('Δαβείρ x4 of Joshua keep the lemma, with no guess mark', () => {
    const got = rows('jos-03.tsv', ['Jos.12:13#2', 'Jos.15:15#8', 'Jos.15:15#12', 'Jos.15:49#7']);
    expect(got).toHaveLength(4);
    for (const r of got) {
      expect(r.split('\t')[2]).toBe(nfc('Δαβείρ'));
      expect(r).not.toContain('guess');
    }
  });

  it('ἀντιλήμπτωρ of Psalm 90:2 keeps the lemma, with no guess mark', () => {
    const got = rows('psa-08.tsv', ['Psa.90:2#4']);
    expect(got).toHaveLength(1);
    expect(got[0].split('\t')[2]).toBe(nfc('ἀντιλήμπτωρ'));
    expect(got[0]).not.toContain('guess');
  });

  it('Ἐμπυρισμός of Numbers 11:3 keeps the lemma, with no guess mark', () => {
    const got = rows('num-04.tsv', ['Num.11:3#8']);
    expect(got).toHaveLength(1);
    expect(got[0].split('\t')[2]).toBe(nfc('Ἐμπυρισμός'));
    expect(got[0]).not.toContain('guess');
  });
});
