// A name and the common word its letters spell, and the cases a name is offered in (story mw-u2w5klk.774, a fold of .466, .680 and .727). One shared rule set, scripts/lxx/complete.ts `nameVersusCommon`
// (called by completeReadings last, on every pending word): (1) an indeclinable name's lemma, which TBESG writes with no accent (Εννων), takes the accents of the form that spells it (Ἐννών, Job.42:17#50);
// (2) a form in lower case is a common word's: its lower-case lemmas lead the proper names of the same letters (ἐραστῶν: ἐραστής before Ἔραστος, Eze.23:9#8), and a name the rules read under a capital lemma
// is offered under the common word too (τύραννος, Job.42:17#147; εὐοδία, Pro.25:15#3; κυρία, Pro.24:58#7); (3) a capital mid-clause is a name's: the names lead the common words of its letters
// (Ἀμμών before ἄμμος, Eze.25:2#10), and Elijah's Ἠλειού, which Swete writes in every case, is read as Ἡλίας in every case (2Ki.1:3#5, 1:4#20). Never the network: a fake TBESG slice and completeReadings.
import { describe, expect, it } from 'vitest';
import { completeReadings, type CompleteContext } from '../../scripts/lxx/complete';
import { NOTE_NOT_IN_NT, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');
const parser = { lexicon: readTbesg(''), ntPos: new Map<string, Set<string>>() };
const cand = (lemma: string, morph: string, support: number, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support, share: 1, via: ['rule: x'], ...extra });
const morpheus = (lemma: string, morph: string): WordCandidate => cand(lemma, morph, 0, { source: 'morpheus', via: ['Morpheus'] });
const named = (lemma: string, morph: string): WordCandidate => cand(lemma, morph, 0, { source: 'name', via: ['an indeclinable name'] });

/** the listing of a word, as the lines the model reads: 'lemma morph' of the readings not hidden, in order */
function listed(form: string, candidates: WordCandidate[], context: CompleteContext = {}, using: typeof parser = parser): string[] {
  const word: PendingWord = { ref: 'Test.1:1#5', candidates, notes: [NOTE_NOT_IN_NT] };
  return completeReadings([word], () => nfc(form), undefined, using, context)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
}
const midClause: CompleteContext = { capital: () => true };

describe('an indeclinable name takes the accents of the form that spells it (mw-u2w5klk.466, Job.42:17#50)', () => {
  const cases = ['N-NSM', 'N-GSM', 'N-DSM', 'N-ASM', 'N-VSM'];

  it('lists Ἐννών, not TBESG\'s Εννων, for the form Ἐννών', () => {
    const got = listed('Ἐννών', cases.map((m) => named('Εννων', m)), midClause);
    for (const m of cases) expect(got, m).toContain(nfc(`Ἐννών ${m}`));
    expect(got.some((r) => r.startsWith('Εννων'))).toBe(false);
  });

  it('gives a grave on the form (Θερμὰ before a word) as the acute of the lemma', () => {
    const got = listed('Θερμὰ', [named('Θερμα', 'N-GSM')], midClause);
    expect(got).toContain(nfc('Θερμά N-GSM'));
  });

  it('keeps a breathing only on the first letter: Swete\'s Θἐκώ (Jos.15:59#13) has a smooth breathing on its ε, a misprint', () => {
    const got = listed('Θἐκώ', [named('Θεκω', 'N-NSF')], midClause);
    expect(got).toContain(nfc('Θεκώ N-NSF'));
    expect(got.some((r) => r.startsWith(nfc('Θἐκώ')))).toBe(false);
  });

  it('keeps the breathing on the second letter of a diphthong: Αἰτάν (1Ch.4:3#4), Αὐσίτιδι', () => {
    expect(listed('Αἰτάν', [named('Αιταν', 'N-GSM')], midClause)).toContain(nfc('Αἰτάν N-GSM'));
  });

  it('leaves a lemma that has its accent, a form with none, and a lemma of other letters as they were', () => {
    expect(listed('Ἀδάμ', [named('Ἀδάμ', 'N-NSM')], midClause)).toContain(nfc('Ἀδάμ N-NSM'));
    expect(listed('Αιταν', [named('Αιταν', 'N-NSF')], midClause)).toContain(nfc('Αιταν N-NSF'));
    expect(listed('Ἰωβήλ', [named('Εννων', 'N-NSM')], midClause)).toContain(nfc('Εννων N-NSM'));
  });
});

