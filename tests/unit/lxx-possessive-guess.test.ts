// The guess rows of ἐγώ and σός (story mw-u2w5klk.590, a finding of mw-u2w5klk.562): the model chose a reading of a pronoun or a possessive form that the listing did not offer, so the row was written
// `guess` (0.40, 'the model chose outside the candidates'). Most of the 89 are chosen rows now (mw-u2w5klk.391 gave ἐγώ its P-1GS, .462 gave σός its genders: lxx:rechoose turned them). What still lacked
// the reading is a form of σός with no σός candidate at all (σῶν, σὴ, σή: TAGNT has neither, so the possessive rule had no candidate to widen), and Swete's ἑμοί, a rough breathing for ἐμοί, which
// no TAGNT row matches. A third kind is the model's own code: it wrote A-GPN, A-NSF for σός, a possessive TAGNT tags S-2S..
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { completeReadings } from '../../scripts/lxx/complete';
import { NOTE_NO_CANDIDATE, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');

describe('a form of σός or ἐγώ that no TAGNT row matches is listed with the reading (mw-u2w5klk.590)', () => {
  const parser = { lexicon: readTbesg(''), ntPos: new Map<string, Set<string>>() };
  const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['rule: an ending'], ...extra });
  const listed = (form: string, candidates: WordCandidate[]): string[] => {
    const word: PendingWord = { ref: 'x', candidates, notes: candidates.length ? [] : [NOTE_NO_CANDIDATE] };
    return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates.map((c) => `${c.lemma} ${c.morph}`);
  };

  it('offers σῶν σός in the genitive plural of each gender, beside the junk the parser made of it (Pro.3:9#5, Gen.14:23#11)', () => {
    const got = listed('σῶν', [cand('σῶς', 'N-ASM'), cand('σῶς', 'A-NSN')]);
    expect(got).toEqual(expect.arrayContaining([nfc('σός S-2SGPM'), nfc('σός S-2SGPF'), nfc('σός S-2SGPN')]));
    // the parser's candidates stay, as they were
    expect(got).toContain(nfc('σῶς N-ASM'));
  });

  it('offers σὴ and σή the feminine nominative, and σῆς the genitive (Pro.3:1#11, Lev.18:10#15)', () => {
    expect(listed('σὴ', [cand('σής', 'N-NSM')])).toEqual(expect.arrayContaining([nfc('σός S-2SNSF')]));
    expect(listed('σή', [cand('σής', 'N-NSM')])).toEqual(expect.arrayContaining([nfc('σός S-2SNSF')]));
    expect(listed('σῆς', [cand('σής', 'N-GSM')])).toEqual(expect.arrayContaining([nfc('σός S-2SGSF')]));
  });

  it('offers a form with no candidate at all the same', () => {
    expect(listed('σῶν', [])).toEqual(expect.arrayContaining([nfc('σός S-2SGPN')]));
  });

  it('offers ἑμοί, Swete\'s rough breathing for ἐμοί, the pronoun ἐγώ P-1DS (Psa.27:1#13)', () => {
    expect(listed('ἑμοί', [cand('ἐμοί', 'P-1NS'), cand('ἐμός', 'S-1SNPM')])).toContain(nfc('ἐγώ P-1DS'));
  });

  it('adds no σός to a word that is not one: the short pronoun σοι, the accusative σε, a noun, σός itself once it is listed', () => {
    expect(listed('σοί', [cand('σύ', 'P-2DS')]).filter((r) => r.startsWith(nfc('σός')))).toEqual([]);
    expect(listed('σε', [cand('σύ', 'P-2AS')]).filter((r) => r.startsWith(nfc('σός')))).toEqual([]);
    expect(listed('λόγων', [cand('λόγος', 'N-GPM')]).filter((r) => r.startsWith(nfc('σός')))).toEqual([]);
    expect(listed('σῶν', [cand('σός', 'S-2SGPN')]).filter((r) => r === nfc('σός S-2SGPN'))).toHaveLength(1);
  });
});

describe('no choices row for ἐγώ or σός is a guess (mw-u2w5klk.590)', () => {
  it('holds every row of the two lemmas at the chosen confidence, none marked guess', () => {
    const dir = join('data', 'lxx', 'choices');
    const guesses: string[] = [];
    let rows = 0;
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.tsv')).sort()) {
      for (const line of readFileSync(join(dir, f), 'utf8').split('\n')) {
        const c = line.split('\t');
        if (c.length !== 6 || !['ἐγώ', 'σός'].includes(c[2].normalize('NFC'))) continue;
        rows++;
        if (c[3] === 'guess') guesses.push(`${f}: ${c[0]}`);
      }
    }
    expect(rows).toBeGreaterThan(250);
    expect(guesses).toEqual([]);
  });
});
