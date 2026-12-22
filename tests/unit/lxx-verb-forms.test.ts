// The verb forms the Septuagint listing had no right reading for (story mw-u2w5klk.775, a fold of .431, .594, .681, .684 and .694). Each case is one sighting's word, its listing asked as lxx:pending prints it
// (completeReadings over a small TBESG, the readings the ending rules and Morpheus gave as the candidates), and the readings the story's acceptance criteria name must be among them.
//   .431 ἀπεσχήμεθα (1Sa.21:5#12): Morpheus's made-up ἀπό-σχάω has the perfect middle of ἀπέχω; its other tenses are no reading (scripts/lxx/morpheus.ts PERFECT_ONLY_LEMMAS)
//   .594 συνατήσεται (Ecc.9:11#38): συναντάω's future with its ν dropped (paradigm rule 27)
//   .681 ἐγγίζουσι (7b), ἀναμίξαι (the future stem in -ξ- of a verb in -σγω), εἵν (on main already: pinned), ἁλεεῖς (ἁλιεύς, spelled -εεύς)
//   .684 a middle or passive participle in -μενων from its verb (rule 10b): the five words and the sweep's -μενον words
//   .956 nine subjunctives in -ῶσιν/-σωσιν of verbs the New Testament lacks (ξωογονήσωσιν, συνποιῶσιν, ὑπαγορεύσωσιν, διεραυνῶσιν, ἐπευθυμήσωσιν, ἐπιπροσθῶσιν, ἐπεκχυθῶσιν, περιστήσωσιν, μετεγερθῶσιν)
//   .963 thirteen perfect passive participles in -μένον/-μένων of verbs the New Testament lacks or spells otherwise (πεφιλοπονημένων, ἐσκευασμένον, καθυφασμένων, ἀπεκταμμένων, διενηνεγμένων, ὑπογεγραμμένον, ἐρρωμένων, προαποδεδιγμένων, μεμηχανημένων, ἀποδεδιγμένων, προσεσημαμμένων, ἐβδελυγμένων, ἀπηγορευμένων)
//   .957 six forms of ἐγκαταλείπω written with the nasal unassimilated or in a second aorist or perfect the rules had no row for (Jer.9:13#8 ἐνκαταλιπεῖν, Jer.9:19#12 and Neh.5:10#16 ἐνκατελίπομεν, Jer.12:7#1 Ἐνκαταλέλοιπα, Jer.28:9#7 ἐνκαταλίπωμεν, Neh.10:39#40 ἐνκαταλείψομεν)
//   .694 ἐμπεσοῦμαι (2Sa.24:14#11): Morpheus's ἐμπίτνω is ἐμπίπτω, and its future is the deponent's too
import { describe, expect, it } from 'vitest';
import { completeReadings, paradigmReadings } from '../../scripts/lxx/complete';
import type { PendingWord, WordCandidate } from '../../scripts/lxx/derive';
import { mapAnalysis, morpheusKey, parseAnalysis, type MorpheusCache } from '../../scripts/lxx/morpheus';
import { missingReadings, type Reading } from '../../scripts/lxx/twins';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');