describe('a form in lower case is a common word\'s, not a name\'s (mw-u2w5klk.466, .680)', () => {
  it('leads with ἐραστής for ἐραστῶν (Eze.23:9#8), the name Ἔραστος (96) after it', () => {
    const got = listed('ἐραστῶν', [cand('Ἔραστος', 'N-GPM', 96), cand('ἐραστής', 'N-GPM', 24), cand('Ἔραστος', 'N-GSM', 1), morpheus('ἐραστός', 'A-GPF'), morpheus('ἐραστός', 'A-GPN')]);
    expect(got[0]).toBe(nfc('ἐραστής N-GPM'));
    expect(got).toContain(nfc('Ἔραστος N-GPM'));
    expect(got.indexOf(nfc('Ἔραστος N-GPM'))).toBeGreaterThan(got.indexOf(nfc('ἐραστός A-GPN')));
  });

  it('offers τύραννος in each case the name Τύραννος has (Job.42:17#147), the common word first', () => {
    const got = listed('τύραννος', [cand('Τύραννος', 'N-NSM', 429), cand('Τύραννος', 'N-GSM', 79), cand('Τύραννος', 'N-ASM', 43), morpheus('τύραννος', 'N-NSM')]);
    expect(got[0]).toBe(nfc('τύραννος N-NSM'));
    for (const m of ['N-NSM', 'N-GSM', 'N-ASM']) expect(got, m).toContain(nfc(`τύραννος ${m}`));
    expect(got).toContain(nfc('Τύραννος N-NSM'));
  });

  it('offers εὐοδία (Pro.25:15#3) and κυρία (Pro.24:58#7) under the common noun, in each case the name has', () => {
    const euodia = listed('εὐοδία', [cand('Εὐοδία', 'N-NSF', 389), cand('Εὐοδία', 'N-DSF', 219), cand('Εὐοδία', 'N-ASF', 15), morpheus('εὐοδία', 'N-NSF')]);
    expect(euodia[0]).toBe(nfc('εὐοδία N-NSF'));
    for (const m of ['N-NSF', 'N-DSF', 'N-ASF']) expect(euodia, m).toContain(nfc(`εὐοδία ${m}`));
    const kuria = listed('κυρίαν', [cand('Κυρία', 'N-ASF', 388), cand('κυρία', 'N-ASM', 1), cand('κυρεία', 'N-ASF', 1), morpheus('κύριος', 'A-ASF')]);
    expect(kuria).toContain(nfc('κυρία N-ASF'));
    expect(kuria.indexOf(nfc('κυρία N-ASF'))).toBeLessThan(kuria.indexOf(nfc('Κυρία N-ASF')));
  });

  it('does not hide κυρία N-ASF (Pro.24:58#7) as another ending of the stem of κύριος: the name Κυρία has that parsing', () => {
    const lords = { lexicon: readTbesg('G2962\tG2962 =\tG2962\tκύριος\tkurios\tG:N-M\tlord\t'), ntPos: new Map<string, Set<string>>([[nfc('κύριος'), new Set(['N:M', 'A'])]]) };
    const got = listed('κυρίαν', [cand('Κυρία', 'N-ASF', 388), cand('κυρία', 'N-ASF', 388), cand('κυρία', 'N-ASM', 1), morpheus('κύριος', 'A-ASF')], {}, lords);
    expect(got[0]).toBe(nfc('κυρία N-ASF'));
    expect(got).toContain(nfc('Κυρία N-ASF'));
    // a lower-case lemma of another stem's ending with no name of its letters is still hidden
    expect(listed('κυρίαν', [cand('κυρία', 'N-ASF', 388), morpheus('κύριος', 'A-ASF')], {}, lords)).not.toContain(nfc('κυρία N-ASF'));
  });

  it('makes no common word out of a name that has none among the readings, and none for a form with a capital', () => {
    const got = listed('ἐμοῦ', [cand('Ἄλφα', 'N-GSM', 3)]);
    expect(got).toEqual([nfc('Ἄλφα N-GSM')]);
    expect(listed('Τύραννος', [cand('Τύραννος', 'N-NSM', 429), morpheus('τύραννος', 'N-NSM')], midClause).filter((r) => r.startsWith('τύραννος'))).toEqual([nfc('τύραννος N-NSM')]);
  });
});

