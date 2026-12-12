// The Septuagint listing's verb forms that had no right candidate (scripts/lxx/complete.ts and scripts/lxx/morpheus.ts; story mw-u2w5klk.775, a fold of .431, .594, .681, .684 and .694): a compound's perfect middle
// Morpheus names as another verb (ἀπεσχήμεθα, 1Sa.21:5#12), a future spelled without its ν (συνατήσεται, Ecc.9:11#38), the third plural beside the dative plural participle (ἐγγίζουσι, Eze.45:4#15), the Aeolic optative's
// -σαι beside the infinitive (ἀναμίξαι, Eze.46:14#17), the Septuagint's -εε- for -ιε- in a noun in -ιεύς (ἁλεεῖς, Eze.47:10#4), a middle or passive participle in -μενων (ἐπανιστανομένων, Psa.17:49#9) and the compounds of
// πίπτω under Morpheus's πίτνω (ἐμπεσοῦμαι, 2Sa.24:14#11). Never the network: a fake TBESG slice, completeReadings and Morpheus's own text (parseCruncher), as tests/unit/lxx-nominal-forms.test.ts reads the other rules.
import { describe, expect, it } from 'vitest';
import { NOTE_NO_CANDIDATE, type WordCandidate } from '../../scripts/lxx/derive';
import { completeReadings, middleParticipleReadings } from '../../scripts/lxx/complete';
import { formOf, MORPHEUS_LEMMAS, parseCruncher, toBeta } from '../../scripts/lxx/morpheus';
import { readTbesg } from '../../scripts/lxx/tbesg';
import { bareOf } from '../../scripts/lxx/swete';

const nfc = (s: string): string => s.normalize('NFC');
const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['a rule'], ...extra });
const row = (n: number, lemma: string, pos: string): string => `G${9400 + n}\tG${9400 + n} =\tG${9400 + n}\t${lemma}\tx\t${pos ? `G:${pos}` : ''}\tgloss\t`;

const lexicon = readTbesg(
  [
    ['ἐγγίζω', 'V'], ['λύω', 'V'], ['ὁράω', 'V'], ['ἵστημι', 'V'], ['συναντάω', 'V'], ['ἀναμίγνυμι', 'V'], ['ἁλιεύς', 'N-M'], ['ἱππεύς', 'N-M'], ['ἐπανίστημι', 'V'], ['ῥύομαι', 'V'], ['κτάομαι', 'V'],
    ['ποιέω', 'V'], ['ἀφικνέομαι', 'V'], ['ἐπιτίθημι', 'V'], ['ἀποδίδωμι', 'V'], ['ἐγκαταλείπω', 'V'], ['ὀλοφύρομαι', 'V'], ['καταρρίπτω', 'V'], ['ἐμπίπτω', 'V'], ['ἀπέχω', 'V'], ['μάχομαι', 'V'],
  ]
    .map(([l, p], i) => row(i, l, p))
    .join('\n'),
);
const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
const listed = (form: string, candidates: WordCandidate[] = []): string[] => {
  const word = { ref: 'x', candidates, notes: candidates.length ? ['not in the New Testament: for the parser'] : [NOTE_NO_CANDIDATE] };
  return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
};
const has = (got: string[], ...wanted: string[]): void => expect(got).toEqual(expect.arrayContaining(wanted.map(nfc)));
const lacks = (got: string[], ...unwanted: string[]): void => {
  for (const u of unwanted) expect(got).not.toContain(nfc(u));
};

/** What Morpheus makes of a form given its raw output (the segments of a cruncher line), as the cache would hold it. */
const morpheusReadings = (form: string, ...segments: string[]): string[] => {
  const beta = toBeta(form) ?? '';
  const out = parseCruncher(`${beta}\n${segments.map((s) => `<NL>${s}</NL>`).join('')}\n`, [beta]);
  return formOf(out[0]).analyses.map((m) => `${m.lemma}/${m.code}`);
};

