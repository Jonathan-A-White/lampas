// Hebrew names Swete writes with a capital that shipped under the lower-case lemma of a common noun with the same letters (story mw-u2w5klk.974, a fold of .973, .974 and .764): Λιβάνου (Lebanon, 71 words)
// opened as 'frankincense' (λίβανος), Σίκιμα (Shechem, 27) as 'a portion' (σίκιμα), Δαβείρ the town as the temple's inner room (δαβείρ), and a dozen more. derive.ts withCapitalNames now gives such a word, written
// with a capital that opens no clause, the name's lemma (COMMON_LEMMA_NAMES): the parsing is kept and a settled word stays settled. The words are the real ones of the books below, read through the rule and the
// committed choices; when the pinned sources and the Morpheus cache are not on the disk (tests/support/lxx-real-data.ts) the test is skipped.
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { readChoiceDir } from '../../scripts/lxx/choices';
import { COMMON_LEMMA_NAMES, KEPT_COMMON_NOUNS, deriveBook, loadInput, splitBooks, train, type DeriveInput } from '../../scripts/lxx/derive';
import { readMorpheusCache } from '../../scripts/lxx/morpheus';
import { joinChoices } from '../../scripts/lxx/release';
import { lxxRealData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();
const nfc = (s: string): string => s.normalize('NFC');
const isCapital = (s: string): boolean => /^\p{Lu}/u.test(nfc(s));

/** [ref, the word's form, the lemma it ships under, its parsing] */
type Want = [ref: string, form: string, lemma: string, morph: string];
const BOOKS: Array<{ book: string; words: Want[] }> = [
  {
    book: 'Job',
    words: [
      ['Job.38:32#3', 'Μαζουρὼθ', 'Μαζουρώθ', 'N-ASF'], // the stars, a transliterated name; a choices row
      ['Job.42:14#10', 'Κασίαν', 'Κασία', 'N-ASF'], // Job's daughter, a choices row
    ],
  },
  {
    book: 'Jos',
    words: [
      ['Jos.11:17#20', 'Λιβάνου', 'Λίβανος', 'N-GSM'], // Lebanon, settled by the layers as the incense
      ['Jos.10:39#43', 'Δαβεὶρ', 'Δαβείρ', 'N-DSF'], // the town Debir, settled
      ['Jos.10:38#8', 'Δαβείρ', 'Δαβείρ', 'N-ASF'], // the town Debir, a choices row
      ['Jos.24:32#14', 'Σικίμοις', 'Σίκιμα', 'N-DPN'], // Shechem, settled
      ['Jos.15:6#18', 'Βαίων', 'Βαΐον', 'N-GPN'],
    ],
  },
  {
    book: 'Gen',
    words: [
      ['Gen.35:4#32', 'Σικίμοις', 'Σίκιμα', 'N-DPN'], // settled
      ['Gen.33:18#7', 'Σικίμων', 'Σίκιμα', 'N-GPN'], // a choices row
      ['Gen.48:22#5', 'σίκιμα', 'σίκιμα', 'N-ASF'], // the one lower-case σίκιμα is the portion: it stays
      ['Gen.36:24#15', 'Ἰαμεὶν', 'Ἰαμίν', 'N-ASM'],
      ['Gen.28:9#9', 'Μαελὲθ', 'Μαελέθ', 'N-ASF'],
    ],
  },
  {
    book: 'Sol',
    words: [
      ['Sol.3:9#10', 'Λιβάνου', 'Λίβανος', 'N-GSM'], // Lebanon
      ['Sol.4:6#22', 'Λιβάνου', 'λίβανος', 'N-GSM'], // the hill of frankincense: the incense in the Hebrew, though Swete prints a capital
      ['Sol.4:14#11', 'Λιβάνου', 'λίβανος', 'N-GSM'], // trees of frankincense, among the spices
      ['Sol.5:15#12', 'Λίβανος', 'Λίβανος', 'N-NSM'], // Lebanon, a choices row
    ],
  },
  {
    book: '1Ki',
    words: [
      ['1Ki.5:6#10', 'Λιβάνου', 'Λίβανος', 'N-GSM'],
      ['1Ki.6:7#3', 'αἰλὰμ', 'αιλάμ', 'N-NSN'], // the porch keeps its lower-case lemma
      ['1Ki.6:10#14', 'δαβείρ', 'δαβείρ', 'N-DSM'], // the temple's inner room keeps it
    ],
  },
  {
    book: '2Ch',
    words: [
      ['2Ch.8:17#10', 'Αἰλὰμ', 'Αἰλάμ', 'N-ASF'], // a place by Ezion-geber
    ],
  },
  {
    book: 'Exo',
    words: [
      ['Exo.30:34#14', 'λίβανον', 'λίβανος', 'N-ASM'], // the incense, in lower case
      ['Exo.14:2#13', 'Μαγδώλου', 'Μαγδώλος', 'N-GSM'], // Migdol, a choices row
    ],
  },
];

describe('the rule\'s table', () => {
  it('gives every common lemma a name that is the same letters with a capital', () => {
    const bare = (s: string): string => nfc(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    expect(COMMON_LEMMA_NAMES.size).toBe(15);
    for (const [common, name] of COMMON_LEMMA_NAMES) {
      expect(common).toBe(common.toLowerCase());
      expect(isCapital(name)).toBe(true);
      // the name's letters are the common word's, but for the accent and the breathing
      expect(bare(name)).toBe(bare(common));
    }
  });

  it('keeps the two Song of Songs verses where the incense is meant, each with its reason', () => {
    expect([...KEPT_COMMON_NOUNS.keys()].sort()).toEqual(['Sol.4:14#11', 'Sol.4:6#22']);
    for (const reason of KEPT_COMMON_NOUNS.values()) expect(reason.length).toBeGreaterThan(20);
  });
});

describe.skipIf(!real.run).each(BOOKS)('a Hebrew name Swete capitalises ships under its own lemma in $book', ({ book, words }) => {
  let rows: Map<string, { form: string; lemma: string; morph: string }>;
  let capitals: Array<{ ref: string; form: string; lemma: string }>;
  beforeAll(async () => {
    const input: DeriveInput = await loadInput(real.rawDir);
    const tokens = splitBooks(input);
    const code = [...tokens.keys()].find((k) => k.toLowerCase() === book.toLowerCase()) ?? book;
    const result = deriveBook(input, code, undefined, train(input), tokens.get(code), readMorpheusCache(real.morpheusDir, code));
    const joined = joinChoices(result, readChoiceDir(join('data', 'lxx', 'choices'), `${result.book}-`).choices);
    const form = new Map(result.words.map((w) => [w.ref, w.form]));
    rows = new Map(joined.rows.map((w) => [w.ref, { form: form.get(w.ref) ?? '', lemma: nfc(w.lemma), morph: w.morph }]));
    capitals = joined.rows.filter((w) => isCapital(form.get(w.ref) ?? '')).map((w) => ({ ref: w.ref, form: form.get(w.ref) ?? '', lemma: nfc(w.lemma) }));
  }, 20 * HOOK_TIMEOUT_MS);

  it.each(words)('%s %s ships %s with the parsing %s', (ref, form, lemma, morph) => {
    const row = rows.get(ref);
    expect(row?.form.normalize('NFC')).toBe(nfc(form));
    expect({ lemma: row?.lemma, morph: row?.morph }).toEqual({ lemma: nfc(lemma), morph });
  });

  it('ships no capital word under a common noun of the table, but the two verses that name the incense', () => {
    const common = new Set([...COMMON_LEMMA_NAMES.keys()].map(nfc));
    const left = capitals.filter((c) => common.has(c.lemma) && !KEPT_COMMON_NOUNS.has(c.ref)).map((c) => `${c.ref} ${c.form} ${c.lemma}`);
    expect(left).toEqual([]);
  });
});