const lexicon = readTbesg(
  [
    ['συναντάω', 'G:V'], ['ἐγγίζω', 'G:V'], ['καλύπτω', 'G:V'], ['ἀλέω', 'G:V'], ['ἁλιεύς', 'G:N-M'], ['ἵν', 'N:N'], ['ἐπανίστημι', 'G:V'], ['καταρρίπτω', 'G:V'], ['ἀφικνέομαι', 'G:V'], ['ἐμπίπτω', 'G:V'], ['ἐπιχαίρω', 'G:V'], ['χαίρω', 'G:V'],
    ['ῥύομαι', 'G:V'], ['κτάομαι', 'G:V'], ['ἐγκαταλείπω', 'G:V'], ['μετατίθημι', 'G:V'], ['ἐπιδείκνυμι', 'G:V'], ['δειλόομαι', ''], ['συμβαίνω', 'G:V'], ['καταδουλόω', 'G:V'],
    ['παραλλάσσω', 'G:V'], ['διαγινώσκω', 'G:V'], ['καθαρίζω', 'G:V'], ['εὐλογέω', 'G:V'], ['καταράομαι', 'G:V'], ['ἐπιλαμβάνω', 'G:V'], ['καταλείπω', 'G:V'], ['καταλιμπάνω', 'G:V'], ['κατασφάζω', 'G:V'],
    ['θάπτω', 'G:V'], ['κατακρύπτω', 'G:V'], ['ῥήγνυμι', 'G:V'], ['κατορύσσω', 'G:V'], ['σήπω', 'G:V'], ['τίθημι', 'G:V'], ['ὑφίστημι', 'G:V'], ['καταγινώσκω', 'G:V'], ['φαίνω', 'G:V'], ['ἐπιφαίνω', 'G:V'],
    ['ἀναφαίνω', 'G:V'], ['ἐξαποστέλλω', 'G:V'], ['φέρω', 'G:V'], ['ἀποδίδωμι', 'G:V'], ['ἐπαποστέλλω', 'G:V'], ['ἐξαίρω', 'G:V'], ['ἕψω', 'G:V'], ['κυκλόω', 'G:V'], ['λαμβάνω', 'G:V'],
    ['συντελέω', 'G:V'], ['περιβάλλω', 'G:V'], ['στίλβω', 'G:V'], ['λογίζομαι', 'G:V'], ['ἀφηγέομαι', 'G:V'], ['ἄνω', 'G:V'], ['συμψάω', 'G:V'], ['ζωογονέω', 'G:V'], ['περιΐστημι', 'G:V'], ['ποιέω', 'G:V'],
    ['καθυφαίνω', 'G:V'], ['ἀποκτείνω', 'G:V'], ['ἀποκτέννω', 'G:V'], ['διαφέρω', 'G:V'], ['ῥώννυμι', 'G:V'], ['ἀποδείκνυμι', 'G:V'], ['βδελύσσομαι', 'G:V'], ['πένομαι', 'G:V'], ['κτάομαι', 'G:V'], ['μακρύνω', 'G:V'],
  ]
    .map(([l, p], i) => `G${9600 + i}\tG${9600 + i} =\tG${9600 + i}\t${l}\tx\t${p}\tgloss\t`)
    .join('\n'),
);
const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['rule: an ending'], ...extra });
const listed = (form: string, candidates: WordCandidate[] = []): Reading[] => {
  const word: PendingWord = { ref: 'x', candidates, notes: candidates.length ? ['not in the New Testament: for the parser'] : ['no candidate'] };
  return completeReadings([word], () => nfc(form), undefined, parser, {})[0].candidates.filter((c) => !c.hidden);
};
const mapped = (segment: string, form: string): Reading[] => (mapAnalysis(parseAnalysis(segment.replaceAll('⇥', '\t'))!, form) ?? []).map((m) => ({ lemma: m.lemma, morph: m.code }));
const lacks = (readings: Reading[], wanted: string[]): string[] => missingReadings(readings, wanted);
const keys = (readings: Reading[]): string[] => readings.map((r) => nfc(`${r.lemma} ${r.morph}`));

describe("Morpheus's lemmas are the dictionary's (mw-u2w5klk.431, .694)", () => {
  it('reads the perfect middle of ἀπό-σχάω as ἀπέχω (ἀπεσχήμεθα, 1Sa.21:5#12) and leaves its made-up imperfect out', () => {
    const perfect = mapped('V a)po/-sxa/w  perf ind mp 1st pl⇥attic ionic⇥redupl⇥perfp_vow,aw_denom', 'ἀπεσχήμεθα');
    expect(lacks(perfect, ['ἀπέχω V-RMI-1P'])).toEqual([]);
    expect(mapped('V a)po/-sxa/w  imperf ind mp 1st pl⇥⇥ath_primary,aw_denom', 'ἀπεσχήμεθα')).toEqual([]);
    expect(mapped('V a)po/,ei)s-xa/w  pres ind mp 1st pl⇥⇥unasp_preverb short_eis⇥ath_primary,aw_denom', 'ἀπεσχήμεθα')).toEqual([]);
  });

  it('reads ἐμπίτνω, the old present of ἐμπίπτω, as ἐμπίπτω, in every tense (ἐμπεσοῦμαι, ἐμπέσω, 2Sa.24:14#11 and #28), for the other compounds too', () => {
    expect(lacks(mapped('V e)mpi/tnw  fut ind mid 1st sg⇥attic epic doric⇥contr⇥ew_fut', 'ἐμπεσοῦμαι'), ['ἐμπίπτω V-FMI-1S'])).toEqual([]);
    expect(lacks(mapped('V e)kpi/tnw  aor subj act 3rd sg⇥attic epic⇥⇥aor2,reg_conj', 'ἐκπέσῃ'), ['ἐκπίπτω V-2AAS-3S'])).toEqual([]);
  });
});

