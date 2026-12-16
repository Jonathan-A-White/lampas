// The Septuagint listing's noun forms (scripts/lxx/complete.ts; story mw-u2w5klk.630, a fold of .617, .468, .628, .629 and .434): the cases a neuter shares, the dative plural of a noun in -μα that TBESG
// lacks, of a stem in -ντ- or -ν- (ἐλέφανσιν, ἄρνασι), the accusative of a noun in -σις TBESG heads with another part of speech, and the feminine of Μαδιάν. Each case is a form the listing left with no
// reading, or with one case of a neuter's one form. Never the network: a fake TBESG slice and completeReadings, as tests/unit/lxx-morpheus.test.ts reads the other nominal rules.
import { describe, expect, it } from 'vitest';
import { NOTE_NO_CANDIDATE, type WordCandidate } from '../../scripts/lxx/derive';
import { completeReadings, nominalTwinReadings } from '../../scripts/lxx/complete';
import { readTbesg } from '../../scripts/lxx/tbesg';
import { twinGaps } from '../../scripts/lxx/twins';

const nfc = (s: string): string => s.normalize('NFC');
const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['a rule'], ...extra });
const row = (n: number, lemma: string, pos: string): string => `G${9500 + n}\tG${9500 + n} =\tG${9500 + n}\t${lemma}\tx\t${pos ? `G:${pos}` : ''}\tgloss\t`;

const lexicon = readTbesg(
  [
    ['ἐλέφας', 'N-M'], ['ἀρήν', 'N-M'], ['μάστιξ', 'N-F'], ['ὀλίσθημα', 'N-N'], ['γένημα', ''], ['ἀνθομολόγησις', 'V'], ['ἔγκτησις', 'N'], ['ἕνωσις', ''], ['ἔκθεσις', 'N-F'], ['δύω', 'V'], ['λύω', 'V'], ['γίνομαι', 'V'], ['πείθω', 'V'], ['ἀπολλύω', 'V'], ['συνίημι', 'V'], ['ἀφίημι', 'V'], ['ἔρχομαι', 'V'], ['συστρέφω', 'V'], ['ἀληθής', 'A'], ['ποιμήν', 'N-M'], ['παραγίνομαι', 'V'], ['ῥίν', 'N-F'], ['στοιχεῖον', 'N-N'], ['ἐνδύω', 'V'], ['φεύγω', 'V'], ['αἰχμάλωτος', 'N-M'],
  ]
    .map(([l, p], i) => row(i, l, p))
    .join('\n'),
);
const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
const listed = (form: string, candidates: WordCandidate[] = []): string[] => {
  const word = { ref: 'x', candidates, notes: candidates.length ? ['not in the New Testament: for the parser'] : [NOTE_NO_CANDIDATE] };
  return completeReadings([word], () => nfc(form), undefined, parser)[0].candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
};

