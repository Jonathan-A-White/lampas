// Names in -ίας / -είας and gentilics in -ῖτις (story mw-u2w5klk.890, a follow-up of .808 AC4 and AC10): a masculine name Swete writes in -ίας, -ίᾳ or -ίαν is offered under its own lemma
// (Σαμαίας, Ἀμασίας) by the rules, so a choice naming it is a chosen row whether or not a host has Morpheus's cache; and a feminine gentilic in -ῖτις, -εῖτις or -ίτις (Μωαβεῖτις, Ἰσραηλίτις)
// is one lemma in every case, the acute -είτις (PROVISIONAL, Governor to confirm), not one lemma for its nominative and another for the rest.
import { describe, expect, it } from 'vitest';
import { capitalNamesBesideMorpheus, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { formNameReadings, nameBesideMorpheus, nameOtherCase, nameOtherGender } from '../../scripts/lxx/parser';

const nfc = (s: string): string => s.normalize('NFC');
const names = (cs: ReadonlyArray<{ lemma: string; morph: string }>): string[] => cs.map((c) => `${c.lemma} ${c.morph}`);
const morpheus = (lemma: string, morph: string): WordCandidate => ({ lemma: nfc(lemma), morph, support: 0, share: 0, via: ['Morpheus'], source: 'morpheus' });
const wordOf = (...candidates: WordCandidate[]): PendingWord => ({ ref: 'Test.1:1#5', candidates, notes: [] });

describe('a name in -ίας is offered under its own lemma in every case, whatever Morpheus reads the form as (mw-u2w5klk.890)', () => {
  it('offers the nominative and the genitive of Σαμαίας and Ἀμασίας by the rules alone', () => {
    expect(names(formNameReadings(nfc('Σαμαίας')))).toEqual(expect.arrayContaining([nfc('Σαμαίας N-NSM'), nfc('Σαμαίας N-GSM')]));
    expect(names(formNameReadings(nfc('Ἀμασίας')))).toEqual(expect.arrayContaining([nfc('Ἀμασίας N-NSM'), nfc('Ἀμασίας N-GSM')]));
  });

  it('offers the dative Σαμαίᾳ (1Ch.26:6#3) and Ἰσαίᾳ (2Ch.34:20#24) as the masculine, beside Morpheus’s adjective of the gentilic', () => {
    expect(names(nameBesideMorpheus(nfc('Σαμαίᾳ'), [{ lemma: nfc('Σαμαῖος'), morph: 'A-DSF' }]))).toContain(nfc('Σαμαίας N-DSM'));
    expect(names(nameBesideMorpheus(nfc('Ἰσαίᾳ'), [{ lemma: nfc('Ἰσαῖος'), morph: 'A-DSF' }]))).toContain(nfc('Ἰσαίας N-DSM'));
  });

  it('leaves a gentilic adjective in -ία that is no dative to Morpheus', () => {
    expect(nameBesideMorpheus(nfc('Σαμαία'), [{ lemma: nfc('Σαμαῖος'), morph: 'A-NSF' }])).toEqual([]);
  });

  it('names Σαμαίας (1Ch.26:4#5), a clause’s first word after υἱοί, beside Morpheus’s Σαμαῖος: a name in -ίας is no participle', () => {
    const got = capitalNamesBesideMorpheus(wordOf(morpheus('Σαμαῖος', 'A-GSF'), morpheus('Σαμαῖος', 'A-APF')), nfc('Σαμαίας'), true, false);
    expect(names(got.candidates)).toContain(nfc('Σαμαίας N-NSM'));
  });

  it('adds no name to a participle that opens a clause (Προκαθίσας)', () => {
    const got = capitalNamesBesideMorpheus(wordOf(morpheus('προκαθίζω', 'V-AAP-NSM')), nfc('Προκαθίσας'), true, false);
    expect(got.candidates.map((c) => c.lemma)).toEqual([nfc('προκαθίζω')]);
  });

  it('reads Ἀμασίας (Amo.7:10#3) as the rules do: the readings Morpheus also gives are the rules’, so no cache is needed to offer them', () => {
    const got = capitalNamesBesideMorpheus(wordOf(morpheus('Ἀμασίας', 'N-NSM'), morpheus('Ἀμασίας', 'N-APM')), nfc('Ἀμασίας'), false, false);
    const nominative = got.candidates.filter((c) => c.lemma === nfc('Ἀμασίας') && c.morph === 'N-NSM');
    expect(nominative.map((c) => c.source)).toEqual(['form']);
    // what only Morpheus reads stays Morpheus's
    expect(got.candidates.find((c) => c.morph === 'N-APM')?.source).toBe('morpheus');
  });

  it('reads Ἀμασίαν (Amo.7:14#7) the same way: the accusative of the masculine is the rules’', () => {
    const got = capitalNamesBesideMorpheus(wordOf(morpheus('Ἀμασίας', 'N-ASM')), nfc('Ἀμασίαν'), false, false);
    expect(got.candidates.filter((c) => c.lemma === nfc('Ἀμασίας') && c.morph === 'N-ASM').map((c) => c.source)).toEqual(['form']);
  });

  it('leaves a name that is no -ίας as Morpheus gave it (Χεβρών N-NSM stays Morpheus’s)', () => {
    const got = capitalNamesBesideMorpheus(wordOf(morpheus('Χεβρών', 'N-NSM')), nfc('Χεβρών'), false, false);
    expect(got.candidates.find((c) => c.lemma === nfc('Χεβρών') && c.morph === 'N-NSM')?.source).toBe('morpheus');
  });

  it('offers Σαμαρίαν (2Ch.11:19#9), a man, beside the town Σάμαρεια: the accusative of the masculine in the form’s own spelling', () => {
    const got = nameOtherGender(nfc('Σαμαρίαν'), [{ lemma: nfc('Σάμαρεια'), morph: 'N-ASF' }]);
    expect(names(got)).toContain(nfc('Σαμαρίας N-ASM'));
  });

  it('still offers Ἅνναν the woman’s name beside Ἄννας, the lemma as the lexicon has it', () => {
    expect(names(nameOtherGender(nfc('Ἅνναν'), [{ lemma: nfc('Ἄννας'), morph: 'N-ASM' }]))).toContain(nfc('Ἄννα N-ASF'));
  });
});

describe('a gentilic name in -ῖτις is one lemma in every case (mw-u2w5klk.890)', () => {
  const lemmas = (form: string): string[] => [...new Set(formNameReadings(nfc(form)).map((c) => c.lemma))];

  it('gives Μωαβεῖτις (the nominative) the lemma of its accusative Μωαβεῖτιν and genitive Μωαβείτιδος', () => {
    // (a form in -ιδος is also offered as a lemma of its own letters, as every name in -ς is: only its reading as the genitive is the gentilic's)
    for (const form of ['Μωαβεῖτις', 'Μωαβείτις', 'Μωαβεῖτιν']) expect(lemmas(form), form).toEqual([nfc('Μωαβείτις')]);
    expect(lemmas('Μωαβείτιδος')).toContain(nfc('Μωαβείτις'));
    expect(lemmas('Μωαβείτιδι')).toContain(nfc('Μωαβείτις'));
    expect(lemmas('Μωαβείτιδας')).toContain(nfc('Μωαβείτις'));
  });

  it('offers the nominative and the accusative under the same lemma, as a feminine', () => {
    expect(names(formNameReadings(nfc('Μωαβεῖτις')))).toEqual(expect.arrayContaining([nfc('Μωαβείτις N-NSF')]));
    expect(names(formNameReadings(nfc('Μωαβεῖτιν')))).toEqual(expect.arrayContaining([nfc('Μωαβείτις N-ASF')]));
  });

  it('writes a name in -ίτις (Ἀμμανίτις, Ἰσραηλίτις) with the -είτις of its other spellings', () => {
    expect(lemmas('Ἀμμανίτις')).toEqual([nfc('Ἀμμανείτις')]);
    expect(lemmas('Ἀμμανεῖτις')).toEqual([nfc('Ἀμμανείτις')]);
    expect(lemmas('Ἰσραηλίτιδος')).toContain(nfc('Ἰσραηλείτις'));
    expect(lemmas('Ἰσραηλίτιδος')).not.toContain(nfc('Ἰσραηλίτις'));
    expect(lemmas('Σωμανεῖτις')).toEqual([nfc('Σωμανείτις')]);
    expect(lemmas('Θεκωεῖτις')).toEqual([nfc('Θεκωείτις')]);
    expect(lemmas('Γαλααδίτις')).toEqual([nfc('Γαλααδείτις')]);
  });

  it('leaves a word in -αῖτις alone', () => {
    expect(lemmas('Ἐβραῖτις')).not.toContain(nfc('Ἐβραείτις'));
  });
});

describe('a name in -ιαί is the nominative of the name in -ίας too (mw-u2w5klk.890)', () => {
  it('offers Βαραχιαὶ (1Ch.3:20#6) and Ζαχαριαὶ (1Es.8:37#4) the masculine nominative of Βαραχίας and Ζαχαρίας', () => {
    expect(names(formNameReadings(nfc('Βαραχιαὶ')))).toContain(nfc('Βαραχίας N-NSM'));
    expect(names(formNameReadings(nfc('Ζαχαριαὶ')))).toContain(nfc('Ζαχαρίας N-NSM'));
  });
});

describe('the lexicon’s name in -ίας is offered the nominative its form in -ιαί is (mw-u2w5klk.890)', () => {
  it('gives Βαραχιαὶ the nominative of the lexicon’s Βαραχίας, which the lexicon has in other cases', () => {
    const have = [{ lemma: nfc('Βαραχίας'), morph: 'N-DSM' }, { lemma: nfc('Βαραχίας'), morph: 'N-VPM' }];
    expect(names(nameOtherCase(nfc('Βαραχιαὶ'), have))).toEqual([nfc('Βαραχίας N-NSM'), nfc('Βαραχίας N-VSM')]);
  });
});
