// Genesis's Hebrew names that a stem rule or the New Testament's own word settled on a common word, or on another name (story mw-u2w5klk.349.249, a finding of .349.245): Ἀδά (Gen 4:19, 4:20, 4:23, 36:4, 36:10,
// 36:12) was ᾍδης, Βάλλας and Βάλλαν (35:25, 37:2, 46:25, 29:29, 30:4) βάλλω, Λείας (46:15 and ten more) λεῖος, Ἀγχείς (46:21) ἄγχω, and Ἀνά (36:2 and five more) the preposition ἀνά, so their word
// sheets opened the wrong dictionary entry. The listing now leaves each word pending with its form as a name beside the common word (derive.ts withCapitalNames), and a row of data/lxx/choices names the name.
// The rows are the committed ones, read against the real derived words of Genesis; when the pinned sources and the Morpheus cache are not on the disk (tests/support/lxx-real-data.ts) the test is skipped.
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { readChoiceDir } from '../../scripts/lxx/choices';
import { deriveBook, loadInput, type DeriveInput } from '../../scripts/lxx/derive';
import { readMorpheusCache } from '../../scripts/lxx/morpheus';
import { joinChoices } from '../../scripts/lxx/release';
import { lxxRealData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const real = lxxRealData();
const nfc = (s: string): string => s.normalize('NFC');
// a form (its letters, the accent and the final punctuation set aside) and the lemma its word ships under
const bare = (s: string): string => nfc(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}]/gu, '');
const NAMES: Array<[form: string, lemma: string]> = [
  ['Ἀδά', 'Ἀδά'],
  ['Ἀδὰ', 'Ἀδά'],
  ['Βάλλας', 'Βάλλα'],
  ['Βάλλαν', 'Βάλλα'],
  ['Λείας', 'Λεία'],
  ['Ἀγχεὶς', 'Ἀγχείς'],
  ['Ἀνὰ', 'Ἀνά'],
  ['Ἀνά', 'Ἀνά'],
];
const WRONG = new Set(['ᾍδης', 'βάλλω', 'λεῖος', 'ἄγχω', 'ἀνά'].map(nfc));

describe.skipIf(!real.run)('the Hebrew names of Genesis ship under their own lemma', () => {
  let rows: Array<{ ref: string; form: string; lemma: string }>;
  beforeAll(async () => {
    const input: DeriveInput = await loadInput(real.rawDir);
    const result = deriveBook(input, 'gen', undefined, undefined, undefined, readMorpheusCache(real.morpheusDir, 'gen'));
    const joined = joinChoices(result, readChoiceDir(join('data', 'lxx', 'choices'), 'gen-').choices);
    const form = new Map(result.words.map((w) => [w.ref, w.form]));
    rows = joined.rows.map((w) => ({ ref: w.ref, form: form.get(w.ref) ?? '', lemma: nfc(w.lemma) }));
  }, 20 * HOOK_TIMEOUT_MS);

  it('names Ἀδά, Βάλλα, Λεία, Ἀγχείς and Ἀνά in every place their form stands, none of the common word or the other name', () => {
    const wanted = new Map(NAMES.map(([f, l]) => [bare(f), nfc(l)]));
    const found = rows.filter((r) => wanted.has(bare(r.form)) && /^\p{Lu}/u.test(nfc(r.form)));
    // the 30 words of these names in Genesis
    expect(found.length).toBeGreaterThanOrEqual(30);
    const wrong = found.filter((r) => r.lemma !== wanted.get(bare(r.form))).map((r) => `${r.ref} ${r.form} ${r.lemma}`);
    expect(wrong).toEqual([]);
    expect(found.filter((r) => WRONG.has(r.lemma))).toEqual([]);
  });

  it('names Ἀδά, Βάλλας, Λείας, Ἀγχείς of the verses the finder gave: 4:19, 4:23, 37:2, 46:15, 46:21, 46:25', () => {
    const at = (ref: string): string => rows.find((r) => r.ref === ref)?.lemma ?? '(no word)';
    expect(at('Gen.4:19#10')).toBe('Ἀδά');
    expect(at('Gen.4:23#7')).toBe('Ἀδά');
    expect(at('Gen.37:2#23')).toBe('Βάλλα');
    expect(at('Gen.46:15#3')).toBe('Λεία');
    expect(at('Gen.46:21#17')).toBe('Ἀγχείς');
    expect(at('Gen.46:25#3')).toBe('Βάλλα');
  });
});
