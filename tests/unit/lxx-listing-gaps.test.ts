// The Septuagint listing's gaps of 1 Kings, 2 Kings and 1 Chronicles (scripts/lxx/complete.ts, `gapReadings`; story mw-u2w5klk.787, a fold of .747, .750, .759, .760 and .763): a measure noun in -εύς (χοεῖς,
// 1Ki.7:24#7) and the -εῖς of a noun in -εύς in the case the lexicon lacks (ἱππεῖς, Isa.22:7#11), a name the rules read as another name's other ending (Μαναὴμ as Μαναήν, 2Ki.15:14#3; Σάμα as the island Σάμος,
// 1Ch.4:28#6), a masculine name in -α (Ἰωκάβα, Ἰαάρα, Ἀχεισάμα), a Hebrew name Swete writes in -ας for the accusative (Ἀχειμάας, 1Ch.6:8#10), an indeclinable name listed in the one gender (Χανάαν, 1Ch.7:10#14)
// and a name spelled as a common word (Ἀρά, 1Ch.7:38#8). Never the network: a fake TBESG slice and completeReadings, as tests/unit/lxx-listing-misses.test.ts. Each candidate list is the real one of the listing
// before the fix (`npm run lxx:pending -- --book 1ch --batch 2`), in its order.
import { describe, expect, it } from 'vitest';
import { NOTE_NO_CANDIDATE, NOTE_NOT_IN_NT, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { completeReadings, type CompleteContext } from '../../scripts/lxx/complete';
import { morpheusKey, type MorpheusCache } from '../../scripts/lxx/morpheus';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');
const cand = (lemma: string, morph: string, support: number, via: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support, share: 1, via: [via], ...extra });
const row = (n: number, lemma: string, pos: string): string => `G${9700 + n}\tG${9700 + n} =\tG${9700 + n}\t${lemma}\tx\t${pos ? `G:${pos}` : ''}\tgloss\t`;

const lexicon = readTbesg(
  [['χοῦς', 'N-M'], ['ἱππεύς', 'N-M'], ['Σάμος', 'N-F'], ['ἀρά', 'N-F'], ['ἄρα', 'CONJ']].map(([l, p], i) => row(i, l, p)).join('\n'),
);
const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
const listed = (form: string, candidates: WordCandidate[], context: CompleteContext = {}, morpheus?: MorpheusCache): string[] => {
  const word: PendingWord = { ref: 'x#1', candidates, notes: candidates.length ? [NOTE_NOT_IN_NT] : [NOTE_NO_CANDIDATE, NOTE_NOT_IN_NT] };
  return completeReadings([word], () => nfc(form), morpheus, parser, context)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
};
const has = (got: string[], ...wanted: string[]): void => expect(got).toEqual(expect.arrayContaining(wanted.map(nfc)));
const hasNot = (got: string[], ...unwanted: string[]): void => expect(got.filter((r) => unwanted.map(nfc).includes(r))).toEqual([]);
const name: CompleteContext = { capital: () => true };

describe('a noun in -εύς in the plural the lexicon lacks (mw-u2w5klk.747)', () => {
  it('lists the measure χοεύς for χοεῖς (1Ki.7:24#7), which had only the adjective χοῦς', () => {
    const rules = [cand('χοῦς', 'A-NPM', 6, 'rule: χο-εισ as χο-υσ (3 lemmas)'), cand('χοῦς', 'A-APM', 2, 'rule: χο-εισ as χο-υσ (1 lemma)'), cand('χοῦς', 'A-VPM', 2, 'rule: χο-εισ as χο-υσ (1 lemma)')];
    has(listed('χοεῖς', rules), 'χοεύς N-APM', 'χοεύς N-NPM');
  });

  it('lists the nominative plural of a noun in -εύς that TAGNT shows in the accusative alone (ἱππεῖς, Isa.22:7#11)', () => {
    has(listed('ἱππεῖς', [cand('ἱππεύς', 'N-APM', 2, '')]), 'ἱππεύς N-NPM', 'ἱππεύς N-APM');
  });

  it('leaves a word of other letters alone', () => {
    hasNot(listed('λαοί', [cand('λαός', 'N-NPM', 3, 'rule: λαο- as λαο- (3 lemmas)')]), 'χοεύς N-NPM');
  });
});