describe("Morpheus's perfect of a compound of ἔχω is ἀπέχω's (mw-u2w5klk.431)", () => {
  // the real cruncher line for a)pesxh/meqa: three wrong lemmas and, for the perfect middle, a verb σχάω under the prefix
  const raw = [
    'V a)po/,ei)s-xa/w  pres ind mp 1st pl\t\tunasp_preverb short_eis\tath_primary,aw_denom',
    'V a)po/,ei)s-xa/w  imperf ind mp 1st pl\thomeric ionic\tunaugmented unasp_preverb short_eis\tath_primary,aw_denom',
    'V a)po/-i)sxne/omai  plup ind mp 1st pl\t\t\tperfp_vow',
    'V a)po/-i)sxne/omai  perf ind mp 1st pl\t\t\tperfp_vow',
    'V a)po/-sxa/w  plup ind mp 1st pl\tattic ionic\tredupl\tperfp_vow,aw_denom',
    'V a)po/-sxa/w  perf ind mp 1st pl\tattic ionic\tredupl\tperfp_vow,aw_denom',
    'V a)po/-sxa/w  imperf ind mp 1st pl\t\t\tath_primary,aw_denom',
  ];

  it('reads the perfect middle of ἀπεσχήμεθα as ἀπέχω V-RMI-1P, and keeps none of the made-up verbs', () => {
    const got = morpheusReadings('ἀπεσχήμεθα', ...raw);
    expect(got).toContain(nfc('ἀπέχω/V-RMI-1P'));
    expect(got).toContain(nfc('ἀπέχω/V-RPI-1P'));
    expect(got.filter((r) => !r.startsWith(nfc('ἀπέχω')))).toEqual([]);
  });

  it("repairs only the perfect: the same lemma's imperfect and present stay left out", () => {
    expect(morpheusReadings('ἀπεσχήμεθα', 'V a)po/-sxa/w  imperf ind mp 1st pl\t\t\tath_primary,aw_denom')).toEqual([]);
  });

  it('reads ἐνέσχηται (3Ma) as the perfect middle of ἐνέχω too', () => {
    expect(morpheusReadings('ἐνέσχηται', 'V e)n-sxa/w  perf ind mp 3rd sg\t\t\tperfp_vow')).toContain(nfc('ἐνέχω/V-RMI-3S'));
  });
});

describe('a verb spelled without its ν before a dental is read with it (mw-u2w5klk.594)', () => {
  it('reads συνατήσεται (Ecc.9:11#38), with no candidate, as συναντάω V-FMI-3S', () => {
    has(listed('συνατήσεται'), 'συναντάω V-FMI-3S');
  });

  it('reads the other persons too, and a form that has its ν as it is', () => {
    has(listed('συνατήσονται'), 'συναντάω V-FMI-3P');
    has(listed('συναντήσεται'), 'συναντάω V-FMI-3S');
  });

  it('adds no verb to a form whose letters with a ν are no verb TBESG has', () => {
    expect(listed('ἐκτήσεται').filter((r) => r.startsWith(nfc('συναντάω')))).toEqual([]);
  });
});

describe('the third plural of the present is also the dative plural participle (mw-u2w5klk.681)', () => {
  it('reads ἐγγίζουσι (Eze.45:4#15), which had V-PAI-3P alone, as V-PAP-DPM and V-PAP-DPN too', () => {
    has(listed('ἐγγίζουσι', [cand('ἐγγίζω', 'V-PAI-3P')]), 'ἐγγίζω V-PAI-3P', 'ἐγγίζω V-PAP-DPM', 'ἐγγίζω V-PAP-DPN');
    has(listed('ἐγγίζουσιν', [cand('ἐγγίζω', 'V-PAI-3P')]), 'ἐγγίζω V-PAP-DPM', 'ἐγγίζω V-PAP-DPN');
  });

  it("reads a verb in -άω's -ῶσι and a verb in -μι's -ᾶσι so, and not the -ωσι of any other verb (the subjunctive's)", () => {
    has(listed('ὁρῶσι', [cand('ὁράω', 'V-PAI-3P')]), 'ὁράω V-PAP-DPM');
    has(listed('ἱστᾶσι', [cand('ἵστημι', 'V-PAI-3P')]), 'ἵστημι V-PAP-DPN');
    lacks(listed('λύωσι', [cand('λύω', 'V-PAI-3P')]), 'λύω V-PAP-DPM', 'λύω V-PAP-DPN');
  });
});

