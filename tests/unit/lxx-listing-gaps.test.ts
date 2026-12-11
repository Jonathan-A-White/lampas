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