describe('a capital mid-clause is a name\'s: the names lead the common words of its letters (mw-u2w5klk.680, .727)', () => {
  it('leads with the name Ἀμμών, not ἄμμος, for Ἀμμὼν (Eze.25:2#10)', () => {
    const got = listed('Ἀμμὼν', [cand('ἄμμος', 'N-GPF', 3), cand('Ἀμμών', 'N-NSM', 0, { source: 'form', via: ['a name no lexicon has'] }), cand('Ἀμμών', 'N-GSM', 0, { source: 'form', via: ['a name no lexicon has'] })], midClause);
    expect(got[0]).toBe(nfc('Ἀμμών N-NSM'));
    expect(got).toContain(nfc('ἄμμος N-GPF'));
  });

  it('keeps the order of a capital that is also written in lower case (a clause\'s first word)', () => {
    const got = listed('Ἐραστῶν', [cand('ἐραστής', 'N-GPM', 24), cand('Ἔραστος', 'N-GPM', 96)], { capital: () => true, lowerCase: () => true });
    expect(got[0]).toBe(nfc('ἐραστής N-GPM'));
  });
});

describe('Elijah\'s Ἠλειού is Ἡλίας in every case (mw-u2w5klk.727, 2Ki.1:3#5 and 1:4#20)', () => {
  const sun = cand('ἥλιος', 'N-GSM', 12, { via: ['spelling: i written ei'] });
  const elijah = (): WordCandidate => cand('Ἡλίας', 'N-GSM', 2, { via: ['spelling: i written ei'] });

  it('lists Ἡλίας N-NSM and N-ASM beside Ἠλειοὺ, the name before the sun', () => {
    const got = listed('Ἠλειοὺ', [sun, elijah()], midClause);
    for (const m of ['N-NSM', 'N-GSM', 'N-DSM', 'N-ASM', 'N-VSM']) expect(got, m).toContain(nfc(`Ἡλίας ${m}`));
    expect(got[0]).toBe(nfc('Ἡλίας N-GSM'));
    expect(got).toContain(nfc('ἥλιος N-GSM'));
  });

  it('reads Ἠλειού with the acute the same way, and a name in -ιού of another lemma in -ίας (Ὀζειού as Ὀζίας)', () => {
    expect(listed('Ἠλειού', [sun, elijah()], midClause)).toContain(nfc('Ἡλίας N-ASM'));
    expect(listed('Ὀζειού', [cand('Ὀζίας', 'N-GSM', 4, { via: ['spelling: i written ei'] })], midClause)).toContain(nfc('Ὀζίας N-NSM'));
  });

  it('adds no case to a genitive that is a Greek genitive: Ἠλείου, Ἡλίου, or a lower-case form', () => {
    expect(listed('Ἠλείου', [cand('Ἡλίας', 'N-GSM', 2)], midClause)).toEqual([nfc('Ἡλίας N-GSM')]);
    expect(listed('ἠλειοὺ', [sun, elijah()])).not.toContain(nfc('Ἡλίας N-NSM'));
  });
});
