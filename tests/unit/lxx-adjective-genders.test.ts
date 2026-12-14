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

// The noun and the adjective in the genders, cases and order their form allows (story mw-u2w5klk.661, a fold of .655, .636, .649, .650 and .656; scripts/lxx/complete.ts `shapeReadings`, `adjectiveReadings`,
// `accentedAdjectiveFirst`; scripts/lxx/parser.ts `declinedNameReadings`). Each example is a real word of the Septuagint with the candidates the listing gave it, in its order.
describe('the noun and the adjective in every gender, case and order their form allows (mw-u2w5klk.661)', () => {
  const lexicon = readTbesg(
    [
      'G0770\tG0770 =\tG0770\tἀσθενής\tasthenēs\tG:A\tweak',
      'G4245\tG4245G =\tG4245G\tπρεσβύτερος\tpresbuteros\tG:N\telder',
      'G2255\tG2255 =\tG2255\tἥμισυς\themisus\tG:A\thalf',
      'G6001\tG6001 =\tG6001\tκακόφρων\tkakophrōn\tG:A\tevil-minded',
      'G3187\tG3187 =\tG3187\tμείζων\tmeizōn\tG:A\tgreater',
      'G7001\tG7001 =\tG7001\tἐγκρυφίας\tegkruphias\tG:N-N\tcakes',
      'G2768\tG2768 =\tG2768\tκέρας\tkeras\tG:N-N\thorn',
      'G9824\tG9824 =\tG9824\tἵν\thin\tN:N\thin',
      'G5579\tG5579 =\tG5579\tψεῦδος\tpseudos\tG:N-N\tlie',
      'G5571\tG5571 =\tG5571\tψευδής\tpseudēs\tG:A\tfalse',
      'G3825\tG3825 =\tG3825\tπαμμιγής\tpammigēs\tG:A\tmixed',
    ].join('\n'),
  );
  const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
  const cand = (lemma: string, morph: string, support = 1, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support, share: 1, via: ['rule: an ending'], ...extra });
  const listed = (form: string, candidates: WordCandidate[], capital = false): string[] => {
    const word: PendingWord = { ref: 'x#1', candidates, notes: candidates.length ? [] : [NOTE_NO_CANDIDATE] };
    return completeReadings([word], () => nfc(form), undefined, parser, { capital: () => capital })[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };
  const has = (got: string[], ...wanted: string[]): void => expect(got).toEqual(expect.arrayContaining(wanted.map(nfc)));
  const lacks = (got: string[], ...unwanted: string[]): void => {
    for (const u of unwanted) expect(got).not.toContain(nfc(u));
  };

  it('lists ἀσθενῆ (Eze.17:14#5) as the feminine accusative too, as main already did', () => {
    has(listed('ἀσθενῆ', [cand('ἀσθενής', 'A-APN', 2), cand('ἀσθενής', 'A-ASM', 1)]), 'ἀσθενής A-ASF', 'ἀσθενής A-APN', 'ἀσθενής A-ASM');
  });

  it('lists πρεσβυτέρα (Eze.16:46#5), which the rules read only as a noun, as the feminine of the adjective (an elder sister)', () => {
    const got = listed('πρεσβυτέρα', [cand('πρεσβύτερος', 'N-APN', 16), cand('πρεσβύτερος', 'N-NPN', 4), cand('πρεσβύτερος', 'N-DSF', 2)]);
    expect(got.filter((r) => r.startsWith(nfc('πρεσβύτερος A-NSF')))).not.toEqual([]);
    // the noun's readings stay
    has(got, 'πρεσβύτερος N-APN', 'πρεσβύτερος N-DSF');
    // a noun in -ος that is no comparative is not read as an adjective
    expect(listed('λόγοι', [cand('λόγος', 'N-NPM')]).some((r) => r.includes(' A-'))).toBe(false);
  });

  it('lists ἡμίσεις (Eze.16:51#5) in the feminine: ἥμισυς has its accent on the stem, which the form moves', () => {
    const got = listed('ἡμίσεις', [cand('ἥμισυς', 'A-NPM', 3), cand('ἥμισυς', 'A-APM', 1), cand('ἥμισυς', 'A-VPM', 1)]);
    has(got, 'ἥμισυς A-NPF', 'ἥμισυς A-APF');
    // an adjective in -ύς whose stem is not accented in the lemma keeps the rule: the form's accent on the stem is another word's
    expect(listed('πόλεις', [cand('πολύς', 'A-NPM')]).some((r) => r.includes('A-NPF'))).toBe(false);
  });

  it('lists κακόφρονι (Pro.11:22#8), a two-ending compound read as a comparative, in the positive and the feminine too', () => {
    const got = listed('κακόφρονι', [cand('κακόφρων', 'A-DSM-C', 1)]);
    has(got, 'κακόφρων A-DSF', 'κακόφρων A-DSM', 'κακόφρων A-DSF-C');
    // a comparative of its own (μείζων) is no positive
    lacks(listed('μείζονι', [cand('μείζων', 'A-DSM-C')]), 'μείζων A-DSM', 'μείζων A-DSF');
  });

  it('lists ἐγκρυφίας (Eze.4:12#2) in the masculine, a first declension TBESG heads as a neuter: N-ASM', () => {
    const got = listed('ἐνκρυφίαν', [cand('ἐγκρυφίας', 'N-ASN', 7), cand('ἐγκρυφίας', 'N-NSN', 2)]);
    has(got, 'ἐγκρυφίας N-ASM', 'ἐγκρυφίας N-ASN');
    // a neuter in -ας (κέρας, -ατος) is a neuter
    lacks(listed('κέρας', [cand('κέρας', 'N-ASN')]), 'κέρας N-ASM', 'κέρας N-NSM');
  });

  it('lists εἵν (Eze.4:11#9), the measure hin TBESG heads ἵν, as that indeclinable noun in every case, beside the rules\' unrelated lemmas', () => {
    const got = listed('εἳν', [cand('εἷ', 'N-ASF', 388), cand('εἷς', 'A-ASM', 137), cand('εἶ', 'V-PAP-NSM', 123)]);
    has(got, 'ἵν N-ASN', 'ἵν N-GSN', 'ἵν N-ASM');
    expect(got.some((r) => r.startsWith(nfc('ἵν ')))).toBe(true);
  });

  it('lists an adjective in -ής whose form the Septuagint spells with an unassimilated nasal in its feminine too: 2Ma.12:13#13 πανμιγέσιν of παμμιγής', () => {
    has(listed('πανμιγέσιν', [cand('παμμιγής', 'A-DPM')]), 'παμμιγής A-DPF', 'παμμιγής A-DPN');
  });

  it('lists Δεβλάθα (Eze.6:14#20), an indeclinable place name in -α after a consonant, in every case of the feminine', () => {
    const got = listed('Δεβλάθα', [], true);
    has(got, 'Δεβλάθα N-NSF', 'Δεβλάθα N-GSF', 'Δεβλάθα N-DSF', 'Δεβλάθα N-ASF', 'Δεβλάθα N-VSF');
    // a Greek name in -ία keeps its own cases (the genitive and the vocative of a masculine in -ίας)
    lacks(listed('Μειχαία', [], true), 'Μειχαία N-GSF');
  });

  it('ranks the adjective ahead of the noun for ψευδῆ (Eze.13:6#2), the circumflex being the adjective\'s; the noun\'s plural is ψεύδη', () => {
    const rules = (): WordCandidate[] => [
      cand('ψεῦδος', 'N-APN', 22), cand('ψευδής', 'A-ASM', 14), cand('ψεῦδος', 'N-NPN', 11), cand('ψευδής', 'A-ASN', 9), cand('ψευδής', 'A-ASF', 6), cand('ψευδής', 'A-NSN', 6), cand('ψευδής', 'A-APN', 4), cand('ψευδής', 'A-NPN', 2),
    ];
    const adjective = listed('ψευδῆ', rules());
    expect(adjective[0]).toBe(nfc('ψευδής A-APN'));
    // nothing is dropped
    has(adjective, 'ψεῦδος N-APN', 'ψεῦδος N-NPN', 'ψευδής A-ASM');
    expect(adjective.indexOf(nfc('ψεῦδος N-APN'))).toBeGreaterThan(adjective.indexOf(nfc('ψευδής A-ASM')));
    // the acute on the stem is the noun's plural
    expect(listed('ψεύδη', rules())[0]).toBe(nfc('ψεῦδος N-APN'));
  });
});

