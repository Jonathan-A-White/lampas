// A lower-case word Swete prints for a name (story mw-u2w5klk.932, a finding of .890): 2Ch.34:20#6 χελκείᾳ is the dative of the name Χελκείας, which Swete writes with a capital in
// every other place (2Ki.22:12#6 Χελκείᾳ), but this once in lower case, so no rule read it: it had no candidate and its choices row stayed a guess. scripts/lxx/complete.ts
// `fromTheForm` reads such a word as the name its capital spelling is in the book, when Swete writes that spelling with a capital somewhere (context.capitalForm), by the shape of a name in -ίας.
import { describe, expect, it } from 'vitest';
import { completeReadings } from '../../scripts/lxx/complete';
import { type PendingWord } from '../../scripts/lxx/derive';
import { readTbesg } from '../../scripts/lxx/tbesg';

const nfc = (s: string): string => s.normalize('NFC');
const parser = { lexicon: readTbesg(''), ntPos: new Map<string, Set<string>>() };
const listed = (form: string, capitalForm: (f: string) => boolean): string[] => {
  const word: PendingWord = { ref: '2Ch.34:20#6', candidates: [], notes: [] };
  const got = completeReadings([word], () => nfc(form), undefined, parser, { capital: () => false, opening: () => false, lowerCase: () => true, capitalForm })[0].candidates;
  return got.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph}`);
};

describe('a lower-case word Swete prints for a name (mw-u2w5klk.932)', () => {
  it('reads χελκείᾳ as the dative of Χελκείας when Swete writes Χελκείᾳ with a capital elsewhere', () => {
    const got = listed('χελκείᾳ', (f) => nfc(f) === nfc('Χελκείᾳ'));
    expect(got).toEqual(expect.arrayContaining([nfc('Χελκείας N-DSM')]));
    expect(got.every((r) => r.startsWith('Χ'))).toBe(true);
  });

  it('offers nothing for a lower-case word whose capital Swete never writes (αἰγίας, goatskins)', () => {
    expect(listed('αἰγίας', () => false)).toEqual([]);
  });

  it('offers nothing for a lower-case word that is not in the shape of a name (ἔλαιον)', () => {
    expect(listed('ἔλαιον', () => true)).toEqual([]);
  });
});

// Other shapes than -ίας (story mw-u2w5klk.938): Gen.15:20#3 χετταίους is the Hittites, Χετταίους with a capital in Exodus and Joshua; a Hebrew name printed so (1Ch.5:12#12 βασάν).
describe('a lower-case word Swete prints for a name in another shape than -ίας (mw-u2w5klk.938)', () => {
  const capitalOf = (form: string) => (f: string) => nfc(f) === nfc([...form][0].toUpperCase() + [...form].slice(1).join(''));
  const read = (form: string): string[] => listed(form, capitalOf(nfc(form)));

  it('reads χετταίους as the accusative plural of the gentilic Χετταῖος, noun and adjective', () => {
    expect(read('χετταίους').sort()).toEqual([nfc('Χετταῖος A-APM'), nfc('Χετταῖος N-APM')]);
  });

  it('reads χετταῖον as the accusative singular of the gentilic Χετταῖος', () => {
    expect(read('χετταῖον')).toEqual(expect.arrayContaining([nfc('Χετταῖος A-ASM'), nfc('Χετταῖος N-ASM')]));
  });

  it.each(['βασάν', 'βεριγὰ', 'ἐφρὰθ', 'νάγεβ', 'ἀδωναὶ', 'χεττιεὶν', 'μαχεὶρ'])('reads the Hebrew name %s from its capital spelling', (form) => {
    const got = read(form);
    expect(got.length).toBeGreaterThan(0);
    expect(got.every((r) => r.startsWith(nfc([...form.normalize('NFC')][0].toUpperCase())))).toBe(true);
  });

  it('offers nothing for a Greek word Swete capitalises in a quotation: a noun in -ωρ, a verb, an interjection', () => {
    expect(read('ἀντιλήμπτωρ')).toEqual([]);
    expect(read('ἀναστήτωσαν')).toEqual([]);
    expect(read('κεκράξατε')).toEqual([]);
    expect(read('ὢ')).toEqual([]);
  });

  it('offers nothing for a Greek word of no name\'s shape that Swete never writes with a capital (αἰγίας, ἔλαιον)', () => {
    expect(listed('αἰγίας', () => false)).toEqual([]);
    expect(listed('ἔλαιον', () => false)).toEqual([]);
  });
});

// A name Swete never writes with a capital (story mw-u2w5klk.959, a fold of .940): Gen.22:22#9 φαλδὰς has no capital spelling anywhere in the file (capitalForm is false), so no rule read it and its choices row stayed a guess.
describe('a lower-case name Swete never capitalises (mw-u2w5klk.959)', () => {
  const none = (): boolean => false;

  it('reads φαλδὰς as the name Φαλδάς when capitalForm is false', () => {
    const got = listed('φαλδὰς', none);
    expect(got).toEqual(expect.arrayContaining([nfc('Φαλδάς N-NSM'), nfc('Φαλδάς N-ASM')]));
    expect(got.every((r) => r.startsWith('Φ'))).toBe(true);
  });

  it.each(['χαβραθὰ', 'ἀργὰβ', 'ἐσεφεὶν', 'ἐσεφεὶμ', 'θελερσάς'])('reads %s, a Hebrew name\'s ending with its stress, as a name', (form) => {
    const got = listed(form, none);
    expect(got.length).toBeGreaterThan(0);
    expect(got.every((r) => r.startsWith(nfc(form[0].toUpperCase())))).toBe(true);
  });

  it.each([
    ['ἀντιλήμψονταί', 'a verb with an enclitic'],
    ['ἀπέκτανκά', 'a verb with an enclitic'],
    ['αὐταί', 'a pronoun with no accent but the last'],
    ['ἐμαί', 'a possessive'],
    ['θιμωνιὰς', 'a common noun in -ιάς'],
    ['ἐκκολαπτὰ', 'a participle in -τά'],
    ['συνστὰς', 'an aorist participle in -στάς'],
    ['διαδράς', 'an aorist participle in -δράς'],
    ['νηί', 'the Ionic dative of ναῦς'],
    ['ἐφὼδ', 'the ephod'],
    ['μανάχ', 'the offering'],
    ['ἐνΣηλὼμ', 'two words the file glued (1Sa.1:21#12)'],
  ])('offers no name for %s (%s)', (form) => {
    expect(listed(form, none).filter((r) => r.startsWith(nfc([...form][0].toUpperCase())))).toEqual([]);
  });
});