describe('the verb forms the rules read from their verb (mw-u2w5klk.594, .681, .684, .694)', () => {
  it('συνατήσεται (Ecc.9:11#38), συναντάω with its ν dropped, is the verb\'s future', () => {
    expect(lacks(listed('συνατήσεται'), ['συναντάω V-FMI-3S'])).toEqual([]);
  });

  it('a third plural in -ουσι is a dative plural participle too (ἐγγίζουσι, Eze.45:4#15), and a future form is not a present participle', () => {
    expect(lacks(listed('ἐγγίζουσι', [cand('ἐγγίζω', 'V-PAI-3P')]), ['ἐγγίζω V-PAI-3P', 'ἐγγίζω V-PAP-DPM', 'ἐγγίζω V-PAP-DPN'])).toEqual([]);
    const future = keys(listed('καλύψουσιν', [cand('καλύπτω', 'V-PAI-3P'), cand('καλύπτω', 'V-FAI-3P')]));
    expect(future).toContain(nfc('καλύπτω V-FAP-DPN'));
    expect(future).not.toContain(nfc('καλύπτω V-PAP-DPN'));
  });

  it('ἀναμίξαι (Eze.46:14#17) is the aorist infinitive of ἀναμίσγω, the stem in -ξ- of a verb in -σγω', () => {
    expect(lacks(listed('ἀναμίξαι', [cand('ἀναμίσγω', 'V-AAO-3S', { source: 'morpheus' })]), ['ἀναμίσγω V-AAO-3S', 'ἀναμίσγω V-AAN'])).toEqual([]);
  });

  it('εἵν (Eze.45:24#13 and four more, on main already) is the indeclinable ἵν, the measure hin', () => {
    expect(lacks(listed('εἳν', [cand('εἷ', 'N-ASF', { support: 388 })]), ['ἵν N-ASN', 'ἵν N-GSN'])).toEqual([]);
  });

  it('ἁλεεῖς (Eze.47:10#4, Isa.19:8#4, Jer.16:16#5) is the plural of ἁλιεύς, which TBESG says is spelled ἁλεεύς', () => {
    expect(lacks(listed('ἁλεεῖς', [cand('ἀλέω', 'V-PAI-2S', { support: 45 })]), ['ἁλιεύς N-NPM', 'ἁλιεύς N-VPM', 'ἁλιεύς N-APM'])).toEqual([]);
  });

  it.each([
    ['ἐπανιστανομένων', 'Psa.17:49#9, Psa.58:2#12', 'ἐπανίστημι', 'V-PMP'],
    ['καταριπτομένων', 'Wis.17:19#4', 'καταρρίπτω', 'V-PMP'],
    ['ἀφικομένων', '2Ma.6:15#5', 'ἀφικνέομαι', 'V-2AMP'],
    ['ὀλοφυρομένων', '3Ma.4:2#18', 'ὀλοφύρομαι', 'V-PNP'],
  ])('%s (%s) is the genitive plural of every gender of the participle of its verb', (form, _refs, lemma, code) => {
    expect(lacks(listed(form), ['GPM', 'GPF', 'GPN'].map((cng) => `${lemma} ${code}-${cng}`))).toEqual([]);
  });

  it.each([
    ['ῥυσάμενον', 'Sir.29:17#6', 'ῥύομαι V-AMP-ASM'],
    ['κτησάμενον', 'Sir.6:4#5', 'κτάομαι V-AMP-ASM'],
    ['καταδουλωσάμενον', '3Ma.2:6#5', 'καταδουλόω V-AMP-ASM'],
    ['καταψευδόμενον', 'Wis.1:11#18', 'καταψεύδομαι V-PNP-ASM'],
    ['ἀντικαταλλασσόμενον', 'Sir.46:12#13', 'ἀντικαταλλάσσω V-PMP-ASM'],
    ['ἐπιδεικνύμενον', 'Epj.1:58#5', 'ἐπιδείκνυμι V-PMP-ASM'],
    ['κοινολογησόμενον', '1Ma.15:28#10', 'κοινολογέω V-FMP-ASM'],
    ['δειλούμενον', '1Ma.16:6#15', 'δειλόομαι V-PNP-ASM'],
    ['μεταθέμενον', '2Ma.7:24#33', 'μετατίθημι V-2AMP-ASM'],
    ['συμβησόμενόν', 'Sir.37:9#14', 'συμβαίνω V-FMP-ASM'],
    ['ἐνκαταλελιμμένον', 'Psa.36:25#10', 'ἐγκαταλείπω V-RMP-ASM'],
    ['ἐνκαταλελειμμένον', '1Ki.20:21#21', 'ἐγκαταλείπω V-RMP-ASM'],
  ])('the sweep: %s (%s) with no candidate is read from its verb', (form, _ref, wanted) => {
    expect(lacks(listed(form), [wanted])).toEqual([]);
  });

  it('ἐκφάνωσιν (Sir.38:33#18) is the liquid aorist subjunctive of ἐκφαίνω, a verb TBESG lacks (mw-u2w5klk.895)', () => {
    expect(lacks(listed('ἐκφάνωσιν'), ['ἐκφαίνω V-AAS-3P'])).toEqual([]);
  });

  it('ἀπομανῶσιν (Dan.12:4#16) and ἐπιχαρῶσίν (Psa.37:17#5) are the second aorist passive subjunctive of a liquid verb (mw-u2w5klk.937)', () => {
    expect(lacks(listed('ἀπομανῶσιν'), ['ἀπομαίνομαι V-2APS-3P'])).toEqual([]);
    expect(lacks(listed('ἐπιχαρῶσίν'), ['ἐπιχαίρω V-2APS-3P'])).toEqual([]);
  });

  it('χαροῦνται (Zec.4:10#8) is the second future passive of χαίρω, as TAGNT codes χαρήσεται (Jhn.16:22), beside the middle Morpheus gives (mw-u2w5klk.902)', () => {
    const morpheus = cand('χαίρω', 'V-FMI-3P', { source: 'morpheus' });
    expect(lacks(listed('χαροῦνται', [morpheus]), ['χαίρω V-FMI-3P', 'χαίρω V-2FPI-3P'])).toEqual([]);
    expect(lacks(listed('ἐπιχαροῦνται', [cand('ἐπιχαίρω', 'V-FMI-3P', { source: 'morpheus' })]), ['ἐπιχαίρω V-2FPI-3P'])).toEqual([]);
    expect(keys(listed('ἐξαρεῖται')).filter((k) => k.includes('V-2FPI'))).toEqual([]);
  });

  it('the liquid aorist subjunctive with its accent before the ending is the active (ἐκφάνωσιν), not the passive', () => {
    expect(keys(listed('ἐκφάνωσιν')).filter((k) => k.includes('V-2APS'))).toEqual([]);
    expect(keys(listed('ἐπιχάρωσιν')).filter((k) => k.includes('V-2APS'))).toEqual([]);
  });

  it('ἐμπεσοῦμαι (2Sa.24:14#11) is ἐμπίπτω in the middle and, as TAGNT has the verb\'s future, the deponent', () => {
    expect(lacks(listed('ἐμπεσοῦμαι', [cand('ἐμπίπτω', 'V-FMI-1S', { source: 'morpheus' })]), ['ἐμπίπτω V-FMI-1S', 'ἐμπίπτω V-FDI-1S'])).toEqual([]);
  });

  it('a form of a different verb is not read as a participle of the verbs above (διοικῶν is not διϊκνέομαι; a noun in -μενος is none)', () => {
    expect(keys(listed('διοικῶν'))).not.toContain(nfc('διϊκνέομαι V-2AAP-NSM'));
    expect(paradigmReadings('ἀνθρώπων', [], lexicon).add.filter((a) => a.morph.startsWith('V-P'))).toEqual([]);
  });
});