describe('a name the rules read as another name is offered as itself (mw-u2w5klk.750 and .760)', () => {
  it('lists Μαναὴμ (2Ki.15:14#3) in the nominative, where the rules gave Μαναήν in the genitive alone', () => {
    has(listed('Μαναὴμ', [cand('Μαναήν', 'N-GSM', 3, 'rule: μαναη-μ as μαναη-ν (3 lemmas)')], name), 'Μαναήμ N-NSM');
  });

  it('lists the name Σάμα (1Ch.4:28#6, 5:8#6) beside the island Σάμος, in both genders and every case', () => {
    has(listed('Σάμα', [cand('Σάμος', 'N-DSF', 1, 'rule: σαμ-α as σαμ-οσ (1 lemma)')], name), 'Σάμα N-NSM', 'Σάμα N-GSM', 'Σάμα N-DSF');
  });

  it('lists the name Ἑρμά (1Ch.4:30#4) beside the rules\' Ἑρμᾶς', () => {
    const rules = [cand('Ἑρμᾶς', 'N-DSM', 29, 'rule: ερμα- as ερμα-σ (29 lemmas)'), cand('Ἑρμᾶς', 'N-GSM', 20, 'rule: ερμα- as ερμα-σ (20 lemmas)')];
    has(listed('Ἑρμὰ', rules, name), 'Ἑρμά N-DSF');
  });

  it('lists no name for a form written in lower case, or where no capital stands mid-clause', () => {
    hasNot(listed('Σάμα', [cand('Σάμος', 'N-DSF', 1, 'rule: σαμ-α as σαμ-οσ (1 lemma)')], {}), 'Σάμα N-NSM');
  });
});

describe('a masculine name in -α and a name written for the accusative (mw-u2w5klk.759)', () => {
  it('lists Ἰωκάβα, Ἰαάρα and Ἀχεισάμα (1Ch.4:36#4, 6:21#7, 6:53#4) in the masculine as well as the feminine', () => {
    for (const form of ['Ἰωκάβα', 'Ἰαάρα', 'Ἀχεισάμα']) {
      const got = listed(form, [], name);
      has(got, `${form} N-NSM`, `${form} N-GSM`, `${form} N-NSF`);
    }
  });

  it('lists Ἀχειμάας (1Ch.6:8#10, τὸν Ἀχειμάας) in the accusative', () => {
    has(listed('Ἀχειμάας', [], name), 'Ἀχειμάας N-ASM', 'Ἀχειμάας N-GSM', 'Ἀχειμάας N-NSM');
  });

  it('lists A-NUI for τρισκαίδεκα (1Ch.6:60#30), which main already did (mw-u2w5klk.709)', () => {
    has(listed('τρισκαίδεκα', [cand('τρισκαίδεκα', 'ADV', 190, 'rule: τρισκαιδεκα- as τρισκαιδεκα- (190 lemmas)')]), 'τρισκαίδεκα A-NUI');
  });
});

describe('an indeclinable name listed in one gender, and a name spelled as a common word (mw-u2w5klk.763)', () => {
  it('lists Χανάαν (1Ch.7:10#14, a man) in the masculine, where TAGNT has the land and the listing offered the feminine alone', () => {
    const rules = [
      cand('Χαναάν', 'N-ASF', 1, ''), cand('Χαναάν', 'N-GSF', 1, ''),
      ...['N-NSF', 'N-DSF', 'N-VSF'].map((m) => cand('Χαναάν', m, 0, 'an indeclinable name: every case of its gender', { source: 'name' as const })),
    ];
    has(listed('Χανάαν', rules, name), 'Χαναάν N-NSM', 'Χαναάν N-GSM', 'Χαναάν N-ASM');
  });

  it('lists Ἀρά (1Ch.7:38#8, a man) as a name beside the curse ἀρά and Morpheus\'s Ἀρή', () => {
    const rules = [cand('ἀρά', 'N-NSF', 389, 'rule: αρα- as αρα- (389 lemmas)'), cand('ἄρα', 'CONJ', 39, 'rule: αρα- as αρα- (39 lemmas)'), cand('ἀρά', 'N-DSF', 219, 'rule: αρα- as αρα- (219 lemmas)')];
    const morpheus: MorpheusCache = new Map([[morpheusKey('Ἀρά'), { analyses: [{ lemma: nfc('Ἀρή'), code: 'N-NSF' }], unmapped: 0 }]]);
    has(listed('Ἀρά', rules, { capital: () => true, lowerCase: () => true }, morpheus), 'Ἀρά N-NSM', 'Ἀρά N-GSM');
  });

  it('adds no name to a quotation\'s opening word that is written in lower case elsewhere and is no noun (Ἰδού)', () => {
    hasNot(listed('Ἰδού', [cand('ἰδού', 'INJ', 100, 'rule: ιδου- as ιδου- (100 lemmas)')], { capital: () => true, lowerCase: () => true }), 'Ἰδού N-NSM');
  });
});