describe('the listing of a neuter: its nominative, accusative and vocative are one form (mw-u2w5klk.617, .468)', () => {
  it('offers the nominative and the vocative beside a neuter singular accusative: ἀνάξιον', () => {
    const got = listed('ἀνάξιον', [cand('ἀνάξιος', 'A-ASN-S')]);
    expect(got).toEqual(expect.arrayContaining([nfc('ἀνάξιος A-NSN-S'), nfc('ἀνάξιος A-VSN-S')]));
  });

  it('offers the accusative and the vocative beside a neuter singular nominative, and each of the three beside a neuter plural vocative', () => {
    expect(listed('ἔργον', [cand('ἔργον', 'N-NSN')])).toEqual(expect.arrayContaining([nfc('ἔργον N-ASN'), nfc('ἔργον N-VSN')]));
    expect(listed('ἔργα', [cand('ἔργον', 'N-VPN')])).toEqual(expect.arrayContaining([nfc('ἔργον N-NPN'), nfc('ἔργον N-APN')]));
  });

  it("reads a participle's neuter accusative as its nominative: γενόμενον (Ecc.3:15#2) is γίνομαι V-2ADP-NSN as it is V-2ADP-ASN", () => {
    expect(listed('γενόμενον', [cand('γίνομαι', 'V-2ADP-ASN')])).toContain(nfc('γίνομαι V-2ADP-NSN'));
    expect(listed('γενόμενον', [cand('γίνομαι', 'V-2ADP-NSN')])).toContain(nfc('γίνομαι V-2ADP-ASN'));
  });

  it("reads a participle's masculine accusative in -μενον as the neuter's too, and one in -ντα or -οτα as the neuter plural's: κινούμενον, ὑπάρχοντα, γεγονότα", () => {
    expect(listed('κινούμενον', [cand('κινέω', 'V-PEP-ASM')])).toEqual(expect.arrayContaining([nfc('κινέω V-PEP-ASN'), nfc('κινέω V-PEP-NSN')]));
    expect(listed('ὑπάρχοντα', [cand('ὑπάρχω', 'V-PAP-ASM')])).toEqual(expect.arrayContaining([nfc('ὑπάρχω V-PAP-APN'), nfc('ὑπάρχω V-PAP-NPN')]));
    expect(listed('γεγονότα', [cand('γίνομαι', 'V-2RAP-ASM')])).toEqual(expect.arrayContaining([nfc('γίνομαι V-2RAP-APN'), nfc('γίνομαι V-2RAP-NPN')]));
    expect(listed('λύσαντα', [cand('λύω', 'V-AAP-ASM')])).toContain(nfc('λύω V-AAP-APN'));
    // a form of neither shape has no neuter beside its masculine
    expect(listed('λόγον', [cand('λέγω', 'V-PAP-ASM')]).some((x) => x.includes('APN') || x.includes('NSN'))).toBe(false);
  });

  it('gives an infinitive no neuter twin: V-2APN is an infinitive, not an accusative plural neuter', () => {
    expect(listed('κοιμηθῆναι', [cand('κοιμάω', 'V-2APN')])).toEqual([nfc('κοιμάω V-2APN')]);
  });

  it("offers a plural vocative's nominative, and not over a parsing another lemma's candidate has (the lemma-less row would be ambiguous)", () => {
    expect(listed('ἔρημοι', [cand('ἐρῆμος', 'A-VPF')])).toContain(nfc('ἐρῆμος A-NPF'));
    expect(listed('ἔρημοι', [cand('ἐρῆμος', 'A-VPF'), cand('ἔρημος', 'A-NPF')]).filter((x) => x.endsWith('A-NPF'))).toEqual([nfc('ἔρημος A-NPF')]);
  });

  it('adds nothing to a masculine, a feminine or a verb, and nothing to a reading it was not given', () => {
    expect(nominalTwinReadings([cand('λόγος', 'N-ASM'), cand('λύω', 'V-PAI-3S')])).toEqual([]);
    expect(nominalTwinReadings([cand('ἔργον', 'N-ASN', { hidden: true })])).toEqual([]);
  });

  it('leaves no twin gap in a listing it completes (the twin guard of mw-u2w5klk.540 reads the same)', () => {
    const word = { ref: 'x', candidates: [cand('σφυροκόπος', 'A-ASN'), cand('ἔργον', 'N-NPN')], notes: ['not in the New Testament: for the parser'] };
    const [done] = completeReadings([word], () => nfc('ἔργον'), undefined, parser);
    expect(twinGaps(done.candidates.filter((c) => !c.hidden))).toEqual([]);
  });
});

describe('the dative plural of a noun the lexicon lacks or has with another part of speech (mw-u2w5klk.628, .629)', () => {
  it('reads a noun in -μα TBESG lacks from the form alone: ὀλισθρήμασιν (Dat.11:21#22), χρώμασιν, ψεύμασιν, ἐπιχειρήμασιν', () => {
    expect(listed('ὀλισθρήμασιν')).toContain(nfc('ὀλίσθρημα N-DPN'));
    expect(listed('χρώμασιν')).toContain(nfc('χρῶμα N-DPN'));
    expect(listed('ψεύμασιν')).toContain(nfc('ψεῦμα N-DPN'));
    expect(listed('ἐπιχειρήμασιν')).toContain(nfc('ἐπιχείρημα N-DPN'));
    expect(listed('ὀλισθρήμασι')).toContain(nfc('ὀλίσθρημα N-DPN'));
  });

  it('reads a noun in -μα TBESG has with no part of speech: γενήμασιν is γένημα N-DPN', () => {
    expect(listed('γενήμασιν')).toContain(nfc('γένημα N-DPN'));
  });

  it('does not read a noun in -μα from the form alone when the word has a candidate or is a name', () => {
    expect(listed('ὀλισθρήμασιν', [cand('ὀλισθρέω', 'V-AAS-3P')]).some((x) => x.includes('N-DPN'))).toBe(false);
    expect(listed('Ὀλισθρήμασιν').some((x) => x.includes('N-DPN'))).toBe(false);
  });

  it('reads the dative plural of a stem in -ντ- that keeps its ν: ἐλέφανσιν (1Ma.1:17#10) is ἐλέφας N-DPM', () => {
    expect(listed('ἐλέφανσιν')).toContain(nfc('ἐλέφας N-DPM'));
    expect(listed('ἐλέφανσι')).toContain(nfc('ἐλέφας N-DPM'));
  });

  it('reads the dative plural of ἀρήν, whose stem is ἀρν-: ἄρνασι (Sir.47:3#12) is ἀρήν N-DPM', () => {
    expect(listed('ἄρνασι')).toContain(nfc('ἀρήν N-DPM'));
    expect(listed('ἄρνασιν')).toContain(nfc('ἀρήν N-DPM'));
  });

  it('reads μάστιγξιν (1Ki.12:11#22), Swete\'s spelling of the dative plural of μάστιξ, as μάστιξ N-DPF', () => {
    expect(listed('μάστιγξιν')).toContain(nfc('μάστιξ N-DPF'));
  });
});

