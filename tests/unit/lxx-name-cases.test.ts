// The cases, genders and numbers a proper name is offered in (story mw-u2w5klk.698, the fold of .688 .690 .691 .692 .700 .701): a name Swete writes in a genitive, a feminine, a
// neuter plural or a nominative with a lexicon's adjective beside it had no candidate that could be right, so its row was a guess. One shared function, scripts/lxx/parser.ts
// `widerNameReadings`, offers a name the gender and number of the article before it and the neuter plural of a place named in -α; the ending rules of `declinedNameReadings` read
// Ῥοώς and Ἀχειμάας, and complete.ts reads a capital whose candidates include a verb as a name too.
import { describe, expect, it } from 'vitest';
import { completeReadings, type CompleteContext } from '../../scripts/lxx/complete';
import { type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { formNameReadings, nameBesideMorpheus, widerNameReadings } from '../../scripts/lxx/parser';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');
const parser = { lexicon: readTbesg(''), ntPos: new Map<string, Set<string>>() };
const cand = (lemma: string, morph: string, source?: WordCandidate['source']): WordCandidate => ({ lemma: nfc(lemma), morph, support: 0, share: 0, via: ['rule'], ...(source ? { source } : {}) });
const names = (cs: ReadonlyArray<{ lemma: string; morph: string }>): string[] => cs.map((c) => `${c.lemma} ${c.morph}`);

/** the listing of a word: `form` at #5 of its verse, `article` the word before it (or none) */
function listed(form: string, candidates: WordCandidate[], article: string | undefined, context: CompleteContext = { capital: () => true }): string[] {
  const word: PendingWord = { ref: 'Test.1:1#5', candidates, notes: [] };
  const formOf = (ref: string): string => (ref === 'Test.1:1#5' ? nfc(form) : ref === 'Test.1:1#4' ? nfc(article ?? '') : '');
  return names(completeReadings([word], formOf, undefined, parser, context)[0].candidates.filter((c) => !c.hidden));
}

describe('a name that ends in -ώς or -ας is read in its genitive too (mw-u2w5klk.688, .690)', () => {
  it('reads Ῥοώς (2Sa.15:32#7, 16:1#8) as the name that does not decline: the genitive, dative and accusative, both genders', () => {
    const got = names(formNameReadings(nfc('Ῥοώς')));
    for (const morph of ['N-NSM', 'N-NSF', 'N-GSM', 'N-DSM', 'N-ASM', 'N-GSF', 'N-DSF', 'N-ASF']) expect(got, morph).toContain(nfc(`Ῥοώς ${morph}`));
  });

  it('reads Ἀχειμάας (2Sa.18:27#13) as a masculine genitive beside its nominative and the feminine genitive of Ἀχειμάα', () => {
    const got = names(formNameReadings(nfc('Ἀχειμάας')));
    expect(got).toEqual(expect.arrayContaining([nfc('Ἀχειμάας N-NSM'), nfc('Ἀχειμάας N-GSM'), nfc('Ἀχειμάα N-GSF')]));
  });

  it('reads Σαρουίας and Βαναίας (a name in -ίας) as a masculine genitive too', () => {
    for (const form of ['Σαρουίας', 'Βαναίας']) expect(names(formNameReadings(nfc(form))), form).toContain(nfc(`${form} N-GSM`));
  });

  it('adds no genitive to a word that is not a name in -ας or -ώς: a participle with the accent on its last syllable, or a form of fewer letters', () => {
    expect(names(formNameReadings(nfc('Λέγων')))).not.toContain(nfc('Λέγων N-GSM'));
    expect(names(formNameReadings('λόγος'))).toEqual([]);
  });
});

describe('a name is offered the gender and number of the article before it (mw-u2w5klk.691, .701)', () => {
  const abel = (): WordCandidate[] => ['N-NSM', 'N-GSM', 'N-ASM', 'N-VSM', 'N-DSM'].map((m) => cand('Ἄβελ', m));

  it('offers Ἀβέλ (2Sa.20:18#13, ἐν τῇ Ἀβέλ) the feminine dative the lexicon lacks', () => {
    expect(listed('Ἀβὲλ', abel(), 'τῇ')).toContain(nfc('Ἄβελ N-DSF'));
  });

  it('offers nothing where the article agrees with a reading the name already has (τῷ Ἀβέλ, τοῦ Ἀβέλ)', () => {
    const base = listed('Ἀβὲλ', abel(), undefined);
    expect(listed('Ἀβὲλ', abel(), 'τῷ')).toEqual(base);
    expect(listed('Ἀβὲλ', abel(), 'τοῦ')).toEqual(base);
  });

  it('offers τὰ Βαλλάθ (1Ki.2:35#231), a name given in the singular cases only, the neuter plural nominative and accusative', () => {
    const cases = ['N', 'G', 'D', 'A', 'V'].flatMap((k) => ['M', 'F', 'N'].map((g) => cand('Βαλλάθ', `N-${k}S${g}`, 'form')));
    const got = listed('Βαλλάθ', cases, 'τὰ');
    expect(got).toEqual(expect.arrayContaining([nfc('Βαλλάθ N-NPN'), nfc('Βαλλάθ N-APN')]));
    expect(got).not.toContain(nfc('Βαλλάθ N-GPN'));
  });

  it('adds nothing where the capital is no name’s (a clause’s first word)', () => {
    expect(listed('Ἀβὲλ', [cand('Ἄβελ', 'N-DSM')], 'τῇ', { capital: () => false, opening: () => true })).not.toContain(nfc('Ἄβελ N-DSF'));
  });

  it('is the one function: widerNameReadings gives the article’s readings for a name whose lemma is its form, and none for another word', () => {
    expect(names(widerNameReadings(nfc('Ἀβὲλ'), abel(), ['DSF']))).toEqual([nfc('Ἄβελ N-DSF')]);
    expect(widerNameReadings(nfc('Ἀβὲλ'), abel(), ['DSM', 'DSN'])).toEqual([]);
    // a plural in -οί the ending rule reads as a Hebrew name (Ἁγγαρηνοί, Psa.82:7#11) is no name's article-agreeing reading
    expect(widerNameReadings(nfc('Ἁγγαρηνοί'), [cand('Ἁγγαρηνοί', 'N-NSM')], ['NPM'])).toEqual([]);
    // a name that declines (Ἰούδας for Ἰούδα) is read as it is: the lemma's letters are not the form's
    expect(widerNameReadings(nfc('Ἰούδα'), [cand('Ἰούδας', 'N-GSM')], ['DSF'])).toEqual([]);
  });
});

describe('a place named in the neuter plural (mw-u2w5klk.691: Γάλγαλα, 2Sa.19:15#15 and 19:40#6)', () => {
  it('is offered the plural nominative, vocative and accusative beside the feminine singular Morpheus gives', () => {
    const got = listed('Γάλγαλα', [cand('Γάλγαλα', 'N-NSF', 'morpheus'), cand('Γάλγαλα', 'N-VSF', 'morpheus')], undefined);
    expect(got).toEqual(expect.arrayContaining([nfc('Γάλγαλα N-NPN'), nfc('Γάλγαλα N-APN'), nfc('Γάλγαλα N-VPN')]));
  });

  it('is not offered to a name in -α whose accent is on a later syllable (Σάρα, Ἀβειγαία, Βηθσαβεέ)', () => {
    for (const [form, lemma] of [['Σάρα', 'Σάρα'], ['Ἀβειγαία', 'Ἀβειγαία'], ['Μαριάμ', 'Μαριάμ']]) {
      expect(names(widerNameReadings(nfc(form), [cand(lemma, 'N-NSF', 'morpheus')], [])), form).toEqual([]);
    }
  });
});

describe('a name beside a lexicon’s adjective, and beside verbs (mw-u2w5klk.692, .700)', () => {
  it('reads Ἀδωνείας (1Ki.1:5#2) as a name: Morpheus’s adjective Ἀδώνειος is the feminine of another word, not the man', () => {
    const got = names(nameBesideMorpheus(nfc('Ἀδωνείας'), [cand('Ἀδώνειος', 'A-APF', 'morpheus'), cand('Ἀδώνειος', 'A-GSF', 'morpheus')]));
    expect(got).toEqual(expect.arrayContaining([nfc('Ἀδωνείας N-NSM'), nfc('Ἀδωνείας N-GSM')]));
  });

  it('reads Σαμαίαν (1Ki.12:22#6) as the accusative of the name Σαμαίας (Shemaiah): Morpheus’s adjective Σαμαῖος A-ASF is no man (mw-u2w5klk.708)', () => {
    const have = [cand('Σαμαῖος', 'A-ASF', 'morpheus')];
    expect(names(nameBesideMorpheus(nfc('Σαμαίαν'), have))).toContain(nfc('Σαμαίας N-ASM'));
    // the listing's own candidate (the lower-case lemma the parser makes of it) beside Morpheus's
    expect(listed('Σαμαίαν', [cand('σαμαῖος', 'A-ASF'), ...have], undefined)).toContain(nfc('Σαμαίας N-ASM'));
  });

  it('still reads a gentilic Morpheus gives as a Greek adjective right: Ἀμορραίων stays as it was', () => {
    expect(nameBesideMorpheus(nfc('Ἀμορραίων'), [cand('Ἀμορραῖος', 'A-GPM', 'morpheus')])).toEqual([]);
  });

  it('offers Εἴρας (2Sa.20:26#3), whose candidates are made-up lower-case lemmas and verbs, the name Ira beside them', () => {
    const have = [cand('εἰρ', 'N-APM'), cand('εἰρ', 'N-APF'), cand('ἐρῶ', 'V-AAI-2S'), cand('εἴρω', 'V-AAP-NSM', 'morpheus')];
    expect(listed('Εἴρας', have, undefined)).toContain(nfc('Εἴρας N-NSM'));
  });

  it('offers Εἴρας its masculine nominative beside Morpheus’s Εἴρα in the genitive (2Sa.20:26#3 as the listing is today)', () => {
    const have = [cand('εἰρ', 'N-APM'), cand('ἐρῶ', 'V-AAI-2S'), cand('Εἴρα', 'N-APF', 'morpheus'), cand('Εἴρα', 'N-GSF', 'morpheus'), cand('εἴρω', 'V-AAP-NSM', 'morpheus')];
    expect(listed('Εἴρας', have, undefined)).toContain(nfc('Εἴρας N-NSM'));
    expect(names(nameBesideMorpheus(nfc('Εἴρας'), [cand('Εἴρα', 'N-GSF', 'morpheus')]))).toContain(nfc('Εἴρας N-NSM'));
    // a Greek name Morpheus declines right (Λυδοί from Λυδός) is still offered nothing
    expect(nameBesideMorpheus(nfc('Λυδοὶ'), [cand('Λυδός', 'N-NPM', 'morpheus')])).toEqual([]);
  });

  it('adds no name to a capital that only opens a clause, nor where Swete writes the form in lower case', () => {
    const have = (): WordCandidate[] => [cand('εἰρ', 'N-APM'), cand('ἐρῶ', 'V-AAI-2S')];
    expect(listed('Εἴρας', have(), undefined, { capital: () => false, opening: () => true })).not.toContain(nfc('Εἴρας N-NSM'));
    expect(listed('Εἴρας', have(), undefined, { capital: () => true, lowerCase: () => true })).not.toContain(nfc('Εἴρας N-NSM'));
  });
});

describe('a name main already offers in every case (pinned, mw-u2w5klk.691: Γαβαών, 2Sa.20:8#10)', () => {
  it('reads Γαβαών in every case of every gender', () => {
    const got = names(formNameReadings(nfc('Γαβαών')));
    expect(got).toHaveLength(15);
    expect(got).toContain(nfc('Γαβαών N-DSF'));
  });
});