// The Hebrew-name forms the listing missed (story mw-u2w5klk.802, a fold of .790, .793, .800 and .801; `gapReadings`): a name TAGNT lists in one gender and not the other (Ἀβιά, a woman), a plural in -είμ or -είν in every gender, an ending the shape rule did
// not take (Σεμάα, Σάγαε, Κέδες), and a name whose candidates are another name's lemma (Ἀσάν beside Ἀσά). Each candidate list is the real one of the listing before the fix (`npm run lxx:pending -- --book 1ch --batch 1`).
describe('the forms of a Hebrew name the listing missed (mw-u2w5klk.802)', () => {
  it('lists Ἀβιά (1Ch.2:24#14, Abijah the woman) in the feminine, where TAGNT has the masculine alone (.800)', () => {
    const rules = [
      ...['N-ASM', 'N-GSM', 'N-NSM'].map((m) => cand('Ἀβιά', m, 1, '')),
      ...['N-DSM', 'N-VSM'].map((m) => cand('Ἀβιά', m, 0, 'an indeclinable name: every case of its gender', { source: 'name' as const })),
    ];
    has(listed('Ἀβιά', rules, name), 'Ἀβιά N-NSF', 'Ἀβιά N-GSF', 'Ἀβιά N-DSF', 'Ἀβιά N-ASF', 'Ἀβιά N-VSF');
  });

  it('lists the plural of Βααλείμ (2Ch.33:3#17, 34:4#10, the Baals) in every case and gender, and of a name in -είν (.793, .790)', () => {
    for (const form of ['Βααλεὶμ', 'Χεττιεὶν']) {
      const lemma = nfc(form).normalize('NFD').replaceAll('̀', '́').normalize('NFC');
      for (const k of 'NGDAV') for (const g of 'MFN') has(listed(form, [], name), `${lemma} N-${k}P${g}`);
    }
    // a name that is no Hebrew plural has none (Ἐφραίμ, Γαιδάδ, Ἀβιά)
    for (const form of ['Ἐφραίμ', 'Γαιδάδ']) hasNot(listed(form, [], name), `${nfc(form)} N-DPM`, `${nfc(form)} N-GPM`);
  });

  it('lists Σεμάα (1Ch.2:43#10), Σάγαε (2:47#14, no candidate) and Κέδες (6:72#6, a town) in every case of both genders (.801)', () => {
    has(listed('Σεμάα', [cand('Σεμάα', 'N-NSF', 0, '', { source: 'form' as const })], name), 'Σεμάα N-NSM', 'Σεμάα N-GSM', 'Σεμάα N-ASF');
    has(listed('Σὰγαε', [], name), 'Σάγαε N-NSM', 'Σάγαε N-ASM', 'Σάγαε N-GSF');
    const kedes = [cand('Κέδες', 'N-NSM', 0, '', { source: 'form' as const }), cand('Κέδες', 'N-NSF', 0, '', { source: 'form' as const })];
    has(listed('Κέδες', kedes, name), 'Κέδες N-ASF', 'Κέδες N-ASM', 'Κέδες N-GSM', 'Κέδες N-DSF');
  });

  it('lists Ἀσάν (1Ch.6:59#3) as itself, beside the NT\'s Ἀσά the listing read it as (.801)', () => {
    const rules = [
      ...['N-ASM', 'N-GSM'].map((m) => cand('Ἀσά', m, 1, 'rule: ασα- as ασα- (1 lemma)')),
      ...['N-NSM', 'N-DSM', 'N-VSM'].map((m) => cand('Ἀσά', m, 0, 'an indeclinable name: every case of its gender', { source: 'name' as const })),
    ];
    has(listed('Ἀσὰν', rules, name), 'Ἀσάν N-ASF', 'Ἀσάν N-NSM', 'Ἀσάν N-ASM');
    has(listed('Ἀσὰν', rules, name), 'Ἀσά N-ASM');
  });

  it('adds no Hebrew name to a Greek word that opens a quotation or a form written in lower case', () => {
    hasNot(listed('Ἄνδρες', [cand('ἀνήρ', 'N-NPM', 40, 'rule: ανδρες- as ανδρες- (40 lemmas)')], { capital: () => true, lowerCase: () => true }), 'Ἄνδρες N-ASM', 'Ἄνδρες N-ASF');
    hasNot(listed('βααλεὶμ', [], {}), 'βααλείμ N-DPM');
  });
});

