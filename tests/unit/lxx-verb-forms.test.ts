// The verb forms the Septuagint listing had no right reading for (story mw-u2w5klk.775, a fold of .431, .594, .681, .684 and .694). Each case is one sighting's word, its listing asked as lxx:pending prints it
// (completeReadings over a small TBESG, the readings the ending rules and Morpheus gave as the candidates), and the readings the story's acceptance criteria name must be among them.
//   .431 ἀπεσχήμεθα (1Sa.21:5#12): Morpheus's made-up ἀπό-σχάω has the perfect middle of ἀπέχω; its other tenses are no reading (scripts/lxx/morpheus.ts PERFECT_ONLY_LEMMAS)
//   .594 συνατήσεται (Ecc.9:11#38): συναντάω's future with its ν dropped (paradigm rule 27)
//   .681 ἐγγίζουσι (7b), ἀναμίξαι (the future stem in -ξ- of a verb in -σγω), εἵν (on main already: pinned), ἁλεεῖς (ἁλιεύς, spelled -εεύς)
//   .684 a middle or passive participle in -μενων from its verb (rule 10b): the five words and the sweep's -μενον words
//   .694 ἐμπεσοῦμαι (2Sa.24:14#11): Morpheus's ἐμπίτνω is ἐμπίπτω, and its future is the deponent's too
import { describe, expect, it } from 'vitest';
import { completeReadings, paradigmReadings } from '../../scripts/lxx/complete';
import type { PendingWord, WordCandidate } from '../../scripts/lxx/derive';
import { mapAnalysis, parseAnalysis } from '../../scripts/lxx/morpheus';
import { missingReadings, type Reading } from '../../scripts/lxx/twins';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');

const lexicon = readTbesg(
  [
    ['συναντάω', 'G:V'], ['ἐγγίζω', 'G:V'], ['καλύπτω', 'G:V'], ['ἀλέω', 'G:V'], ['ἁλιεύς', 'G:N-M'], ['ἵν', 'N:N'], ['ἐπανίστημι', 'G:V'], ['καταρρίπτω', 'G:V'], ['ἀφικνέομαι', 'G:V'], ['ἐμπίπτω', 'G:V'], ['ἐπιχαίρω', 'G:V'], ['χαίρω', 'G:V'],
    ['ῥύομαι', 'G:V'], ['κτάομαι', 'G:V'], ['ἐγκαταλείπω', 'G:V'], ['μετατίθημι', 'G:V'], ['ἐπιδείκνυμι', 'G:V'], ['δειλόομαι', ''], ['συμβαίνω', 'G:V'], ['καταδουλόω', 'G:V'],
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