// Story mw-u2w5klk.946, a fold of .823, .909, .910, .939, .944, .850 and .812: the verb forms whose paradigm rule was missing or too narrow.
describe('the perfect participle with an augment inside its prefix or a reduplication of its own (mw-u2w5klk.823)', () => {
  it.each([
    ['παρηλλαγμένον', '2Ma.3:16#18', 'παραλλάσσω'],
    ['διεγνωσμένον', '2Ma.3:23#5', 'διαγινώσκω'],
    ['κεκαθερισμένον', '2Ma.14:36#14', 'καθαρίζω'],
    ['τεθωρακισμένον', '1Ma.6:43#9', 'θωρακίζω'],
    ['ηὐλογημένον', '1En.26:1#12', 'εὐλογέω'],
    ['ἐπαπεσταλμένων', 'Wis.16:3#10', 'ἐπαποστέλλω'],
  ])('%s (%s) is a perfect participle of %s', (form, _ref, lemma) => {
    expect(keys(listed(form)).filter((k) => k.startsWith(nfc(`${lemma} V-R`)) && k.includes('P-'))).not.toEqual([]);
  });

  it('κατηραμένον (Wis.12:11#4), the perfect of the deponent καταράομαι, has the deponent\'s N and P', () => {
    expect(lacks(listed('κατηραμένον'), ['καταράομαι V-RNP-ASM', 'καταράομαι V-RPP-NSN'])).toEqual([]);
  });

  it('a form that is no such participle still lists nothing (a noun in -μένος, an unknown stem)', () => {
    expect(listed('ὑγιαζόμενον')).toEqual([]);
  });
});