// The listing's other gaps (story mw-u2w5klk.803, a fold of .799, .794, .795, .748 and .810; `gapReadings`, `paradigmReadings`): a name a capital mid-clause says that has a verb among its readings (Ἦχα, Ἀλεὶ), the adverb in -ιστί (Ἰουδαιστί), the singer Ἀσάφ for Ἀσὰφ,
// and the imperfect third plural in -ουσαν (οἰκοδομοῦσαν) beside the participle. Each candidate list is the real one of the listing before the fix (`npm run lxx:pending -- --book 1ch --batch 2`, 1ch 3, 2ch 7, 2ch 8, neh 1).
describe('a name with a verb among its readings, an adverb in -ιστί, a singer and an imperfect in -ουσαν (mw-u2w5klk.803)', () => {
  const nations = readTbesg([['Ἰουδαῖος', 'N-M'], ['Ἑβραῖος', 'N-M'], ['Ἕλλην', 'N-M'], ['Ἑβραϊστί', 'ADV-T'], ['οἰκοδομέω', 'V'], ['γεννάω', 'V'], ['ἀνομέω', 'V'], ['θυμιάω', 'V']].map(([l, p], i) => row(100 + i, l, p)).join('\n'));
  const listedIn = (lex: typeof lexicon, form: string, candidates: WordCandidate[], context: CompleteContext = {}, morpheus?: MorpheusCache): string[] => {
    const word: PendingWord = { ref: 'x#1', candidates, notes: candidates.length ? [NOTE_NOT_IN_NT] : [NOTE_NO_CANDIDATE, NOTE_NOT_IN_NT] };
    return completeReadings([word], () => nfc(form), morpheus, { lexicon: lex, ntPos: new Map<string, Set<string>>() }, context)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };

  it('lists Ἦχα (1Ch.6:43#2) as a name, beside the verbs the rules and Morpheus read it as (.799)', () => {
    const rules = [
      cand('ἦχος', 'N-APN', 8, 'rule: ηχα- as ηχο- (8 lemmas)'), cand('ἔχω', 'V-AAI-1S', 3, 'rule: ηχα- as εχ-α (3 lemmas)'), cand('ἦχος', 'N-NPN', 2, 'rule: ηχα- as ηχο- (2 lemmas)'),
      cand('ἠχέω', 'V-PAM-2S', 1, 'rule: ηχα- as ηχε-ω (1 lemma)'), cand('ἦχος', 'N-VPN', 0, 'rule: ηχα- as ηχο- (0 lemmas)'),
    ];
    const morpheus: MorpheusCache = new Map([[morpheusKey('Ἦχα'), { analyses: [{ lemma: nfc('ἄγω'), code: 'V-2RAI-1S' }, { lemma: nfc('ἄγω'), code: 'V-RAI-1S' }], unmapped: 0 }]]);
    has(listedIn(lexicon, 'Ἦχα', rules, name, morpheus), 'Ἦχα N-GSM', 'Ἦχα N-NSM', 'Ἦχα N-NSF');
  });

  it('lists Ἀλεί (1Ch.8:3#6) as a name, beside the verb ἀλέω the rules read it as (.799)', () => {
    const rules = [cand('ἀλέω', 'V-PAI-3S', 76, 'rule: αλει- as αλε-ω (76 lemmas)'), cand('ἀλέω', 'V-PAM-2S', 21, 'rule: αλει- as αλε-ω (21 lemmas)'), cand('ἀλέω', 'V-FAI-3S', 1, 'rule: αλει- as αλε-ω (1 lemma)'), cand('ἀλέω', 'V-IAI-3S', 1, 'rule: αλει- as αλε-ω (1 lemma)')];
    has(listedIn(lexicon, 'Ἀλεὶ', rules, name), 'Ἀλεί N-NSM', 'Ἀλεί N-GSM');
  });

  it('adds no name to a verb that opens a quotation, which Swete writes with a capital (Κέχρικά, Ἀναστάσα, Ἐξένεγκε) (.799)', () => {
    const quoted = listedIn(lexicon, 'Ἐξένεγκε', [cand('ἐκφέρω', 'V-2AAM-2S', 4, 'rule: εξενεγκε- as εξενεγκ-ε (4 lemmas)')], { capital: () => true, lowerCase: () => true });
    hasNot(quoted, 'Ἐξένεγκε N-NSM', 'Ἐξένεγκε N-GSM');
    hasNot(listedIn(lexicon, 'Ἀναστάσα', [cand('ἀνίστημι', 'V-2AAP-NSF', 5, 'rule: αναστασα- as αναστα-σα (5 lemmas)')], { capital: () => true, lowerCase: () => true }), 'Ἀναστάσα N-NSM');
    // (Κέχρικά, Παραπορευόμεθα and Μεματαίωταί end as a verb does; the aorist imperative Πάρες, Κάθες has its accent before the ending; Swete writes the quotation's other verbs in lower case too)
    const ownOnly: CompleteContext = { capital: () => true };
    hasNot(listedIn(lexicon, 'Κέχρικά', [cand('χρίω', 'V-RAI-1S', 3, 'rule: κεχρικα- as χρι-κα, reduplication undone (3 lemmas)')], ownOnly), 'Κέχρικά N-NSM');
    hasNot(listedIn(lexicon, 'Παραπορευόμεθα', [cand('παραπορεύομαι', 'V-PNI-1P', 3, 'rule: παραπορευομεθα- as παραπορευ-ομαι (3 lemmas)')], ownOnly), 'Παραπορευόμεθα N-NSM');
    hasNot(listedIn(lexicon, 'Κάθες', [cand('καθίημι', 'V-2AAM-2S', 3, 'rule: καθες- as καθ-ες (3 lemmas)')], ownOnly), 'Κάθες N-NSM');
    hasNot(listedIn(lexicon, 'Ἀλεὶ', [cand('ἀλέω', 'V-PAI-3S', 76, 'rule: αλει- as αλε-ω (76 lemmas)')], { capital: () => true, lowerCase: () => true }), 'Ἀλεί N-NSM');
  });

  it('lists the adverb Ἰουδαϊστί (2Ch.32:18#5, in the language of Judah) for Ἰουδαιστί, where the rules gave nouns of a made-up lemma (.794)', () => {
    const rules = [cand('Ιοὐδαϊστί', 'N-NSM', 429, 'rule: ιουδαιστι- as ιουδαιστι- (429 lemmas)'), cand('Ιοὐδαϊστί', 'N-NSF', 389, 'rule: ιουδαιστι- as ιουδαιστι- (389 lemmas)')];
    has(listedIn(nations, 'Ἰουδαιστὶ', rules), 'Ἰουδαϊστί ADV');
  });

  it('lists an adverb in -ιστί for the other nations (Ἑλληνιστί, Ἑβραϊστί) and for no other word in -ιστι (.794)', () => {
    has(listedIn(nations, 'Ἑλληνιστί', []), 'Ἑλληνιστί ADV');
    has(listedIn(nations, 'Ἑβραϊστί', []), 'Ἑβραϊστί ADV');
    hasNot(listedIn(nations, 'ἐπιστί', []), 'Ἐπιστί ADV');
  });

  it('adds no second spelling of an adverb the listing already reads from the form (Χαλδαιστί, Dan.2:26#10)', () => {
    const chaldean = readTbesg([['Χαλδαῖος', 'N-M']].map(([l, p], i) => row(200 + i, l, p)).join('\n'));
    hasNot(listedIn(chaldean, 'Χαλδαιστὶ', [cand('Χαλδαιστί', 'ADV', 0, '', { source: 'form' as const })]), 'Χαλδαϊστί ADV');
  });

  it('lists the singer Ἀσάφ (2Ch.35:15#5, Ἀσὰφ) beside the king Ἀσά the rules read it as (.795, which main already did)', () => {
    const rules = [
      ...['N-ASM', 'N-NSM'].map((m) => cand('Ἀσά', m, 1, 'rule: ασα- as ασα- (1 lemma)')),
      ...['N-GSM', 'N-DSM', 'N-VSM'].map((m) => cand('Ἀσά', m, 0, 'an indeclinable name: every case of its gender', { source: 'name' as const })),
    ];
    has(listedIn(lexicon, 'Ἀσὰφ', rules, name), 'Ἀσάφ N-NSM', 'Ἀσάφ N-GSM', 'Ἀσάφ N-ASM');
  });

  it('lists the imperfect third plural οἰκοδομέω for οἰκοδομοῦσαν (Neh.4:18#11), which had the participle alone (.810)', () => {
    has(listedIn(nations, 'οἰκοδομοῦσαν', [cand('οἰκοδομέω', 'V-PAP-ASF', 2, 'rule: οικοδομουσαν- as οικοδομε-ουσαν (2 lemmas)')]), 'οἰκοδομέω V-PAP-ASF', 'οἰκοδομέω V-IAI-3P');
  });

  it('lists the imperfect third plural with its augment for ἐγεννῶσαν (Gen.6:4#28), ἠνομοῦσαν (Eze.22:11#7) and ἐθυμιῶσαν (2Ch.30:14#14), which had no candidate (the sweep of .810)', () => {
    has(listedIn(nations, 'ἐγεννῶσαν', []), 'γεννάω V-IAI-3P');
    has(listedIn(nations, 'ἠνομοῦσαν', []), 'ἀνομέω V-IAI-3P');
    has(listedIn(nations, 'Ἐθυμιῶσαν', []), 'θυμιάω V-IAI-3P');
    hasNot(listedIn(nations, 'ἐγεννῶσαν', []), 'ἀνομέω V-IAI-3P');
  });

  it('gives the imperfect to no participle that is not of a verb in -έω or -όω (τεκοῦσάν, ἐξαίρουσαν), nor to a form that is not in -ουσαν (.810)', () => {
    hasNot(listedIn(nations, 'ἐξαίρουσαν', [cand('ἐξαίρω', 'V-PAP-ASF', 2, '')]), 'ἐξαίρω V-IAI-3P');
    hasNot(listedIn(nations, 'οἰκοδομούσας', [cand('οἰκοδομέω', 'V-PAP-APF', 2, '')]), 'οἰκοδομέω V-IAI-3P');
  });
});

