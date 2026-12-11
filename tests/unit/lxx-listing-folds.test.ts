// The Septuagint listing's misses of 2 Chronicles (scripts/lxx/complete.ts `missedReadings`; story mw-u2w5klk.788, a fold of .776, .783, .784, .785 and .786): the feminine of χίλιοι (2Ch.1:6#21 χιλίαν), the plural of a
// noun in -ις (2Ch.28:26#8 πράξεις), the Levites' accusative Λευείας (2Ch.29:25#4), the contracted participle of συνίημι (2Ch.30:22#11 συνιόντων), the psalmist Ἀσάφ (2Ch.29:30#18 Ἀσὰφ) and the two words ἀριήλ
// (the name, 1Ch.11:22#17; the altar hearth, Eze.43:15#3). Never the network: a fake TBESG slice and completeReadings, as tests/unit/lxx-listing-misses.test.ts. Each candidate list is the real one of the listing before the fix.
import { describe, expect, it } from 'vitest';
import { NOTE_NO_CANDIDATE, NOTE_NOT_IN_NT, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { completeReadings, type CompleteContext } from '../../scripts/lxx/complete';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');
const cand = (lemma: string, morph: string, support: number, via: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support, share: 1, via: [via], ...extra });
const row = (n: number, lemma: string, pos: string): string => `G${9700 + n}\tG${9700 + n} =\tG${9700 + n}\t${lemma}\tx\t${pos ? `G:${pos}` : ''}\tgloss\t`;

const lexicon = readTbesg(
  [['χιλιάς', 'N-F'], ['πρᾶξις', 'N-F'], ['συνίημι', 'V'], ['σύνειμι', 'V'], ['Ἀσά', 'N:N-M-P'], ['πόλις', 'N-F'], ['παρίημι', 'V']]
    .map(([l, p], i) => row(i, l, p.startsWith('N:') ? p.slice(2) && `${p}`.replace(/^/, '') : p))
    .join('\n')
    .replace('G:N:N-M-P', 'N:N-M-P')
    .concat(`\n${['G9799', 'G9799 =', 'G9799', 'Λευΐτης', 'x', 'N:N--PG', 'gloss', ''].join('\t')}`),
);
const ntPos = new Map<string, Set<string>>([[nfc('χίλιοι'), new Set(['A'])]]);
const parser = { lexicon, ntPos };
const listed = (form: string, candidates: WordCandidate[], context: CompleteContext = {}): string[] => {
  const word: PendingWord = { ref: 'x#1', candidates, notes: candidates.length ? [NOTE_NOT_IN_NT] : [NOTE_NO_CANDIDATE, NOTE_NOT_IN_NT] };
  return completeReadings([word], () => nfc(form), undefined, parser, context)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
};
const has = (got: string[], ...wanted: string[]): void => expect(got).toEqual(expect.arrayContaining(wanted.map(nfc)));

describe('the feminine of χίλιοι is offered beside the noun χιλιάς (mw-u2w5klk.776)', () => {
  it('lists χίλιοι A-ASF for χιλίαν (2Ch.1:6#21), which had only χιλιάς N-ASF', () => {
    const got = listed('χιλίαν', [cand('χιλιάς', 'N-ASF', 150, 'rule: χιλια-ν as χιλια-σ (150 lemmas)')]);
    has(got, 'χιλιάς N-ASF', 'χίλιοι A-ASF');
  });

  it('lists the other cases of the feminine too (χιλίας, χιλίᾳ), and leaves χιλιάδας and χιλίους to their own rules', () => {
    has(listed('χιλίας', []), 'χίλιοι A-GSF', 'χίλιοι A-APF');
    has(listed('χιλίᾳ', []), 'χίλιοι A-DSF');
    expect(listed('χιλιάδας', [cand('χιλιάς', 'N-APF', 7, 'rule: x')]).some((r) => r.startsWith(nfc('χίλιοι')))).toBe(false);
    expect(listed('χιλίους', []).some((r) => r.startsWith(nfc('χίλιοι')))).toBe(false);
    // the accent tells χίλια (the neuter plural) and χιλιάς (the noun, Psa.90:7#6) from the feminine
    expect(listed('χίλια', []).some((r) => r.startsWith(nfc('χίλιοι')))).toBe(false);
    expect(listed('χιλιάς', []).some((r) => r.startsWith(nfc('χίλιοι')))).toBe(false);
  });
});

describe('a noun in -ις has its plural in -εις in each of its cases (mw-u2w5klk.783)', () => {
  it('lists πρᾶξις N-NPF and N-VPF for πράξεις (2Ch.28:26#8), which had the accusative alone', () => {
    const got = listed('πράξεις', [cand('πρᾶξις', 'N-APF', 2, 'rule: x')]);
    has(got, 'πρᾶξις N-APF', 'πρᾶξις N-NPF', 'πρᾶξις N-VPF');
    expect(got.filter((r) => r === nfc('πρᾶξις N-NPF'))).toHaveLength(1);
  });

  it('adds nothing for a noun whose plural already has them, a form of other letters or a name', () => {
    expect(listed('πόλεις', [cand('πόλις', 'N-NPF', 9, 'rule: x'), cand('πόλις', 'N-APF', 9, 'rule: x'), cand('πόλις', 'N-VPF', 9, 'rule: x')])).toHaveLength(3);
    expect(listed('πρᾶξιν', [cand('πρᾶξις', 'N-ASF', 2, 'rule: x')])).toEqual([nfc('πρᾶξις N-ASF')]);
  });
});