describe('the future of a verb the New Testament has, in the Septuagint\'s spelling (mw-u2w5klk.909, .944)', () => {
  it('ἐπιλήμψονται (Zec.14:13#13) is the future of ἐπιλαμβάνω, middle and deponent, in the spelling with μ', () => {
    expect(lacks(listed('ἐπιλήμψονται'), ['ἐπιλαμβάνω V-FMI-3P', 'ἐπιλαμβάνω V-FDI-3P'])).toEqual([]);
  });

  it('the future participle in -λημψόμενος is the verb\'s too (ἀντιλημψόμενος, λημψόμενος)', () => {
    expect(lacks(listed('λημψόμενος'), ['λαμβάνω V-FMP-NSM', 'λαμβάνω V-FDP-NSM'])).toEqual([]);
  });

  it('φανοῦνται (Pro.24:40#5) is φαίνω\'s contracted future, V-FDI as TAGNT codes φανεῖται (1Pe.4:18), beside the middle, and not the second future passive', () => {
    expect(lacks(listed('φανοῦνται'), ['φαίνω V-FMI-3P', 'φαίνω V-FDI-3P'])).toEqual([]);
    expect(lacks(listed('ἐπιφανοῦμαι'), ['ἐπιφαίνω V-FMI-1S', 'ἐπιφαίνω V-FDI-1S'])).toEqual([]);
    expect(lacks(listed('ἀναφανεῖται'), ['ἀναφαίνω V-FDI-3S'])).toEqual([]);
    expect(keys(listed('φανοῦνται')).filter((k) => k.includes('V-2FPI'))).toEqual([]);
    // the second future passive is the form in -ήσεται, which TAGNT codes V-2FPI (Mat.24:30)
    expect(lacks(listed('φανήσεται'), ['φαίνω V-2FPI-3S'])).toEqual([]);
  });
});

describe("Morpheus's variant headword is offered with the dictionary's (mw-u2w5klk.910)", () => {
  it('καταλελοιπότες (Zec.11:17#7) lists καταλείπω beside the καταλιμπάνω Morpheus gives', () => {
    const morpheus = ['V-2RAP-NPM', 'V-RAP-NPM'].map((m) => cand('καταλιμπάνω', m, { source: 'morpheus' }));
    expect(lacks(listed('καταλελοιπότες', morpheus), ['καταλιμπάνω V-2RAP-NPM', 'καταλείπω V-2RAP-NPM', 'καταλείπω V-RAP-NPM'])).toEqual([]);
  });

  it('the other variants of Morpheus (ἑψάω, ἐξαείρω, κυκλάζω) are offered under the headword TBESG has', () => {
    expect(lacks(listed('ἑψήσεις', [cand('ἑψάω', 'V-FAI-2S', { source: 'morpheus' })]), ['ἕψω V-FAI-2S'])).toEqual([]);
    expect(lacks(listed('ἐξαρεῖ', [cand('ἐξαείρω', 'V-FAI-3S', { source: 'morpheus' })]), ['ἐξαίρω V-FAI-3S'])).toEqual([]);
    expect(lacks(listed('κυκλάσεις', [cand('κυκλάζω', 'V-FAI-2S', { source: 'morpheus' })]), ['κυκλόω V-FAI-2S'])).toEqual([]);
  });
});

describe("a variant headword a rule reads is offered with the dictionary's too (mw-u2w5klk.965)", () => {
  // Morpheus's analysis of the form is the same lemma and parsing as the ending rules' candidate (weighMorpheus adds nothing then), so the candidate has no `source` (2Sa.5:21#2)
  const withCache = (form: string, candidates: WordCandidate[], ...analyses: Array<[string, string]>): Reading[] => {
    const morpheus: MorpheusCache = new Map([[morpheusKey(nfc(form)), { analyses: analyses.map(([lemma, code]) => ({ lemma: nfc(lemma), code })), unmapped: 0 }]]);
    const word: PendingWord = { ref: 'x', candidates, notes: ['not in the New Testament: for the parser'] };
    return completeReadings([word], () => nfc(form), morpheus, parser, {})[0].candidates.filter((c) => !c.hidden);
  };

  it('καταλιμπάνουσιν (2Sa.5:21#2), read by a rule as καταλιμπάνω V-PAI-3P and by Morpheus alike, lists καταλείπω V-PAI-3P', () => {
    const readings = withCache('καταλιμπάνουσιν', [cand('καταλιμπάνω', 'V-PAI-3P'), cand('καταλιμπάνω', 'V-PAP-DPM')], ['καταλιμπάνω', 'V-PAI-3P']);
    expect(lacks(readings, ['καταλιμπάνω V-PAI-3P', 'καταλείπω V-PAI-3P'])).toEqual([]);
  });

  it('ἐνκαταλιμπανόντων (Psa.118:53#7), which Morpheus has no entry for, lists ἐγκαταλείπω V-PAP-GPM beside the rule\'s ἐγκαταλιμπάνω', () => {
    expect(lacks(listed('ἐνκαταλιμπανόντων', [cand('ἐγκαταλιμπάνω', 'V-PAP-GPM')]), ['ἐγκαταλιμπάνω V-PAP-GPM', 'ἐγκαταλείπω V-PAP-GPM'])).toEqual([]);
  });
});

