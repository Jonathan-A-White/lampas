// The Septuagint candidate listing, two findings of mw-u2w5klk.449 left open (story mw-u2w5klk.478): a lemma Morpheus writes with a hyphen that no exact join finds in TBESG
// (ἀπό-καθιστάω for ἀποκαθίστημι, ἐπί-ῥαντίζω for ἐπιρραντίζω) is still listed only as the hyphenated lemma, and the second aorist participle and the imperative -ες of a verb in
// SECOND_AORIST_STEMS (ἐπισχών, ἐπίσχες: ἐπέχω) is offered no verb when Morpheus has none. The lexicon is TBESG's rows as the real file writes them.
import { describe, expect, it } from 'vitest';
import { NOTE_NO_CANDIDATE, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { completeReadings } from '../../scripts/lxx/complete';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');
const row = (n: number, lemma: string, pos: string): string => `G${9600 + n}\tG${9600 + n} =\tG${9600 + n}\t${lemma}\tx\tG:${pos}\tgloss\t`;
const lexicon = readTbesg(
  [
    ['ἀποκαθίστημι', 'V'], ['ἀνίστημι', 'V'], ['κατασκοπέω', 'V'], ['κατάσκοπος', 'N-M'], ['προσκυνέω', 'V'], ['ἐπιρραντίζω', 'V'], ['περιρραντίζω', 'V'], ['ἐγκρατεύομαι', 'V'], ['ἐγκρατέω', 'V'],
    ['ἐκσυρίζω', 'V'], ['ἀφάλλομαι', 'V'], ['ἐπέχω', 'V'], ['ἀπέχω', 'V'], ['λαμβάνω', 'V'], ['ἐπιλαμβάνω', 'V'], ['ἔχω', 'V'], ['γίνομαι', 'V'], ['συγγενής', 'A'], ['ἰσχύς', 'N-F'], ['ἐξερευνάω', 'V'],
  ]
    .map(([l, p], i) => row(i, l, p))
    .join('\n'),
);
const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
const morpheus = (lemma: string, morph: string): WordCandidate => ({ lemma: nfc(lemma), morph, support: 0, share: 0, via: ['Morpheus: the second method, a build tool'], source: 'morpheus' });
const complete = (form: string, candidates: WordCandidate[]): PendingWord => {
  const word: PendingWord = { ref: 'Tst.1:2#5', candidates, notes: candidates.length ? ['not in the New Testament: for the parser'] : [NOTE_NO_CANDIDATE] };
  return completeReadings([word], () => nfc(form), undefined, parser)[0] as PendingWord;
};
const shown = (word: PendingWord): string[] => word.candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);

describe('a hyphenated lemma is joined to the verb TBESG has under another ending (mw-u2w5klk.478)', () => {
  it.each([
    ['ἀπεκαθίστων', 'ἀπό-καθιστάω', 'V-IAI-1S', 'ἀποκαθίστημι'],
    ['ἀνιστᾷ', 'ἀνά-ἱστάω', 'V-PAI-3S', 'ἀνίστημι'],
    ['κατεσκόπευεν', 'κατά-σκοπεύω', 'V-IAI-3S', 'κατασκοπέω'],
    ['προσκεκυνήκασιν', 'πρόσ-κυνάω', 'V-RAI-3P', 'προσκυνέω'],
    ['ἐπιραντισθῇ', 'ἐπί-ῥαντίζω', 'V-APS-3S', 'ἐπιρραντίζω'],
    ['περιεραντίσθη', 'περί-ῥαντίζω', 'V-API-3S', 'περιρραντίζω'],
    ['ἐνεκρατευσάμην', 'ἐν-κρατεύω', 'V-AMI-1S', 'ἐγκρατεύομαι'],
    ['ἀφήλαντο', 'ἀπό-ἅλλομαι', 'V-AMI-3P', 'ἀφάλλομαι'],
    ['ἐξηραύνησεν', 'ἐκ-ἐραυνάω', 'V-AAI-3S', 'ἐξερευνάω'],
  ])('%s: %s is %s', (form, hyphenated, morph, lemma) => {
    const word = complete(form, [morpheus(hyphenated, morph)]);
    expect(shown(word)).toContain(nfc(`${lemma} ${morph}`));
    expect(shown(word).some((x) => x.split(' ')[0].includes('-'))).toBe(false);
    expect(word.candidates.some((c) => c.hidden && c.lemma === nfc(hyphenated))).toBe(true);
  });

  it('keeps the hyphenated lemma as the only hint when the lexicon has no verb of that stem, and does not take a derived verb for it (ἐξέσυρεν is not ἐκσυρίζω)', () => {
    expect(shown(complete('ἐξέσυρεν', [morpheus('ἐκ-σύρω', 'V-AAI-3S')]))).toEqual([nfc('ἐκ-σύρω V-AAI-3S')]);
  });
});

describe('the second aorist participle and imperative of a verb whose stem the rules cannot guess (mw-u2w5klk.478)', () => {
  it('lists ἐπέχω V-2AAP-NSM for ἐπισχών, with no Morpheus (Gen.8:10#2)', () => {
    expect(shown(complete('ἐπισχὼν', []))).toContain(nfc('ἐπέχω V-2AAP-NSM'));
  });

  it('lists the other cases of the participle and the compound of another verb', () => {
    expect(shown(complete('ἐπισχόντες', []))).toContain(nfc('ἐπέχω V-2AAP-NPM'));
    expect(shown(complete('ἐπισχοῦσα', []))).toContain(nfc('ἐπέχω V-2AAP-NSF'));
    expect(shown(complete('ἐπιλαβόμενος', []))).toContain(nfc('ἐπιλαμβάνω V-2AMP-NSM'));
    expect(shown(complete('λαβών', []))).toContain(nfc('λαμβάνω V-2AAP-NSM'));
  });

  it('lists ἐπέχω V-2AAM-2S for ἐπίσχες (Job.18:2#5), and not for the aorist indicative ἐπέσχες', () => {
    expect(shown(complete('ἐπίσχες', []))).toContain(nfc('ἐπέχω V-2AAM-2S'));
    expect(shown(complete('ἐπέσχες', [])).some((x) => x.startsWith(nfc('ἐπέχω V-2AAM')))).toBe(false);
  });

  it('does not read a noun or an adjective that ends in the same letters as a participle (συγγενῶν, ἰσχύων)', () => {
    expect(shown(complete('συγγενῶν', [])).some((x) => x.includes('V-2A'))).toBe(false);
  });
});