describe('the accusative of a noun in -σις (mw-u2w5klk.628)', () => {
  it('reads a noun TBESG heads with the verb\'s, no or a wrong part of speech: ἀνθομολόγησιν (Sir.17:27#10), ἔγκτησιν, ἕνωσιν', () => {
    expect(listed('ἀνθομολόγησιν')).toContain(nfc('ἀνθομολόγησις N-ASF'));
    expect(listed('ἔγκτησιν')).toContain(nfc('ἔγκτησις N-ASF'));
    expect(listed('ἕνωσιν')).toContain(nfc('ἕνωσις N-ASF'));
  });

  it('reads a noun in -τασιν or -βασιν TBESG lacks from the form alone, its accent not on the α: κατάστασιν (Wis.12:12#25), πρόσβασιν, μετάφρασιν', () => {
    expect(listed('κατάστασίν')).toContain(nfc('κατάστασις N-ASF'));
    expect(listed('πρόσβασιν')).toContain(nfc('πρόσβασις N-ASF'));
    expect(listed('μετάφρασιν')).toContain(nfc('μετάφρασις N-ASF'));
  });

  it('does not read a perfect\'s third plural, a subjunctive or a word with a candidate as a noun: μεμήνασιν, ἐστάκασιν, λύωσιν, ἱστᾶσιν', () => {
    for (const form of ['μεμήνασιν', 'ἑστήκασιν', 'λύωσιν', 'ἱστᾶσιν']) expect(listed(form).some((x) => x.includes('N-ASF')), form).toBe(false);
    expect(listed('κατάστασιν', [cand('καθίστημι', 'V-RAI-3P')]).some((x) => x.includes('N-ASF'))).toBe(false);
  });
});

// Story mw-u2w5klk.847 (from .685): a form accented on the ε of its -έσιν is the dative plural of an adjective in -ής; a noun in -σις is accented before the ε.
describe('the accusative in -σις is not made up for a form accented on its ε (mw-u2w5klk.847)', () => {
  it('lists no N-ASF for ἀτελέσιν (Wis.10:7#10) or ἐκπρεπέσιν (3Ma.3:17#22), only the adjective in -ής', () => {
    for (const [form, lemma] of [['ἀτελέσιν', 'ἀτελής'], ['ἐκπρεπέσιν', 'ἐκπρεπής']]) {
      const got = listed(form);
      expect(got.some((x) => x.includes('N-ASF')), form).toBe(false);
      expect(got, form).toEqual(expect.arrayContaining([nfc(`${lemma} A-DPM`), nfc(`${lemma} A-DPN`), nfc(`${lemma} A-DPF`)]));
    }
  });

  it('keeps N-ASF where the accent is before the ε (ἔκθεσιν, ἐπίσχεσιν) and for a noun in -ησιν (ἐπικράτησιν)', () => {
    expect(listed('ἔκθεσιν')).toContain(nfc('ἔκθεσις N-ASF'));
    expect(listed('ἐπίσχεσιν')).toContain(nfc('ἐπίσχεσις N-ASF'));
    expect(listed('ἐπικράτησιν')).toContain(nfc('ἐπικράτησις N-ASF'));
  });
});

