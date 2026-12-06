// The adjective's genders and numbers, one widening (story mw-u2w5klk.631, a fold of .619, .489, .469, .490 and .633; scripts/lxx/complete.ts `adjectiveReadings`, called from `shapeReadings`):
// the listing offered an adjective only in the gender, number and case TAGNT shows or a rule's candidate has, so Pro.22:21#4 ἀληθῆ had no A-ASM, Pro.24:22#5 ἀσεβεῖς no A-APM, Pro.24:59#10 σοφώτερα no
// A-NPN-C, Pro.24:59#3 ἐλάχιστα no superlative and Pro.23:31#25 ὕστερον no adverb, and the three-ending adjectives TAGNT shows in one gender (ἴδιος, ἀλλότριος, ἄλλος) no other. Each guess row of
// those words is left to the re-choose stories; here is what the listing offers.
import { describe, expect, it } from 'vitest';
import { completeReadings } from '../../scripts/lxx/complete';
import { NOTE_NO_CANDIDATE, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');

describe('the adjective in every gender, number and case its ending has (mw-u2w5klk.631)', () => {
  const lexicon = readTbesg(
    [
      'G5305\tG5305 =\tG5305\tὕστερον\thusteron\tG:ADV\tlater',
      'G1081\tG1081G =\tG1081G\tγέννημα\tgennēma\tG:N-N\tproduce',
      'G6013\tG6013 =\tG6013\tγένημα\tgenēma\tG:N-N\tproduce\tproduce <br />Variant for γέννημα (G1081)',
      'G3956\tG3956 =\tG3956\tπᾶς\tpas\tG:A\tall',
    ].join('\n'),
  );
  const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
  const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['rule: an ending'], ...extra });
  const listed = (form: string, candidates: WordCandidate[]): string[] => {
    const word: PendingWord = { ref: 'x#1', candidates, notes: candidates.length ? [] : [NOTE_NO_CANDIDATE] };
    return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };
  const has = (got: string[], ...wanted: string[]): void => expect(got).toEqual(expect.arrayContaining(wanted.map(nfc)));
  const lacks = (got: string[], ...unwanted: string[]): void => {
    for (const u of unwanted) expect(got).not.toContain(nfc(u));
  };

  it('offers an adjective in -ής its accusative singular and plural of each gender: Pro.22:21#4 ἀληθῆ is A-ASM, Pro.24:22#5 ἀσεβεῖς is A-APM', () => {
    const truth = listed('ἀληθῆ', [cand('ἀληθής', 'A-NPN'), cand('ἀληθής', 'A-APN'), cand('ἀληθής', 'A-ASF')]);
    has(truth, 'ἀληθής A-ASM', 'ἀληθής A-ASF', 'ἀληθής A-NPN', 'ἀληθής A-APN');
    const wicked = listed('ἀσεβεῖς', [cand('ἀσεβής', 'A-NPM')]);
    has(wicked, 'ἀσεβής A-APM', 'ἀσεβής A-NPM', 'ἀσεβής A-NPF', 'ἀσεβής A-APF');
  });

  it('gives the other endings of -ής and -ές their genders, and a gender an ending has not none', () => {
    has(listed('ἀληθοῦς', [cand('ἀληθής', 'A-GSN')]), 'ἀληθής A-GSM', 'ἀληθής A-GSF');
    has(listed('ἀληθεῖ', [cand('ἀληθής', 'A-DSM')]), 'ἀληθής A-DSF', 'ἀληθής A-DSN');
    has(listed('ἀληθῶν', [cand('ἀληθής', 'A-GPM')]), 'ἀληθής A-GPF', 'ἀληθής A-GPN');
    has(listed('ἀληθέσιν', [cand('ἀληθής', 'A-DPM')]), 'ἀληθής A-DPF', 'ἀληθής A-DPN');
    // ἀληθές is neuter (and the address of the masculine and feminine), never an accusative masculine
    lacks(listed('ἀληθές', [cand('ἀληθής', 'A-ASN')]), 'ἀληθής A-ASM', 'ἀληθής A-ASF');
    // not for a form that is not the stem and an ending
    expect(listed('λόγοι', [cand('ἀληθής', 'A-ASN')])).toEqual([nfc('ἀληθής A-ASN'), nfc('ἀληθής A-NSN'), nfc('ἀληθής A-VSN')]);
  });

  it('gives a comparative or an adjective in -ων the neuter plural beside its accusative singular: μείζονα, σώφρονα', () => {
    has(listed('μείζονα', [cand('μείζων', 'A-ASM-C')]), 'μείζων A-ASF-C', 'μείζων A-NPN-C', 'μείζων A-APN-C');
    has(listed('σώφρονα', [cand('σώφρων', 'A-ASM')]), 'σώφρων A-ASF', 'σώφρων A-NPN', 'σώφρων A-APN');
    has(listed('σώφρονας', [cand('σώφρων', 'A-APM')]), 'σώφρων A-APF');
  });

  it('gives a comparative of a positive lemma its other genders and the neuter plural: Pro.24:59#10 σοφώτερα is A-NPN-C beside the A-NSF-C a rule read', () => {
    const wiser = listed('σοφώτερα', [cand('σοφός', 'A-NSF-C')]);
    has(wiser, 'σοφός A-NSF-C', 'σοφός A-NPN-C', 'σοφός A-APN-C');
    has(listed('νεωτέρας', [cand('νέος', 'A-GSF-C')]), 'νέος A-APF-C', 'νέος A-GSF-C');
    has(listed('ἰσχυρότεραι', [cand('ἰσχυρός', 'A-NSF-C')]), 'ἰσχυρός A-NPF-C');
    has(listed('βαρυτέρα', [cand('βαρύς', 'A-NSF-C')]), 'βαρύς A-NPN-C', 'βαρύς A-APN-C');
    has(listed('νεώτερον', [cand('νέος', 'A-ASN-C')]), 'νέος A-ASM-C', 'νέος A-NSN-C');
  });

  it('gives a superlative the -S parsing and its genders: Pro.24:59#3 ἐλάχιστα is A-NPN-S, A-APN-S', () => {
    const least = listed('ἐλάχιστα', [cand('ἐλάχιστος', 'A-APN'), cand('ἐλάχιστος', 'A-NPN'), cand('ἐλάχιστος', 'A-NSF')]);
    has(least, 'ἐλάχιστος A-NPN-S', 'ἐλάχιστος A-APN-S');
    has(listed('ἐπιφανέστατα', [cand('ἐπιφανής', 'A-NSF-S')]), 'ἐπιφανής A-NPN-S', 'ἐπιφανής A-APN-S');
    has(listed('ἰσχυροτάτους', [cand('ἰσχυρός', 'A-APM-S')]), 'ἰσχυρός A-APM-S');
  });

  it('keeps the degree: a form of no degree ending is not read a comparative or a superlative', () => {
    lacks(listed('σοφά', [cand('σοφός', 'A-NPN')]), 'σοφός A-NPN-C', 'σοφός A-NPN-S');
  });

  it('offers the adverb TBESG heads beside the adjective TAGNT reads the form as: Pro.23:31#25, 24:47#1 ὕστερον is ὕστερον ADV', () => {
    const later = listed('ὕστερον', [cand('ὕστερος', 'A-ASN-C'), cand('ὕστερος', 'A-ASM-C'), cand('ὕστερος', 'A-NSN-C')]);
    has(later, 'ὕστερον ADV');
    // not where the word is no adverb's form
    lacks(listed('ὕστερα', [cand('ὕστερος', 'A-NPN-C')]), 'ὕστερον ADV');
  });

  it('offers χρυσοῦν the neuter nominative beside TAGNT\'s accusative: Pro.25:11#2', () => {
    has(listed('χρυσοῦν', [cand('χρύσεος', 'A-ASN'), cand('χρύσεος', 'A-ASM')]), 'χρύσεος A-NSN');
  });

  it('gives the adjectives TAGNT tags in one gender the others their ending has: ἴδιος, ἀλλότριος, ἄλλος', () => {
    has(listed('ἰδίων', [cand('ἴδιος', 'A-GPM')]), 'ἴδιος A-GPF', 'ἴδιος A-GPN');
    has(listed('ἰδίας', [cand('ἴδιος', 'A-GSF')]), 'ἴδιος A-APF');
    has(listed('ἀλλοτρίων', [cand('ἀλλότριος', 'A-GPN')]), 'ἀλλότριος A-GPM', 'ἀλλότριος A-GPF');
    has(listed('ἀλλότριον', [cand('ἀλλότριος', 'A-ASN'), cand('ἀλλότριος', 'A-NSN')]), 'ἀλλότριος A-ASM');
    has(listed('ἄλλου', [cand('ἄλλος', 'A-GSM')]), 'ἄλλος A-GSN');
    has(listed('ἄλλην', [cand('ἄλλος', 'A-ASF')]), 'ἄλλος A-ASF');
    has(listed('ἄλλαις', [cand('ἄλλος', 'A-DPF')]), 'ἄλλος A-DPF');
    // ἄλλη is -η, not -α: ἄλλα is the neuter plural alone
    lacks(listed('ἄλλα', [cand('ἄλλος', 'A-NPN')]), 'ἄλλος A-NSF');
    // an alpha stem's -α is the feminine singular too (ἰδία)
    has(listed('ἰδία', [cand('ἴδιος', 'A-NPN')]), 'ἴδιος A-NSF');
  });

  it('keeps what was there once, and adds no other lemma, noun or form that is not the stem and an ending', () => {
    const got = listed('ἰδίων', [cand('ἴδιος', 'A-GPM', { support: 9 })]);
    expect(got.filter((r) => r === nfc('ἴδιος A-GPM'))).toHaveLength(1);
    expect(listed('λόγων', [cand('λόγος', 'N-GPM')])).toEqual([nfc('λόγος N-GPM')]);
    lacks(listed('λόγον', [cand('ἴδιος', 'A-ASN')]), 'ἴδιος A-ASM', 'ἴδιος A-ASF');
  });

  const junk = (): WordCandidate[] => [
    cand('γένημα', 'N-ASN', { support: 900, via: ['rule: γενημα- as γενημα- (233 lemmas)'] }),
    cand('γένημα', 'N-NSN', { support: 800, via: ['rule: γενημα- as γενημα- (7 lemmas)'] }),
    cand('γένημα', 'N-NSF', { support: 778, via: ['rule: γενημα- as γενημα- (389 lemmas)'] }),
    cand('γένημα', 'N-DSF', { support: 40, via: ['rule: γενημα- as γενημα- (12 lemmas)'] }),
    cand('γένημα', 'CONJ', { support: 10, via: ['rule: γενημα- as γενημα- (2 lemmas)'] }),
    cand('γένημα', 'PREP', { support: 10, via: ['rule: γενημα- as γενημα- (2 lemmas)'] }),
    cand('γένημα', 'V-PAI-1S', { support: 10, via: ['rule: γενημα- as γενημα- (1 lemma)'] }),
    cand('γένημα', 'COND', { support: 2, via: ['rule: γενημα- as γενημα- (1 lemma)'] }),
    cand('γένημα', 'P-1NS', { support: 2, via: ['rule: γενημα- as γενημα- (1 lemma)'] }),
  ];

  it('offers the headword TBESG says γένημα is a variant for and drops the rules\' junk of it: Ecc.5:9#12 is γέννημα N-ASN, not a conjunction or a verb', () => {
    const got = listed('γένημα', junk());
    has(got, 'γέννημα N-ASN', 'γέννημα N-NSN', 'γένημα N-ASN');
    expect(got.some((r) => /(CONJ|PREP|COND|V-PAI|P-1NS)/.test(r))).toBe(false);
    expect(got.length).toBeLessThanOrEqual(12);
    // the headword's gender: a neuter noun has no masculine or feminine reading under it
    expect(got.filter((r) => r.startsWith(nfc('γέννημα ')) && /N-\w\w[MF]$/.test(r))).toEqual([]);
  });

  it('leaves a lemma the lexicon has alone: no respelling for a word TBESG knows', () => {
    const known = [cand('πᾶς', 'A-NSM', { via: ['rule: πα- as πα- (3 lemmas)'] }), cand('πᾶς', 'CONJ', { via: ['rule: πα- as πα- (1 lemma)'] })];
    expect(listed('πᾶς', known)).toEqual(expect.arrayContaining([nfc('πᾶς A-NSM')]));
  });
});