describe("the Aeolic optative's third person is also the aorist infinitive (mw-u2w5klk.681)", () => {
  it('reads ἀναμίξαι (Eze.46:14#17), which had Morpheus V-AAO-3S alone, as V-AAN and the middle imperative too', () => {
    has(listed('ἀναμίξαι', [cand('ἀναμίσγω', 'V-AAO-3S', { source: 'morpheus' })]), 'ἀναμίσγω V-AAO-3S', 'ἀναμίσγω V-AAN', 'ἀναμίσγω V-AMM-2S');
  });

  it('reads an optative in -σαι whatever its verb, and no infinitive of a word that has none of the optative', () => {
    has(listed('λύσαι', [cand('λύω', 'V-AAO-3S')]), 'λύω V-AAN');
    lacks(listed('λύσειεν', [cand('λύω', 'V-AAO-3S')]), 'λύω V-AAN');
  });
});

describe("the Septuagint's -εε- for -ιε- in a noun in -ιεύς is read as the lexicon has it (mw-u2w5klk.681)", () => {
  it('reads ἁλεεῖς (Eze.47:10#4, Isa.19:8#4, Jer.16:16#5) as ἁλιεύς in the nominative, the vocative and the accusative', () => {
    const got = listed('ἁλεεῖς', [cand('ἀλέω', 'V-PAI-2S')]);
    has(got, 'ἁλιεύς N-NPM', 'ἁλιεύς N-VPM', 'ἁλιεύς N-APM');
  });

  it('reads its other cases, and nothing for a noun whose -ιεύς TBESG lacks', () => {
    has(listed('ἁλεέων'), 'ἁλιεύς N-GPM');
    has(listed('ἁλεεῦσι'), 'ἁλιεύς N-DPM');
    expect(listed('κυνεεῖς').some((r) => r.includes(' N-NPM'))).toBe(false);
  });
});