describe('an indeclinable name the Septuagint writes feminine (mw-u2w5klk.434)', () => {
  it('offers Μαδιάν in each case of the feminine beside the masculine: Jdg.6:16#15 Μαδιὰμ is N-ASF', () => {
    const got = listed('Μαδιὰμ', [cand('Μαδιάν', 'N-ASM'), cand('Μαδιάν', 'N-GSM')]);
    expect(got).toEqual(expect.arrayContaining([nfc('Μαδιάν N-ASF'), nfc('Μαδιάν N-GSF')]));
  });
});

// Story mw-u2w5klk.660, a fold of .644, .645, .648, .641 and .637: the endings the participle and -ής rules did not know. Each form is one the listing left with no reading, or without the one wanted.
describe('the participles and the -ής adjectives the listing built no reading for (mw-u2w5klk.660)', () => {
  it('reads the dative plural of a perfect active participle in -όσι(ν) from its stem: γεγονόσι (2Ma.11:1#21), ἀπολωλεκόσιν (Sir.2:14#4), πεποιθόσιν (Dat.3:40#28, Ode.9:40#30)', () => {
    for (const [form, lemma] of [['γεγονόσι', 'γίνομαι'], ['ἀπολωλεκόσιν', 'ἀπολλύω'], ['πεποιθόσιν', 'πείθω'], ['πεποιθόσι', 'πείθω']]) {
      expect(listed(form), form).toEqual(expect.arrayContaining([nfc(`${lemma} V-RAP-DPM`), nfc(`${lemma} V-RAP-DPN`)]));
    }
    // a second perfect (no -κ- before the ending) is TAGNT's V-2RAP too
    expect(listed('γεγονόσι')).toContain(nfc('γίνομαι V-2RAP-DPM'));
    expect(listed('ἀπολωλεκόσιν').some((x) => x.includes('2RAP'))).toBe(false);
  });

  it('reads a regular perfect in -κ- and a compound: λελυκόσιν, συμβεβηκόσιν; and no verb in a noun or an adjective in -οσιν: τέκτοσιν, ἀνελεήμοσιν', () => {
    expect(listed('λελυκόσιν')).toContain(nfc('λύω V-RAP-DPM'));
    expect(listed('παραγεγονόσιν')).toContain(nfc('παραγίνομαι V-2RAP-DPM'));
    for (const form of ['τέκτοσιν', 'ἀνελεήμοσιν', 'γείτοσιν']) expect(listed(form).some((x) => x.includes('V-')), form).toBe(false);
  });

  it('reads the dative plural of an -ής adjective TBESG lacks: δυσμενέσι (3Ma.3:25#33), δαψιλέσι (3Ma.5:2#6) are A-DPM and A-DPN', () => {
    for (const [form, lemma] of [['δυσμενέσι', 'δυσμενής'], ['δαψιλέσι', 'δαψιλής'], ['δαψιλέσιν', 'δαψιλής']]) {
      expect(listed(form), form).toEqual(expect.arrayContaining([nfc(`${lemma} A-DPM`), nfc(`${lemma} A-DPN`), nfc(`${lemma} A-DPF`)]));
    }
    // TBESG has it: the lexicon's lemma; a word with a candidate, a name and a noun's accent (ἔκθεσιν, ἐπίσχεσιν) are not read as an adjective
    expect(listed('ἀληθέσι')).toContain(nfc('ἀληθής A-DPM'));
    expect(listed('δυσμενέσι', [cand('λύω', 'V-PAI-3S')]).some((x) => x.includes('A-DP'))).toBe(false);
    expect(listed('Δυσμενέσι').some((x) => x.includes('A-DP'))).toBe(false);
    expect(listed('ἐπίσχεσιν').some((x) => x.includes('A-DP'))).toBe(false);
  });

  it("reads a participle's genitive plural in -μενων in each gender: συστρεφομένων (Eze.1:13#14) has V-PPP-GPF beside the masculine and the neuter", () => {
    const got = listed('συστρεφομένων', [cand('συστρέφω', 'V-PPP-GPM'), cand('συστρέφω', 'V-PPP-GPN')]);
    expect(got).toContain(nfc('συστρέφω V-PPP-GPF'));
    expect(listed('ἐρχομένων', [cand('ἔρχομαι', 'V-PNP-GPM')])).toEqual(expect.arrayContaining([nfc('ἔρχομαι V-PNP-GPF'), nfc('ἔρχομαι V-PNP-GPN')]));
    // an active participle's feminine is another form (-ουσῶν): ὑπαρχόντων has none
    expect(listed('ὑπαρχόντων', [cand('ὑπάρχω', 'V-PAP-GPM')]).some((x) => x.includes('GPF'))).toBe(false);
  });

  it("reads a participle's neuter nominative in -μενον beside its masculine accusative: ἐρχόμενον (Ecc.11:8#24) is V-PNP-NSN", () => {
    expect(listed('ἐρχόμενον', [cand('ἔρχομαι', 'V-PNP-ASM')])).toContain(nfc('ἔρχομαι V-PNP-NSN'));
    expect(listed('ἐρχόμενον', [cand('ἔρχομαι', 'V-PNP-ASM'), cand('ἔρχομαι', 'V-PNP-ASN')])).toContain(nfc('ἔρχομαι V-PNP-NSN'));
  });

  it('reads the contracted present participle of a verb in -ίημι: συνιοῦσιν (Pro.8:9#4) is συνίημι V-PAP-DPM, V-PAP-DPN, beside its third plural', () => {
    expect(listed('συνιοῦσιν')).toEqual(expect.arrayContaining([nfc('συνίημι V-PAP-DPM'), nfc('συνίημι V-PAP-DPN'), nfc('συνίημι V-PAI-3P')]));
    expect(listed('ἀφιοῦσιν')).toContain(nfc('ἀφίημι V-PAP-DPM'));
    expect(listed('συνιοῦσι')).toContain(nfc('συνίημι V-PAP-DPM'));
    expect(listed('ποιοῦσιν').some((x) => x.includes('ίημι'))).toBe(false);
  });
});