describe('Λευείας is the Levites in the accusative (mw-u2w5klk.784)', () => {
  it('lists Λευΐτης N-APM for Λευείας (2Ch.29:25#4)', () => {
    has(listed('Λευείας', [cand('Λευΐ', 'N-APM', 20, 'rule: x'), cand('Λευείας', 'N-NSM', 0, 'form')]), 'Λευΐτης N-APM');
  });

  it('is offered for no other form', () => {
    expect(listed('Λευεῖται', [cand('Λευΐτης', 'N-NPM', 3, 'rule: x')]).some((r) => r.endsWith('N-APM'))).toBe(false);
  });
});

describe('the contracted participle of συνίημι is its reading (mw-u2w5klk.785)', () => {
  it('lists συνίημι V-PAP-GPM beside σύνειμι for συνιόντων (2Ch.30:22#11)', () => {
    const got = listed('συνιόντων', [cand('σύνειμι', 'V-PAP-GPM', 2, 'rule: x'), cand('σύνειμι', 'V-PAP-GPN', 3, 'rule: x')]);
    has(got, 'σύνειμι V-PAP-GPM', 'συνίημι V-PAP-GPM', 'συνίημι V-PAP-GPN', 'συνίημι V-PAM-3P');
  });

  it('lists the other cases of it, and none for a verb the lexicon lacks, a nominative in -ιών or -ιον, or a form that is no participle', () => {
    has(listed('συνιοῦσα', []), 'συνίημι V-PAP-NSF');
    expect(listed('συνιών', []).some((r) => r.startsWith(nfc('συνίημι')))).toBe(false);
    expect(listed('πάριον', []).some((r) => / V-/.test(r))).toBe(false);
    expect(listed('ἐξιόντων', []).some((r) => r.startsWith(nfc('ἐξίημι')))).toBe(false);
    expect(listed('συνίων', [cand('συνίων', 'N-NSM', 1, 'rule: x')]).some((r) => / V-/.test(r) && !r.startsWith(nfc('συνίημι')))).toBe(false);
  });
});

describe('Ἀσάφ is a name of its own beside the king Ἀσά (mw-u2w5klk.785)', () => {
  // TAGNT's own readings of the form Ἀσάφ (Mat.1:7), its lemma Ἀσά: no rule, no via
  const king = (): WordCandidate[] => [{ ...cand('Ἀσά', 'N-ASM', 1, ''), via: [] }, { ...cand('Ἀσά', 'N-NSM', 1, ''), via: [] }];
  it('lists Ἀσάφ N-GSM and the other cases for Ἀσὰφ (2Ch.29:30#18)', () => {
    has(listed('Ἀσὰφ', king()), 'Ἀσάφ N-GSM', 'Ἀσάφ N-NSM', 'Ἀσάφ N-DSM', 'Ἀσάφ N-ASM', 'Ἀσάφ N-VSM');
  });

  it('is no name in lower case, and the king stays for Ἀσά and Ἀσάν', () => {
    expect(listed('ασαφ', []).some((r) => r.startsWith(nfc('Ἀσάφ')))).toBe(false);
    expect(listed('Ἀσάν', king()).some((r) => r.startsWith(nfc('Ἀσάφ')))).toBe(false);
  });
});

describe('ἀριήλ carries its breathing and its accent (mw-u2w5klk.786)', () => {
  const rules = (): WordCandidate[] => [cand('αριήλ', 'N-NSM', 858, 'rule: x'), cand('αριήλ', 'N-NSN', 330, 'rule: x'), cand('αριήλ', 'N-GSM', 158, 'rule: x')];
  it('lists the name and the common noun for a form in lower case (Eze.43:15#3, 1Ch.11:22#17), and not the lemma with no breathing', () => {
    const got = listed('ἀριὴλ', rules());
    has(got, 'ἀριήλ N-NSN', 'Ἀριήλ N-NSN', 'ἀριήλ N-GSM', 'Ἀριήλ N-GSM');
    expect(got.some((r) => r.startsWith(nfc('αριήλ')))).toBe(false);
  });

  it('lists only the name for a capital (1Ch.7:10#3), and not the lemma with no breathing', () => {
    const got = listed('Ἀριήλ', rules());
    has(got, 'Ἀριήλ N-GSM', 'Ἀριήλ N-NSM');
    expect(got.some((r) => r.startsWith(nfc('αριήλ')) || r.startsWith(nfc('ἀριήλ')))).toBe(false);
  });
});