// The degree forms (story mw-u2w5klk.662, a fold of .657 and .658; scripts/lxx/complete.ts `degreeReadings`, `adjectiveReadings`): a comparative or superlative was read only from a candidate it already had, and
// TAGNT lemmatizes it under its positive (νέος A-ASN-C for νεώτερον, μέγας A-DSF-C for μείζονι) where Morpheus and TBESG head the comparative (νεώτερος, μείζων). ONE rule decides the lemma of a degree form's readings:
// the positive's (TAGNT's; the lemma the guess rows of data/lxx/choices write) and the comparative's or superlative's own (TBESG's or Morpheus's), each with the degree's parsing (-C, -S), beside what the word had.
// Each example is a real word of the Septuagint, its ref the first of the guess rows that named it.
describe('a comparative or a superlative is offered under its positive and under its own lemma (mw-u2w5klk.662)', () => {
  const lexicon = readTbesg(
    [
      'G5429\tG5429 =\tG5429\tφρόνιμος\tphronimos\tG:A\tprudent',
      'G1741\tG1741 =\tG1741\tἔνδοξος\tendoxos\tG:A\tglorious',
      'G2478\tG2478 =\tG2478\tἰσχυρός\tischuros\tG:A\tstrong',
      'G0018\tG0018 =\tG0018\tἀγαθός\tagathos\tG:A / G:ADV\tgood',
      'G3173\tG3173 =\tG3173\tμέγας\tmegas\tG:A\tgreat',
      'G3187\tG3187 =\tG3187\tμείζων\tmeizōn\tG:A--C\tgreater',
      'G4183\tG4183 =\tG4183\tπολύς\tpolus\tG:A\tmuch',
      'G3501\tG3501 =\tG3501\tνέος\tneos\tG:A\tnew',
      'G0878\tG0878 =\tG0878\tἄφρων\taphrōn\tG:A\tfoolish',
      'G0765\tG0765 =\tG0765\tἀσεβής\tasebēs\tG:A\tungodly',
      'G1588\tG1588 =\tG1588\tἐχθρός\tekhthros\tG:A\thated',
      'G2570\tG2570 =\tG2570\tκαλός\tkalos\tG:A\tgood',
      'G2276\tG2276 =\tG2276\tἥσσων\themeōn\tG:A\tinferior',
      'G2909\tG2909 =\tG2909\tκασσίτερος\tkassiteros\tG:N-M\ttin',
    ].join('\n'),
  );
  const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
  const cand = (lemma: string, morph: string): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['rule: an ending'] });
  const listed = (form: string, candidates: WordCandidate[] = []): string[] => {
    const word: PendingWord = { ref: 'x#1', candidates, notes: candidates.length ? [] : [NOTE_NO_CANDIDATE] };
    return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };
  const has = (got: string[], ...wanted: string[]): void => expect(got).toEqual(expect.arrayContaining(wanted.map(nfc)));
  const lacks = (got: string[], ...unwanted: string[]): void => {
    for (const u of unwanted) expect(got).not.toContain(nfc(u));
  };

  it('reads a superlative or comparative with no candidate from its positive: Gen.3:1#20 φρονιμώτατος, Gen.34:19#19 ἐνδοξότατος, Exo.19:19#8 ἰσχυρότεραι', () => {
    has(listed('φρονιμώτατος'), 'φρόνιμος A-NSM-S');
    has(listed('ἐνδοξότατος'), 'ἔνδοξος A-NSM-S');
    has(listed('ἰσχυρότεραι'), 'ἰσχυρός A-NPF-C');
    has(listed('ἰσχυροτάτους'), 'ἰσχυρός A-APM-S');
    // the comparative's gender and number the ending has, not the one the model happened to write
    has(listed('ἰσχυρότερον'), 'ἰσχυρός A-NSN-C', 'ἰσχυρός A-ASM-C');
  });

  it('reads the positives in -ής and -ων: Job.34:18#6 Ἀσεβέστατε, Pro.9:16#4 ἀφρονέστατος', () => {
    has(listed('ἀσεβέστατε'), 'ἀσεβής A-VSM-S');
    has(listed('ἀφρονέστατος'), 'ἄφρων A-NSM-S');
    has(listed('ἀφρονέστατοί'), 'ἄφρων A-NPM-S');
  });

  it('reads an irregular superlative under its positive and its own lemma: Exo.22:5#32 βέλτιστα is ἀγαθός A-APN-S, Gen.47:6#10 βελτίστῃ is βέλτιστος A-DSF-S', () => {
    has(listed('βέλτιστα'), 'ἀγαθός A-APN-S', 'ἀγαθός A-NPN-S', 'βέλτιστος A-APN-S');
    has(listed('βελτίστῃ'), 'ἀγαθός A-DSF-S', 'βέλτιστος A-DSF-S');
    has(listed('κάλλιστος'), 'καλός A-NSM-S', 'κάλλιστος A-NSM-S');
    has(listed('ἐχθίστων'), 'ἐχθρός A-GPM-S', 'ἔχθιστος A-GPM-S');
  });

  it('offers a comparative of the positive beside the candidate of its own lemma: Gen.29:16#9 μείζονι is μέγας A-DSF-C and μείζων A-DSF-C', () => {
    const got = listed('μείζονι', [cand('μείζων', 'A-DSM-C'), cand('μείζων', 'A-DSF-C'), cand('μείζων', 'A-DSN-C')]);
    has(got, 'μέγας A-DSF-C', 'μέγας A-DSM-C', 'μείζων A-DSF-C');
    has(listed('μείζονα', [cand('μείζων', 'A-ASM-C')]), 'μέγας A-NPN-C', 'μέγας A-ASF-C');
  });

  it('offers πολύς its comparative in -ους and -ονων: Num.22:15#7 πλείους is πολύς A-APM-C, Eze.38:8#3 πλειόνων is A-GPF-C', () => {
    const many = listed('πλείους', [cand('πολύς', 'A-APF-C'), cand('πολύς', 'A-NPM-C'), cand('πολύς', 'A-NPF-C'), cand('πολύς', 'A-VPM-C'), cand('πολύς', 'A-VPF-C')]);
    has(many, 'πολύς A-APM-C', 'πολύς A-APF-C');
    // TAGNT's lemma of the comparative, written with its neuter after a comma
    const more = listed('πλειόνων', [cand('πλείων, πλεῖον', 'A-GPN-C'), cand('πλείων, πλεῖον', 'A-GPM-C')]);
    has(more, 'πλείων, πλεῖον A-GPF-C', 'πολύς A-GPF-C', 'πολύς A-GPM-C');
  });

  it('gives a Morpheus candidate under the comparative with the positive\'s parsing the degree beside it: Gen.44:2#12 νεωτέρου is νέος A-GSM-C', () => {
    const got = listed('νεωτέρου', [cand('νεώτερος', 'A-GSM'), cand('νεώτερος', 'A-GSN')]);
    has(got, 'νέος A-GSM-C', 'νέος A-GSN-C', 'νεώτερος A-GSM', 'νεώτερος A-GSN');
  });

  it('reads a comparative in -ων with no candidate, the Septuagint\'s ττ for σσ: Job.13:10#2 ἧττον is ἥσσων A-ASN-C', () => {
    has(listed('ἧττον'), 'ἥσσων A-ASN-C', 'ἥσσων A-NSN-C');
    has(listed('ἐλάττονος'), 'ἐλάσσων A-GSM-C');
    // the hands' genitive plural is no comparative
    lacks(listed('χειρῶν'), 'χείρων A-NSM-C');
  });

  it('gives a nominative in -ων its feminine: Dan.2:39#6 ἐλάττων is ἐλάσσων A-NSF-C beside the A-NSM-C', () => {
    has(listed('ἐλάττων', [cand('ἐλάσσων', 'A-NSM-C')]), 'ἐλάσσων A-NSF-C', 'ἐλάσσων A-NSM-C');
  });

  it('reads a degree from a positive TBESG heads only as a noun of its own: Dan.2:35#22 λεπτότερον is λεπτός A-NSN-C (TBESG has λεπτός G:N-N, the coin) (mw-u2w5klk.707)', () => {
    const coin = readTbesg('G3016\tG3016 =\tG3016\tλεπτός\tleptos\tG:N-N\tthe small coin');
    const word: PendingWord = { ref: 'Dan.2:35#22', candidates: [], notes: [NOTE_NO_CANDIDATE] };
    const got = completeReadings([word], () => nfc('λεπτότερον'), undefined, { lexicon: coin, ntPos: new Map<string, Set<string>>() })[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
    has(got, 'λεπτός A-NSN-C', 'λεπτός A-ASN-C', 'λεπτός A-ASM-C');
    // a noun in -τερος whose letters before the mark are no connecting vowel stays no degree
    const tin = readTbesg('G2909\tG2909 =\tG2909\tκασσίτερος\tkassiteros\tG:N-M\ttin');
    const tinWord: PendingWord = { ref: 'x#1', candidates: [], notes: [NOTE_NO_CANDIDATE] };
    const tinGot = completeReadings([tinWord], () => nfc('κασσίτερος'), undefined, { lexicon: tin, ntPos: new Map<string, Set<string>>() })[0].candidates.filter((c) => !c.hidden);
    expect(tinGot.some((c) => / A-/.test(c.morph))).toBe(false);
  });

  it('reads no degree where there is none: no positive in the lexicon, a noun in -τερος, a form that is not the positive\'s stem and an ending', () => {
    lacks(listed('λεπτότερον'), 'λεπτός A-NSN-C');
    expect(listed('κασσίτερος').some((r) => / A-/.test(r))).toBe(false);
    expect(listed('ἰσχυρότεραιν').some((r) => /ἰσχυρός/.test(r))).toBe(false);
    // the positive of the form is no comparative
    lacks(listed('ἰσχυραί', [cand('ἰσχυρός', 'A-NPF')]), 'ἰσχυρός A-NPF-C', 'ἰσχυρός A-NPF-S');
  });
  // the rows TBESG really gives: πίων G:N (no gender), πυρίκαυστος G:N-M, αἰχμάλωτος G:N-M with `-ον`, λοιμός G:N-M: each headed as a noun, and used as an adjective by the Septuagint
  const NOUN_HEADED = readTbesg(
    [
      'G8798\tG8798 =\tG8798\tπίων\tpiōn\tG:N\tplenty\t1. <i>neuter</i> πῖον, <i>genitive</i> πίονος, <b>fat, plump </b>, Lat. <i>pinguis</i>, (Homer)',
      'G8993\tG8993 =\tG8993\tπυρίκαυστος\tpurikaustos\tG:N-M\tscorched\tor -καυτος, <b>burnt in fire </b>, (Iliad by Homer) (ML)',
      'G0164\tG0164 =\tG0164\tαἰχμάλωτος\taichmalōtos\tG:N-M\tcaptive\t<b>αἰχμάλωτος</b>, -ον <BR /> (αἰχμή, <b>a spear</b>), <BR /><b>captive</b>: <ref=\'Luk.4.18\'>Luk.4:18</ref> (LXX).†<BR /> (AS)',
      'G3061\tG3061 =\tG3061\tλοιμός\tloimos\tG:N-M\tpestilence\t <b>λοιμός</b>, -οῦ, ὁ <BR /> <b>pestilence</b>: pl., Luk.21:11; of persons, <b>a pest</b>',
      'G3016\tG3016 =\tG3016\tλεπτός\tleptos\tG:N-N\tcoin\t <b>λεπτός</b>, -ή, -όν<BR /> (λέπω, to peel), <BR />__2. <b>fine, thin, small, light</b>; hence, in late Gk., as subst. τὸ λ., <b>a small coin </b>',
    ].join('\n'),
  );
  const noun = (form: string): string[] => {
    const word: PendingWord = { ref: 'x#1', candidates: [], notes: [NOTE_NO_CANDIDATE] };
    return completeReadings([word], () => nfc(form), undefined, { lexicon: NOUN_HEADED, ntPos: new Map<string, Set<string>>() })[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };

  it('reads πίων, TBESG heads it only as a noun (G:N), as the adjective in each case and gender its ending has: Num.13:21#6, Gen.49:15#11 A-NSF, Gen.49:20#2 A-NSM, Isa.17:4#15 πίονα, Psa.91:11#14 πίονι (mw-u2w5klk.735)', () => {
    has(noun('πίων'), 'πίων A-NSM', 'πίων A-NSF');
    has(noun('πίονα'), 'πίων A-ASM', 'πίων A-ASF', 'πίων A-NPN', 'πίων A-APN');
    has(noun('πίονι'), 'πίων A-DSM', 'πίων A-DSF', 'πίων A-DSN');
    has(noun('πῖον'), 'πίων A-NSN', 'πίων A-ASN');
    has(noun('πίονος'), 'πίων A-GSM', 'πίων A-GSN');
  });

  it('reads πυρίκαυστος and αἰχμάλωτος, TBESG heads them only as nouns (G:N-M), as the adjective: Isa.1:7#8 πυρίκαυστοι A-NPM and A-NPF, Isa.52:2#15 αἰχμάλωτος A-NSF, A-NSM (mw-u2w5klk.735)', () => {
    has(noun('πυρίκαυστοι'), 'πυρίκαυστος A-NPM', 'πυρίκαυστος A-NPF');
    has(noun('πυρίκαυστος'), 'πυρίκαυστος A-NSM', 'πυρίκαυστος A-NSF');
    has(noun('αἰχμάλωτος'), 'αἰχμάλωτος A-NSM', 'αἰχμάλωτος A-NSF');
    has(noun('αἰχμαλώτους'), 'αἰχμάλωτος A-APM', 'αἰχμάλωτος A-APF');
    has(noun('αἰχμαλώτων'), 'αἰχμάλωτος A-GPM', 'αἰχμάλωτος A-GPF', 'αἰχμάλωτος A-GPN');
  });

  it('reads λοιμήν, a pest said of a daughter, as λοιμός A-ASF: 1Sa.1:16#8 (mw-u2w5klk.735)', () => {
    has(noun('λοιμήν'), 'λοιμός A-ASF');
    has(noun('λοιμοί'), 'λοιμός A-NPM');
  });

  it('reads λεπτός, TBESG heads it only as a noun (G:N-N, the coin), as the adjective of three endings: Lev.13:30#20 λεπτή is A-NSF, a thin patch of the skin (mw-u2w5klk.770)', () => {
    has(noun('λεπτή'), 'λεπτός A-NSF', 'λεπτός A-VSF');
    has(noun('λεπτόν'), 'λεπτός A-NSN', 'λεπτός A-ASM');
    has(noun('λεπταί'), 'λεπτός A-NPF');
  });

  it('takes the place of a reading only Morpheus\'s cache has, so a host with no cache offers it too: Isa.1:7#8 πυρίκαυστοι A-NPF (mw-u2w5klk.735)', () => {
    const cached: WordCandidate = { lemma: nfc('πυρίκαυστος'), morph: 'A-NPF', support: 0, share: 0, via: ['Morpheus'], source: 'morpheus' };
    const word: PendingWord = { ref: 'Isa.1:7#8', candidates: [cached], notes: [] };
    const got = completeReadings([word], () => nfc('πυρίκαυστοι'), undefined, { lexicon: NOUN_HEADED, ntPos: new Map<string, Set<string>>() })[0].candidates.filter((c) => !c.hidden);
    const feminine = got.filter((c) => c.morph === 'A-NPF');
    expect(feminine).toHaveLength(1);
    expect(feminine[0].source).toBeUndefined();
  });

  it('keeps these nouns nouns and the rest of the nouns untouched: no adjective for a form that is not the stem and an ending, a lexicon without the lemma, or a noun not on the list (mw-u2w5klk.735)', () => {
    expect(noun('πίστις').some((r) => / A-/.test(r))).toBe(false);
    expect(noun('πιονεῖον').some((r) => / A-/.test(r))).toBe(false);
    const none = readTbesg('G3056\tG3056 =\tG3056\tλόγος\tlogos\tG:N-M\tword');
    const word: PendingWord = { ref: 'x#1', candidates: [], notes: [NOTE_NO_CANDIDATE] };
    const got = completeReadings([word], () => nfc('λόγος'), undefined, { lexicon: none, ntPos: new Map<string, Set<string>>() })[0].candidates.filter((c) => !c.hidden);
    expect(got.some((c) => /^A-/.test(c.morph))).toBe(false);
    const empty = completeReadings([{ ref: 'x#1', candidates: [], notes: [NOTE_NO_CANDIDATE] }], () => nfc('πίων'), undefined, { lexicon: none, ntPos: new Map<string, Set<string>>() })[0].candidates;
    expect(empty.some((c) => /^A-/.test(c.morph))).toBe(false);
  });
});