describe('the second aorist subjunctive in -ῶσιν of a stem the rules cannot guess, without Morpheus (mw-u2w5klk.939)', () => {
  it.each([
    ['κατασφαγῶσιν', '1En.10:12#3', 'κατασφάζω V-2APS-3P'],
    ['ταφῶσιν', '1En.22:10#9', 'θάπτω V-2APS-3P'],
    ['κατακρυβῶσιν', 'Amo.9:2#2', 'κατακρύπτω V-2APS-3P'],
    ['ῥαγῶσιν', 'Isa.5:27#20', 'ῥήγνυμι V-2APS-3P'],
    ['κατορυγῶσιν', 'Jer.32:19#21', 'κατορύσσω V-2APS-3P'],
    ['σαπῶσιν', 'Job.33:21#3', 'σήπω V-2APS-3P'],
    ['θῶσιν', 'Isa.27:9#18', 'τίθημι V-2AAS-3P'],
    ['ὑποστῶσιν', 'Psa.139:11#16', 'ὑφίστημι V-2AAS-3P'],
    ['καταγνῶσιν', 'Deu.25:1#17', 'καταγινώσκω V-2AAS-3P'],
  ])('%s (%s) is %s', (form, _ref, wanted) => {
    expect(lacks(listed(form), [wanted])).toEqual([]);
  });
});

describe("a compound's aorist without its augment, and the aorists the listing lacked (mw-u2w5klk.850, .812)", () => {
  it('ἐξαποστείλατε (Jer.41:16#20) is the aorist indicative second plural beside the imperative', () => {
    expect(lacks(listed('ἐξαποστείλατε', [cand('ἐξαποστέλλω', 'V-AAM-2P')]), ['ἐξαποστέλλω V-AAM-2P', 'ἐξαποστέλλω V-AAI-2P'])).toEqual([]);
  });

  it('a compound\'s aorist imperative has the augmentless indicative beside it, a simple verb\'s has none (λύσατε is only the imperative)', () => {
    expect(keys(listed('ἀποστείλατε', [cand('ἀποστέλλω', 'V-AAM-2P')]))).toContain(nfc('ἀποστέλλω V-AAI-2P'));
    expect(keys(listed('δήσατε', [cand('δέω', 'V-AAM-2P')]))).not.toContain(nfc('δέω V-AAI-2P'));
  });

  it('ἐνέγκετε (Neh.8:15#21) is the second aorist imperative of φέρω, ἀποδόσθαι (Neh.10:31#16) the second aorist middle infinitive of ἀποδίδωμι', () => {
    expect(lacks(listed('ἐνέγκετε'), ['φέρω V-2AAM-2P'])).toEqual([]);
    expect(lacks(listed('ἀποδόσθαι'), ['ἀποδίδωμι V-2AMN'])).toEqual([]);
  });
});

describe('the rest of the fold\'s sweep: verb forms of the same shapes (mw-u2w5klk.946)', () => {
  it.each([
    ['συντετελεσμένων', 'Jdt.15:4#19', 'συντελέω V-RPP-GPM'],
    ['περιβεβλημένων', 'Epj.1:11#9', 'περιβάλλω V-RPP-GPF'],
    ['στίλψωσιν', 'Epj.1:23#16', 'στίλβω V-AAS-3P'],
    ['λογιεῖται', 'Sir.29:6#8', 'λογίζομαι V-FMI-3S'],
    ['λογιοῦνται', 'Dat.11:25#34', 'λογίζομαι V-FDI-3P'],
    ['ἀφηγεῖται', '2Ma.14:6#7', 'ἀφηγέομαι V-PNI-3S'],
  ])('%s (%s) is read from its verb: %s', (form, _ref, wanted) => {
    expect(lacks(listed(form), [wanted])).toEqual([]);
  });

  it('a second aorist stem of two letters is no verb\'s (ἀνῶμεν, Jer.27:7#12, is no ἄνω), and a parsing Morpheus gives is left to Morpheus (συνψηθῶσιν, Jer.29:21#22)', () => {
    expect(keys(listed('ἀνῶμεν')).filter((k) => k.includes('ἄνω'))).toEqual([]);
    const morpheus = cand('συνέψω', 'V-APS-3P', { source: 'morpheus' });
    expect(keys(listed('συνψηθῶσιν', [morpheus])).filter((k) => k.includes('συμψάω'))).toEqual([]);
  });

  it('the readings the fold adds leave a form with its own reading alone (κατηραμένον is no καθαρίζω; a present form in -εῖται keeps its readings)', () => {
    expect(keys(listed('κατηραμένον')).filter((k) => k.includes('καθαρίζω'))).toEqual([]);
    expect(keys(listed('ἀφηγεῖται', [cand('ἀφηγέομαι', 'V-PNI-3S')]))).toEqual([nfc('ἀφηγέομαι V-PNI-3S')]);
  });
});