// Story mw-u2w5klk.858: στοιχείωσιν (2Ma.7:22#21) and ῥισίν (Wis.2:2#16) had no candidate in the listing.
describe('the noun in -ωσις and the dative plural of ῥίς the listing built no reading for (mw-u2w5klk.858)', () => {
  it('reads a noun in -ωσις TBESG lacks from the form alone: στοιχείωσιν (2Ma.7:22#21) is στοιχείωσις N-ASF', () => {
    expect(listed('στοιχείωσιν')).toContain(nfc('στοιχείωσις N-ASF'));
    expect(listed('φανέρωσιν')).toContain(nfc('φανέρωσις N-ASF'));
  });

  it("does not read a verb's subjunctive in -ωσιν as a noun: the present of a verb TBESG has, an accent on the ω, an aorist in -σωσιν, a word with a candidate, a name", () => {
    for (const form of ['λύωσιν', 'ἐνδύωσιν', 'ἀποπλανηθῶσιν', 'φυλαχθῶσιν', 'ἀπαλλαγῶσι', 'ἐπευθυμήσωσιν', 'ἐπιθυμήσωσιν', 'ἐκφάνωσιν', 'ἱστᾶσιν']) {
      expect(listed(form).some((x) => x.includes('N-ASF')), form).toBe(false);
    }
    // a word another rule reads is not read as a noun beside it: φύγωσιν (1Ma.10:43#4) is φεύγω's second aorist, αἰχμάλωσιν (Ezr.5:5#8) the dative plural of αἰχμάλωτος
    expect(listed('φύγωσιν').some((x) => x.includes('N-ASF'))).toBe(false);
    expect(listed('φύγωσιν')).toContain(nfc('φεύγω V-2AAS-3P'));
    expect(listed('αἰχμάλωσιν').some((x) => x.includes('N-ASF'))).toBe(false);
    expect(listed('στοιχείωσιν', [cand('λύω', 'V-PAS-3P')]).some((x) => x.includes('N-ASF'))).toBe(false);
    expect(listed('Στοιχείωσιν').some((x) => x.includes('N-ASF'))).toBe(false);
  });

  it('reads the dative plural of ῥίς, whose stem is ῥιν-: ῥισὶν (Wis.2:2#16) is ῥίς N-DPF', () => {
    expect(listed('ῥισὶν')).toContain(nfc('ῥίς N-DPF'));
    expect(listed('ῥισίν')).toContain(nfc('ῥίς N-DPF'));
    expect(listed('ῥισί')).toContain(nfc('ῥίς N-DPF'));
  });

  it('gives ῥισίν no reading when the word has a candidate, or when TBESG has no stem in -ιν for the form', () => {
    expect(listed('ῥισίν', [cand('λύω', 'V-PAI-3S')]).some((x) => x.includes('N-DPF'))).toBe(false);
    expect(listed('κρισίν').some((x) => x.includes('N-DPF'))).toBe(false);
  });
});
