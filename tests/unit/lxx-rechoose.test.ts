// lxx:rechoose (story mw-u2w5klk.555, a finding of .548): a guess row written when the listing lacked its reading is a chosen row once a later rule offers it. The tool turns each such
// row (0.40, a lemma and a parsing that are now a candidate) into a chosen row (0.80) and leaves every other line byte for byte; a row the model itself marked `guess` stays; with --spellings a row
// whose parsing is a candidate under another spelling of its lemma (Σίν for Σείν, Ἰσμαηλίτης for Ἰσμαηλείτης) takes the listing's spelling too.
// The first part runs on invented words; the second reads the committed rows of Genesis and 1 Samuel against the real derived words (skipped when the git-ignored sources are not on the disk, tests/support/lxx-real-data.ts).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { applyChoices, CONFIDENCE_CHOSEN, isGuess, NOTE_GUESS_CHECKED, readChoices } from '../../scripts/lxx/choices';
import { deriveBook, loadInput, type DeriveInput, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { readMorpheusCache } from '../../scripts/lxx/morpheus';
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

const real = lxxRealData();
const BOOKS = ['gen', '1sa', 'jos', 'psa', 'exo', 'isa', 'num', 'deu', 'jdg', 'lev', 'job', 'dan', 'amo', 'mic', '2sa', 'pro', 'rut', 'joe', 'hos', 'oba', 'jon', 'ecc'];

describe.skipIf(!real.run)('the 22 books of data/lxx/choices hold no guess row the listing now offers', () => {
  let input: DeriveInput;
  beforeAll(async () => {
    input = await loadInput(real.rawDir);
  }, 20 * HOOK_TIMEOUT_MS);

  /** per book: the rows rewritten, the rows naming another spelling, and the rows naming the listing's parsing under another lemma that no person has checked; `dir` is data/lxx/choices (files <book>-N.tsv) or data/lxx/recheck (<book>.tsv) */
  const countsOf = (books: readonly string[], dir: string = join('data', 'lxx', 'choices')): Record<string, [number, number, number]> => {
    const counts: Record<string, [number, number, number]> = {};
    for (const book of books) {
      const result = deriveBook(input, book, undefined, undefined, undefined, readMorpheusCache(real.morpheusDir, book));
      const pending = new Map(result.pending.map((w) => [w.ref, w]));
      const files = readdirSync(dir).filter((f) => f.endsWith('.tsv') && (f === `${book}.tsv` || f.startsWith(`${book}-`))).sort();
      let plain = 0;
      let spellings = 0;
      let others = 0;
      for (const f of files) {
        const text = readFileSync(join(dir, f), 'utf8');
        const got = rechooseText(text, pending);
        plain += got.changed.length;
        spellings += got.spellings.length;
        others += got.others.length;
      }
      counts[book] = [plain, spellings, others];
    }
    return counts;
  };

  it('counts none, under the lemma written or under another spelling of it, once the model\'s own guesses are set aside', () => {
    const none: [number, number, number] = [0, 0, 0];
    expect(countsOf(BOOKS)).toEqual(Object.fromEntries(BOOKS.map((b) => [b, none])));
  }, 20 * HOOK_TIMEOUT_MS);

  it('has no guess row whose parsing a candidate offers under another lemma that a person has not checked (ἥκατε is ἥκω, not ἵημι)', () => {
    const books = readdirSync(join('data', 'lxx', 'choices'))
      .map((f) => f.replace(/-\d+\.tsv$/, ''))
      .filter((b, i, all) => all.indexOf(b) === i);
    const counts = countsOf(books);
    expect(Object.entries(counts).filter(([, [, , others]]) => others > 0)).toEqual([]);
  }, 60 * HOOK_TIMEOUT_MS);

  // mw-u2w5klk.626: the second pass's rows (data/lxx/recheck/<book>.tsv) are guess rows by the same rule and were left out of the sweeps over data/lxx/choices
  it('holds no row of data/lxx/recheck that lxx:rechoose would rewrite, name under another spelling, or name under another lemma than the listing\'s unchecked', () => {
    const dir = join('data', 'lxx', 'recheck');
    const books = [...new Set(readdirSync(dir).filter((f) => f.endsWith('.tsv')).map((f) => f.replace(/\.tsv$/, '').split('-')[0]))].sort();
    expect(books.length).toBeGreaterThan(0);
    const none: [number, number, number] = [0, 0, 0];
    expect(countsOf(books, dir)).toEqual(Object.fromEntries(books.map((b) => [b, none])));
  }, 60 * HOOK_TIMEOUT_MS);
});