describe('nine subjunctives in -ῶσιν and -σωσιν of verbs the New Testament lacks, without Morpheus (mw-u2w5klk.956)', () => {
  it.each([
    ['ξωογονήσωσιν', '2Ki.7:4#32', 'ζωογονέω V-AAS-3P'],
    ['συνποιῶσιν', '1Es.6:27#9', 'συμποιέω V-PAS-3P'],
    ['ὑπαγορεύσωσιν', '1Es.6:29#21', 'ὑπαγορεύω V-AAS-3P'],
    ['διεραυνῶσιν', 'Wis.13:7#7', 'διεραυνάω V-PAI-3P'],
    ['διεραυνῶσιν', 'Wis.13:7#7', 'διεραυνάω V-PAS-3P'],
    ['ἐπευθυμήσωσιν', 'Wis.18:6#13', 'ἐπευθυμέω V-AAS-3P'],
    ['ἐπιπροσθῶσιν', 'Sip.1:10#2', 'ἐπιπροσθέω V-PAS-3P'],
    ['ἐπεκχυθῶσιν', 'Jdt.15:4#23', 'ἐπεκχέω V-APS-3P'],
    ['περιστήσωσιν', 'Epj.1:36#7', 'περιΐστημι V-AAS-3P'],
    ['μετεγερθῶσιν', '1En.22:13#40', 'μετεγείρω V-APS-3P'],
  ])('%s (%s) is %s', (form, _ref, wanted) => {
    expect(lacks(listed(form), [wanted])).toEqual([]);
  });

  it('a Greek ξω- is Swete\'s misprint of ζω- only for a form with no reading, and a contracted -ῶσιν is a present subjunctive only of a verb the lexicon has', () => {
    expect(keys(listed('ξωογονήσωσιν', [cand('ἄλλο', 'V-AAS-3P')])).filter((k) => k.includes('ζωογονέω'))).toEqual([]);
    expect(keys(listed('ποιῶσιν')).filter((k) => k.includes('ποιέω'))).toEqual([nfc('ποιέω V-PAS-3P')]);
    expect(keys(listed('βλαβῶσιν')).filter((k) => k.includes('V-PAS'))).toEqual([]);
  });
});