// The noun and adjective listing's wrong lemma, missing gender and junk A- readings (story mw-u2w5klk.699, a fold of .693, .695, .696 and .697; scripts/lxx/complete.ts `madeUp`'s noun-not-adjective judge,
// `adjectiveReadings`, SEPTUAGINT_MASCULINE and OTHER_CASE_LEMMAS)
describe('the noun listing: a noun of its own stem, a gender the Septuagint has, a name\'s case, no adjective for a noun (mw-u2w5klk.699)', () => {
  const lexicon = readTbesg(
    [
      'G5438\tG5438 =\tG5438\tφυλακή\tphulakē\tG:N-F\tguard',
      'G0257\tG0257 =\tG0257\tἅλων\thalōn\tG:N-F\tthreshing-floor',
      'G0248\tG0248 =\tG0248\tμαδάω\tmadaō\tG:V\tto pluck',
      'G1655\tG1655 =\tG1655\tἐλεήμων\teleēmōn\tG:A\tmerciful',
    ].join('\n'),
  );
  const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
  const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['rule: an ending'], ...extra });
  /** the rules' reading of a form that is its own stem: no ending on either side (`rule: μαδων- as μαδων-`), as the listing of the book has them */
  const stem = (form: string, lemma: string, morph: string, support: number): WordCandidate => cand(lemma, morph, { support, via: [`rule: ${form}- as ${form}- (${support} lemmas)`] });
  const morpheus = (lemma: string, morph: string): WordCandidate => cand(lemma, morph, { support: 0, share: 0, via: ['Morpheus: the second method, a build tool'], source: 'morpheus', beside: true });
  const listed = (form: string, candidates: WordCandidate[]): string[] => {
    const word: PendingWord = { ref: 'x#1', candidates, notes: [] };
    return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };
  const has = (got: string[], ...wanted: string[]): void => expect(got).toEqual(expect.arrayContaining(wanted.map(nfc)));

  it('lists φύλαξ, the guard, beside φυλακή, the guarding: 2Sa.22:3#4 φύλαξ is N-NSM (mw-u2w5klk.693)', () => {
    const got = listed('φύλαξ', [cand('φυλακή', 'N-NSF', { analogy: true }), morpheus('φύλαξ', 'N-NSM'), morpheus('φύλαξ', 'N-VSM')]);
    has(got, 'φύλαξ N-NSM', 'φύλαξ N-VSM', 'φυλακή N-NSF');
  });

  it('keeps ἀνατολάς beside ἀνατολή a second ending of one stem, hidden: only a stem\'s own ending makes a sibling', () => {
    const east = readTbesg('G0395\tG0395 =\tG0395\tἀνατολή\tanatolē\tG:N-F\tthe east');
    const word: PendingWord = { ref: 'x#1', candidates: [cand('ἀνατολή', 'N-APF'), morpheus('ἀνατολάς', 'N-NSF')], notes: [] };
    const got = completeReadings([word], () => nfc('ἀνατολάς'), undefined, { lexicon: east, ntPos: new Map<string, Set<string>>() })[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
    expect(got).not.toContain(nfc('ἀνατολάς N-NSF'));
  });

  it('offers ἅλων the masculine the Septuagint writes: 2Sa.24:21#23 ἅλωνα is N-ASM beside the lexicon\'s N-ASF, and ἅλωνος the genitive (mw-u2w5klk.695)', () => {
    has(listed('ἅλωνα', [cand('ἅλων', 'N-ASF')]), 'ἅλων N-ASM', 'ἅλων N-ASF');
    has(listed('ἅλωνος', [cand('ἅλων', 'N-GSF')]), 'ἅλων N-GSM', 'ἅλων N-GSF');
  });

  it('lists the name Ἀριήλ with its capital and accent: 2Sa.23:20#17 Ἀριὴλ is Ἀριήλ N-GSM, the rules lemma αριήλ hidden (mw-u2w5klk.695, .788)', () => {
    const got = listed('Ἀριὴλ', [cand('αριήλ', 'N-GSM'), cand('αριήλ', 'N-NSM')]);
    has(got, 'Ἀριήλ N-GSM', 'Ἀριήλ N-NSM');
    // a lower-case form is offered both the name and the common noun (story mw-u2w5klk.788: 1Ch.11:22#17 is the name, Eze.43:15#3 the altar hearth), never the lemma with no breathing
    expect(listed('ἀριὴλ', [cand('αριήλ', 'N-GSM')])).toEqual([nfc('ἀριήλ N-GSM'), nfc('Ἀριήλ N-GSM')]);
  });

  it('gives a compound in -ων its feminine: Tob.14:9#11 φιλελεήμων is A-NSF as well as A-NSM, among the rules\' readings too (mw-u2w5klk.696)', () => {
    has(listed('φιλελεήμων', [cand('φιλελεήμων', 'A-NSM')]), 'φιλελεήμων A-NSM', 'φιλελεήμων A-NSF');
    // the form is its own stem: the rules' dozens of readings are cut to a few, and the feminine stays with the masculine
    const form = 'φιλελεημων';
    const rules = [['N-NSM', 429], ['N-NSF', 389], ['A-NSM', 239], ['N-ASN', 233], ['N-NSN', 165], ['N-ASM', 43], ['A-NSF', 40], ['N-VSM', 20]] as const;
    const got = listed('φιλελεήμων', rules.map(([morph, support]) => stem(form, 'φιλελεήμων', morph, support)));
    has(got, 'φιλελεήμων A-NSM', 'φιλελεήμων A-NSF');
    expect(got.length).toBeLessThanOrEqual(6);
  });

  it('lists no A- reading of a noun in -της: 1Es.5:41#25 ψάλται is ψάλτης N-NPM, not A-NPM (mw-u2w5klk.697)', () => {
    const got = listed('ψάλται', [stem('ψαλτ', 'ψάλτης', 'N-NPM', 45), cand('ψαλτός', 'A-NPF'), cand('ψάλτης', 'N-VPM'), cand('ψάλτης', 'A-NPM')]);
    has(got, 'ψάλτης N-NPM');
    expect(got.filter((r) => r.startsWith(nfc('ψάλτης A-')))).toEqual([]);
    // the same of a compound
    expect(listed('ἱεροψάλται', [cand('ἱεροψάλτης', 'N-NPM'), cand('ἱεροψάλτης', 'A-NPM')]).filter((r) => r.startsWith(nfc('ἱεροψάλτης A-')))).toEqual([]);
  });

  it('keeps an adjective in -της the lexicon heads as one: ἀκρατής stays A-', () => {
    const lex = readTbesg('G0193\tG0193 =\tG0193\tἀκρατής\takratēs\tG:A\tintemperate');
    const word: PendingWord = { ref: 'x#1', candidates: [cand('ἀκρατής', 'N-NSM'), cand('ἀκρατής', 'A-NSM')], notes: [] };
    const got = completeReadings([word], () => nfc('ἀκρατής'), undefined, { lexicon: lex, ntPos: new Map<string, Set<string>>() })[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
    has(got, 'ἀκρατής A-NSM');
  });

  it('lists no A- reading of a name or a word that is a participle in -ων: Eze.27:12#1 Καρχηδόνιοι, Eze.29:18#20 μαδῶν (mw-u2w5klk.697)', () => {
    const city = listed('Καρχηδόνιοι', [morpheus('Καρχηδόνιος', 'A-NPM'), morpheus('Καρχηδών', 'A-NPM'), morpheus('Καρχηδών', 'A-VPM')]);
    has(city, 'Καρχηδόνιος A-NPM');
    expect(city.filter((r) => r.startsWith(nfc('Καρχηδών A-')))).toEqual([]);
    const form = 'μαδων';
    const bald = listed('μαδῶν', [stem(form, 'μαδών', 'N-NSM', 429), stem(form, 'μαδών', 'N-NSF', 389), stem(form, 'μαδών', 'A-NSM', 239), stem(form, 'μαδών', 'A-NSF', 40), cand('μαδάω', 'V-PAP-NSM', { via: ['rule: μαδ-ων as μαδ-αω (15 lemmas)'] })]);
    has(bald, 'μαδάω V-PAP-NSM');
    expect(bald.filter((r) => r.startsWith(nfc('μαδών A-')))).toEqual([]);
  });
});
