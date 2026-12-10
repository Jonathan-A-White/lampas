// The Septuagint listing's misses of 1 Kings, batch 910 (scripts/lxx/complete.ts; story mw-u2w5klk.717, a fold of .709, .711, .715 and .716): an indeclinable numeral in -καίδεκα (ἑκκαίδεκα, 1Ki.12:24#69),
// the Ionic forms of ναῦς (νηί 1Ki.9:27#6, νηῶν 1Ki.10:22#11), a noun TBESG heads with no part of speech or lacks (σφῦρα, πέλεκυς, 1Ki.6:12#13 and #15), the junk a mid-clause capital or a superlative adverb was read as
// (Νεισῷ, Ἀδαί, ἐξωτάτου) and an adverb in -ως TBESG lacks (ἰδίως, 1Ki.5:6#36). Never the network: a fake TBESG slice and completeReadings, as tests/unit/lxx-nominal-forms.test.ts reads the other nominal rules.
// Each candidate list is the real one of the listing before the fix (`npm run lxx:pending -- --book 1ki`), in its order.
import { describe, expect, it } from 'vitest';
import { NOTE_NO_CANDIDATE, NOTE_NOT_IN_NT, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { completeReadings, type CompleteContext } from '../../scripts/lxx/complete';
import { morpheusKey, type MorpheusCache } from '../../scripts/lxx/morpheus';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');
const cand = (lemma: string, morph: string, support: number, via: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support, share: 1, via: [via], ...extra });
const row = (n: number, lemma: string, pos: string): string => `G${9600 + n}\tG${9600 + n} =\tG${9600 + n}\t${lemma}\tx\t${pos ? `G:${pos}` : ''}\tgloss\t`;

const lexicon = readTbesg(
  [
    ['ναῦς', 'N-F'], ['σφῦρα', ''], ['σφυρόν', 'N-N'], ['ἐξωτάτω', ''], ['ἐξώτερος', 'A'], ['ἐσώτερος', 'A'], ['ἴδιος', 'A'], ['ἀδίκως', 'ADV'], ['ἄδικος', 'A'], ['δώδεκα', 'A'], ['ἔξω', 'PREP'], ['λαός', 'N-M'], ['πέλεκυς', 'N-N'], ['χάλκεος', 'A'],
  ]
    .map(([l, p], i) => row(i, l, p))
    .join('\n'),
);
const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
const listed = (form: string, candidates: WordCandidate[], notes: string[] = [], context: CompleteContext = {}, morpheus?: MorpheusCache): string[] => {
  const word: PendingWord = { ref: 'x#1', candidates, notes: candidates.length ? [NOTE_NOT_IN_NT, ...notes] : [NOTE_NO_CANDIDATE, NOTE_NOT_IN_NT, ...notes] };
  return completeReadings([word], () => nfc(form), morpheus, parser, context)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
};
const has = (got: string[], ...wanted: string[]): void => expect(got).toEqual(expect.arrayContaining(wanted.map(nfc)));
const noVerb = (got: string[]): void => expect(got.filter((r) => / V-/.test(r))).toEqual([]);

describe('an indeclinable numeral in -καίδεκα is A-NUI (mw-u2w5klk.709)', () => {
  // 1Ki.12:24#69: the rules gave an adverb and the adjective's cases, and tidy dropped the numeral's own code
  const rules = (lemma: string): WordCandidate[] => [
    cand(lemma, 'ADV', 190, 'rule: εκκαιδεκα- as εκκαιδεκα- (190 lemmas)'),
    cand(lemma, 'A-NSF', 40, 'rule: εκκαιδεκα- as εκκαιδεκα- (40 lemmas)'),
    cand(lemma, 'A-NUI', 12, 'rule: εκκαιδεκα- as εκκαιδεκα- (12 lemmas)'),
  ];

  it('lists ἑκκαίδεκα A-NUI and τρισκαίδεκα A-NUI beside the rules readings', () => {
    has(listed('ἑκκαίδεκα', rules('ἑκκαίδεκα')), 'ἑκκαίδεκα A-NUI');
    has(listed('τρισκαίδεκα', rules('τρισκαίδεκα').slice(0, 2)), 'τρισκαίδεκα A-NUI');
  });

  it('lists the numeral where a capital opens its clause, the lemma in lower case', () => {
    has(listed('Ἑκκαίδεκα', rules('ἑκκαίδεκα').slice(0, 2)), 'ἑκκαίδεκα A-NUI');
  });

  it('offers it once, and none for a form that is not a numeral in -καίδεκα', () => {
    expect(listed('ἑκκαίδεκα', rules('ἑκκαίδεκα')).filter((r) => r.endsWith('A-NUI'))).toHaveLength(1);
    expect(listed('δεκαπέντε', [cand('πέντε', 'A-NUI', 1, 'rule: x')]).filter((r) => r.endsWith('A-NUI'))).toEqual([nfc('πέντε A-NUI')]);
    expect(listed('λαός', [cand('λαός', 'N-NSM', 3, 'rule: λαο- as λαο- (3 lemmas)')]).some((r) => r.includes('A-NUI'))).toBe(false);
  });
});