describe('a middle or passive participle in -μενων has the readings its verb gives (mw-u2w5klk.684)', () => {
  const gp = (lemma: string, voices: string[], tense = 'P'): string[] => voices.flatMap((v) => ['M', 'F', 'N'].map((g) => `${lemma} V-${tense}${v}P-GP${g}`));

  it('reads ἐπανιστανομένων (Psa.17:49#9, Psa.58:2#12), with no candidate, as ἐπανίστημι: the present passive and middle in each gender', () => {
    for (const form of ['ἐπανιστανομένων', 'ἐπανισταμένων']) has(listed(form), ...gp('ἐπανίστημι', ['P', 'M']));
  });

  it('reads the other cases of ἐπανιστανομένους, and of ἐπανισταμένοις (a -μι verb)', () => {
    has(listed('ἐπανιστανομένους'), 'ἐπανίστημι V-PPP-APM', 'ἐπανίστημι V-PMP-APM');
    has(listed('ἐπανισταμένοις'), 'ἐπανίστημι V-PMP-DPM', 'ἐπανίστημι V-PMP-DPN');
  });

  it('reads the contracted participles, a deponent in the N voice, and the first aorist middle', () => {
    has(listed('ποιουμένων'), ...gp('ποιέω', ['P', 'M']));
    has(listed('ὁρωμένων'), ...gp('ὁράω', ['P', 'M']));
    has(listed('μαχομένων'), ...gp('μάχομαι', ['N']));
    has(listed('ῥυσαμένων'), 'ῥύομαι V-AMP-GPM', 'ῥύομαι V-ADP-GPM');
    has(listed('κτησάμενον'), 'κτάομαι V-AMP-ASM', 'κτάομαι V-AMP-NSN');
  });

  it('reads the verbs in -μι: ἐπιτιθέμενος, ἀποδιδόμενοι', () => {
    has(listed('ἐπιτιθέμενος'), 'ἐπιτίθημι V-PMP-NSM', 'ἐπιτίθημι V-PPP-NSM');
    has(listed('ἀποδιδόμενοι'), 'ἀποδίδωμι V-PMP-NPM');
  });

  it('lists the three that main already had from Morpheus alone in each gender, as a masculine reading of Morpheus makes: ὀλοφυρομένων (3Ma.4:2#18), ἀφικομένων (2Ma.6:15#5), καταριπτομένων (Wis.17:19#4)', () => {
    for (const [form, lemma, code] of [['ὀλοφυρομένων', 'ὀλοφύρομαι', 'V-PNP'], ['ἀφικομένων', 'ἀφικνέομαι', 'V-2ADP'], ['καταριπτομένων', 'καταρρίπτω', 'V-PPP']]) {
      const got = listed(form, ['M', 'F', 'N'].map((g) => cand(lemma, `${code}-GP${g}`, { source: 'morpheus', support: 0 })));
      has(got, `${lemma} ${code}-GPM`, `${lemma} ${code}-GPF`, `${lemma} ${code}-GPN`);
    }
  });

  it('is the readings of a form that already has them: ἀφικομένων and the like keep what they had, once', () => {
    const got = listed('ἀφικομένων', [cand('ἀφικνέομαι', 'V-2ADP-GPM')]);
    expect(got.filter((r) => r === nfc('ἀφικνέομαι V-2ADP-GPM'))).toHaveLength(1);
  });

  it('offers a verb TBESG has and no other: the readings are the lexicon\'s', () => {
    expect(middleParticipleReadings('ξυλομενων', lexicon)).toEqual([]);
    expect(middleParticipleReadings(bareOf('ποιουμένων'), lexicon).map((r) => r.lemma)).toEqual(expect.arrayContaining([nfc('ποιέω')]));
  });

  it('reads the perfect participle written as Swete does: ἐνκαταλελειμμένον and ἐνκαταλελιμμένον (Psa.36:25#10) are ἐγκαταλείπω', () => {
    has(listed('ἐνκαταλελειμμένον'), 'ἐγκαταλείπω V-RPP-ASM', 'ἐγκαταλείπω V-RMP-NSN');
    has(listed('ἐνκαταλελιμμένον'), 'ἐγκαταλείπω V-RPP-ASM', 'ἐγκαταλείπω V-RMP-NSN');
  });
});

describe('the compounds of πίπτω Morpheus lists under πίτνω are one verb with the rest of the listing (mw-u2w5klk.694)', () => {
  it('names ἐμπίτνω and its fellows as the dictionary does', () => {
    for (const [wrong, right] of [['ἐμπίτνω', 'ἐμπίπτω'], ['ἐκπίτνω', 'ἐκπίπτω'], ['προπίτνω', 'προπίπτω'], ['προσπίτνω', 'προσπίπτω'], ['συμπίτνω', 'συμπίπτω']]) {
      expect(MORPHEUS_LEMMAS.get(nfc(wrong)), wrong).toBe(nfc(right));
    }
  });

  it('reads ἐμπεσοῦμαι (2Sa.24:14#11), Morpheus\'s future middle, as ἐμπίπτω V-FMI-1S, the verb ἐμπέσω (24:14#28) is', () => {
    expect(morpheusReadings('ἐμπεσοῦμαι', 'V e)mpi/tnw  fut ind mid 1st sg\t\t\tfut_mid')).toContain(nfc('ἐμπίπτω/V-FMI-1S'));
    expect(morpheusReadings('ἐνέπεσον', 'V e)mpi/tnw  aor ind act 3rd pl\t\t\taor2')).toContain(nfc('ἐμπίπτω/V-2AAI-3P'));
  });
});
