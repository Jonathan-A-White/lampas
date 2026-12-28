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

// Story mw-u2w5klk.987 (a fold of .983 and .984): a name whose letters differ from the common noun's by an ending shipped under that noun: Ἀμνὼν (1Ch.3:14#1, 4:20#4) as ἀμνός, a lamb, and Ἀραὶ (2Sa.23:33#6)
// as ἀρά, a curse; and Tobit's Ἔδναν (the same letters as ἔδνα, a bride's gifts). Every capital noun of these books' words is read, and the lower-case common words keep their lemma.
describe.skipIf(!real.run)('a name is not shipped under the common noun its form looks like (mw-u2w5klk.983, .984)', () => {
  let rows: Map<string, { form: string; lemma: string; morph: string }>;
  beforeAll(async () => {
    const input: DeriveInput = await loadInput(real.rawDir);
    rows = new Map();
    for (const book of ['1ch', '2sa', 'deu', 'tob']) {
      const result = deriveBook(input, book, undefined, undefined, undefined, readMorpheusCache(real.morpheusDir, book));
      const joined = joinChoices(result, readChoiceDir(join('data', 'lxx', 'choices'), `${book}-`).choices);
      const form = new Map(result.words.map((w) => [w.ref, w.form]));
      for (const w of joined.rows) rows.set(w.ref, { form: form.get(w.ref) ?? '', lemma: nfc(w.lemma), morph: w.morph });
    }
  }, 40 * HOOK_TIMEOUT_MS);
  const at = (ref: string): string => `${rows.get(ref)?.lemma} ${rows.get(ref)?.morph}`;

  it('ships Ἀμνὼν as the man Ἀμνών, in the nominative (1Ch.3:14#1, 4:20#4)', () => {
    expect(at('1Ch.3:14#1')).toBe(nfc('Ἀμνών N-NSM'));
    expect(at('1Ch.4:20#4')).toBe(nfc('Ἀμνών N-NSM'));
  });

  it('ships Ἀραὶ as the name Ἀραί, Ammon\'s father (2Sa.23:33#6)', () => {
    expect(at('2Sa.23:33#6')).toBe(nfc('Ἀραί N-GSM'));
  });

  it('ships Ἔδναν as Raguel\'s wife Ἔδνα, parsing kept (Tob.7:13#3, 11:1#18)', () => {
    expect(at('Tob.7:13#3')).toBe(nfc('Ἔδνα N-ASF'));
    expect(at('Tob.11:1#18')).toBe(nfc('Ἔδνα N-ASF'));
  });

  it('ships no capital noun under ἀμνός, ἀρά or ἔδνα, and leaves the curses of Deu.29:20 their lemma', () => {
    const wrong = [...rows].filter(([, r]) => /^\p{Lu}/u.test(nfc(r.form)) && r.morph.startsWith('N-') && ['ἀμνός', 'ἀρά', 'ἔδνα'].map(nfc).includes(r.lemma)).map(([ref]) => ref);
    expect(wrong).toEqual([]);
    expect(at('Deu.29:20#28')).toBe(nfc('ἀρά N-NPF'));
  });
});

// Story mw-u2w5klk.989 (a fold of .988): six names no row of the two tables had, each shipped (or derived, in the books not shipped yet) under another word's lemma: Kir-heres's Ἅδας (Jer.31:31#11) as ᾍδης, the Carian
// Καρίδα (1Ma.15:23#22) as καρίς, a shrimp, Schedia (3Ma.4:11#6) as σχεδία, a raft, the Gazarenes (1Ma.15:28#18) and the Pentapolis (Wis.10:6#9) in lower case, and Asaph the singer (1Ch.16:37#10) as Ἀσά the king.
describe.skipIf(!real.run)('the six names of mw-u2w5klk.989 ship under their own lemma', () => {
  let rows: Map<string, { lemma: string; morph: string; confidence: number }>;
  let listed: Map<string, string[]>;
  beforeAll(async () => {
    const input: DeriveInput = await loadInput(real.rawDir);
    rows = new Map();
    listed = new Map();
    for (const book of ['jer', '1ma', '3ma', 'wis', '1ch', '2ch']) {
      const result = deriveBook(input, book, undefined, undefined, undefined, readMorpheusCache(real.morpheusDir, book));
      const joined = joinChoices(result, readChoiceDir(join('data', 'lxx', 'choices'), `${book}-`).choices);
      for (const w of joined.rows) rows.set(w.ref, { lemma: nfc(w.lemma), morph: w.morph, confidence: w.confidence });
      for (const w of result.pending) listed.set(w.ref, [...new Set(w.candidates.filter((c) => !c.hidden).map((c) => nfc(c.lemma)))]);
    }
  }, 60 * HOOK_TIMEOUT_MS);
  const at = (ref: string): string => `${rows.get(ref)?.lemma} ${rows.get(ref)?.morph}`;

  it('ships Kir-heres\'s Ἅδας under its own form, still marked not sure, and not as Hades (Jer.31:31#11)', () => {
    expect(at('Jer.31:31#11')).toBe(nfc('Ἅδας N-GSF'));
    expect(rows.get('Jer.31:31#11')?.confidence).toBeLessThan(0.8);
  });

  it('gives Καρίδα, Σχεδίαν, Γαζαρηνῶν and Πενταπόλεως a capital lemma, the parsing kept', () => {
    expect(at('1Ma.15:23#22')).toBe(nfc('Καρίς N-ASF'));
    expect(at('3Ma.4:11#6')).toBe(nfc('Σχεδία N-ASF'));
    expect(at('1Ma.15:28#18')).toBe(nfc('Γαζαρηνός N-GPM'));
    expect(at('1Ma.15:35#5')).toBe(nfc('Γαζαρηνός N-GPM'));
    expect(at('Wis.10:6#9')).toBe(nfc('Πεντάπολις N-GSF'));
  });

  it('ships Ἀσὰφ the singer as Ἀσάφ, not the king Ἀσά (1Ch.16:37#10)', () => {
    expect(at('1Ch.16:37#10')).toBe(nfc('Ἀσάφ N-ASM'));
  });

  it('leaves a raft σχεδία and Hades ᾍδης as they were (2Ch.2:16#16, Wis.14:6#12, Jer.41:5#19)', () => {
    expect(at('2Ch.2:16#16')).toBe(nfc('σχεδία N-DPF'));
    expect(listed.get('Wis.14:6#12')).toContain(nfc('σχεδία'));
    expect(listed.get('Wis.14:6#12')).not.toContain(nfc('Σχεδία'));
    expect(at('Jer.41:5#19')).toBe(nfc('ᾍδης N-GSM'));
  });
});
