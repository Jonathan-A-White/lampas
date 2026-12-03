// The Septuagint candidate listing offered a wrong or made-up lemma, or only wrong candidates, instead of the right one (story mw-u2w5klk.449, a fold of .395, .411, .446, .453,
// .456, .464 and the first finding of .443). Each case is a word of the batches the bugs name; the lexicon is TBESG's rows as the real file writes them. A made-up reading is
// `hidden`: still a candidate for a choice an earlier session wrote (applyChoices), not printed in the listing (pending.ts listingLines).
import { describe, expect, it } from 'vitest';
import { NOTE_NO_CANDIDATE, type BookResult, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { completeReadings, shippedLemma } from '../../scripts/lxx/complete';
import { joinChoices } from '../../scripts/lxx/release';
import { applyChoices, readChoices } from '../../scripts/lxx/choices';
import { listingLines } from '../../scripts/lxx/pending';
import { readTbesg } from '../../scripts/lxx/tbesg';
import type { SweteWord } from '../../scripts/lxx/swete';

const nfc = (s: string): string => s.normalize('NFC');
const row = (n: number, lemma: string, pos: string): string => `G${9500 + n}\tG${9500 + n} =\tG${9500 + n}\t${lemma}\tx\tG:${pos}\tgloss\t`;
const lexicon = readTbesg(
  [
    ['ἐνοχλέω', 'V'], ['παρενοχλέω', 'V'], ['ἐκκεντέω', 'V'], ['ἐπέχω', 'V'], ['ὑφαίνω', 'V'], ['διαφαύσκω', 'V'], ['ἁλίσκομαι', 'V'], ['ἐσθίω', 'V'], ['εἰμί', 'V'], ['ὅδε', 'D'],
    ['φρήν', 'N-F'], ['ἐνέδρα', 'N-F'], ['ἔνεδρον', 'N-N'], ['ἀνατολή', 'N-F'], ['σειρά', 'N-F'], ['ἀλέω', 'V'], ['ἄδω', 'V'],
  ]
    .map(([l, p], i) => row(i, l, p))
    .join('\n'),
);
const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
const cand = (lemma: string, morph: string, extra: Partial<WordCandidate> = {}): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['rule: an ending'], ...extra });
const morpheus = (lemma: string, morph: string): WordCandidate => cand(lemma, morph, { support: 0, share: 0, source: 'morpheus', via: ['Morpheus: the second method, a build tool'] });
const complete = (form: string, candidates: WordCandidate[], extra: Parameters<typeof completeReadings>[4] = {}, notes = ['not in the New Testament: for the parser'], previous?: string): PendingWord => {
  const word: PendingWord = { ref: 'Tst.1:2#5', candidates, notes: candidates.length ? notes : [NOTE_NO_CANDIDATE] };
  return completeReadings([word], (ref) => nfc(ref === 'Tst.1:2#5' ? form : (previous ?? '')), undefined, parser, extra)[0] as PendingWord;
};
const shown = (word: PendingWord): string[] => word.candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
const hidden = (word: PendingWord): string[] => word.candidates.filter((c) => c.hidden).map((c) => `${c.lemma} ${c.morph}`);

