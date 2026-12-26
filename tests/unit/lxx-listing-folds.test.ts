// The Septuagint listing's misses of 2 Chronicles (scripts/lxx/complete.ts `missedReadings`; story mw-u2w5klk.788, a fold of .776, .783, .784, .785 and .786): the feminine of χίλιοι (2Ch.1:6#21 χιλίαν), the plural of a
// noun in -ις (2Ch.28:26#8 πράξεις), the Levites' accusative Λευείας (2Ch.29:25#4), the contracted participle of συνίημι (2Ch.30:22#11 συνιόντων), the psalmist Ἀσάφ (2Ch.29:30#18 Ἀσὰφ) and the two words ἀριήλ
// (the name, 1Ch.11:22#17; the altar hearth, Eze.43:15#3). Never the network: a fake TBESG slice and completeReadings, as tests/unit/lxx-listing-misses.test.ts. Each candidate list is the real one of the listing before the fix.
import { describe, expect, it } from 'vitest';
import { NOTE_NO_CANDIDATE, NOTE_NOT_IN_NT, deriveBook, train, type DeriveInput, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { completeReadings, nameAmongGuesses, type CompleteContext } from '../../scripts/lxx/complete';
import { readTbesg } from '../../scripts/lxx/tbesg';
import { morpheusKey, type MorpheusCache } from '../../scripts/lxx/morpheus';
import { type NameIndex } from '../../scripts/lxx/parser';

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

// Story mw-u2w5klk.807 (a fold of .679, .753, .779, .781, .669, .740, .804 and .809): the listing built no case, number or gender slots for the words that do not decline, nor the numbers a
// two-letter numeral writes. Each candidate list below is the real one of the listing before the fix (lxx:pending on the Laptop).
describe('a numeral of two letters or more is the cardinal TAGNT has (mw-u2w5klk.779)', () => {
  it('lists δώδεκα A-NUI for ιβ᾽ (Num.7:2#6, Deu.1:23#11), and the compounds of 13 to 19 as their own lemmas', () => {
    has(listed('ιβ᾽', []), 'δώδεκα A-NUI', 'δωδέκατος A-DSF');
    has(listed('ιγ᾽', []), 'τρισκαίδεκα A-NUI');
    has(listed('ιζ᾽', []), 'ἑπτακαίδεκα A-NUI');
  });

  it('lists the tens, then the units, for a number from 20 (κθ᾽ is 29, Jos.15:32#8; ξβ᾽ is 62, Dan.9:27#27)', () => {
    has(listed('κθ᾽', []), 'εἴκοσι A-NUI', 'ἐννέα A-NUI');
    has(listed('ξβ᾽', []), 'ἑξήκοντα A-NUI', 'δύο A-NUI');
  });

  it('lists the lexicon\'s spelling for forty (Amo.2:10#14: TBESG heads τεσσαράκοντα)', () => {
    has(listed('μ᾽', []), 'τεσσαράκοντα A-NUI');
    expect(listed('μ᾽', []).some((r) => r.startsWith(nfc('τεσσεράκοντα')))).toBe(false);
  });

  it('reads no number in letters that stand in the wrong order, or in a word that is no numeral', () => {
    expect(listed('ντ᾽', []).some((r) => r.endsWith('A-NUI'))).toBe(false);
    expect(listed('ἀνθ᾽', []).some((r) => r.endsWith('A-NUI'))).toBe(false);
  });
});

describe('a noun that does not decline has every case of both numbers and each gender (mw-u2w5klk.740, .669)', () => {
  // the real candidates of Exo.25:19#3 χερουβεὶμ (a guess row N-NPM) and of Exo.25:19#29 χερουβείν (N-GPM): the singular, and a few cases of the plural
  const cherubim = (): WordCandidate[] => [cand('χερουβίμ', 'N-NSM', 429, 'rule: x'), cand('χερουβίμ', 'N-NSF', 389, 'rule: x'), cand('χερουβίμ', 'N-GPM', 1, 'rule: x'), cand('χερουβίμ', 'N-NPN', 1, 'rule: x')];

  it('lists χερουβίμ in the plural of each gender for χερουβεὶμ (Exo.25:18#22 N-APM, 25:19#3 N-NPM)', () => {
    has(listed('χερουβεὶμ', cherubim()), 'χερουβίμ N-NPM', 'χερουβίμ N-APM', 'χερουβίμ N-VPM', 'χερουβίμ N-DPM', 'χερουβίμ N-GPF', 'χερουβίμ N-NPF');
  });

  it('lists the genitive plural masculine for χερουβείν (Exo.25:19#29, 25:21#15), which had the neuter alone', () => {
    const got = listed('χερουβείν', [cand('χερουβίμ', 'N-NPN', 1, 'rule: x'), cand('χερουβίμ', 'N-APN', 0, 'rule: x')]);
    has(got, 'χερουβίμ N-GPM', 'χερουβίμ N-NPM', 'χερουβίμ N-APM');
  });

  it('adds none to a noun that declines (λόγος), a form that is not its own lemma, or a lemma ending as Greek words do', () => {
    expect(listed('λόγος', [cand('λόγος', 'N-NSM', 99, 'rule: x')])).toEqual([nfc('λόγος N-NSM')]);
    expect(listed('λόγους', [cand('λόγος', 'N-APM', 99, 'rule: x')]).some((r) => r.endsWith('N-NPM'))).toBe(false);
  });

  it('lists a capital lemma for Αἰλὰμ, a nation named mid-clause (Eze.32:24#2), beside the common noun αἰλάμ whose letters it has', () => {
    const rules = (): WordCandidate[] => [cand('αιλάμ', 'N-NSM', 429, 'rule: x'), cand('αιλάμ', 'N-NSF', 389, 'rule: x'), cand('αιλάμ', 'N-ASN', 233, 'rule: x')];
    const got = listed('Αἰλὰμ', rules(), { capital: () => true, lowerCase: () => true });
    has(got, 'Αἰλάμ N-NSM', 'Αἰλάμ N-GSM', 'Αἰλάμ N-NSF');
    // opening a clause, the capital says nothing
    expect(listed('Αἰλὰμ', rules(), { capital: () => false, lowerCase: () => true }).some((r) => r.startsWith(nfc('Αἰλάμ')))).toBe(false);
  });
});

describe('a name in -εῖς is the plural of a noun in -εύς (mw-u2w5klk.781)', () => {
  it('lists Ἀμαζονεύς N-NPM, N-VPM and N-APM for Ἀμαζονεῖς (2Ch.14:15#6), which was a name offered in the singular alone', () => {
    const name = (morph: string): WordCandidate => ({ ...cand('Αμαζονεῖς', morph, 0, 'a name no lexicon has'), source: 'name' });
    const got = listed('Ἀμαζονεῖς', [name('N-NSM'), name('N-GSM'), name('N-NSF')], { capital: () => true });
    has(got, 'Ἀμαζονεύς N-NPM', 'Ἀμαζονεύς N-VPM', 'Ἀμαζονεύς N-APM');
  });

  it('is offered for no form that is not a capital mid-clause, and none for a noun in -εύς the listing already has', () => {
    expect(listed('βασιλεῖς', [cand('βασιλεύς', 'N-NPM', 5, 'rule: x')]).some((r) => r.startsWith(nfc('Βασιλεύς')))).toBe(false);
    expect(listed('Ἀμαζονεῖς', [cand('Ἀμαζονεύς', 'N-NPM', 5, 'rule: x')], { capital: () => true }).filter((r) => r.startsWith(nfc('Ἀμαζονεύς N-NPM')))).toHaveLength(1);
  });
});

describe('the perfect participle in -ότα is the masculine accusative singular too (mw-u2w5klk.804)', () => {
  it('lists εἴδω V-RAP-ASM for εἰδότα (2Ch.2:14#13), which had the neuter plural alone', () => {
    const got = listed('εἰδότα', [cand('εἴδω', 'V-RAP-NPN', 1, 'rule: x'), cand('εἴδω', 'V-RAP-APN', 0, 'rule: x')]);
    has(got, 'εἴδω V-RAP-ASM');
  });

  it('adds none to a form that is no perfect participle in -ότα', () => {
    expect(listed('ὄντα', [cand('εἰμί', 'V-PAP-NPN', 1, 'rule: x')]).some((r) => r.endsWith('V-RAP-ASM'))).toBe(false);
  });
});

describe('a name in -ας that Swete writes with a final α has its other cases (mw-u2w5klk.809)', () => {
  it('lists Νεεμίας N-GSM, N-DSM, N-ASM and N-NSM for Νεεμία (Neh.1:1#2), which had the vocative alone', () => {
    const morpheus = (): WordCandidate => ({ ...cand('Νεεμίας', 'N-VSM', 0, 'morpheus'), source: 'morpheus' });
    const got = listed('Νεεμία', [morpheus()], { capital: () => true });
    has(got, 'Νεεμίας N-VSM', 'Νεεμίας N-GSM', 'Νεεμίας N-DSM', 'Νεεμίας N-ASM', 'Νεεμίας N-NSM');
  });
});

describe('the teens that TBESG heads under another lemma (mw-u2w5klk.779)', () => {
  it('lists δεκατέσσαρες in the cases of τέσσαρες for ιδ᾽ (Num.29:13#23, a guess row A-APM), beside τεσσαρεσκαίδεκα', () => {
    has(listed('ιδ᾽', []), 'δεκατέσσαρες A-APM', 'δεκατέσσαρες A-NPM', 'τεσσαρεσκαίδεκα A-NUI');
  });

  it('lists the hundreds in the plural and the tens beside them for σν᾽ (Exo.30:23#17), and each of τοβ᾽ (Ezr.2:58#7)', () => {
    has(listed('σν᾽', []), 'διακόσιοι A-APM', 'πεντήκοντα A-NUI');
    has(listed('τοβ᾽', []), 'τριακόσιοι A-NPM', 'ἑβδομήκοντα A-NUI', 'δύο A-NUI');
  });
});

describe('Δαρίου, Haggai\'s spelling of the king, is offered as the lemma the other books ship, Δαρεῖος (mw-u2w5klk.899)', () => {
  // Hag.1:1#6, Hag.2:1#13, Hag.2:10#10: the listing before the fix held only the two names the form builds (Δαρίος, Δαρίας)
  const built = (): WordCandidate[] => [cand('Δαρίος', 'N-GSM', 1, 'form name'), cand('Δαρίας', 'N-GSM', 1, 'form name')];
  it('lists Δαρεῖος N-GSM beside Δαρίος and Δαρίας for Δαρίου', () => {
    has(listed('Δαρίου', built()), 'Δαρεῖος N-GSM', 'Δαρίος N-GSM', 'Δαρίας N-GSM');
  });

  it('lists it where the form has no candidate, and for a capital alone', () => {
    has(listed('Δαρίου', []), 'Δαρεῖος N-GSM');
    expect(listed('δαρίου', []).some((r) => r.startsWith(nfc('Δαρεῖος')))).toBe(false);
  });

  it('adds nothing to Δαρείου, which Morpheus reads, nor to another form', () => {
    expect(listed('Δαρείου', [cand('Δαρεῖος', 'N-GSM', 1, 'morpheus')]).filter((r) => r === nfc('Δαρεῖος N-GSM'))).toHaveLength(1);
    expect(listed('Δαρίῳ', built()).some((r) => r.startsWith(nfc('Δαρεῖος')))).toBe(false);
  });
});

// Story mw-u2w5klk.845 (a fold of .741, .811, .821, .837 and .841): the shared listing left a slot out for several common nouns. Each candidate list below is the real one of the listing before the fix
// (npm run lxx:pending, on the Laptop, 2026-12-15); a TBESG slice of the lemmas' own rows.
describe('the slots a common noun was owed (mw-u2w5klk.845)', () => {
  const rows = [['μανδραγόρας', 'N-M'], ['μανδύας', 'N-M'], ['λαμπάς', 'N-F'], ['λιμός', 'N-F'], ['μαλακία', 'N-F'], ['ὀφρύς', 'N-F'], ['πρᾶξις', 'N-F']];
  const slice = readTbesg(rows.map(([l, p], i) => row(i + 40, l, p)).join('\n'));
  const own = { lexicon: slice, ntPos: new Map<string, Set<string>>() };
  const owned = (form: string, candidates: WordCandidate[], context: CompleteContext = {}): string[] => {
    const word: PendingWord = { ref: 'x#1', candidates, notes: [NOTE_NOT_IN_NT] };
    return completeReadings([word], () => nfc(form), undefined, own, context)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };

  // .741 Gen.30:15#15 μανδραγόρας (N-APM), 2Sa.10:4#15 μανδύας (N-APM): the rules read the lemma in the singular alone
  const singular = (lemma: string, stem: string): WordCandidate[] => [
    cand(lemma, 'N-NSM', 429, `rule: ${stem}- as ${stem}- (429 lemmas)`),
    cand(lemma, 'N-GSM', 79, `rule: ${stem}- as ${stem}- (79 lemmas)`),
    cand(lemma, 'N-VSM', 20, `rule: ${stem}- as ${stem}- (20 lemmas)`),
  ];
  it('lists μανδραγόρας N-APM and μανδύας N-APM, the accusative plural of a masculine whose lemma is its form (Gen.30:15#15, 2Sa.10:4#15)', () => {
    has(owned('μανδραγόρας', singular('μανδραγόρας', 'μανδραγορασ')), 'μανδραγόρας N-APM', 'μανδραγόρας N-NSM');
    has(owned('μανδύας', singular('μανδύας', 'μανδυασ')), 'μανδύας N-APM');
  });

  it('adds no accusative plural to a name, to a lemma of another ending than the form (λαμπάδας), or to a noun that has one already', () => {
    expect(owned('Ἀχειμάας', [cand('Ἀχειμάας', 'N-NSM', 1, 'rule: x')], { capital: () => true }).some((r) => r.endsWith('N-APM'))).toBe(false);
    expect(owned('λαμπάδας', [cand('λαμπάς', 'N-APF', 4, 'rule: x')])).toEqual([nfc('λαμπάς N-APF')]);
    expect(owned('μανδύας', [...singular('μανδύας', 'μανδυασ'), cand('μανδύας', 'N-APM', 3, 'rule: x')]).filter((r) => r.endsWith('N-APM'))).toHaveLength(1);
  });

  // .811 a breathed form in -υς: the rules' lemma has no breathing (ὀφρύς is οφρύς), so the comparison with the form had to leave the breathing out
  it('lists N-NSM and N-NSF beside the rules\' N-NSN for a form in -υς with a breathing', () => {
    const axe = [cand('οφρύς', 'N-ASN', 233, 'rule: οφρυσ- as οφρυσ- (233 lemmas)'), cand('οφρύς', 'N-NSN', 165, 'rule: οφρυσ- as οφρυσ- (165 lemmas)')];
    has(owned('ὀφρύς', axe), 'οφρύς N-NSM', 'οφρύς N-NSF');
  });

  // .821 Est.2:7#4 παῖς beside θρεπτή (the maiden: Morpheus has the feminine there, the listing of a form it does not read has none), Deu.22:23#4 N-NSF, 22:25#8 N-ASF, Gen.24:28#4, Rut.2:6#13
  it('lists παῖς N-NSF and N-ASF beside the masculine, the girl (Est.2:7#4, Deu.22:25#8)', () => {
    has(owned('παῖς', [cand('παῖς', 'N-NSM', 8, 'rule: x')]), 'παῖς N-NSM', 'παῖς N-NSF');
    has(owned('παῖδα', [cand('παῖς', 'N-ASM', 8, 'rule: x')]), 'παῖς N-ASF');
  });

  // .837 Jer.24:10#6 λιμὸν: the rules read the feminine alone, the article τὸν before it is masculine, and the other books' λιμός rows are N-xSM
  it('lists λιμός N-ASM beside N-ASF for λιμόν (Jer.24:10#6)', () => {
    has(owned('λιμόν', [cand('λιμός', 'N-ASF', 1, 'rule: λιμ-ον as λιμ-ος (1 lemmas)')]), 'λιμός N-ASF', 'λιμός N-ASM');
  });

  // .841 2Ch.21:15#4, 21:19#25 μαλακίᾳ, Neh.3:15#8 κουρᾷ: a form with an iota subscript is a dative; the rules' guess of a form that is its own stem was cut to six readings and the dative left out
  const guess = (lemma: string, stem: string): WordCandidate[] =>
    [['N-NSM', 429], ['N-NSF', 389], ['A-NSM', 239], ['N-ASN', 233], ['N-DSF', 219], ['ADV', 190], ['N-NSN', 165], ['N-GSM', 79], ['N-ASM', 43], ['A-NSF', 40], ['N-VSF', 17], ['N-ASF', 15], ['N-GSF', 13], ['N-DSM', 11], ['N-VSN', 5]]
      .map(([morph, support]) => cand(lemma, String(morph), Number(support), `rule: ${stem}- as ${stem}- (${support} lemmas)`));
  it('lists μαλακία N-DSF for μαλακίᾳ (2Ch.21:15#4, 21:19#25), beside the Morpheus plural it had', () => {
    const morpheus = [cand('μαλακία', 'N-NPF', 0, 'morpheus', { source: 'morpheus', beside: true }), cand('μαλακία', 'N-VPF', 0, 'morpheus', { source: 'morpheus', beside: true })];
    has(owned('μαλακίᾳ', [...guess('μαλακία', 'μαλακια'), ...morpheus]), 'μαλακία N-DSF');
    has(owned('μαλακίᾳ', guess('μαλακία', 'μαλακια')), 'μαλακία N-DSF');
  });

  it('keeps the nominative for the same letters without the subscript (μαλακία)', () => {
    // N-ASN, which the rules also gave it, is gone since mw-u2w5klk.947: TBESG heads μαλακία N-F alone
    const got = owned('μαλακία', guess('μαλακία', 'μαλακια'));
    has(got, 'μαλακία N-NSF');
    expect(got).not.toContain(nfc('μαλακία N-ASN'));
  });
});

// Story mw-u2w5klk.846, a fold of .486, .771, .822 and .834 (scripts/lxx/complete.ts `foldedReadings`): a gender, a degree, an adverb or a nominative the listing left out, so the right reading could not be chosen.
describe('the genders, the positive, the adverb and the nominative a form was owed (mw-u2w5klk.846)', () => {
  const owedParser = { lexicon: readTbesg([row(1, 'τίς', 'I'), row(2, 'τις', 'X'), row(3, 'πρεσβύτερος', 'A'), row(4, 'ἡμέρα', 'N-F'), row(5, 'ἀπαράλλακτος', ''), row(6, 'οἰκοδομέω', 'V'), row(7, 'θεῖος', 'A'), row(8, 'ἀδύνατος', 'A'), row(9, 'ἀσεβής', 'A')].join('\n')), ntPos: new Map<string, Set<string>>() };
  const owed = (form: string, candidates: WordCandidate[]): string[] => {
    const word: PendingWord = { ref: 'x#1', candidates, notes: [NOTE_NOT_IN_NT] };
    return completeReadings([word], () => nfc(form), undefined, owedParser)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };
  const lacks = (got: string[], ...unwanted: string[]): void => {
    for (const u of unwanted) expect(got).not.toContain(nfc(u));
  };

  it('lists θεῖος A-NSN, ἀδύνατος A-ASM and ἀσεβής A-APM with no Morpheus (Job.33:4#2, 36:15#6, 36:18#4; fixed before this story)', () => {
    has(owed('θεῖον', [cand('θεῖος', 'A-ASN', 1, 'TAGNT')]), 'θεῖος A-NSN');
    has(owed('ἀδύνατον', [cand('ἀδύνατος', 'A-NSN', 6, 'TAGNT'), cand('ἀδύνατος', 'A-ASN', 1, 'TAGNT')]), 'ἀδύνατος A-ASM');
    has(owed('ἀσεβεῖς', [cand('ἀσεβής', 'A-NPM', 2, 'TAGNT')]), 'ἀσεβής A-APM');
  });

  it('lists the feminine of τίς and τις in each case whose form is the masculine\'s (Job.38:29#4 τίνος is I-GSF)', () => {
    has(owed('τίνος', [cand('τίς', 'I-GSM', 11, 'TAGNT'), cand('τίς', 'I-GSN', 2, 'TAGNT')]), 'τίς I-GSM', 'τίς I-GSF', 'τίς I-GSN');
    has(owed('τίνι', [cand('τίς', 'I-DSN', 3, 'TAGNT')]), 'τίς I-DSM', 'τίς I-DSF');
    has(owed('τινῶν', [cand('τις', 'X-GPM', 3, 'TAGNT')]), 'τις X-GPF', 'τις X-GPN');
    has(owed('τινάς', [cand('τις', 'X-APM', 3, 'TAGNT')]), 'τις X-APF');
    has(owed('τινές', [cand('τις', 'X-NPM', 3, 'TAGNT')]), 'τις X-NPF');
    lacks(owed('τινές', [cand('τις', 'X-NPM', 3, 'TAGNT')]), 'τις X-NPN');
  });

  it('lists πρεσβύτερος A-NSF, the positive, beside A-NSF-C (Eze.16:46#5 πρεσβυτέρα)', () => {
    const noun = [cand('πρεσβύτερος', 'N-APN', 16, 'rule: x'), cand('πρεσβύτερος', 'N-NPN', 4, 'rule: x'), cand('πρεσβύτερος', 'N-DSF', 2, 'rule: x')];
    has(owed('πρεσβυτέρα', noun), 'πρεσβύτερος A-NSF-C', 'πρεσβύτερος A-NSF');
    has(owed('πρεσβυτέρα', [cand('πρεσβύτερος', 'A-NSF-C', 1, 'TAGNT')]), 'πρεσβύτερος A-NSF');
    lacks(owed('πρεσβυτέρα', noun), 'πρεσβύτερος A-NSM');
  });

  it('lists ἥμερος A-ASF, an adjective of two endings TBESG lacks, beside ἡμέρα (Est.3:13#86 ἥμερον)', () => {
    const morpheus = ['A-ASM', 'A-ASN', 'A-NSN', 'A-VSN'].map((m) => cand('ἥμερος', m, 0, 'morpheus', { source: 'morpheus', beside: true }));
    const day = [cand('ἡμέρα', 'N-ASF', 2, 'analogy: x', { analogy: true }), cand('ἡμέρα', 'A-ASM', 1, 'analogy: x', { analogy: true })];
    has(owed('ἥμερον', [...morpheus, ...day]), 'ἥμερος A-ASM', 'ἥμερος A-ASF', 'ἥμερος A-ASN', 'ἡμέρα N-ASF');
    // and with no cache
    has(owed('ἥμερον', day), 'ἥμερος A-ASM', 'ἥμερος A-ASF', 'ἥμερος A-NSN');
    has(owed('ἡμέροις', []), 'ἥμερος A-DPM', 'ἥμερος A-DPF', 'ἥμερος A-DPN');
  });

  it('does not read the day as ἥμερος', () => {
    for (const form of ['ἡμέρα', 'ἡμέρᾳ', 'ἡμέραν', 'ἡμέρας', 'ἡμέραι', 'ἡμέραις', 'ἡμερῶν']) expect(owed(form, [cand('ἡμέρα', 'N-NSF', 9, 'TAGNT')]).some((r) => r.startsWith(nfc('ἥμερος')))).toBe(false);
  });

  it('lists πάρινος A-DPM, which no lexicon has, and not the name the rules made of the form (Est.1:6#18 παρίνοις)', () => {
    const rules = ['N-ASN', 'N-NSN', 'N-APN'].map((m) => cand('Παρίνοις', m, 9, 'rule: παρινοισ- as παρινοισ- (9 lemmas)'));
    const got = owed('παρίνοις', rules);
    has(got, 'πάρινος A-DPM', 'πάρινος A-DPN');
    expect(got.some((r) => r.startsWith(nfc('Παρίνοις')))).toBe(false);
  });

  it('lists the adverb in -ως of an adjective only the candidates know, TBESG\'s row having no part of speech (Est.3:13#119 ἀπαραλλάκτως)', () => {
    has(owed('ἀπαραλλάκτως', [cand('ἀπαράλλακτος', 'A-APN', 1, 'rule: απαραλλακτ-ωσ as απαραλλακτ-οσ (1 lemma)')]), 'ἀπαραλλάκτως ADV');
    // none where no adjective is read, and none for a participle's -ώς
    lacks(owed('ἀπαραλλάκτως', [cand('ἀπαραλλάκτης', 'N-GSM', 1, 'rule: x')]), 'ἀπαραλλάκτως ADV');
    lacks(owed('ἀπαραλλακτώς', [cand('ἀπαράλλακτος', 'A-APN', 1, 'rule: x')]), 'ἀπαραλλακτώς ADV');
  });

  it('lists the nominative of a participle TAGNT shows only as an address (Jer.22:13#2 οἰκοδομῶν, a nominative absolute)', () => {
    has(owed('οἰκοδομῶν', [cand('οἰκοδομέω', 'V-PAP-VSM', 2, 'TAGNT')]), 'οἰκοδομέω V-PAP-VSM', 'οἰκοδομέω V-PAP-NSM');
    has(owed('οἰκοδομοῦσα', [cand('οἰκοδομέω', 'V-PAP-VSF', 2, 'TAGNT')]), 'οἰκοδομέω V-PAP-NSF');
    // a vocative in -ε is not the nominative's form, and a finite verb has no nominative
    lacks(owed('οἰκοδομούμενε', [cand('οἰκοδομέω', 'V-PPP-VSM', 2, 'TAGNT')]), 'οἰκοδομέω V-PPP-NSM');
  });
});

// Story mw-u2w5klk.847, a fold of .639, .642 and .685 (scripts/lxx/complete.ts `unfoundedReadings`): readings nothing gives the lemma.
describe('a reading the lemma has no ground for is not listed (mw-u2w5klk.847)', () => {
  const groundParser = {
    lexicon: readTbesg([row(1, 'χοῦς', 'N-M'), row(2, 'ἡγητέον', 'A'), row(3, 'τυραννέω', 'V'), row(4, 'τυραννίς', 'N-F'), row(5, 'ἄνω', 'ADV'), row(6, 'στρέμμα', '')].join('\n')),
    ntPos: new Map<string, Set<string>>(),
  };
  const got = (form: string, candidates: WordCandidate[]): string[] => {
    const word: PendingWord = { ref: 'x#1', candidates, notes: [NOTE_NOT_IN_NT] };
    return completeReadings([word], () => nfc(form), undefined, groundParser)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };
  const own = (lemma: string, stem: string, morph: string, support: number): WordCandidate => cand(lemma, morph, support, `rule: ${stem}- as ${stem}- (${support} lemmas)`);

  it('lists only the noun readings of χοῦς (Ecc.12:7#4), which TBESG heads as a noun alone', () => {
    const rules = [own('χοῦς', 'χουσ', 'N-NSM', 429), own('χοῦς', 'χουσ', 'N-NSF', 389), own('χοῦς', 'χουσ', 'A-NSM', 239), own('χοῦς', 'χουσ', 'ADV', 190), own('χοῦς', 'χουσ', 'A-NSF', 40)];
    const listedNow = got('χοῦς', [...rules, cand('χοῦς', 'N-APM', 0, 'morpheus', { source: 'morpheus', beside: true })]);
    has(listedNow, 'χοῦς N-NSM', 'χοῦς N-APM');
    expect(listedNow.filter((r) => !r.startsWith(nfc('χοῦς N-')))).toEqual([]);
  });

  it('lists no masculine or feminine nominative, no vocative of either and no adverb for ἡγητέον (Pro.26:23#7), an adjective TBESG heads by its neuter', () => {
    const rules = [own('ἡγητέον', 'ηγητεον', 'A-NSM', 239), own('ἡγητέον', 'ηγητεον', 'ADV', 190), own('ἡγητέον', 'ηγητεον', 'A-NSF', 40), own('ἡγητέον', 'ηγητεον', 'A-VSM', 6), own('ἡγητέον', 'ηγητεον', 'N-NSN', 5), own('ἡγητέον', 'ηγητεον', 'A-NSN', 4), own('ἡγητέον', 'ηγητεον', 'A-ASN', 3)];
    const listedNow = got('ἡγητέον', rules);
    has(listedNow, 'ἡγητέον A-NSN', 'ἡγητέον A-ASN');
    for (const junk of ['A-NSM', 'ADV', 'A-NSF', 'A-VSM', 'A-VSF', 'N-NSN']) expect(listedNow, junk).not.toContain(nfc(`ἡγητέον ${junk}`));
  });

  it('keeps the adverb of a lemma TBESG heads as one, and every part of speech of a lemma it gives none', () => {
    has(got('ἄνω', [own('ἄνω', 'ανω', 'ADV', 190)]), 'ἄνω ADV');
    has(got('στρέμμα', [own('στρέμμα', 'στρεμμα', 'N-NSN', 9), own('στρέμμα', 'στρεμμα', 'A-NSF', 4)]), 'στρέμμα N-NSN', 'στρέμμα A-NSF');
  });

  it('keeps the readings of a word that would have none left', () => {
    has(got('χοῦς', [own('χοῦς', 'χουσ', 'A-NSM', 239)]), 'χοῦς A-NSM');
  });

  it('lists only lemmas TBESG or Morpheus has for τυραννεῖ (Pro.28:15#7; passed before this story: TBESG has τυραννέω)', () => {
    const listedNow = got('τυραννεῖ', [cand('τυραννέω', 'V-PAI-3S', 76, 'rule: τυραννε-ι as τυραννε-ω (76 lemmas)'), cand('τυραννίς', 'N-DSF', 61, 'rule: τυρανν-ει as τυρανν-ισ (61 lemmas)'), cand('τυραννεύω', 'V-PAI-3S', 0, 'morpheus', { source: 'morpheus', beside: true })]);
    expect([...new Set(listedNow.map((r) => r.split(' ')[0]))].sort()).toEqual(['τυραννέω', 'τυραννίς', 'τυραννεύω'].map(nfc).sort());
  });
});

// mw-u2w5klk.848, a fold of .827, .777 and .836: the count of the lemmas behind a rule's reading ranked a wrong lemma or gender above the right one, the reading Morpheus (a lexicon's analysis of the form itself) gives
describe('a reading Morpheus gives leads the rules\' that it does not, for a form the New Testament lacks (mw-u2w5klk.848)', () => {
  const tbesg = readTbesg(
    [['ῥίν', 'N-F'], ['λαβή', 'N-F'], ['λαμβάνω', 'V'], ['κέδρος', 'N:N--L'], ['πόλις', 'N-F']].map(([l, p], i) => row(i + 50, l, p.startsWith('N:') ? p : p)).join('\n').replace('G:N:N--L', 'N:N--L'),
  );
  const own = (lemma: string, stem: string, morph: string, support: number): WordCandidate => cand(lemma, morph, support, `rule: ${stem}- as ${stem}- (${support} lemmas)`);
  const beside = (lemma: string, morph: string): WordCandidate => cand(lemma, morph, 0, 'Morpheus: the second method, a build tool', { source: 'morpheus', beside: true });
  const known = (form: string, ...analyses: Array<[string, string]>): MorpheusCache => new Map([[morpheusKey(nfc(form)), { analyses: analyses.map(([lemma, code]) => ({ lemma: nfc(lemma), code })), unmapped: 0 }]]) as MorpheusCache;
  const order = (form: string, candidates: WordCandidate[], cache: MorpheusCache, notes: string[] = [NOTE_NOT_IN_NT]): string[] => {
    const word: PendingWord = { ref: 'x#1', candidates, notes };
    return completeReadings([word], () => nfc(form), cache, { lexicon: tbesg, ntPos: new Map() })[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };

  it('lists the dictionary ῥίς N-GSF before TBESG\'s stem ῥίν for ῥινός (Sol.7:8#21)', () => {
    const got = order('ῥινός', [own('ῥίν', 'ριν', 'N-GSF', 3), beside('ῥίς', 'N-GSF'), beside('ῥινός', 'N-NSF')], known('ῥινός', ['ῥίς', 'N-GSF'], ['ῥινός', 'N-NSF']));
    expect(got[0]).toBe(nfc('ῥίς N-GSF'));
    has(got, 'ῥίν N-GSF');
  });

  it('lists the feminine κέδρος N-APF, the one Morpheus has, before the masculine and the neuter the counts rank first (2Ch.2:3#19)', () => {
    const rules = [own('κέδρος', 'κεδρ', 'N-APM', 102), own('κέδρος', 'κεδρ', 'N-GSN', 25), own('κέδρος', 'κεδρ', 'N-APF', 5)];
    const got = order('κέδρους', rules, known('κέδρους', ['κέδρος', 'N-APF']), ['several candidates: for the model', NOTE_NOT_IN_NT]);
    expect(got[0]).toBe(nfc('κέδρος N-APF'));
    has(got, 'κέδρος N-APM', 'κέδρος N-GSN');
  });

  it('lists the verb λαμβάνω V-2AAS-2S before the noun λαβή for λάβῃς (Jer.16:1#4)', () => {
    const rules = [own('λαβή', 'λαβ', 'N-GSF', 309), own('λαβή', 'λαβ', 'N-APF', 61), own('λαβή', 'λαβ', 'N-DPF', 2)];
    const got = order('λάβῃς', [...rules, beside('λαμβάνω', 'V-2AAS-2S')], known('λάβῃς', ['λαμβάνω', 'V-2AAS-2S']));
    expect(got[0]).toBe(nfc('λαμβάνω V-2AAS-2S'));
    has(got, 'λαβή N-GSF');
  });

  it('keeps the order of the rules\' when Morpheus agrees with the first, does not know the form, or the New Testament shows it', () => {
    const rules = (): WordCandidate[] => [own('πόλις', 'πολ', 'N-NSF', 9), own('πόλις', 'πολ', 'N-ASF', 4)];
    expect(order('πόλις', rules(), known('πόλις', ['πόλις', 'N-NSF'], ['πόλις', 'N-ASF']))).toEqual([nfc('πόλις N-NSF'), nfc('πόλις N-ASF')]);
    expect(order('πόλις', rules(), new Map())[0]).toBe(nfc('πόλις N-NSF'));
    expect(order('πόλις', rules(), known('πόλις', ['πόλις', 'N-ASF']), ['several candidates: for the model'])[0]).toBe(nfc('πόλις N-NSF'));
  });
});

// Story mw-u2w5klk.947, slice 1 of the fold of .780, .849, .911, .923 and .930 (scripts/lxx/complete.ts): a gender, a slot or a junk reading the listing of a common noun or an adjective had. Each candidate list is the real one of the listing
// before the fix (npm run lxx:pending, on the Laptop, 2026-12-20). .780 (2Ch.13:22#8 πράξεις N-NPF) and .849 (Jer.41:17#32 λιμόν N-ASM) already passed on main: the cases below keep them so.
describe('the genders and slots a noun was owed (mw-u2w5klk.947)', () => {
  const rows = [['λιμός', 'N-F'], ['πρᾶξις', 'N-F'], ['φάρμακος', 'N-M'], ['πρεσβύτερος', 'A'], ['χοῦς', 'N-M'], ['σχοῖνος', 'N-M'], ['ἐσθής', 'N-F'], ['πάροδος', 'N-F']];
  const slice = { lexicon: readTbesg(rows.map(([l, p], i) => row(i + 60, l, p)).join('\n')), ntPos: new Map<string, Set<string>>() };
  const listedBy = (form: string, candidates: WordCandidate[]): string[] => {
    const word: PendingWord = { ref: 'x#1', candidates, notes: [NOTE_NOT_IN_NT] };
    return completeReadings([word], () => nfc(form), undefined, slice)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };
  const own = (lemma: string, stem: string, morph: string, support: number): WordCandidate => cand(lemma, morph, support, `rule: ${stem}- as ${stem}- (${support} lemmas)`);

  // .780 and .849 passed on main when this story began (the rule of .783 and the table of .845): the lists below are the real ones
  it('still lists πρᾶξις N-NPF for πράξεις (2Ch.13:22#8) and λιμός N-ASM for λιμόν (Jer.41:17#32)', () => {
    has(listedBy('πράξεις', [cand('πρᾶξις', 'N-APF', 2, 'rule: x')]), 'πρᾶξις N-APF', 'πρᾶξις N-NPF', 'πρᾶξις N-VPF');
    has(listedBy('λιμόν', [cand('λιμός', 'N-ASF', 1, 'rule: λιμ-ον as λιμ-ος (1 lemmas)')]), 'λιμός N-ASF', 'λιμός N-ASM');
  });

  // .911 Mal.3:5#13 τὰς φαρμακοὺς: the article is feminine, the rules read the masculine and a neuter genitive, Morpheus the feminine under φαρμακός
  it('lists φάρμακος N-APF beside the masculine for φαρμακούς (Mal.3:5#13)', () => {
    const rules = [own('φάρμακος', 'φαρμακ', 'N-APM', 102), own('φάρμακος', 'φαρμακ', 'N-GSN', 25), cand('φαρμακός', 'N-APF', 0, 'morpheus', { source: 'morpheus', beside: true })];
    has(listedBy('φαρμακοὺς', rules), 'φάρμακος N-APM', 'φάρμακος N-APF');
  });

  it('lists the feminine of φάρμακος in each case a masculine reading has (the sorceress)', () => {
    has(listedBy('φάρμακον', [own('φάρμακος', 'φαρμακ', 'N-ASM', 4)]), 'φάρμακος N-ASF');
    has(listedBy('φαρμάκῳ', [own('φάρμακος', 'φαρμακ', 'N-DSM', 4)]), 'φάρμακος N-DSF');
  });

  // .923 Gen.19:31#4, 19:33#14, 19:34#8, 19:37#4 ἡ πρεσβυτέρα: the elder daughter, a noun after the article; the listing had N-DSF and the adjective's A-NSF
  it('lists πρεσβύτερος N-NSF beside A-NSF for πρεσβυτέρα (Gen.19:31#4)', () => {
    const noun = [cand('πρεσβύτερος', 'N-APN', 16, 'rule: x'), cand('πρεσβύτερος', 'N-NPN', 4, 'rule: x'), cand('πρεσβύτερος', 'N-DSF', 2, 'rule: x')];
    has(listedBy('πρεσβυτέρα', noun), 'πρεσβύτερος N-NSF', 'πρεσβύτερος A-NSF', 'πρεσβύτερος N-DSF');
    has(listedBy('πρεσβυτέρα', [cand('πρεσβύτερος', 'A-NSF-C', 1, 'TAGNT')]), 'πρεσβύτερος N-NSF');
  });

  it('adds no noun reading to a comparative that is not in COMPARATIVE_NOUNS, nor a masculine to πρεσβυτέρα', () => {
    expect(listedBy('κρείσσονα', [cand('κρείσσων', 'A-ASM-C', 1, 'TAGNT')]).some((r) => r.startsWith(nfc('κρείσσων N-')))).toBe(false);
    expect(listedBy('πρεσβυτέρα', [cand('πρεσβύτερος', 'N-DSF', 2, 'rule: x')])).not.toContain(nfc('πρεσβύτερος N-NSM'));
  });

  // .930 Ecc.12:7#4 χοῦς: TBESG heads it N-M; the rules gave the form that is its own stem N-NSF (389) and the neuters too
  it('lists no feminine and no neuter of χοῦς, which TBESG heads N-M (Ecc.12:7#4)', () => {
    const rules = [own('χοῦς', 'χουσ', 'N-NSM', 429), own('χοῦς', 'χουσ', 'N-NSF', 389), own('χοῦς', 'χουσ', 'A-NSM', 239), own('χοῦς', 'χουσ', 'N-ASN', 233), own('χοῦς', 'χουσ', 'N-NSN', 165)];
    const got = listedBy('χοῦς', [...rules, cand('χοῦς', 'N-APM', 0, 'morpheus', { source: 'morpheus', beside: true })]);
    has(got, 'χοῦς N-NSM', 'χοῦς N-APM');
    expect(got.filter((r) => /^χοῦς N-..[FN]$/.test(r.normalize('NFC')))).toEqual([]);
  });

  it('keeps the masculine of πάροδος, TBESG\'s feminine, the traveller (2Sa.12:4#3), and hides its neuters', () => {
    const rules = [own('πάροδος', 'παροδοσ', 'N-NSF', 389), own('πάροδος', 'παροδοσ', 'N-ASN', 233), own('πάροδος', 'παροδοσ', 'N-NSN', 165)];
    const got = listedBy('πάροδος', rules);
    has(got, 'πάροδος N-NSF', 'πάροδος N-NSM');
    expect(got.filter((r) => /N-[NA]SN$/.test(r))).toEqual([]);
  });

  it('keeps the gender the Septuagint gives beside TBESG\'s (σχοῖνος is feminine too), a lemma TBESG gives no gender, and the readings of a word that would have none left', () => {
    has(listedBy('σχοῖνος', [own('σχοῖνος', 'σχοινοσ', 'N-NSM', 9), own('σχοῖνος', 'σχοινοσ', 'N-NSF', 4)]), 'σχοῖνος N-NSM', 'σχοῖνος N-NSF');
    has(listedBy('ἐσθής', [own('ἐσθής', 'εσθησ', 'N-NSF', 9), own('ἐσθής', 'εσθησ', 'N-NSM', 4)]), 'ἐσθής N-NSF');
    has(listedBy('χοῦς', [own('χοῦς', 'χουσ', 'N-NSF', 389)]), 'χοῦς N-NSF');
  });
});

// Story mw-u2w5klk.954, slice 3 of the fold: the shapes of the fold's closing sweep over the guess rows of gen, 2ch, jer, mal and ecc (and the books beside them) whose article is feminine and whose noun the lexicon gives masculine only: τὰς βόας
// (Gen.18:7#4, 1Ki.19:20#5, 1Sa.6:7#18, 1Sa.6:14#26: the listing had βοῦς N-APM alone), τὰς ἐρίφους (Sol.1:8#18) and αἱ γείτονες (Rut.4:17#5). Each candidate list is the real one of the listing before the fix (2026-12-21).
// .930 (Ecc.12:7#4 χοῦς) already passed on main (slice 1); the case above keeps it.
describe('the feminine of βοῦς, ἔριφος and γείτων is offered beside the masculine (mw-u2w5klk.954)', () => {
  const slice = { lexicon: readTbesg([['βοῦς', 'N-M'], ['ἔριφος', 'N-M'], ['γείτων', 'N-M'], ['λέων', 'N-M']].map(([l, p], i) => row(i + 80, l, p)).join('\n')), ntPos: new Map<string, Set<string>>() };
  const listedBy = (form: string, candidates: WordCandidate[]): string[] => {
    const word: PendingWord = { ref: 'x#1', candidates, notes: [NOTE_NOT_IN_NT] };
    return completeReadings([word], () => nfc(form), undefined, slice)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };

  it('lists βοῦς N-APF beside N-APM for βόας (Gen.18:7#4, after τὰς)', () => {
    has(listedBy('βόας', [cand('βοῦς', 'N-APM', 12, 'TAGNT')]), 'βοῦς N-APM', 'βοῦς N-APF');
  });

  it('lists ἔριφος N-APF beside N-APM for ἐρίφους (Sol.1:8#18) and γείτων N-NPF beside N-NPM for γείτονες (Rut.4:17#5)', () => {
    has(listedBy('ἐρίφους', [cand('ἔριφος', 'N-APM', 3, 'rule: x')]), 'ἔριφος N-APM', 'ἔριφος N-APF');
    has(listedBy('γείτονες', [cand('γείτων', 'N-NPM', 3, 'rule: x')]), 'γείτων N-NPM', 'γείτων N-NPF');
  });

  it('adds no feminine to a masculine noun that is not in SEPTUAGINT_FEMININE', () => {
    expect(listedBy('λέοντας', [cand('λέων', 'N-APM', 3, 'rule: x')])).not.toContain(nfc('λέων N-APF'));
  });
});

// Story mw-u2w5klk.948, slice 1 of the fold of .762 and .796: the two rows that stood without a name candidate, each held as the listing now gives it (the landings of 2026-12-17 and 12-18, lower-case names read from their capital
// spelling, and the rules .727 and .759 settled both before this story ran: `lxx:pending -- --recheck --book 2ki` lists Ἡλίας N-NSM for 2Ki.1:12#3, and `-- --book 1ch --batch 2` lists Ἰωκάβα N-NSM for 1Ch.4:36#4).
describe('Ἠλειοὺ N-NSM (2Ki.1:12#3) and Ἰωκάβα N-NSM (1Ch.4:36#4) are listed (mw-u2w5klk.948)', () => {
  const midClause: CompleteContext = { capital: () => true };

  it('lists Ἡλίας N-NSM for ἀπεκρίθη Ἠλειοὺ, where the rules read only the genitive and the sun', () => {
    const got = listed('Ἠλειοὺ', [cand('Ἡλίας', 'N-GSM', 2, 'spelling: i written ei'), cand('ἥλιος', 'N-GSM', 12, 'spelling: i written ei')], midClause);
    has(got, 'Ἡλίας N-NSM', 'Ἡλίας N-GSM');
  });

  it('lists Ἰωκάβα N-NSM beside the feminine, where no rule, lexicon or Morpheus reads the word', () => {
    const got = listed('Ἰωκάβα', [], midClause);
    has(got, 'Ἰωκάβα N-NSM', 'Ἰωκάβα N-NSF');
  });

  it('gives a name the listing already reads in the masculine no second reading of it', () => {
    const got = listed('Ἰωκάβα', [], midClause);
    expect(got.filter((r) => r === nfc('Ἰωκάβα N-NSM'))).toHaveLength(1);
  });
});

// Story mw-u2w5klk.958, slice 2 of the fold of .797 and .756: the three words that stood without a name candidate are listed as the landings of 2026-12-17 and 12-18 and the rules .727, .759 and .844 left them (held here
// as the listing gives them: `lxx:pending -- --recheck --book 1ch` lists Ἅδα and Ὠραί with the name's readings of both genders in every case, `-- --book 2ki --batch 6` Ἁνές); and the capitals the sweep of the 60 books found with only common-word
// readings: a name beside the common noun of its letters (Χούς beside χοῦς, Gen.10:7#3) and the feminine of a nation in -ισσα (Αἰθιόπισσαν, Num.12:1#18; Ἀράβισσαν, Job.42:17#45).
describe('Ἅδα, Ὠραί and Ἁνές are listed as names (mw-u2w5klk.958)', () => {
  const midClause: CompleteContext = { capital: () => true };

  it('lists Ἅδα in every case beside ᾍδης (1Ch.8:9#5), as the form name', () => {
    const got = listed('Ἅδα', [cand('ᾍδης', 'N-VSM', 4, 'rule: αδ-α as αδ-ησ')], midClause);
    has(got, 'Ἅδα N-NSM', 'Ἅδα N-GSF', 'Ἅδα N-VSF');
  });

  it('lists Ὠραί in every case beside ὁράω and ὥρα (1Ch.11:28#1)', () => {
    const got = listed('Ὠραὶ', [cand('ὁράω', 'V-IAI-3S', 1, 'rule: ορα-ι as ορα-ω'), cand('ὥρα', 'N-NPF', 3, 'rule: ωρα-ι as ωρα-σ')], midClause);
    has(got, 'Ὠραί N-NSM', 'Ὠραί N-GSM', 'Ὠραί N-NSF');
  });

  it('lists Ἁνές in every case, where nothing else reads it (2Ki.19:13#13)', () => {
    const got = listed('Ἁνὲς', [], midClause);
    has(got, 'Ἁνές N-NSM', 'Ἁνές N-NSF', 'Ἁνές N-ASF');
  });
});

describe('a name beside the common noun of its letters, where every reading is a rule\'s guess, is listed (mw-u2w5klk.958)', () => {
  const midClause: CompleteContext = { capital: () => true, lowerCase: () => false };
  const bare = (lemma: string): string => lemma.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ς$/, 'σ');
  const guessed = (lemma: string, morph: string): WordCandidate => cand(lemma, morph, 429, `rule: ${bare(lemma)}- as ${bare(lemma)}- (429 lemmas)`);

  // (the real list of the listing before the fix holds the rules' junk of a stem that is the whole lemma, which a later judge hides: the name rule reads what that judge leaves)
  const junk = (lemma: string): WordCandidate[] => ['PREP', 'CONJ', 'PRT', 'INJ', 'V-PAI-1S', 'V-PNI-1S'].map((m) => guessed(lemma, m));

  it('lists Χούς N-NSM and N-GSM beside the measure χοῦς (Gen.10:7#3, 1Ch.1:9#3)', () => {
    const got = listed('Χούς', [guessed('χοῦς', 'N-NSM'), ...junk('χοῦς')], midClause);
    has(got, 'χοῦς N-NSM', 'Χούς N-NSM', 'Χούς N-GSM');
  });

  it('lists no name for a form Swete writes in lower case too (Φόρος, Neh.7:8#2: the tribute φόρος)', () => {
    expect(listed('Φόρος', [guessed('φόρος', 'N-NSM')], { capital: () => true, lowerCase: () => true }).some((r) => r.startsWith(nfc('Φόρος')))).toBe(false);
  });

  it('lists no name where a verb is among the readings (Συναχθήτω), or where a reading is Morpheus\'s', () => {
    expect(listed('Συναχθήτω', [guessed('συνάγω', 'V-APM-3S'), ...junk('συναχθήτω')], midClause).some((r) => r.startsWith(nfc('Συναχθήτω')))).toBe(false);
    expect(nameAmongGuesses([cand('χοῦς', 'N-NSM', 0, 'Morpheus: x', { source: 'morpheus' })], 'Χούς', true, false, [NOTE_NOT_IN_NT])).toEqual([]);
    expect(nameAmongGuesses([guessed('χοῦς', 'N-NSM'), guessed('χοῦς', 'V-PAI-3S')], 'Χούς', true, false, [NOTE_NOT_IN_NT])).toEqual([]);
  });

  it('lists no name beside the rules\' guess at another noun (Πανβασιλεῖ, Sir.50:15#18: πανβασιλεύς)', () => {
    expect(nameAmongGuesses([guessed('πανβασιλεύς', 'N-DSM')], 'Πανβασιλεῖ', true, false, [NOTE_NOT_IN_NT])).toEqual([]);
  });

  it('lists no name for a capital that opens a clause', () => {
    expect(nameAmongGuesses([guessed('χοῦς', 'N-NSM')], 'Χούς', false, false, [NOTE_NOT_IN_NT])).toEqual([]);
  });
});

describe('the feminine of a nation in -ισσα is listed under its lemma (mw-u2w5klk.958)', () => {
  const midClause: CompleteContext = { capital: () => true, lowerCase: () => false };

  it('lists Αἰθιόπισσα N-ASF for Αἰθιόπισσαν (Num.12:1#18) and Ἀράβισσα N-ASF for Ἀράβισσαν (Job.42:17#45), which had no candidate', () => {
    has(listed('Αἰθιόπισσαν', [], midClause), 'Αἰθιόπισσα N-ASF');
    has(listed('Ἀράβισσαν', [], midClause), 'Ἀράβισσα N-ASF');
  });

  it('lists the nominative and the plural too, and nothing for a verb in -σαν (Ἀνέστησαν)', () => {
    has(listed('Ἀράβισσα', [], midClause), 'Ἀράβισσα N-NSF');
    expect(listed('Ἀνέστησαν', [], midClause).some((r) => r.startsWith(nfc('Ἀνέστησα')))).toBe(false);
  });
});

// Story mw-u2w5klk.959, slice 3 of the fold of .940 (and the closing sweep over 1 Chronicles and 2 Kings): a capital in -ς that only a particle of other letters reads is a name, opening a clause (Ὢς beside ὡς, Gen.10:23#4, 1Ch.1:42#11)
// or mid-clause (Ἁνάς beside ἀνά, 1Ch.19:2#9); nothing for a word that is a common noun's or adjective's case, which a quotation opens with (Βασιλεῖς, Παῖς), or one Swete writes in lower case too (Ὡς).
describe('a capital in -ς that only a particle reads is listed as a name (mw-u2w5klk.959)', () => {
  const opening: CompleteContext = { capital: () => false, opening: () => true, lowerCase: () => false };
  const midClause: CompleteContext = { capital: () => true, lowerCase: () => false };
  const particles = (lemma: string, ...morphs: string[]): WordCandidate[] => morphs.map((m) => cand(lemma, m, 5, 'Morpheus: x', { source: 'morpheus' as const }));

  it('lists Ὢς in every case of both genders beside ὡς, where it opens a clause (1Ch.1:42#11)', () => {
    const got = listed('Ὢς', particles('ὡς', 'PREP', 'PRT', 'PRT-N'), opening);
    has(got, 'ὡς PREP', 'Ὤς N-NSM', 'Ὤς N-GSM', 'Ὤς N-NSF', 'Ὤς N-VSN');
  });

  it('lists Ἁνάς mid-clause beside ἀνά (1Ch.19:2#9)', () => {
    has(listed('Ἁνάς', particles('ἀνά', 'PREP'), midClause), 'ἀνά PREP', 'Ἁνάς N-NSM', 'Ἁνάς N-GSM', 'Ἁνάς N-ASF');
  });

  it('lists no name for a case of a common noun that opens a clause (Βασιλεῖς), a word Swete writes in lower case, or a particle of the very letters', () => {
    const noun = [cand('βασιλεύς', 'N-NPM', 3, 'Morpheus: x', { source: 'morpheus' as const })];
    expect(nameAmongGuesses(noun, 'Βασιλεῖς', false, false, [NOTE_NOT_IN_NT], true)).toEqual([]);
    expect(nameAmongGuesses(particles('ὡς', 'PREP'), 'Ὢς', false, true, [NOTE_NOT_IN_NT], true)).toEqual([]);
    expect(nameAmongGuesses(particles('ὡς', 'PREP'), 'Ὡς', false, false, [NOTE_NOT_IN_NT], true)).toEqual([]);
    expect(nameAmongGuesses(particles('ὡς', 'PREP', 'V-PAI-3S'), 'Ὢς', false, false, [NOTE_NOT_IN_NT], true)).toEqual([]);
  });
});

// Story mw-u2w5klk.949, slice 1 of the fold of .728 and .815. .815: a capitalised form no lexicon has, one letter from the spelling of a name that does not decline, is also offered that name (before, only γ for λ was read).
// .728: χειμάρρους is also the nominative singular of χείμαρρος (ὁ χειμάρρους οὗτος, 2Ki.3:17#14), which had the accusative plural alone.
describe('a name one letter from the form is offered beside what the form itself reads (mw-u2w5klk.815)', () => {
  const names = {
    spelling: new Map([
      ['ισραηλ', [{ lemma: nfc('Ἰσραήλ'), genders: ['M'] }]],
      ['σαλα', [{ lemma: nfc('Σαλά'), genders: ['M'] }]],
      ['βαλακ', [{ lemma: nfc('Βαλάκ'), genders: ['M'] }]],
    ]),
    lemma: new Map(),
  };
  const midClause: CompleteContext = { capital: () => true, lowerCase: () => false };
  const listedNamed = (form: string, candidates: WordCandidate[], context: CompleteContext = midClause): string[] => {
    const word: PendingWord = { ref: 'x#1', candidates, notes: candidates.length ? [NOTE_NOT_IN_NT] : [NOTE_NO_CANDIDATE, NOTE_NOT_IN_NT] };
    return completeReadings([word], () => nfc(form), undefined, { ...parser, names }, context)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };
  const own = (lemma: string, morph: string): WordCandidate => cand(lemma, morph, 0, 'a name no lexicon has', { source: 'form' });

  it('lists Ἰσραήλ in every case of its gender after the form\'s own readings for Ἰσραὴδ (its last letter swapped)', () => {
    const got = listedNamed('Ἰσραὴδ', [own('Ἰσραήδ', 'N-NSM'), own('Ἰσραήδ', 'N-GSM')]);
    expect(got.slice(0, 2)).toEqual(['Ἰσραήδ N-NSM', 'Ἰσραήδ N-GSM'].map(nfc));
    has(got, 'Ἰσραήλ N-NSM', 'Ἰσραήλ N-GSM', 'Ἰσραήλ N-DSM', 'Ἰσραήλ N-ASM', 'Ἰσραήλ N-VSM');
    expect(got.some((r) => r.startsWith(nfc('Σαλά')))).toBe(false);
  });

  it('reads a letter dropped or added too (Ἰσραὴ, Ἰσραὴλδ), and none two letters from a name', () => {
    has(listedNamed('Ἰσραὴ', [own('Ἰσραή', 'N-NSM')]), 'Ἰσραήλ N-NSM');
    has(listedNamed('Ἰσραὴλδ', [own('Ἰσραήλδ', 'N-NSM')]), 'Ἰσραήλ N-NSM');
    expect(listedNamed('Ἰσρεὴδ', [own('Ἰσρεήδ', 'N-NSM')]).every((r) => r.startsWith(nfc('Ἰσρεήδ')))).toBe(true);
  });

  it('gives a capital with no candidate the form itself as well as the names near it (Βάλα, Gen.46:21#4: Σαλά, Βαλάκ)', () => {
    const got = listedNamed('Βάλα', [], { capital: () => false, opening: () => true, lowerCase: () => false });
    has(got, 'Βάλα N-NSM', 'Βάλα N-GSM', 'Σαλά N-NSM', 'Βαλάκ N-NSM');
    expect(got[0]).toMatch(new RegExp(`^${nfc('Βάλα')} `));
  });

  it('lists no name near a word a lexicon reads, a spelling of a name itself, or a word in lower case', () => {
    // (the New Testament's own reading: no rule behind it)
    const read = { ...cand('λόγος', 'N-NSM', 9, ''), via: [] };
    expect(listedNamed('Ἰσραὴδ', [read]).some((r) => r.startsWith(nfc('Ἰσραήλ')))).toBe(false);
    expect(listedNamed('Σαλά', [own('Σαλά', 'N-NSM')]).some((r) => r.startsWith(nfc('Βαλάκ')) || r.startsWith(nfc('Ἰσραήλ')))).toBe(false);
    expect(listedNamed('ἰσραὴδ', [], { capital: () => false }).some((r) => r.startsWith(nfc('Ἰσραήλ')))).toBe(false);
  });
});

describe('χειμάρρους is also the nominative of χείμαρρος (mw-u2w5klk.728, 2Ki.3:17#14)', () => {
  const streams = { lexicon: readTbesg([row(0, 'χείμαρρος', 'N-M'), row(1, 'πυρρός', 'A')].join('\n')), ntPos };
  const listedStream = (form: string, candidates: WordCandidate[]): string[] => {
    const word: PendingWord = { ref: 'x#1', candidates, notes: [NOTE_NOT_IN_NT] };
    return completeReadings([word], () => nfc(form), undefined, streams, {})[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };

  it('lists χείμαρρος N-NSM beside the accusative plural', () => {
    has(listedStream('χειμάρρους', [cand('χείμαρρος', 'N-APM', 102, 'rule: x')]), 'χείμαρρος N-APM', 'χείμαρρος N-NSM');
  });

  it('lists no nominative for another form, or for a word the lexicon has no masculine noun in -ρρος for', () => {
    expect(listedStream('χειμάρρου', [cand('χείμαρρος', 'N-GSM', 5, 'rule: x')])).not.toContain(nfc('χείμαρρος N-NSM'));
    expect(listedStream('πυρρούς', [cand('πυρρός', 'A-APM', 5, 'rule: x')]).some((r) => / N-NSM$/.test(r))).toBe(false);
  });
});

describe('the listing of a derived book offers the near name (mw-u2w5klk.815)', () => {
  const tagntRow = (ref: string, form: string, morph: string, lemma: string): string => `${ref}=NKO\t${form} (x)\tgloss\tG2474=${morph}\t${lemma}=gloss\tNA28+`;
  const input: DeriveInput = {
    versification: '1\tEze.37:19',
    words: ['καὶ', 'ὁ', 'οἶκος', 'Ἰσραὴδ'].map((w, i) => `${i + 1}\t${w}`).join('\n'),
    tagnt: [[tagntRow('Mat.2.6#9', 'Ἰσραήλ', 'N-GSM-P', 'Ἰσραήλ'), tagntRow('Mat.2.20#9', 'Ἰσραήλ', 'N-ASM-P', 'Ἰσραήλ'), tagntRow('Luk.1.16#9', 'Ἰσραήλ', 'N-NSM-P', 'Ἰσραήλ')].join('\n')],
    tbesg: 'G2474\tG2474 =\tG2474\tἸσραήλ\tIsrael\tN:N-M-P\tIsrael\t <b>Ἰσραήλ</b>, ὁ, indecl.',
  };

  it('lists Ἰσραήλ beside the form\'s own lemma for Ἰσραὴδ', () => {
    const got = deriveBook(input, 'eze', undefined, train(input));
    const word = got.pending.find((w) => w.ref === 'Eze.37:19#4')!;
    const listing = word.candidates.map((c) => `${c.lemma} ${c.morph}`);
    expect(listing).toContain(nfc('Ἰσραήδ N-NSM'));
    expect(listing).toContain(nfc('Ἰσραήλ N-NSM'));
  });
});

// Story mw-u2w5klk.960, slice 2 of the fold of .817 and .818. .817: the singers' Ἀσάφ (Ezr.2:4#3) listed the king Ἀσά's readings ahead of Ἀσάφ's own, though TAGNT only writes the king so in Matthew. .818: κύρου
// (Ezr.5:17#21), which Swete prints in lower case for the king he writes Κύρου elsewhere, listed the verb κυρόω alone.
describe('the name a form spells leads the king TAGNT writes with its letters (mw-u2w5klk.817, Ezr.2:4#3)', () => {
  const king = (): WordCandidate[] => [{ ...cand('Ἀσά', 'N-ASM', 1, ''), via: [] }, { ...cand('Ἀσά', 'N-NSM', 1, ''), via: [] }];
  it('lists every Ἀσάφ reading, the genitive among them, before the first Ἀσά reading', () => {
    for (const form of ['Ἀσάφ', 'Ἀσὰφ']) {
      const got = listed(form, king());
      expect(got.indexOf(nfc('Ἀσάφ N-GSM'))).toBeGreaterThanOrEqual(0);
      expect(got.indexOf(nfc('Ἀσάφ N-GSM'))).toBeLessThan(got.indexOf(nfc('Ἀσά N-ASM')));
      has(got, 'Ἀσά N-ASM', 'Ἀσά N-NSM');
    }
  });

  it('leaves the king first for his own spelling, Ἀσάν', () => {
    expect(listed('Ἀσάν', king())[0]).toBe(nfc('Ἀσά N-ASM'));
  });
});

describe('a word in lower case whose capital spelling is a name is offered that name (mw-u2w5klk.818, κύρου, Ezr.5:17#21)', () => {
  const verbs = (): WordCandidate[] => [cand('κυρόω', 'V-PAM-2S', 2, 'rule: x')];
  const cache: MorpheusCache = new Map([[morpheusKey(nfc('Κύρου')), { unmapped: 0, analyses: [{ lemma: nfc('Κῦρος'), code: 'N-GSM' }, { lemma: nfc('κῦρος'), code: 'N-GSN' }] }]]);
  const lowerNamed = (form: string, context: CompleteContext, names?: NameIndex, notes: string[] = [NOTE_NOT_IN_NT]): string[] => {
    const word: PendingWord = { ref: 'Ezr.5:17#21', candidates: verbs(), notes };
    return completeReadings([word], () => nfc(form), cache, names ? { ...parser, names } : parser, context)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };
  const written: CompleteContext = { capitalForm: (form) => form === nfc('Κύρου') };

  it('lists Κῦρος N-GSM after the verb, from Morpheus\'s reading of the capital spelling, and no lower-case noun of it', () => {
    const got = lowerNamed('κύρου', written);
    expect(got[0]).toBe(nfc('κυρόω V-PAM-2S'));
    has(got, 'Κῦρος N-GSM');
    expect(got).not.toContain(nfc('κῦρος N-GSN'));
  });

  it('takes the genitive from the name in -ος Morpheus reads in the book, where the book\'s cache has no capital spelling (2Ch.36:22#17: Κῦρος)', () => {
    const word: PendingWord = { ref: '2Ch.36:22#17', candidates: verbs(), notes: [NOTE_NOT_IN_NT] };
    const book: MorpheusCache = new Map([[morpheusKey(nfc('Κῦρος')), { unmapped: 0, analyses: [{ lemma: nfc('Κῦρος'), code: 'N-NSM' }] }]]);
    const got = completeReadings([word], () => nfc('κύρου'), book, parser, written)[0].candidates.map((c) => `${c.lemma} ${c.morph}`);
    expect(got).toContain(nfc('Κῦρος N-GSM'));
    expect(got).not.toContain(nfc('Κῦρος N-NSM'));
  });

  it('lists no name where Swete writes the capital spelling nowhere, or the word is the New Testament\'s', () => {
    expect(lowerNamed('κύρου', { capitalForm: () => false })).not.toContain(nfc('Κῦρος N-GSM'));
    expect(lowerNamed('κύρου', written, undefined, [])).not.toContain(nfc('Κῦρος N-GSM'));
  });

  it('lists no name for a word that already reads as a noun or an adjective (καλή, Sol.1:5#4: the capital is a speech\'s first word)', () => {
    const word: PendingWord = { ref: 'Sol.1:5#4', candidates: [cand('καλός', 'A-NSF', 9, 'rule: x')], notes: [NOTE_NOT_IN_NT] };
    const names: MorpheusCache = new Map([[morpheusKey(nfc('Καλή')), { unmapped: 0, analyses: [{ lemma: nfc('Καλή'), code: 'N-NSF' }] }]]);
    const got = completeReadings([word], () => nfc('καλή'), names, parser, { capitalForm: () => true })[0].candidates;
    expect(got.some((c) => c.lemma === nfc('Καλή'))).toBe(false);
  });

  it('lists an indeclinable name spelled so, in every case of its gender', () => {
    const names = { spelling: new Map([['σαλα', [{ lemma: nfc('Σαλά'), genders: ['M' as const] }]]]), lemma: new Map() };
    has(lowerNamed('σαλά', { capitalForm: (form) => form === nfc('Σαλά') }, names), 'Σαλά N-NSM', 'Σαλά N-GSM', 'Σαλά N-DSM');
  });
});

// Story mw-u2w5klk.981, a fold of .976 and .980. .976: a name Swete writes in lower case somewhere (φόρος) and with a capital here (υἱοὶ Φόρος, Neh.7:8#2) had the common word alone. .980: Βάλα (Gen.46:21#4),
// which had no candidate and now has the names near it, still said 'no candidate: for the model to guess' beside them.
describe('a name that Swete also writes in lower case, where the words round it say a name (mw-u2w5klk.976)', () => {
  const verse = (forms: string[], candidates: WordCandidate[], at: number, lower: string[], context: CompleteContext = {}): string[] => {
    const word: PendingWord = { ref: `x#${at}`, candidates, notes: [NOTE_NOT_IN_NT] };
    const base: CompleteContext = { capital: () => true, lowerCase: (form) => lower.includes(form), ...context };
    return completeReadings([word], (ref) => nfc(forms[Number(ref.split('#')[1]) - 1] ?? ''), undefined, parser, base)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };
  const tribute = (): WordCandidate[] => ['N-NSM', 'N-GSM', 'N-VSM'].map((m) => cand('φόρος', m, 429, 'rule: φοροσ as φοροσ (429 lemmas)'));

  it('lists Φόρος in the genitive too after υἱοὶ (Neh.7:8#2), after the common noun', () => {
    const got = verse(['υἱοὶ', 'Φόρος'], tribute(), 2, [nfc('Φόρος')]);
    expect(got[0]).toBe(nfc('φόρος N-NSM'));
    has(got, 'Φόρος N-GSM', 'Φόρος N-NSM', 'Φόρος N-GSF');
  });

  it('lists it in a list of names, the two after it being names Greek does not decline (Neh.10:14#4)', () => {
    has(verse(['τοῦ', 'λαοῦ', 'Φόρος', 'Φααδμωάβ', 'Ἠλάμ'], tribute(), 3, [nfc('Φόρος')]), 'Φόρος N-GSM');
  });

  it('lists Λοβόν after καὶ (Deu.1:1#25), and Ἐμάς after τὸν, whose reading is a pronoun (1Ch.2:39#10)', () => {
    has(verse(['καὶ', 'Λοβὸν'], [cand('λοβός', 'N-ASM', 3, 'rule: x')], 2, [nfc('Λοβὸν')]), 'Λοβόν N-ASM', 'Λοβόν N-GSM');
    has(verse(['τὸν', 'Ἐμάς'], [cand('ἐμός', 'S-1SAPF', 3, 'rule: x')], 2, [nfc('Ἐμάς')]), 'Ἐμάς N-ASM');
  });

  it('lists no name for a word after a verb of saying, a verb, πᾶς, a genitive alone, a word that opens a clause, or one with a name already', () => {
    const lower = [nfc('Τάχος'), nfc('Ἄπελθε'), nfc('Πάντα'), nfc('Ὑψίστου'), nfc('Φόρος')];
    const noName = (got: string[]): void => expect(got.filter((r) => /^\p{Lu}/u.test(r))).toEqual([]);
    noName(verse(['εἶπεν', 'Τάχος', 'Μειχαίαν', 'υἱὸν'], [cand('τάχος', 'N-ASN', 3, 'rule: x')], 2, lower));
    noName(verse(['καὶ', 'Ἄπελθε'], [cand('ἀπέρχομαι', 'V-2AAM-2S', 3, 'rule: x')], 2, lower));
    noName(verse(['καὶ', 'Πάντα'], [cand('πᾶς', 'A-APN', 3, 'rule: x')], 2, lower));
    noName(verse(['υἱὸς', 'Ὑψίστου'], [cand('ὕψιστος', 'A-GSM', 3, 'rule: x')], 2, lower));
    noName(verse(['καὶ', 'Φόρος'], tribute(), 2, lower, { capital: () => false }));
    expect(verse(['υἱοὶ', 'Φόρος'], [...tribute(), cand('Φορός', 'N-GSM', 1, 'x')], 2, lower)).not.toContain(nfc('Φόρος N-GSM'));
  });
});

describe('a word with names near it says no longer that it has no candidate (mw-u2w5klk.980, Gen.46:21#4)', () => {
  const names = { spelling: new Map([['σαλα', [{ lemma: nfc('Σαλά'), genders: ['M' as const] }]]]), lemma: new Map() };
  const notesOf = (candidates: WordCandidate[]): string[] => {
    const word: PendingWord = { ref: 'Gen.46:21#4', candidates, notes: [NOTE_NOT_IN_NT, NOTE_NO_CANDIDATE] };
    return completeReadings([word], () => nfc('Βάλα'), undefined, { ...parser, names }, { capital: () => false, opening: () => true, lowerCase: () => false })[0].notes;
  };

  it('drops the note from a word the listing gives readings', () => {
    expect(notesOf([])).not.toContain(NOTE_NO_CANDIDATE);
    expect(notesOf([])).toContain(NOTE_NOT_IN_NT);
  });

  it('keeps it on a word whose readings are all hidden', () => {
    const word: PendingWord = { ref: 'x#1', candidates: [cand('βάλλω', 'V-PAI-1S', 0, 'x', { hidden: true })], notes: [NOTE_NO_CANDIDATE] };
    expect(completeReadings([word], () => nfc('βάλα'), undefined, parser, {})[0].notes).toContain(NOTE_NO_CANDIDATE);
  });
});

// Story mw-u2w5klk.987, a fold of .985 and .986. .985: Ezr.10:25#6 prints the man Φορός and ships him so; the same man's house is Φόρος at Neh.7:8#2 and 10:14#4, whose rows name Φορός and stayed guesses. .986:
// Haggai's Δαρίου listed the two names the form makes up (Δαρίας, Δαρίος) ahead of the king Δαρεῖος.
describe('one man\'s house has one lemma where Swete prints his name with two accents (mw-u2w5klk.985)', () => {
  const tribute = (): WordCandidate[] => ['N-NSM', 'N-GSM', 'N-VSM'].map((m) => cand('φόρος', m, 429, 'rule: φοροσ as φοροσ (429 lemmas)'));
  const verse = (forms: string[], at: number, capitalForm: (form: string) => boolean): string[] => {
    const word: PendingWord = { ref: `x#${at}`, candidates: tribute(), notes: [NOTE_NOT_IN_NT] };
    const context: CompleteContext = { capital: () => true, lowerCase: (form) => form === nfc('Φόρος'), capitalForm };
    return completeReadings([word], (ref) => nfc(forms[Number(ref.split('#')[1]) - 1] ?? ''), undefined, parser, context)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
  };
  const printed = (form: string): boolean => form === nfc('Φορός') || form === nfc('Φόρος');

  it('lists Φορός beside Φόρος after υἱοὶ (Neh.7:8#2) and in the list of names (Neh.10:14#4)', () => {
    has(verse(['υἱοὶ', 'Φόρος'], 2, printed), 'Φόρος N-GSM', 'Φορός N-GSM', 'Φορός N-NSM');
    has(verse(['τοῦ', 'λαοῦ', 'Φόρος', 'Φααδμωάβ', 'Ἠλάμ'], 3, printed), 'Φορός N-NSM', 'Φορός N-GSM');
  });

  it('lists no second spelling where Swete writes it with a capital nowhere', () => {
    expect(verse(['υἱοὶ', 'Φόρος'], 2, (form) => form === nfc('Φόρος')).some((r) => r.startsWith(nfc('Φορός')))).toBe(false);
  });
});

describe('the king Δαρεῖος leads the names Haggai\'s Δαρίου makes up (mw-u2w5klk.986)', () => {
  it('lists Δαρεῖος N-GSM first (Hag.1:1#6), and drops neither of the others', () => {
    const got = listed('Δαρίου', [cand('Δαρίας', 'N-GSM', 1, 'form name'), cand('Δαρίος', 'N-GSM', 1, 'form name')]);
    expect(got[0]).toBe(nfc('Δαρεῖος N-GSM'));
    has(got, 'Δαρίας N-GSM', 'Δαρίος N-GSM');
  });
});