describe("the Ionic forms of ναῦς are its readings (mw-u2w5klk.711)", () => {
  it('lists νηί (1Ki.9:27#6), which had no candidate, as ναῦς N-DSF', () => {
    has(listed('νηὶ', []), 'ναῦς N-DSF');
  });

  it('lists νηῶν (1Ki.10:22#11), which had only νηέω, as ναῦς N-GPF, beside it', () => {
    const morpheus: MorpheusCache = new Map([[morpheusKey('νηῶν'), { analyses: [{ lemma: nfc('νηέω'), code: 'V-PAP-NSM' }], unmapped: 0 }]]);
    const got = listed('νηῶν', [cand('νηέω', 'V-PAP-NSM', 0, 'Morpheus: the second method, a build tool', { source: 'morpheus', beside: true })], [], {}, morpheus);
    has(got, 'ναῦς N-GPF', 'νηέω V-PAP-NSM');
  });

  it('lists the other Ionic forms: νηός, νῆες, νῆας, νηυσί; and leaves a word of other letters alone', () => {
    has(listed('νηός', []), 'ναῦς N-GSF');
    has(listed('νῆες', []), 'ναῦς N-NPF', 'ναῦς N-VPF');
    has(listed('νῆας', []), 'ναῦς N-APF');
    has(listed('νηυσίν', []), 'ναῦς N-DPF');
    expect(listed('λαοί', [cand('λαός', 'N-NPM', 3, 'rule: λαο- as λαο- (3 lemmas)')]).some((r) => r.startsWith(nfc('ναῦς')))).toBe(false);
  });
});

describe('σφῦρα and πέλεκυς are offered in their own genders (mw-u2w5klk.715)', () => {
  // 1Ki.6:12#13 σφῦρα: TBESG has the lemma (G9376, an adz) with no part of speech, the rules read it from the whole form (every reading hidden as another ending of σφυρόν)
  const hammer = (): WordCandidate[] => [
    cand('σφῦρα', 'N-NSM', 429, 'rule: σφυρα- as σφυρα- (429 lemmas)'),
    cand('σφῦρα', 'N-NSF', 389, 'rule: σφυρα- as σφυρα- (389 lemmas)'),
    cand('σφῦρα', 'N-ASN', 233, 'rule: σφυρα- as σφυρα- (233 lemmas)'),
    cand('σφῦρα', 'N-DSF', 219, 'rule: σφυρα- as σφυρα- (219 lemmas)'),
    cand('σφυρόν', 'N-APN', 65, 'rule: σφυρ-α as σφυρ-ον (65 lemmas)'),
    cand('σφυρόν', 'N-NPN', 31, 'rule: σφυρ-α as σφυρ-ον (31 lemmas)'),
  ];

  it('lists σφῦρα N-NSF, the hammer, beside σφυρόν, the ankle', () => {
    has(listed('σφῦρα', hammer()), 'σφῦρα N-NSF', 'σφυρόν N-APN');
    // a lemma of another stem is still hidden as another ending of a real one (ἔνεδρος beside ἔνεδρον)
    expect(listed('σφύρα', [cand('σφύρα', 'N-NSF', 3, 'rule: σφυρα- as σφυρα- (3 lemmas)'), cand('σφυρόν', 'N-APN', 65, 'rule: σφυρ-α as σφυρ-ον (65 lemmas)')]).some((r) => r.startsWith(nfc('σφύρα ')))).toBe(false);
  });

  // 1Ki.6:12#15 πέλεκυς: no TBESG row; the rules' readings are all neuter, Morpheus's N-NSF; the battle-axe is masculine
  const axe = (): WordCandidate[] => [
    cand('πέλεκυς', 'N-ASN', 233, 'rule: πελεκυσ- as πελεκυσ- (233 lemmas)'),
    cand('πέλεκυς', 'N-NSN', 165, 'rule: πελεκυσ- as πελεκυσ- (165 lemmas)'),
    cand('πέλεκυς', 'N-VSN', 5, 'rule: πελεκυσ- as πελεκυσ- (5 lemmas)'),
    cand('πέλεκυς', 'N-GSN', 4, 'rule: πελεκυσ- as πελεκυσ- (4 lemmas)'),
    cand('πέλεκυς', 'N-NSF', 0, 'Morpheus: the second method, a build tool', { source: 'morpheus', beside: true }),
  ];
  const axeMorpheus: MorpheusCache = new Map([[morpheusKey('πέλεκυς'), { analyses: [{ lemma: nfc('πέλεκυς'), code: 'N-NSF' }], unmapped: 0 }]]);

  it('lists πέλεκυς N-NSM beside the neuter readings and Morpheus\'s feminine', () => {
    has(listed('πέλεκυς', axe(), [], {}, axeMorpheus), 'πέλεκυς N-NSM', 'πέλεκυς N-NSF');
  });

  it('gives no masculine to a form in -υς the rules read as an adjective or that has no reading of its own letters', () => {
    expect(listed('εὐθύς', [cand('εὐθύς', 'A-NSM', 3, 'rule: ευθυσ- as ευθυσ- (3 lemmas)')]).filter((r) => r.includes('N-NSM'))).toEqual([]);
  });
});