// The capital names the listing offered no reading under their own spelling (story mw-u2w5klk.844, a fold of .829, .765, .830, .820 and .840; `gapReadings`): a name whose only readings are another name's lemma (Λωτάν as Λώτ,
// Ἁνάν as Ἄννας, Βαάρ as Βάαλ), a name with no candidate at all (Νάγαι, Σάμαν, Ῥεμέλε), a name in -ία beside a verb (Σαρουία), a name an analogy or a rule reads as a common noun. Each candidate list is the real one of the
// listing before the fix (`npm run lxx:pending -- --book 1ch --batch 1`, 3, 4, 2ki 2, ezr 3, neh 1).
describe('a capital name is offered under its own spelling when the listing has none (mw-u2w5klk.844)', () => {
  const asName = (lemma: string, ms: string[]): WordCandidate[] => ms.map((m) => cand(lemma, m, 0, 'an indeclinable name: every case of its gender (TAGNT shows one spelling in several cases)', { source: 'name' as const }));
  const listedNoted = (form: string, candidates: WordCandidate[], notes: string[], context: CompleteContext): string[] => {
    const word: PendingWord = { ref: 'x#1', candidates, notes };
    return completeReadings([word], () => nfc(form), undefined, parser, context)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };
  const mid: CompleteContext = { capital: () => true };
  const opening: CompleteContext = { opening: () => true };
  const everyCase = (form: string): string[] => ['M', 'F'].flatMap((g) => 'NGDAV'.split('').map((k) => `${nfc(form)} N-${k}S${g}`));

  it('lists Λωτάν (1Ch.1:38#3) and Βαάρ (1Ch.3:6#2) as themselves, where the rules read them as Λώτ and Βάαλ and the name rule gave that lemma every case', () => {
    const lot = [cand('Λώτ', 'N-ASM', 1, 'rule: λωτ-αν as λωτ- (1 lemma)'), ...asName('Λώτ', ['N-NSM', 'N-GSM', 'N-DSM', 'N-VSM'])];
    has(listed('Λωτάν', lot, mid), ...everyCase('Λωτάν'));
    const baal = [cand('Βάαλ', 'N-ASM', 1, 'rule: βαα-ρ as βαα-λ (1 lemma)'), ...asName('Βάαλ', ['N-NSM', 'N-GSM', 'N-DSM', 'N-VSM', 'N-NSF', 'N-GSF'])];
    has(listed('Βαὰρ', baal, mid), 'Βαάρ N-NSM', 'Βαάρ N-GSM', 'Βαάρ N-GSF');
  });

  it('lists Ἁνάν and Ἰωάν (1Ch.11:43#1, 12:12#1), the first word of a verse, as themselves, where the rules read Ἄννας and Ἰωνᾶς', () => {
    has(listed('Ἁνὰν', [cand('Ἄννας', 'N-GSM', 1, 'rule: αν-αν as αν-νασ (1 lemma)')], opening), 'Ἁνάν N-GSM', 'Ἁνάν N-NSM');
    has(listed('Ἰωὰν', [cand('Ἰωνᾶς', 'N-GSM', 3, 'rule: ιω-αν as ιω-νασ (1 lemma)')], opening), 'Ἰωάν N-GSM', 'Ἰωάν N-NSM');
  });

  it('lists Ἠρά and Ἠρών (Neh.7:10#2, 7:61#8) beside the verbs and the common noun the rules read them as', () => {
    const era = [cand('Ἤρ', 'N-ASM', 20, 'rule: ηρ-α as ηρ- (20 lemmas)'), ...asName('Ἤρ', ['N-NSM', 'N-GSM']), cand('ἐράω', 'V-IAI-3S', 7, 'rule: ερα- as ερα-ω, augment undone (7 lemmas)'), cand('αἴρω', 'V-AAI-1S', 3, 'rule: αιρ-α as αιρ-ω, augment undone (3 lemmas)')];
    has(listed('Ἠρά', era, mid), 'Ἠρά N-GSM', 'Ἠρά N-NSM');
    const eron = [cand('Ἤρ', 'N-GPM', 4, 'rule: ηρ-ων as ηρ- (4 lemmas)'), ...asName('Ἤρ', ['N-NSM', 'N-GSM']), cand('ἥρως', 'N-ASM', 297, 'rule: ηρω-ν as ηρω-σ (297 lemmas)')];
    has(listed('Ἠρών', eron, mid), 'Ἠρών N-GSF', 'Ἠρών N-NSM');
  });

  it('lists a name an analogy reads as another (Ἀρειά, 2Ki.15:25#26; Ἁγαβά, Neh.7:48#4) and Ἀραβά (2Ki.14:25#13, written in lower case elsewhere) as themselves', () => {
    const analogy = (lemma: string, m: string): WordCandidate => cand(lemma, m, 2, 'analogy: a sibling form in the New Testament', { analogy: true });
    has(listed('Ἀρειά', [analogy('Ἄρειος Πάγος', 'N-APN'), analogy('Ἄρειος Πάγος', 'N-DSM')], mid), 'Ἀρειά N-GSM', 'Ἀρειά N-NSF');
    has(listed('Ἁγαβά', [analogy('Ἄγαβος', 'N-APN'), analogy('Ἄγαβος', 'N-DSF')], mid), 'Ἁγαβά N-GSM');
    has(listed('Ἀραβά', [cand('Ἄραψ', 'N-ASM', 1, 'rule: αρα-βα as αρα-ψ (1 lemma)')], { capital: () => true, lowerCase: () => true }), 'Ἀραβά N-GSF', 'Ἀραβά N-NSM');
  });

  it('lists Ῥαφείς (2Ki.18:17#9) as a name beside ῥαφίς and the verb Morpheus reads it as', () => {
    const rules = [cand('ῥαφίς', 'N-APF', 23, 'rule: ραφ-εισ as ραφ-ισ (23 lemmas)'), cand('ῥαφίς', 'N-NPF', 10, 'rule: ραφ-εισ as ραφ-ισ (10 lemmas)'), cand('ῥάπτω', 'V-2APP-NSM', 0, 'Morpheus: the second method, a build tool', { source: 'morpheus' as const })];
    has(listed('Ῥαφεὶς', rules, mid), 'Ῥαφείς N-ASM', 'Ῥαφείς N-NSM');
  });

  it('lists Σαρουία (1Ch.11:39#10) as a name, where the rules read it as the verb σαρόω alone', () => {
    has(listed('Σαρουία', [cand('σαρόω', 'V-RAP-NSF', 1, 'rule: σαρο-υια as σαρο-ω (1 lemma)')], mid), 'Σαρουία N-GSF', 'Σαρουία N-NSF', 'Σαρουία N-GSM');
  });

  it('lists Μακεδών (2Ki.23:30#9) in every case, where TAGNT has the nominative and the genitive after ἐκ fits no reading', () => {
    const notes = [NOTE_NOT_IN_NT, "a preposition's case: ἐκ (2Ki.23:30#8) takes the genitive; no reading fits: for the model"];
    has(listedNoted('Μακεδών', [cand('Μακεδών', 'N-NSM', 1, '')], notes, mid), 'Μακεδών N-GSF', 'Μακεδών N-GSM');
    hasNot(listedNoted('Μακεδών', [cand('Μακεδών', 'N-NSM', 1, '')], [NOTE_NOT_IN_NT], mid), 'Μακεδών N-GSF');
  });

  it('lists a name no rule or lexicon reads at all (Νάγαι, Ἁσουβέ, Βαιθλάδεν, Θάεν, Ὤβδη, Σέλη, Ῥεμέλε) as itself in every case of both genders', () => {
    for (const form of ['Νάγαι', 'Ἁσουβὲ', 'Βαιθλάδεν', 'Θάεν', 'Ὤβδη', 'Σέλη', 'Ῥεμέλε']) {
      const lemma = nfc(form).normalize('NFD').replaceAll('̀', '́').normalize('NFC');
      has(listed(form, [], mid), ...everyCase(lemma));
    }
  });

  it('lists a name with no candidate that opens a clause (Σάμαν, Σαμάα: 1Ch.3:5#7, 14:4#13) as itself, and Βαναία (Ezr.10:35#1) as it is listed mid-clause (Ezr.10:30#7)', () => {
    has(listed('Σάμαν', [], opening), ...everyCase('Σάμαν'));
    has(listed('Σαμάα', [], opening), ...everyCase('Σαμάα'));
    has(listed('Σέλη', [], opening), ...everyCase('Σέλη'));
    // (no verb's aorist passive -θη, nor a form that opens with an augment's vowel)
    hasNot(listed('Ἐστάλη', [], opening), 'Ἐστάλη N-NSM');
    has(listed('Βαναία', [], opening), 'Βαναία N-NSF', 'Βαναίας N-GSM', 'Βαναίας N-VSM');
    has(listed('Βαναία', [], mid), 'Βαναία N-NSF', 'Βαναίας N-GSM', 'Βαναίας N-VSM');
  });

  it('adds no name where the word is no name\'s: a spelling TAGNT gives for the name, a form written in lower case with no candidate, a verb that opens a quotation, a word with no capital', () => {
    hasNot(listed('Ἰσσαχάρ', [cand('Ἰσαχάρ', 'N-GSM', 1, ''), ...asName('Ἰσαχάρ', ['N-NSM', 'N-DSM'])], mid), 'Ἰσσαχάρ N-NSM', 'Ἰσσαχάρ N-GSM');
    hasNot(listed('Νάγαι', [], { capital: () => true, lowerCase: () => true }), 'Νάγαι N-NSM');
    hasNot(listed('Νάγαι', [], {}), 'Νάγαι N-NSM');
    hasNot(listed('Ἀναστάσα', [cand('ἀνίστημι', 'V-2AAP-NSF', 5, 'rule: αναστασα- as αναστα-σα (5 lemmas)')], opening), 'Ἀναστάσα N-NSM');
  });
});
