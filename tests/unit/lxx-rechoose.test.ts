// lxx:rechoose (story mw-u2w5klk.555, a finding of .548): a guess row written when the listing lacked its reading is a chosen row once a later rule offers it. The tool turns each such
// row (0.40, a lemma and a parsing that are now a candidate) into a chosen row (0.80) and leaves every other line byte for byte; a row the model itself marked `guess` stays; with --spellings a row
// whose parsing is a candidate under another spelling of its lemma (Σίν for Σείν, Ἰσμαηλίτης for Ἰσμαηλείτης) takes the listing's spelling too.
// The first part runs on invented words; the second reads the committed rows of Genesis and 1 Samuel against the real derived words (skipped when the git-ignored sources are not on the disk, tests/support/lxx-real-data.ts).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { applyChoices, CONFIDENCE_CHOSEN, isGuess, readChoiceDir, readChoices } from '../../scripts/lxx/choices';
import { deriveBook, loadInput, type DeriveInput, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { readMorpheusCache } from '../../scripts/lxx/morpheus';
import { shippedLemma } from '../../scripts/lxx/complete';
import { rechooseText, spellingOf } from '../../scripts/lxx/rechoose';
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

  it('is not another accent, a changed ending, a doubled letter or a name written in lower case', () => {
    expect(spelt('Ὠνάς', 'Ὠνᾶς')).toBe(false);
    expect(spelt('Γαλααδεῖτις', 'Γαλααδείτις')).toBe(false);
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

  it('takes the listing\'s spelling when asked, and no other row', () => {
    const got = rechooseText(text, pending, { spellings: true });
    expect(got.text).toBe(
      file('Gen.19:4#10\tN-NPM\tΣοδομείτης\t\t0.80\t', `Gen.42:7#20\tV-AAI-2P\tἥκω\tguess\t0.40\t${OUTSIDE}`, `Gen.38:20#14\tN-GSM\tὈδολλαμίτης\tguess\t0.40\t${OUTSIDE}`, '1Sa.26:6#14\tN-GSF\tΣαρουία\t\t0.80\t'),
    );
    expect(got.changed.map((c) => c.ref)).toEqual(['Gen.19:4#10', '1Sa.26:6#14']);
  });
});

describe('lxx:rechoose and a lemma that differs from the listing\'s by case alone (stories mw-u2w5klk.557 and .602)', () => {
  // Jos.12:13#2 Δαβείρ (the name) against the listing's δαβείρ (TBESG's head), Psa.90:2#4 ἀντιλήμπτωρ (the common noun) against Ἀντιλήμπτωρ (the capital Swete prints): the listing's case is the worse one of the two,
  // and SHIPPED_LEMMAS (complete.ts) names the lemma each ships under, so a chosen row ships what the guess shipped. A pair the table does not name still ships the listing's case, and its row stays a guess.
  const pending = pendingOf(
    word('Jos.12:13#2', [cand('δαβείρ', 'N-GSF')]),
    word('Psa.90:2#4', [cand('Ἀντιλήμπτωρ', 'N-NSM')]),
    word('Jon.1:3#7', [cand('Θαρσείς', 'N-GSF')]),
  );
  const text = file(
    `Jos.12:13#2\tN-GSF\tΔαβείρ\tguess\t0.40\t${OUTSIDE}`,
    `Psa.90:2#4\tN-NSM\tἀντιλήμπτωρ\tguess\t0.40\t${OUTSIDE}`,
    `Jon.1:3#7\tN-GSF\tθαρσείς\tguess\t0.40\t${OUTSIDE}`,
  );

  it('ships Δαβείρ for the name and ἀντιλήμπτωρ for the common noun, whichever case the listing or a row writes', () => {
    expect(shippedLemma('δαβείρ')).toBe(nfc('Δαβείρ'));
    expect(shippedLemma('Δαβείρ')).toBe(nfc('Δαβείρ'));
    expect(shippedLemma('Ἀντιλήμπτωρ')).toBe(nfc('ἀντιλήμπτωρ'));
    expect(shippedLemma('ἀντιλήμπτωρ')).toBe(nfc('ἀντιλήμπτωρ'));
    // the sweep: a common noun of the Septuagint that the New Testament has only as a name, which the listing writes with the capital
    expect(shippedLemma('Τύραννος')).toBe(nfc('τύραννος'));
    expect(shippedLemma('Χλόη')).toBe(nfc('χλόη'));
  });

  it('rewrites those two rows as chosen rows with the lemma they wrote, with or without --spellings, and counts neither as a spelling', () => {
    for (const spellings of [false, true]) {
      const got = rechooseText(text, pending, { spellings });
      expect(got.text).toBe(
        file('Jos.12:13#2\tN-GSF\tΔαβείρ\t\t0.80\t', 'Psa.90:2#4\tN-NSM\tἀντιλήμπτωρ\t\t0.80\t', `Jon.1:3#7\tN-GSF\tθαρσείς\tguess\t0.40\t${OUTSIDE}`),
      );
      expect(got.changed.map((c) => c.ref)).toEqual(['Jos.12:13#2', 'Psa.90:2#4']);
      expect(got.spellings).toEqual([]);
    }
  });

  it('settles each word at 0.80 with the lemma the guess shipped, no guess left', () => {
    const rewritten = readChoices(rechooseText(text, pending).text);
    const got = applyChoices([...pending.values()], rewritten);
    const by = new Map(got.chosen.map((w) => [w.ref, w]));
    expect(got.refused).toEqual([]);
    expect([by.get('Jos.12:13#2')?.lemma, by.get('Psa.90:2#4')?.lemma]).toEqual([nfc('Δαβείρ'), nfc('ἀντιλήμπτωρ')]);
    for (const ref of ['Jos.12:13#2', 'Psa.90:2#4']) {
      expect(isGuess(by.get(ref)!)).toBe(false);
      expect(by.get(ref)?.confidence).toBe(CONFIDENCE_CHOSEN);
    }
  });

  it('leaves a pair the table does not name as a guess: its chosen row would ship the listing\'s case, the worse lemma', () => {
    const got = rechooseText(text, pending);
    expect(got.text).toContain(`Jon.1:3#7\tN-GSF\tθαρσείς\tguess\t0.40\t${OUTSIDE}`);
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

const real = lxxRealData();
const BOOKS = ['gen', '1sa', 'jos', 'psa', 'exo'];

describe.skipIf(!real.run)('Genesis, 1 Samuel, Joshua, Psalms and Exodus hold no guess row the listing now offers', () => {
  let input: DeriveInput;
  beforeAll(async () => {
    input = await loadInput(real.rawDir);
  }, 20 * HOOK_TIMEOUT_MS);

  it('counts none, under the lemma written or under another spelling of it, once the model\'s own guesses are set aside', () => {
    const counts: Record<string, [number, number]> = {};
    for (const book of BOOKS) {
      const result = deriveBook(input, book, undefined, undefined, undefined, readMorpheusCache(real.morpheusDir, book));
      const pending = new Map(result.pending.map((w) => [w.ref, w]));
      const { files } = readChoiceDir(join('data', 'lxx', 'choices'), `${book}-`);
      let plain = 0;
      let spellings = 0;
      for (const f of files) {
        const text = readFileSync(join('data', 'lxx', 'choices', f), 'utf8');
        const got = rechooseText(text, pending);
        plain += got.changed.length;
        spellings += got.spellings.length;
      }
      counts[book] = [plain, spellings];
    }
    expect(counts).toEqual({ gen: [0, 0], '1sa': [0, 0], jos: [0, 0], psa: [0, 0], exo: [0, 0] });
  }, 20 * HOOK_TIMEOUT_MS);
});
