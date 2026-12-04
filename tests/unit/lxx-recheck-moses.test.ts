// The Psalms' second pass kept Psa.76:21#9 as a guess 'Μωϋσῆς' (0.40) although the word is chosen in data/lxx/choices/psa-07.tsv as the lexicon's 'Μωϋσῆς, Μωσῆς'
// since mw-u2w5klk.543 made that reading a candidate (story mw-u2w5klk.563): a recheck row for a word whose lemma is the lexicon's is that lemma, unmarked.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const rows = (file: string): string[][] =>
  readFileSync(file, 'utf8').normalize('NFC').split('\n').filter((l) => l !== '').map((l) => l.split('\t'));

describe('the Psalms recheck row for Moses (mw-u2w5klk.563)', () => {
  const recheck = rows('data/lxx/recheck/psa.tsv').find((r) => r[0] === 'Psa.76:21#9');
  const chosen = rows('data/lxx/choices/psa-07.tsv').find((r) => r[0] === 'Psa.76:21#9');

  it('has the word chosen in the first pass', () => {
    expect(chosen?.[2]).toBe('Μωϋσῆς, Μωσῆς'.normalize('NFC'));
  });

  it('is the lexicon\'s lemma, with no guess mark', () => {
    expect(recheck?.slice(1, 5)).toEqual(['N-GSM', 'Μωϋσῆς, Μωσῆς'.normalize('NFC'), '', '0.80']);
  });
});