describe('a mid-clause capital the New Testament does not show is a name, not a verb (mw-u2w5klk.716)', () => {
  const capital: CompleteContext = { capital: () => true };

  it('lists Νεισῷ (1Ki.6:4#12, the month) as a name and not as νίζω', () => {
    const got = listed(
      'Νεισῷ',
      [cand('νίζω', 'V-AAS-1S', 6, 'rule: νι-σω as νι-ζω (6 lemmas)'), cand('νίζω', 'V-FAI-1S', 6, 'rule: νι-σω as νι-ζω (6 lemmas)')],
      ['spelling: i written ei'],
      capital,
    );
    noVerb(got);
    expect(got.some((r) => r.includes('N-DSM'))).toBe(true);
  });

  it('lists Ἀδαί (1Ki.4:18#2) as a name and not as ᾍδης or ᾄδω', () => {
    const got = listed(
      'Ἀδαὶ',
      [
        cand('ᾍδης', 'N-NPM', 45, 'rule: αδ-αι as αδ-ησ (45 lemmas)'),
        cand('ᾄδω', 'V-AAN', 11, 'rule: αδ-αι as αδ-ω (11 lemmas)'),
        cand('ᾍδης', 'N-VPM', 6, 'rule: αδ-αι as αδ-ησ (6 lemmas)'),
        cand('ᾄδω', 'V-AAO-3S', 1, 'rule: αδ-αι as αδ-ω (1 lemma)'),
      ],
      [],
      capital,
    );
    noVerb(got);
    has(got, 'Ἀδαί N-GSM');
    expect(got.some((r) => r.startsWith(nfc('ᾍδης')))).toBe(false);
  });

  it('keeps the rules\' readings for a capital that only opens a clause, and for a word Morpheus reads', () => {
    const rules = [cand('νίζω', 'V-AAS-1S', 6, 'rule: νι-σω as νι-ζω (6 lemmas)')];
    expect(listed('Νίσω', rules, [], { capital: () => false, opening: () => true })).toContain(nfc('νίζω V-AAS-1S'));
    const morpheus: MorpheusCache = new Map([[morpheusKey('Νεισῷ'), { analyses: [{ lemma: nfc('νίζω'), code: 'V-AAS-1S' }], unmapped: 0 }]]);
    expect(listed('Νεισῷ', [...rules, cand('νίζω', 'V-AAS-1S', 0, 'Morpheus: the second method, a build tool', { source: 'morpheus', beside: true })], [], capital, morpheus)).toContain(nfc('νίζω V-AAS-1S'));
  });

  it('keeps a name\'s own stem (Ῥεβέκκας, the genitive of Ῥεβέκκα) and a verb opening a quotation (Καταφιλήσω, 1Ki.19:20#12), which Morpheus reads', () => {
    expect(listed('Ῥεβέκκας', [cand('Ῥεβέκκα', 'N-GSF', 3, 'rule: ρεβεκκα-σ as ρεβεκκα- (3 lemmas)')], [], capital)).toEqual([nfc('Ῥεβέκκα N-GSF')]);
    const morpheus: MorpheusCache = new Map([[morpheusKey('Καταφιλήσω'), { analyses: [{ lemma: nfc('καταφιλέω'), code: 'V-FAI-1S' }], unmapped: 0 }]]);
    expect(listed('Καταφιλήσω', [cand('καταφιλέω', 'V-FAI-1S', 6, 'rule: καταφιλ-ησω as καταφιλ-εω (6 lemmas)')], [], capital, morpheus)).toEqual([nfc('καταφιλέω V-FAI-1S')]);
    // a verb Morpheus does not read, of another stem than the form's: Ἁγνίσασθε-like but unknown, is still the guess of its own stem
    expect(listed('Καταφιλήσω', [cand('καταφιλέω', 'V-FAI-1S', 6, 'rule: καταφιλ-ησω as καταφιλ-εω (6 lemmas)')], [], capital)).toEqual([nfc('καταφιλέω V-FAI-1S')]);
    // a verb opening a quotation whose accent is on its last syllable (Κέχρικά, 2Ki.9:3#18, before the enclitic σε), and one with the accent earlier (Ἐξένεγκε, Jdg.6:30#9), are the rules' verbs
    expect(listed('Κέχρικά', [cand('χρίω', 'V-RAI-1S', 3, 'rule: χρι-κα as χρι-ω, reduplication undone (3 lemmas)')], [], capital)).toEqual([nfc('χρίω V-RAI-1S')]);
    expect(listed('Ἐξένεγκε', [cand('ἐκφέρω', 'V-2AAM-2S', 1, 'rule: εκ-νεγκε as εκ-φερω, augment undone (1 lemma)')], [], capital)).toEqual([nfc('ἐκφέρω V-2AAM-2S')]);
    expect(listed('Ἔκβητε', [cand('ἐκβαίνω', 'V-2AAM-2P', 1, 'rule: εκβ-ητε as εκβ-αινω (1 lemma)')], [], capital)).toEqual([nfc('ἐκβαίνω V-2AAM-2P')]);
  });

  it('lists ἐξωτάτου (1Ki.6:29#12) as the superlative of ἐξώτερος and not as the verb ἐξωτάτω', () => {
    const got = listed(
      'ἐξωτάτου',
      [cand('ἐξωτάτω', 'V-PMM-2S', 5, 'rule: εξωτατ-ου as εξωτατ-ω (5 lemmas)'), cand('ἐξωτάτω', 'V-PPM-2S', 3, 'rule: εξωτατ-ου as εξωτατ-ω (3 lemmas)')],
    );
    noVerb(got);
    has(got, 'ἐξώτερος A-GSM-S', 'ἐξώτατος A-GSM-S');
  });

  it('keeps a verb in -ω that TBESG has no part of speech for and that is no degree: the rules read a real verb', () => {
    expect(listed('ἀκούσαι', [cand('ἀκούω', 'V-AAN', 4, 'rule: ακουσ-αι as ακου-ω (4 lemmas)')])).toContain(nfc('ἀκούω V-AAN'));
  });
});

