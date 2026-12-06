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
    ['ἐλέφας', 'N-M'], ['ἀρήν', 'N-M'], ['μάστιξ', 'N-F'], ['ὀλίσθημα', 'N-N'], ['γένημα', ''], ['ἀνθομολόγησις', 'V'], ['ἔγκτησις', 'N'], ['ἕνωσις', ''], ['ἔκθεσις', 'N-F'], ['δύω', 'V'], ['λύω', 'V'],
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

describe('an indeclinable name the Septuagint writes feminine (mw-u2w5klk.434)', () => {
  it('offers Μαδιάν in each case of the feminine beside the masculine: Jdg.6:16#15 Μαδιὰμ is N-ASF', () => {
    const got = listed('Μαδιὰμ', [cand('Μαδιάν', 'N-ASM'), cand('Μαδιάν', 'N-GSM')]);
    expect(got).toEqual(expect.arrayContaining([nfc('Μαδιάν N-ASF'), nfc('Μαδιάν N-GSF')]));
  });
});
