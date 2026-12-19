// lxx:rechoose (story mw-u2w5klk.555, a finding of .548): a guess row written when the listing lacked its reading is a chosen row once a later rule offers it. The tool turns each such
// row (0.40, a lemma and a parsing that are now a candidate) into a chosen row (0.80) and leaves every other line byte for byte; a row the model itself marked `guess` stays; with --spellings a row
// whose parsing is a candidate under another spelling of its lemma (Σίν for Σείν, Ἰσμαηλίτης for Ἰσμαηλείτης) takes the listing's spelling too.
// The first part runs on invented words; the second reads the committed rows of Genesis and 1 Samuel against the real derived words (skipped when the git-ignored sources are not on the disk, tests/support/lxx-real-data.ts).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { applyChoices, CONFIDENCE_CHOSEN, isGuess, NOTE_GUESS_CHECKED, readChoiceDir, readChoices } from '../../scripts/lxx/choices';
import { deriveBook, loadInput, train, type DeriveInput, type PendingWord, type Trained, type WordCandidate } from '../../scripts/lxx/derive';
import { readMorpheusCache } from '../../scripts/lxx/morpheus';
import { parsingsOf, READ_KEPT, REFLEXIVE_PERSON, rechooseText, spellingOf } from '../../scripts/lxx/rechoose';
import { lxxRealData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const nfc = (s: string): string => s.normalize('NFC');
const cand = (lemma: string, morph: string): WordCandidate => ({ lemma: nfc(lemma), morph, support: 1, share: 1, via: ['rule'] });
const word = (ref: string, candidates: WordCandidate[], notes: string[] = []): PendingWord => ({ ref, candidates, notes });
const pendingOf = (...words: PendingWord[]): Map<string, PendingWord> => new Map(words.map((w) => [w.ref, w]));
const NO_CANDIDATE = 'guess: the model answered with no candidates';
const OUTSIDE = 'guess: the model chose outside the candidates';
const MARKED = 'guess: marked by the model';
const header = 'ref\tparsing\tlemma\tmark\tconfidence\tnote';
const file = (...rows: string[]): string => [header, ...rows].join('\n') + '\n';

describe('lxx:rechoose turns a guess row the listing now offers into a chosen row', () => {
  const pending = pendingOf(
    word('Gen.1:1#1', [cand('θεός', 'N-NSM')]),
    word('Gen.1:1#2', [cand('ἄνθρωπος', 'N-NSM'), cand('ἄνθρωπος', 'N-ASM')]),
    word('Gen.1:1#3', [cand('λέγω', 'V-PAI-3S')]),
    word('Gen.1:1#4', [cand('ἐγώ', 'P-1GS')]),
    word('Gen.1:1#5', [cand('Σείν', 'N-GSF')]),
  );

  it('rewrites a row whose lemma and parsing are a candidate at 0.80 with no mark and no note', () => {
    const text = file(`Gen.1:1#1\tN-NSM\tθεός\tguess\t0.40\t${NO_CANDIDATE}`);
    const got = rechooseText(text, pending);
    expect(got.text).toBe(file('Gen.1:1#1\tN-NSM\tθεός\t\t0.80\t'));
    expect(got.changed.map((c) => c.ref)).toEqual(['Gen.1:1#1']);
  });

  it('rewrites a row of the outside note the same way, and counts it', () => {
    const got = rechooseText(file(`Gen.1:1#1\tN-NSM\tθεός\tguess\t0.40\t${OUTSIDE}`), pending);
    expect(got.text).toBe(file('Gen.1:1#1\tN-NSM\tθεός\t\t0.80\t'));
    expect(got.changed).toHaveLength(1);
  });

  it('leaves every other line byte for byte: the header, a comment, a blank line, chosen, unsure and guess rows that name no candidate', () => {
    const lines = [
      '# a comment line',
      'Gen.1:1#2\tN-NSM\tἄνθρωπος\t\t0.80\t',
      `Gen.1:1#3\tV-PAI-3S\tλέγω\tunsure\t0.50\tmodel: unsure`,
      `Gen.1:1#5\tN-GSF\tΣαρίν\tguess\t0.40\t${OUTSIDE}`,
    ];
    const text = [header, ...lines, '', `Gen.1:1#1\tN-NSM\tθεός\tguess\t0.40\t${NO_CANDIDATE}`].join('\n') + '\n';
    const got = rechooseText(text, pending);
    expect(got.text).toBe([header, ...lines, '', 'Gen.1:1#1\tN-NSM\tθεός\t\t0.80\t'].join('\n') + '\n');
  });

  it('keeps a row the model itself marked guess, though its reading is a candidate', () => {
    const text = file(`Gen.1:1#1\tN-NSM\tθεός\tguess\t0.40\t${MARKED}`);
    const got = rechooseText(text, pending);
    expect(got.text).toBe(text);
    expect(got.changed).toEqual([]);
    expect(got.marked).toBe(1);
  });

  it('keeps a guess row whose parsing is not a candidate, or whose lemma is another word\'s', () => {
    const text = file(`Gen.1:1#1\tN-ASM\tθεός\tguess\t0.40\t${OUTSIDE}`, `Gen.1:1#3\tV-PAI-3S\tφημί\tguess\t0.40\t${OUTSIDE}`);
    const got = rechooseText(text, pending);
    expect(got.text).toBe(text);
    expect(got.changed).toEqual([]);
  });

  it('keeps a guess row for a word that is not pending', () => {
    const text = file(`Gen.9:9#9\tN-NSM\tθεός\tguess\t0.40\t${NO_CANDIDATE}`);
    expect(rechooseText(text, pending).text).toBe(text);
  });

  it('writes the candidate\'s code for a possessive code of ἐγώ the listing now has as the personal pronoun', () => {
    const got = rechooseText(file(`Gen.1:1#4\tS-1SGSN\tἐγώ\tguess\t0.40\t${OUTSIDE}`), pending);
    expect(got.text).toBe(file('Gen.1:1#4\tP-1GS\tἐγώ\t\t0.80\t'));
  });

  it('writes a file that settles its words at the chosen confidence, none a guess', () => {
    const rows = readChoices(rechooseText(file(`Gen.1:1#1\tN-NSM\tθεός\tguess\t0.40\t${NO_CANDIDATE}`, `Gen.1:1#4\tS-1SGSN\tἐγώ\tguess\t0.40\t${OUTSIDE}`), pending).text);
    const got = applyChoices([...pending.values()], rows);
    expect(got.refused).toEqual([]);
    expect(got.chosen.map((w) => [w.ref, w.lemma, w.morph, w.confidence, isGuess(w)])).toEqual([
      ['Gen.1:1#1', 'θεός', 'N-NSM', CONFIDENCE_CHOSEN, false],
      ['Gen.1:1#4', 'ἐγώ', 'P-1GS', CONFIDENCE_CHOSEN, false],
    ]);
  });

  it('is its own fixed point: a second run changes nothing', () => {
    const once = rechooseText(file(`Gen.1:1#1\tN-NSM\tθεός\tguess\t0.40\t${NO_CANDIDATE}`), pending);
    const twice = rechooseText(once.text, pending);
    expect(twice.text).toBe(once.text);
    expect(twice.changed).toEqual([]);
  });
});

describe('another spelling of the lemma (Σίν for Σείν)', () => {
  const spelt = (guess: string, listed: string): boolean => spellingOf(nfc(guess), nfc(listed));

  it('is the same letters but for ι for ει, the accent where it stood', () => {
    expect(spelt('Σίν', 'Σείν')).toBe(true);
    expect(spelt('Ἰσμαηλίτης', 'Ἰσμαηλείτης')).toBe(true);
    expect(spelt('Ἰσραηλῖτις', 'Ἰσραηλεῖτις')).toBe(true);
    expect(spelt('Ἀβιγαία', 'Ἀβειγαία')).toBe(true);
  });

  it('is a circumflex for the acute on the ι of a name in -ίτις or -ίτης (story mw-u2w5klk.806: Μωαβῖτις, Μωαβεῖτις for the listing\'s Μωαβείτις)', () => {
    expect(spelt('Μωαβῖτις', 'Μωαβείτις')).toBe(true);
    expect(spelt('Μωαβεῖτις', 'Μωαβείτις')).toBe(true);
    expect(spelt('Μωαβῖτις', 'Μωαβεῖτις')).toBe(true);
    expect(spelt('Ἀμμανῖτις', 'Ἀμμανείτις')).toBe(true);
    expect(spelt('Γαλααδεῖτις', 'Γαλααδείτις')).toBe(true);
    expect(spelt('Χανανῖτις', 'Χανανίτις')).toBe(true);
    expect(spelt('Ἰσμαηλῖτης', 'Ἰσμαηλείτης')).toBe(true);
  });

  it('is not another accent, a changed ending, a doubled letter or a name written in lower case', () => {
    expect(spelt('Ὠνάς', 'Ὠνᾶς')).toBe(false);
    expect(spelt('Γαλααδεῖτις', 'Γαλααδεῖτιν')).toBe(false);
    expect(spelt('Μωαβῖτις', 'Μωάβιτις')).toBe(false);
    expect(spelt('Καρμήλιος', 'Καρμηλίος')).toBe(false);
    expect(spelt('ἥκω', 'ἵημι')).toBe(false);
    expect(spelt('Ἀμαληκίτης', 'Ἀμαληκείτος')).toBe(false);
    expect(spelt('Σάρρα', 'Σάρα')).toBe(false);
    expect(spelt('Χούς', 'χοῦς')).toBe(false);
    expect(spelt('Μεσράιμ', 'Μεσράιν')).toBe(false);
  });

  const pending = pendingOf(
    word('Gen.19:4#10', [cand('Σοδομείτης', 'N-NPM')]),
    word('Gen.42:7#20', [cand('ἵημι', 'V-AAI-2P')]),
    word('Gen.38:20#14', [cand('Ὀδολλαμείτος', 'N-GSM')]),
    word('1Sa.26:6#14', [cand('Σαρουία', 'N-GSF')]),
  );
  const text = file(
    `Gen.19:4#10\tN-NPM\tΣοδομίτης\tguess\t0.40\t${OUTSIDE}`,
    `Gen.42:7#20\tV-AAI-2P\tἥκω\tguess\t0.40\t${OUTSIDE}`,
    `Gen.38:20#14\tN-GSM\tὈδολλαμίτης\tguess\t0.40\t${OUTSIDE}`,
    `1Sa.26:6#14\tN-GSF\tΣαρουΐα\tguess\t0.40\t${NO_CANDIDATE}`,
  );

  it('leaves such a row as it is unless asked, and counts it: a diaeresis alone (the ship takes the listing\'s lemma for it) is one too, as the guess shipped its own', () => {
    const got = rechooseText(text, pending);
    expect(got.text).toBe(text);
    expect(got.changed).toEqual([]);
    expect(got.spellings.map((s) => s.ref)).toEqual(['Gen.19:4#10', '1Sa.26:6#14']);
  });

  it('counts a circumflex row of a name in -ίτις as a spelling, and takes the listing\'s lemma when asked (story mw-u2w5klk.806)', () => {
    const pend = pendingOf(word('1Ki.11:1#23', [cand('Μωαβείτις', 'N-APF')]), word('Rut.1:4#5', [cand('Μωαβείτις', 'N-APF')]));
    const rows = file(`1Ki.11:1#23\tN-APF\tΜωαβῖτις\tguess\t0.40\t${NO_CANDIDATE}`, `Rut.1:4#5\tN-APF\tΜωαβεῖτις\tguess\t0.40\t${NO_CANDIDATE}`);
    const plain = rechooseText(rows, pend);
    expect(plain.text).toBe(rows);
    expect(plain.spellings.map((s) => s.ref)).toEqual(['1Ki.11:1#23', 'Rut.1:4#5']);
    const asked = rechooseText(rows, pend, { spellings: true });
    expect(asked.text).toBe(file('1Ki.11:1#23\tN-APF\tΜωαβείτις\t\t0.80\t', 'Rut.1:4#5\tN-APF\tΜωαβείτις\t\t0.80\t'));
  });

  it('takes the listing\'s spelling when asked, and no other row', () => {
    const got = rechooseText(text, pending, { spellings: true });
    expect(got.text).toBe(
      file('Gen.19:4#10\tN-NPM\tΣοδομείτης\t\t0.80\t', `Gen.42:7#20\tV-AAI-2P\tἥκω\tguess\t0.40\t${OUTSIDE}`, `Gen.38:20#14\tN-GSM\tὈδολλαμίτης\tguess\t0.40\t${OUTSIDE}`, '1Sa.26:6#14\tN-GSF\tΣαρουία\t\t0.80\t'),
    );
    expect(got.changed.map((c) => c.ref)).toEqual(['Gen.19:4#10', '1Sa.26:6#14']);
  });
});

describe('a guess row whose parsing the listing offers under another lemma (story mw-u2w5klk.600)', () => {
  // ἥκατε (Gen.42:7#20): the row guessed ἥκω, the listing offers the parsing under ἵημι; ἀντεροῦμεν (Gen.44:16#5) likewise
  const pending = pendingOf(
    word('Gen.42:7#20', [cand('ἥκω', 'V-AAM-2P'), cand('ἵημι', 'V-AAI-2P')]),
    word('Gen.44:16#5', [cand('ἀντερῶ', 'V-FAI-1P')]),
    word('Gen.1:1#5', [cand('Σείν', 'N-GSF')]),
    word('Gen.1:1#6', [cand('θεός', 'N-NSM')]),
  );
  const ἥκατε = `Gen.42:7#20\tV-AAI-2P\tἥκω\tguess\t0.40\t${OUTSIDE}`;
  const ἀντεροῦμεν = `Gen.44:16#5\tV-FAI-1P\tἀντεῖπον\tguess\t0.40\t${OUTSIDE}`;

  it('lists each such row, and rewrites none: which lemma is right is a person\'s to say', () => {
    const text = file(ἥκατε, ἀντεροῦμεν);
    const got = rechooseText(text, pending);
    expect(got.text).toBe(text);
    expect(got.changed).toEqual([]);
    expect(got.others.map((o) => [o.ref, o.listed])).toEqual([
      ['Gen.42:7#20', ['ἵημι']],
      ['Gen.44:16#5', ['ἀντερῶ']],
    ]);
  });

  it('does not list a row a person checked: its note says so, and the row stays a guess', () => {
    const text = file(ἥκατε.replace(OUTSIDE, NOTE_GUESS_CHECKED), ἀντεροῦμεν);
    const got = rechooseText(text, pending);
    expect(got.text).toBe(text);
    expect(got.others.map((o) => o.ref)).toEqual(['Gen.44:16#5']);
  });

  it('does not list a row whose note carries the checked note and then says why the lemma is kept (mw-u2w5klk.878)', () => {
    const text = file(ἥκατε.replace(OUTSIDE, `${NOTE_GUESS_CHECKED}: the listing's ἵημι is another word`), ἀντεροῦμεν);
    const got = rechooseText(text, pending);
    expect(got.text).toBe(text);
    expect(got.others.map((o) => o.ref)).toEqual(['Gen.44:16#5']);
    // a note that only begins like it, or has no reason after it, is not a person's check
    expect(rechooseText(file(ἥκατε.replace(OUTSIDE, `${NOTE_GUESS_CHECKED}ish`)), pending).others).toHaveLength(1);
    expect(rechooseText(file(ἥκατε.replace(OUTSIDE, `${NOTE_GUESS_CHECKED}: `)), pending).others).toHaveLength(1);
  });

  it('does not list a row whose parsing no candidate reads, one the tool rewrites, or one that names another spelling', () => {
    const text = file(
      `Gen.42:7#20\tV-AAI-1S\tἥκω\tguess\t0.40\t${OUTSIDE}`,
      `Gen.1:1#6\tN-NSM\tθεός\tguess\t0.40\t${OUTSIDE}`,
      `Gen.1:1#5\tN-GSF\tΣίν\tguess\t0.40\t${OUTSIDE}`,
    );
    const got = rechooseText(text, pending);
    expect(got.others).toEqual([]);
    expect(got.changed.map((c) => c.ref)).toEqual(['Gen.1:1#6']);
    expect(got.spellings.map((c) => c.ref)).toEqual(['Gen.1:1#5']);
  });

  it('is the same with --spellings: the row is still listed, not rewritten', () => {
    const text = file(ἥκατε);
    const got = rechooseText(text, pending, { spellings: true });
    expect(got.text).toBe(text);
    expect(got.others).toHaveLength(1);
  });

  it('is a note the choices reader and the ship ignore: the row settles its word as it did', () => {
    const rows = readChoices(file(ἥκατε.replace(OUTSIDE, NOTE_GUESS_CHECKED)));
    const got = applyChoices([...pending.values()], rows);
    expect(got.refused).toEqual([]);
    expect(got.chosen.map((w) => [w.ref, w.lemma, w.morph, w.confidence, isGuess(w)])).toEqual([['Gen.42:7#20', 'ἥκω', 'V-AAI-2P', 0.4, true]]);
  });
});

describe('lxx:rechoose leaves a row whose lemma differs from the listing\'s by case alone (story mw-u2w5klk.557)', () => {
  // Jos.12:13#2 Δαβείρ (the name) against the listing's δαβείρ, Psa.90:2#4 ἀντιλήμπτωρ (the common noun) against Ἀντιλήμπτωρ: a chosen row would ship the listing's case, the worse lemma of the two
  const pending = pendingOf(word('Jos.12:13#2', [cand('δαβείρ', 'N-GSF')]), word('Psa.90:2#4', [cand('Ἀντιλήμπτωρ', 'N-NSM')]));
  const text = file(`Jos.12:13#2\tN-GSF\tΔαβείρ\tguess\t0.40\t${OUTSIDE}`, `Psa.90:2#4\tN-NSM\tἀντιλήμπτωρ\tguess\t0.40\t${OUTSIDE}`);

  it('rewrites neither, with or without --spellings, and counts neither as a spelling', () => {
    for (const spellings of [false, true]) {
      const got = rechooseText(text, pending, { spellings });
      expect(got.text).toBe(text);
      expect(got.changed).toEqual([]);
      expect(got.spellings).toEqual([]);
    }
  });
});

describe('lxx:rechoose leaves a row whose reading only the Morpheus cache offers (story mw-u2w5klk.557)', () => {
  // Jos.9:13#17 διαθῶμαι: a chosen row for it is outside the candidates of a host with no cache, and holds the chapter there; as a guess it ships on both
  const morpheus = { ...cand('διατίθημι', 'V-2AMS-1S'), source: 'morpheus' as const };
  const pending = pendingOf(word('Jos.9:13#17', [morpheus]), word('Jos.9:14#1', [cand('θεός', 'N-NSM')]));
  const text = file(`Jos.9:13#17\tV-2AMS-1S\tδιατίθημι\tguess\t0.40\t${OUTSIDE}`, `Jos.9:14#1\tN-NSM\tθεός\tguess\t0.40\t${OUTSIDE}`);

  it('rewrites the row the parser offers and not the one only Morpheus does, and counts the second', () => {
    const got = rechooseText(text, pending);
    expect(got.text).toBe(file(`Jos.9:13#17\tV-2AMS-1S\tδιατίθημι\tguess\t0.40\t${OUTSIDE}`, 'Jos.9:14#1\tN-NSM\tθεός\t\t0.80\t'));
    expect(got.changed.map((c) => c.ref)).toEqual(['Jos.9:14#1']);
    expect(got.cacheOnly).toBe(1);
  });
});

describe('lxx:rechoose reads a choice against its article (story mw-u2w5klk.855, fold of .349.70 .349.71)', () => {
  // Exo.14:7 τὴν ἵππον (the cavalry, feminine): the row chose the masculine the New Testament has; the listing offers the feminine beside it, from Morpheus's cache. Gen.34:13 τῷ Συχέμ: a name of every gender.
  const article = (...pairs: Array<[string, string]>): Map<string, string> => new Map(pairs);
  const horse = [cand('ἵππος', 'N-ASM'), { ...cand('ἵππος', 'N-ASF'), beside: true as const }];
  const morpheusHorse = [cand('ἵππος', 'N-ASM'), { ...cand('ἵππος', 'N-ASF'), beside: true as const, source: 'morpheus' as const }];
  const name = [cand('Συχέμ', 'N-DSM'), cand('Συχέμ', 'N-DSF'), cand('Συχέμ', 'N-DSN')];
  const noFeminine = [cand('ἵππος', 'N-GSM')];

  it('takes the candidate that agrees with the article, the row\'s own case and number kept, at the row\'s confidence', () => {
    const pending = pendingOf(word('Exo.14:7#9', horse), word('Gen.34:13#7', name));
    const text = file('Exo.14:7#9\tN-ASM\tἵππος\t\t0.80\t', 'Gen.34:13#7\tN-DSF\tΣυχέμ\t\t0.80\t');
    const got = rechooseText(text, pending, { parsings: article(['Exo.14:7#8', 'T-ASF'], ['Gen.34:13#6', 'T-DSM']) });
    expect(got.text).toBe(file('Exo.14:7#9\tN-ASF\tἵππος\t\t0.80\t', 'Gen.34:13#7\tN-DSM\tΣυχέμ\t\t0.80\t'));
    expect(got.agreed.map((a) => [a.ref, a.kind])).toEqual([['Exo.14:7#9', 'article'], ['Gen.34:13#7', 'article']]);
    expect(got.disagrees).toEqual([]);
  });

  it('keeps an unsure row unsure, and a guess row a guess', () => {
    const pending = pendingOf(word('Deu.11:4#13', horse), word('Exo.14:7#9', horse));
    const unsure = 'Deu.11:4#13\tN-ASM\tἵππος\tunsure\t0.50\tmodel: unsure';
    const guess = `Exo.14:7#9\tN-ASM\tἵππος\tguess\t0.40\t${MARKED}`;
    const got = rechooseText(file(unsure, guess), pending, { parsings: article(['Deu.11:4#12', 'T-ASF'], ['Exo.14:7#8', 'T-ASF']) });
    expect(got.text).toBe(file(unsure.replace('N-ASM', 'N-ASF'), guess.replace('N-ASM', 'N-ASF')));
  });

  it('writes a guess row for a reading only the Morpheus cache offers, so a host without the cache ships it as the Laptop does', () => {
    const pending = pendingOf(word('Exo.14:7#9', morpheusHorse));
    const got = rechooseText(file('Exo.14:7#9\tN-ASM\tἵππος\t\t0.80\t'), pending, { parsings: article(['Exo.14:7#8', 'T-ASF']) });
    expect(got.text).toBe(file(`Exo.14:7#9\tN-ASF\tἵππος\tguess\t0.40\t${OUTSIDE}`));
    expect(got.agreed).toHaveLength(1);
  });

  it('lists a row no candidate agrees for, "disagrees with its article", and leaves it as it is', () => {
    const pending = pendingOf(word('1Ki.16:9#11', noFeminine));
    const text = file('1Ki.16:9#11\tN-GSM\tἵππος\t\t0.80\t');
    const got = rechooseText(text, pending, { parsings: article(['1Ki.16:9#10', 'T-GSF']) });
    expect(got.text).toBe(text);
    expect(got.agreed).toEqual([]);
    expect(got.disagrees.map((d) => [d.ref, d.kind, d.text])).toEqual([['1Ki.16:9#11', 'article', 'N-GSM ἵππος disagrees with its article T-GSF']]);
  });

  it('leaves a noun that agrees, a noun in another case than its article (a phrase, not claimed), and a word with no article before it', () => {
    const pending = pendingOf(word('Exo.14:7#9', horse), word('Gen.1:1#3', [cand('ἑσπέρα', 'N-GSF'), cand('ἑσπέρα', 'N-GSM')]), word('Gen.1:1#5', horse));
    const text = file('Exo.14:7#9\tN-ASF\tἵππος\t\t0.80\t', 'Gen.1:1#3\tN-GSF\tἑσπέρα\t\t0.80\t', 'Gen.1:1#5\tN-ASM\tἵππος\t\t0.80\t');
    const got = rechooseText(text, pending, { parsings: article(['Exo.14:7#8', 'T-ASF'], ['Gen.1:1#2', 'T-ASN']) });
    expect(got.text).toBe(text);
    expect(got.agreed).toEqual([]);
    expect(got.disagrees).toEqual([]);
  });

  it('leaves a noun that fits one of the genders an ambiguous article form has (a neuter τοῦ before a masculine name: the form is masculine or neuter)', () => {
    const pending = pendingOf(word('2Sa.18:5#19', [cand('Ἀβεσσαλώμ', 'N-GSM'), cand('Ἀβεσσαλώμ', 'N-GSF')]));
    const text = file('2Sa.18:5#19\tN-GSM\tἈβεσσαλώμ\t\t0.80\t');
    const got = rechooseText(text, pending, { parsings: article(['2Sa.18:5#18', 'T-GSN']) });
    expect(got.text).toBe(text);
    expect(got.agreed).toEqual([]);
    expect(got.disagrees).toEqual([]);
  });

  it('takes, for such an article, the gender its parsing says before the other the form may be of', () => {
    const pending = pendingOf(word('Gen.34:13#7', name));
    const got = rechooseText(file('Gen.34:13#7\tN-DSF\tΣυχέμ\t\t0.80\t'), pending, { parsings: article(['Gen.34:13#6', 'T-DSN']) });
    expect(got.text).toBe(file('Gen.34:13#7\tN-DSN\tΣυχέμ\t\t0.80\t'));
  });

  it('leaves an article that is the noun before it repeated (1Sa.24:5 τῆς διπλοΐδος τῆς Σαούλ: the second τῆς is the robe\'s)', () => {
    const pending = pendingOf(word('1Sa.24:5#43', [cand('Σαούλ', 'N-GSM'), cand('Σαούλ', 'N-GSF')]));
    const text = file('1Sa.24:5#43\tN-GSM\tΣαούλ\t\t0.80\t');
    const got = rechooseText(text, pending, { parsings: article(['1Sa.24:5#42', 'T-GSF'], ['1Sa.24:5#41', 'N-GSF']) });
    expect(got.text).toBe(text);
    expect(got.disagrees).toEqual([]);
  });

  it('writes a row the ship settles with the candidate\'s parsing', () => {
    const pending = pendingOf(word('Exo.14:7#9', horse));
    const got = rechooseText(file('Exo.14:7#9\tN-ASM\tἵππος\t\t0.80\t'), pending, { parsings: article(['Exo.14:7#8', 'T-ASF']) });
    const done = applyChoices([...pending.values()], readChoices(got.text));
    expect(done.refused).toEqual([]);
    expect(done.chosen.map((w) => [w.ref, w.morph, w.confidence, isGuess(w)])).toEqual([['Exo.14:7#9', 'N-ASF', CONFIDENCE_CHOSEN, false]]);
  });

  it('is its own fixed point: a second run changes nothing', () => {
    const pending = pendingOf(word('Exo.14:7#9', horse), word('Deu.11:4#13', morpheusHorse), word('1Ki.16:9#11', noFeminine));
    const parsings = article(['Exo.14:7#8', 'T-ASF'], ['Deu.11:4#12', 'T-ASF'], ['1Ki.16:9#10', 'T-GSF']);
    const once = rechooseText(file('Exo.14:7#9\tN-ASM\tἵππος\t\t0.80\t', 'Deu.11:4#13\tN-ASM\tἵππος\t\t0.80\t', '1Ki.16:9#11\tN-GSM\tἵππος\t\t0.80\t'), pending, { parsings });
    const twice = rechooseText(once.text, pending, { parsings });
    expect(twice.text).toBe(once.text);
    expect(twice.agreed).toEqual([]);
    expect(twice.disagrees.map((d) => d.ref)).toEqual(['1Ki.16:9#11']);
  });
});

describe('lxx:rechoose does not list a noun its article was never the noun\'s (story mw-u2w5klk.898, the 21 rows .855 left)', () => {
  const parsings = (...pairs: Array<[string, string]>): Map<string, string> => new Map(pairs);
  const sinai = [cand('Σινᾶ', 'N-DSN'), cand('Σινᾶ', 'N-GSN')];

  it('leaves a noun after an article repeated from an adjective used as a noun (Num.1:1 ἐν τῇ ἐρήμῳ τῇ Σεινά: the second τῇ is the wilderness\'s)', () => {
    const pending = pendingOf(word('Num.1:1#10', sinai));
    const text = file('Num.1:1#10\tN-DSN\tΣινᾶ\t\t0.80\t');
    const got = rechooseText(text, pending, { parsings: parsings(['Num.1:1#9', 'T-DSF'], ['Num.1:1#8', 'A-DSF']) });
    expect(got.text).toBe(text);
    expect(got.disagrees).toEqual([]);
  });

  it('leaves a genitive between an article and the noun the article is of (Exo.38:22 τῆς Κόρε συναγωγῆς: the congregation is feminine, Korah is not)', () => {
    const pending = pendingOf(word('Exo.38:22#20', [cand('Κορέ', 'N-GSM')]));
    const text = file('Exo.38:22#20\tN-GSM\tΚορέ\t\t0.80\t');
    const got = rechooseText(text, pending, { parsings: parsings(['Exo.38:22#19', 'T-GSF'], ['Exo.38:22#21', 'N-GSF']) });
    expect(got.text).toBe(text);
    expect(got.disagrees).toEqual([]);
  });

  it('still lists a noun that is not in the genitive before a noun of its article\'s gender, or whose next word is another gender', () => {
    const pending = pendingOf(word('1Ki.16:9#11', [cand('ἵππος', 'N-ASM')]), word('1Ki.16:9#21', [cand('ἵππος', 'N-GSM')]));
    const text = file('1Ki.16:9#11\tN-ASM\tἵππος\t\t0.80\t', '1Ki.16:9#21\tN-GSM\tἵππος\t\t0.80\t');
    const got = rechooseText(text, pending, { parsings: parsings(['1Ki.16:9#10', 'T-ASF'], ['1Ki.16:9#12', 'N-ASF'], ['1Ki.16:9#20', 'T-GSF'], ['1Ki.16:9#22', 'N-GSM']) });
    expect(got.disagrees.map((d) => d.ref)).toEqual(['1Ki.16:9#11', '1Ki.16:9#21']);
  });

  it('keeps apart a row a person read and kept (READ_KEPT, with its reason): counted as read, not listed, and listed again when the person\'s list is empty', () => {
    const [ref] = [...READ_KEPT.keys()];
    expect(ref).toBeDefined();
    const at = ref.indexOf('#');
    const before = `${ref.slice(0, at)}#${Number(ref.slice(at + 1)) - 1}`;
    const pending = pendingOf(word(ref, [cand('ἵππος', 'N-GSM')]));
    const text = file(`${ref}\tN-GSM\tἵππος\t\t0.80\t`);
    const opts = { parsings: parsings([before, 'T-GSF']) };
    const kept = rechooseText(text, pending, opts);
    expect(kept.text).toBe(text);
    expect(kept.disagrees).toEqual([]);
    expect(kept.read.map((d) => [d.ref, d.text.startsWith('N-GSM ἵππος')])).toEqual([[ref, true]]);
    const listed = rechooseText(text, pending, { ...opts, read: new Map() });
    expect(listed.disagrees.map((d) => d.ref)).toEqual([ref]);
    expect(listed.read).toEqual([]);
  });

  it('gives each row it keeps a reason of its own', () => {
    expect(READ_KEPT.size).toBeGreaterThan(0);
    for (const [ref, why] of READ_KEPT) expect(why.length, ref).toBeGreaterThan(20);
  });
});

describe('lxx:rechoose reads a reflexive pronoun\'s person against its lemma (story mw-u2w5klk.855, fold of .481)', () => {
  // σεαυτοῦ is of the second person, ἐμαυτοῦ of the first: Num.5:19#24 gave σεαυτοῦ the third person (F-3GSF), the listing offers F-2GSF beside it
  const pending = pendingOf(
    word('Num.5:19#24', [cand('σεαυτοῦ', 'F-3GSF'), { ...cand('σεαυτοῦ', 'F-2GSF'), beside: true as const }]),
    word('Jdg.17:2#13', [cand('σεαυτοῦ', 'F-3DSF')]),
    word('Gen.1:1#9', [cand('ἐμαυτοῦ', 'F-2ASM'), cand('ἐμαυτοῦ', 'F-1ASM')]),
    word('Gen.1:1#10', [cand('σαυτοῦ', 'F-2GSM')]),
  );

  it('takes the candidate with the lemma\'s person, the case, number and gender kept', () => {
    const got = rechooseText(file('Num.5:19#24\tF-3GSF\tσεαυτοῦ\t\t0.80\t', 'Gen.1:1#9\tF-2ASM\tἐμαυτοῦ\t\t0.80\t'), pending);
    expect(got.text).toBe(file('Num.5:19#24\tF-2GSF\tσεαυτοῦ\t\t0.80\t', 'Gen.1:1#9\tF-1ASM\tἐμαυτοῦ\t\t0.80\t'));
    expect(got.agreed.map((a) => [a.ref, a.kind])).toEqual([['Num.5:19#24', 'person'], ['Gen.1:1#9', 'person']]);
  });

  it('lists a row the listing offers no such candidate for, "disagrees with its person"', () => {
    const text = file('Jdg.17:2#13\tF-3DSF\tσεαυτοῦ\tunsure\t0.50\tmodel: unsure');
    const got = rechooseText(text, pending);
    expect(got.text).toBe(text);
    expect(got.disagrees.map((d) => [d.ref, d.kind, d.text])).toEqual([['Jdg.17:2#13', 'person', 'F-3DSF σεαυτοῦ disagrees with its person (the lemma is of the second)']]);
  });

  it('leaves a reflexive of the lemma\'s own person, and ἑαυτοῦ of any', () => {
    const text = file('Gen.1:1#10\tF-2GSM\tσαυτοῦ\t\t0.80\t', 'Gen.1:1#9\tF-1ASM\tἐμαυτοῦ\t\t0.80\t', 'Gen.1:1#3\tF-3GSM\tἑαυτοῦ\t\t0.80\t');
    const got = rechooseText(text, pending);
    expect(got.text).toBe(text);
    expect(got.agreed).toEqual([]);
    expect(got.disagrees).toEqual([]);
  });
});

describe('no row of data/lxx/choices gives a reflexive pronoun another person than its lemma\'s (story mw-u2w5klk.855, .481: σεαυτοῦ in the third person, Num.5:19#24 and Jdg.17:2#13)', () => {
  const { choices } = readChoiceDir(join('data', 'lxx', 'choices'), '');

  it('has σεαυτοῦ and σαυτοῦ of the second person and ἐμαυτοῦ of the first, in every book', () => {
    const wrong = [...choices.values()].filter((c) => {
      const person = REFLEXIVE_PERSON.get(c.lemma);
      return person !== undefined && /^F-\d/.test(c.parsing) && c.parsing[2] !== person;
    });
    expect(wrong.map((c) => `${c.ref} ${c.parsing} ${c.lemma}`)).toEqual([]);
    expect([...choices.values()].filter((c) => REFLEXIVE_PERSON.has(c.lemma)).length).toBeGreaterThan(0);
  });
});

const real = lxxRealData();
const BOOKS = ['gen', '1sa', 'jos', 'psa', 'exo', 'isa', 'num', 'deu', 'jdg', 'lev', 'job', 'dan', 'amo', 'mic', '2sa', 'pro', 'rut', 'joe', 'hos', 'oba', 'jon', 'ecc'];

describe.skipIf(!real.run)('the 22 books of data/lxx/choices hold no guess row the listing now offers', () => {
  let input: DeriveInput;
  // the parser is trained once for the file, and each book derived once (story mw-fnvjof.17.491): deriveBook trains again at each call unless handed the trained parser, and the three tests read most books alike
  let trained: Trained;
  beforeAll(async () => {
    input = await loadInput(real.rawDir);
    trained = train(input);
  }, 20 * HOOK_TIMEOUT_MS);

  /** what countsOf needs of a book's derivation: its pending words and, where the book has choices files, the parsing of each word (parsingsOf); the derived words themselves are let go */
  const derivations = new Map<string, { pending: Map<string, PendingWord>; parsings: Map<string, string> | undefined }>();
  const derivationOf = (book: string): { pending: Map<string, PendingWord>; parsings: Map<string, string> | undefined } => {
    let got = derivations.get(book);
    if (!got) {
      const result = deriveBook(input, book, undefined, trained, undefined, readMorpheusCache(real.morpheusDir, book));
      // the choices of the book are read against the article before them; the second pass's rows (data/lxx/recheck) are not shipped and are not
      const { files, choices } = readChoiceDir(join('data', 'lxx', 'choices'), `${book}-`);
      got = { pending: new Map(result.pending.map((w) => [w.ref, w])), parsings: files.length > 0 ? parsingsOf(result.derived, choices.values()) : undefined };
      derivations.set(book, got);
    }
    return got;
  };

  /** the rows a person read and kept (READ_KEPT) that the books held */
  const readRefs = new Set<string>();

  /** per book: the rows rewritten, the rows naming another spelling, the rows naming the listing's parsing under another lemma that no person has checked, and (for data/lxx/choices) the rows a candidate that agrees with their article or person would rewrite, and the rows that disagree with their article or person where none does (story mw-u2w5klk.898: none); `dir` is data/lxx/choices (files <book>-N.tsv) or data/lxx/recheck (<book>.tsv) */
  const countsOf = (books: readonly string[], dir: string = join('data', 'lxx', 'choices')): Record<string, [number, number, number, number, number]> => {
    const counts: Record<string, [number, number, number, number, number]> = {};
    for (const book of books) {
      const { pending, parsings: choicesParsings } = derivationOf(book);
      const files = readdirSync(dir).filter((f) => f.endsWith('.tsv') && (f === `${book}.tsv` || f.startsWith(`${book}-`))).sort();
      let plain = 0;
      let spellings = 0;
      let others = 0;
      let agreed = 0;
      let listed = 0;
      const parsings = dir === join('data', 'lxx', 'choices') ? choicesParsings : undefined;
      for (const f of files) {
        const text = readFileSync(join(dir, f), 'utf8');
        const got = rechooseText(text, pending, { parsings });
        plain += got.changed.length;
        spellings += got.spellings.length;
        others += got.others.length;
        agreed += got.agreed.length;
        listed += got.disagrees.length;
        for (const r of got.read) readRefs.add(r.ref);
      }
      counts[book] = [plain, spellings, others, agreed, listed];
    }
    return counts;
  };

  it('counts none, under the lemma written or under another spelling of it, once the model\'s own guesses are set aside, and no row a candidate that agrees with its article or person would rewrite (mw-u2w5klk.855)', () => {
    const none: [number, number, number, number, number] = [0, 0, 0, 0, 0];
    expect(countsOf(BOOKS)).toEqual(Object.fromEntries(BOOKS.map((b) => [b, none])));
  }, 20 * HOOK_TIMEOUT_MS);

  it('has no guess row whose parsing a candidate offers under another lemma that a person has not checked (ἥκατε is ἥκω, not ἵημι)', () => {
    const books = readdirSync(join('data', 'lxx', 'choices'))
      .map((f) => f.replace(/-\d+\.tsv$/, ''))
      .filter((b, i, all) => all.indexOf(b) === i);
    const counts = countsOf(books);
    expect(Object.entries(counts).filter(([, [, , others]]) => others > 0)).toEqual([]);
    expect(Object.entries(counts).filter(([, [, , , agreed]]) => agreed > 0)).toEqual([]);
    // every row of every book agrees with its article or person, or a person read it and kept it (mw-u2w5klk.898, the 21 rows .855 listed)
    expect(Object.entries(counts).filter(([, [, , , , listed]]) => listed > 0)).toEqual([]);
    // and each row a person read is still one the check would list: a list that outlives its row is named
    expect([...readRefs].sort()).toEqual([...READ_KEPT.keys()].sort());
  }, 60 * HOOK_TIMEOUT_MS);

  // mw-u2w5klk.626: the second pass's rows (data/lxx/recheck/<book>.tsv) are guess rows by the same rule and were left out of the sweeps over data/lxx/choices
  it('holds no row of data/lxx/recheck that lxx:rechoose would rewrite, name under another spelling, or name under another lemma than the listing\'s unchecked', () => {
    const dir = join('data', 'lxx', 'recheck');
    const books = [...new Set(readdirSync(dir).filter((f) => f.endsWith('.tsv')).map((f) => f.replace(/\.tsv$/, '').split('-')[0]))].sort();
    expect(books.length).toBeGreaterThan(0);
    const none: [number, number, number, number, number] = [0, 0, 0, 0, 0];
    expect(countsOf(books, dir)).toEqual(Object.fromEntries(books.map((b) => [b, none])));
  }, 60 * HOOK_TIMEOUT_MS);
});