describe('the listing offers the right lemma, not a made-up one (mw-u2w5klk.449)', () => {
  it('lists εἰμί V-PAI-3S for a form of εἰμί the rules read as a lemma of its own (Dan.4:27#5, .395)', () => {
    const word = completeReadings(
      [{ ref: 'Tst.1:2#5', candidates: [cand('ἐστί', 'V-PAI-1S', { support: 80 }), cand('ἔστω', 'V-PAI-3S', { support: 76 })], notes: ['not in the New Testament: for the parser'] }],
      () => nfc('ἐστὶ'),
      new Map([[nfc('ἐστί'), { analyses: [{ lemma: nfc('εἰμί'), code: 'V-PAI-3S' }], unmapped: 0 }]]),
      parser,
    )[0] as PendingWord;
    expect(shown(word)).toContain(nfc('εἰμί V-PAI-3S'));
  });

  it('hides a prefixed compound written with a hyphen and lists the verb the augmented form is (1Sa.28:15#6 and 1Sa.30:13#29, .411)', () => {
    const a = complete('παρηνώχλησάς', [morpheus('ἀνά-ὀχλέω', 'V-AAI-2S')]);
    expect(shown(a)).toContain(nfc('παρενοχλέω V-AAI-2S'));
    expect(shown(a).some((x) => x.split(' ')[0].includes('-'))).toBe(false);
    expect(hidden(a)).toContain(nfc('ἀνά-ὀχλέω V-AAI-2S'));
    const b = complete('ἠνωχλήθην', [morpheus('ἀνά-ὀχλέω', 'V-API-1S')]);
    expect(shown(b)).toContain(nfc('ἐνοχλέω V-API-1S'));
    expect(shown(b)).not.toContain(nfc('παρενοχλέω V-API-1S'));
  });

  it('joins a hyphenated compound the lexicon has, and lists it', () => {
    const word = complete('ἐκκεντήσαντες', [morpheus('ἐκ-κεντέω', 'V-AAP-NPM')]);
    expect(shown(word)).toContain(nfc('ἐκκεντέω V-AAP-NPM'));
    expect(hidden(word)).toContain(nfc('ἐκ-κεντέω V-AAP-NPM'));
  });

  it('lists ἐσθίω for ἔφαγον beside TAGNT’s own φαγεῖν, which is hidden but still a candidate (1Sa.28:25#11, .411)', () => {
    const word = complete('ἔφαγον', [cand('φαγεῖν', 'V-AAI-3P', { support: 11 }), cand('φαγεῖν', 'V-AAI-1S', { support: 2 })], {}, ['several analyses: for the model']);
    expect(shown(word)).toContain(nfc('ἐσθίω V-AAI-3P'));
    expect(shown(word)).toContain(nfc('ἐσθίω V-AAI-1S'));
    expect(shown(word).some((x) => x.startsWith(nfc('φαγεῖν')))).toBe(false);
    expect(hidden(word)).toContain(nfc('φαγεῖν V-AAI-3P'));
  });

  it('keeps a shipped choice that names a hidden lemma settling its word', () => {
    const word = complete('ἔφαγον', [cand('φαγεῖν', 'V-AAI-3P', { support: 11 })], {}, ['several analyses: for the model']);
    const out = applyChoices([word], readChoices('Tst.1:2#5\tV-AAI-3P\tφαγεῖν\t\n', 'tst-01.tsv'));
    expect(out.refused).toEqual([]);
    // the row still settles its word, and ships the dictionary lemma (mw-u2w5klk.476): one verb, one lemma in the data
    expect(out.chosen.map((w) => `${w.lemma} ${w.morph} ${w.confidence}`)).toEqual([nfc('ἐσθίω V-AAI-3P 0.8')]);
  });

  it('gives ἔφαγον one lemma, ἐσθίω, whether the row names φαγεῖν or ἐσθίω, in a word the listing completed or one it did not (mw-u2w5klk.476)', () => {
    const completed = complete('ἔφαγον', [cand('φαγεῖν', 'V-AAI-3P', { support: 11 })], {}, ['several analyses: for the model']);
    const raw: PendingWord = { ref: 'Tst.1:2#5', candidates: [cand('φαγεῖν', 'V-AAI-3P', { support: 11 })], notes: ['several analyses: for the model'] };
    for (const word of [completed, raw]) {
      for (const named of ['φαγεῖν', 'ἐσθίω']) {
        const out = applyChoices([word], readChoices(`Tst.1:2#5\tV-AAI-3P\t${named}\t\n`, 'tst-01.tsv'));
        expect(out.refused).toEqual([]);
        expect(out.chosen.map((w) => `${w.lemma} ${w.morph} ${w.confidence}`)).toEqual([nfc('ἐσθίω V-AAI-3P 0.8')]);
      }
    }
  });

  it('gives a guess that names φαγεῖν the lemma ἐσθίω too, and leaves another verb as it was (mw-u2w5klk.476)', () => {
    const word = complete('ἔφαγον', [cand('φαγεῖν', 'V-AAI-3P', { support: 11 })], {}, ['several analyses: for the model']);
    const out = applyChoices([word], readChoices('Tst.1:2#5\tV-AAI-1S\tφαγεῖν\tguess\n', 'tst-01.tsv'));
    expect(out.chosen.map((w) => `${w.lemma} ${w.morph} ${w.confidence}`)).toEqual([nfc('ἐσθίω V-AAI-1S 0.4')]);
    expect(shippedLemma('ἐσθίω')).toBe(nfc('ἐσθίω'));
    expect(shippedLemma('δεῖ')).toBe(nfc('δεῖ'));
  });

  it('ships a word layers 1 and 2 settled under TAGNT’s φαγεῖν as ἐσθίω too, the release’s one join (mw-u2w5klk.476)', () => {
    const derived = { ref: 'Tst.1:2#5', lemma: nfc('φαγεῖν'), morph: 'V-AAI-3P', layer: 1 as const, confidence: 1, candidates: [], notes: [] };
    const result = { derived: [derived], pending: [], words: [{ ref: 'Tst.1:2#5' }] } as unknown as BookResult;
    const joined = joinChoices(result, new Map());
    expect(joined.rows.map((w) => w.lemma)).toEqual([nfc('ἐσθίω')]);
  });

  it('lists ἐπέχω V-2AAS-1P for ἐπίσχωμεν and hides ἐπίσχω and the form ἐπώχατο Morpheus gives as a lemma (Jdg.20:28#34, .446)', () => {
    const word = complete('ἐπίσχωμεν', [morpheus('ἐπίσχω', 'V-PAS-1P'), morpheus('ἐπώχατο', 'V-2AAS-1P')]);
    expect(shown(word)).toEqual([nfc('ἐπέχω V-2AAS-1P')]);
    expect(hidden(word).sort()).toEqual([nfc('ἐπίσχω V-PAS-1P'), nfc('ἐπώχατο V-2AAS-1P')].sort());
  });

  it('hides a lemma that is only another ending of the stem of one the lexicon has, under the same parsing, or the form itself as a lemma: ἔνεδρα (Jdg.20:29#6) and ἀνατολάς (.446)', () => {
    const a = complete('ἔνεδρα', [cand('ἐνέδρα', 'N-APF', { support: 2 }), cand('ἔνεδρον', 'N-APN', { support: 65 }), morpheus('ἔνεδρος', 'A-APN')]);
    // ἔνεδρον is TBESG's own neuter (a headword beside ἐνέδρα); the adjective Morpheus adds under the same parsing is the same word
    expect(shown(a)).toEqual(expect.arrayContaining([nfc('ἐνέδρα N-APF'), nfc('ἔνεδρον N-APN')]));
    expect(shown(a).some((x) => x.startsWith(nfc('ἔνεδρος')))).toBe(false);
    expect(hidden(a)).toContain(nfc('ἔνεδρος A-APN'));
    expect(hidden(a).every((x) => x.startsWith(nfc('ἔνεδρος')))).toBe(true);
    const b = complete('ἀνατολάς', [cand('ἀνατολάς', 'N-NSM', { support: 429 }), cand('ἀνατολή', 'N-APF', { support: 46 })]);
    expect(shown(b)).toEqual([nfc('ἀνατολή N-APF')]);
  });

  it('lists the right lemma for a word whose only candidates were wrong (Jdg.16:13#25, 19:3#28, 19:26#23, .443)', () => {
    expect(shown(complete('ὑφάνῃς', [cand('ὑφαίνω', 'V-2APS-2S')]))).toContain(nfc('ὑφαίνω V-AAS-2S'));
    expect(shown(complete('ἥδε', [cand('ἄδω', 'V-IAI-3S')]))).toContain(nfc('ὅδε D-NSF'));
    expect(shown(complete('διαφῶσαι', [morpheus('διά-ἁφάω', 'V-PAP-NPF')]))).toEqual(expect.arrayContaining([nfc('διαφαύσκω V-AAN')]));
    expect(shown(complete('διαφῶσαι', [morpheus('διά-ἁφάω', 'V-PAP-NPF')])).some((x) => x.split(' ')[0].includes('-'))).toBe(false);
  });

  it('lists ἁλίσκομαι for ἁλῷ, φρήν for φρενῶν and ὅδε for οἵδε (Pro.6:30#4, 6:32#6, 4:17#1, .464)', () => {
    expect(shown(complete('ἁλῷ', [cand('ἀλέω', 'V-PAI-1S', { support: 29 })]))).toContain(nfc('ἁλίσκομαι V-2AAS-3S'));
    expect(shown(complete('φρενῶν', [cand('φρενόω', 'V-PAP-NSM', { support: 5 })]))).toEqual(expect.arrayContaining([nfc('φρήν N-GPF')]));
    expect(shown(complete('οἵδε', [cand('εἴδω', 'V-RAI-3S', { support: 20 })]))).toContain(nfc('ὅδε D-NPM'));
  });

  it('offers a noun Morpheus gives in one gender in the article’s gender too: τοὺς ἅλως is masculine (1Sa.23:1#18, .453)', () => {
    const word = complete('ἅλως', [cand('ἅλων', 'N-NSF', { support: 1 }), morpheus('ἅλως', 'N-APF'), morpheus('ἅλως', 'N-NSF')], {}, undefined, 'τοὺς');
    expect(shown(word)).toContain(nfc('ἅλως N-APM'));
    const same = complete('ἅλως', [morpheus('ἅλως', 'N-APF')], {}, undefined, 'τὰς');
    expect(shown(same)).not.toContain(nfc('ἅλως N-APM'));
  });

  it('lists the name Βαρακεί beside the New Testament’s Βαράκ, a different person (2Sa.3:16#12, .456)', () => {
    const word = complete('Βαρακεί', [cand('Βαράκ', 'N-DSM', { support: 13 }), cand('Βαράκ', 'N-GSM', { support: 1 })], { capital: () => true }, ['spelling: i written ei; not in the New Testament: for the parser']);
    expect(shown(word)).toContain(nfc('Βαρακεί N-DSM'));
  });

  it('leaves out a thin common word under a name the form itself spells: Σεειράμ is not σειρά (2Sa.3:26#19, .456)', () => {
    const word = complete('Σεειράμ', [cand('σειρά', 'N-ASF', { support: 1 }), cand('σειρά', 'N-DSF', { support: 1 }), cand('Σεειράμ', 'N-NSM', { support: 0, source: 'form' })], { capital: () => true }, ['spelling: i written ei; not in the New Testament: for the parser']);
    expect(shown(word).some((x) => x.startsWith(nfc('Σεειράμ')))).toBe(true);
    expect(shown(word).some((x) => x.startsWith(nfc('σειρά')))).toBe(false);
  });

  it('prints no hidden candidate in the listing, and "no candidate" where all are hidden', () => {
    const word = complete('ἐπίσχωμεν', [morpheus('ἐπώχατο', 'V-2AAS-1P')]);
    const swete: SweteWord = { ref: 'Tst.1:2#5', verse: 'Tst.1:2', line: 1, display: 'ἐπίσχωμεν', form: 'ἐπίσχωμεν' };
    const lines = listingLines([swete], [word]).join('\n');
    expect(lines).toContain(nfc('ἐπέχω V-2AAS-1P'));
    expect(lines).not.toContain('ἐπώχατο');
    const onlyHidden: PendingWord = { ref: 'Tst.1:2#5', candidates: [morpheus('ἐπώχατο', 'V-2AAS-1P')].map((c) => ({ ...c, hidden: true as const })), notes: [] };
    expect(listingLines([swete], [onlyHidden]).join('\n')).toContain('no candidate');
  });
});