describe('thirteen perfect passive participles in -μένον and -μένων, without Morpheus (mw-u2w5klk.963)', () => {
  it.each([
    ['πεφιλοπονημένων', 'Sip.1:12#7', 'φιλοπονέω V-RPP-GPM'],
    ['ἐσκευασμένον', 'Sir.49:1#6', 'σκευάζω V-RPP-ASM'],
    ['καθυφασμένων', 'Jdt.10:21#23', 'καθυφαίνω V-RPP-GPF'],
    ['ἀπεκταμμένων', '1Ma.5:51#24', 'ἀποκτείνω V-RPP-GPM'],
    ['διενηνεγμένων', '2Ma.4:39#30', 'διαφέρω V-RPP-GPM'],
    ['ὑπογεγραμμένον', '2Ma.11:17#10', 'ὑπογράφω V-RPP-ASM'],
    ['ἐρρωμένων', '3Ma.1:4#9', 'ῥώννυμι V-RPP-GPM'],
    ['προαποδεδιγμένων', '3Ma.2:25#14', 'προαποδείκνυμι V-RPP-GPM'],
    ['μεμηχανημένων', '3Ma.5:28#12', 'μηχανάομαι V-RNP-GPM'],
    ['ἀποδεδιγμένων', '3Ma.5:31#20', 'ἀποδείκνυμι V-RPP-GPM'],
    ['προσεσημαμμένων', '3Ma.5:47#27', 'προσημαίνω V-RPP-GPM'],
    ['ἐβδελυγμένων', '3Ma.6:9#15', 'βδελύσσομαι V-RNP-GPM'],
    ['ἀπηγορευμένων', '4Ma.1:34#11', 'ἀπαγορεύω V-RPP-GPM'],
  ])('%s (%s) is %s', (form, _ref, wanted) => {
    expect(lacks(listed(form), [wanted])).toEqual([]);
  });

  it('a perfect stem in -ασ- or -αμ- is a verb in -αίνω only for a verb the lexicon has, and a perfect in -γμ- is a verb in -κνυμι the same way', () => {
    expect(keys(listed('καθυφασμένων')).filter((k) => k.includes('καθυφαίνω'))).not.toEqual([]);
    expect(keys(listed('ἐσημαμμένων')).filter((k) => k.includes('αίνω'))).toEqual([]);
    expect(keys(listed('ἐδεδιγμένων')).filter((k) => k.includes('δείκνυμι'))).toEqual([]);
  });

  it('a stem in -υμ- is a verb in -ύνω (μεμακρυμμένου, Psa.55:1#11), and neither a stem in -εμ- is a verb in -ένω (πεπεμμένην is no πένομαι) nor an ἐκ- before -κτ- a verb that begins with κτ- (ἐκτεταμένον is no κτάομαι)', () => {
    expect(lacks(listed('μεμακρυμμένου'), ['μακρύνω V-RPP-GSM'])).toEqual([]);
    expect(keys(listed('πεπεμμένην')).filter((k) => k.includes('πένομαι'))).toEqual([]);
    expect(keys(listed('ἐκτεταμένον')).filter((k) => k.includes('κτάομαι'))).toEqual([]);
  });
});

describe('the six guess rows of ἐγκαταλείπω in Jeremiah and Nehemiah have a reading in the listing (mw-u2w5klk.957)', () => {
  it.each([
    ['ἐνκαταλιπεῖν', 'Jer.9:13#8', ['ἐγκαταλείπω V-2AAN']],
    ['ἐνκατελίπομεν', 'Jer.9:19#12 and Neh.5:10#16', ['ἐγκαταλείπω V-2AAI-1P']],
    ['Ἐνκαταλέλοιπα', 'Jer.12:7#1', ['ἐγκαταλείπω V-RAI-1S', 'ἐγκαταλείπω V-2RAI-1S']],
    ['ἐνκαταλίπωμεν', 'Jer.28:9#7', ['ἐγκαταλείπω V-2AAS-1P']],
    ['ἐνκαταλείψομεν', 'Neh.10:39#40', ['ἐγκαταλείπω V-FAI-1P']],
  ])('%s (%s) lists %j', (form, _ref, wanted) => {
    expect(lacks(listed(form), wanted)).toEqual([]);
  });

  it('the same words with the nasal assimilated (the New Testament\'s spelling) are read the same', () => {
    expect(lacks(listed('ἐγκαταλιπεῖν'), ['ἐγκαταλείπω V-2AAN'])).toEqual([]);
    expect(lacks(listed('ἐγκατελίπομεν'), ['ἐγκαταλείπω V-2AAI-1P'])).toEqual([]);
    expect(lacks(listed('ἐγκαταλέλοιπα'), ['ἐγκαταλείπω V-RAI-1S'])).toEqual([]);
  });

  it('every person of the second aorist indicative and of the perfect is read, and the third plural of the one is the first singular\'s form', () => {
    expect(lacks(listed('ἐγκατέλιπον'), ['ἐγκαταλείπω V-2AAI-1S', 'ἐγκαταλείπω V-2AAI-3P'])).toEqual([]);
    expect(lacks(listed('ἐνκατέλιπες'), ['ἐγκαταλείπω V-2AAI-2S'])).toEqual([]);
    expect(lacks(listed('ἐνκατέλιπε'), ['ἐγκαταλείπω V-2AAI-3S'])).toEqual([]);
    expect(lacks(listed('ἐνκατελίπετε'), ['ἐγκαταλείπω V-2AAI-2P'])).toEqual([]);
    expect(lacks(listed('ἐνκαταλελοίπασιν'), ['ἐγκαταλείπω V-RAI-3P'])).toEqual([]);
  });

  it('a form of no such verb lists no verb: the present infinitive in -ειν, a word with no compound in the lexicon, a lone augment', () => {
    expect(keys(listed('ἐνκαταλείπειν')).filter((k) => k.includes('V-2AAN'))).toEqual([]);
    expect(keys(listed('ἐνλιπεῖν')).filter((k) => k.includes('V-'))).toEqual([]);
    expect(keys(listed('ἔλιπον')).filter((k) => k.includes('V-'))).toEqual([]);
  });
});