describe('an adverb in -ως of an adjective TBESG has is listed under its own lemma (mw-u2w5klk.716)', () => {
  it('lists ἰδίως (1Ki.5:6#36) as ἰδίως ADV beside the adjective the rules read', () => {
    const got = listed('ἰδίως', [cand('ἴδιος', 'A-APN', 1, 'rule: ιδι-ωσ as ιδι-οσ (1 lemma)')]);
    has(got, 'ἰδίως ADV', 'ἴδιος A-APN');
  });

  it('offers it once where TBESG heads the adverb itself, and none where it has no such adjective or for a capital that is a name', () => {
    expect(listed('ἀδίκως', [cand('ἄδικος', 'A-APN', 1, 'rule: αδικ-ωσ as αδικ-οσ (1 lemma)')]).filter((r) => r.endsWith('ADV'))).toEqual([nfc('ἀδίκως ADV')]);
    // not the genitive in -έως of a noun in -εύς (χαλκεύς, the smith: Job.32:19#13 χαλκέως)
    expect(listed('χαλκέως', [cand('χαλκεύς', 'N-GSM', 2, 'rule: χαλκε-ως as χαλκε-υσ (2 lemmas)')]).filter((r) => r.endsWith('ADV'))).toEqual([]);
    expect(listed('σοφῶς', [cand('σοφός', 'A-APN', 1, 'rule: σοφ-ωσ as σοφ-οσ (1 lemma)')]).filter((r) => r.endsWith('ADV'))).toEqual([]);
    expect(listed('Ἰδίως', [cand('Ἴδιος', 'N-APN', 1, 'rule: ιδι-ωσ as ιδι-οσ (1 lemma)')], [], { capital: () => true }).filter((r) => r.endsWith('ADV'))).toEqual([]);
  });
});
