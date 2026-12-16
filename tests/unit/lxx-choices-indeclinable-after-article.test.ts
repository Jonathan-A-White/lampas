// An indeclinable name after an article takes the article's case and number (story mw-u2w5klk.891, a finding of .808: Gen.8:4#18 τὰ Ἀραράτ was the model's unsure N-ASN beside τά T-APN, as 1Ki.2:35#231 τὰ Βαλλάθ was before .808 made it N-APN).
// The row is the committed one: a chosen N-APN, no mark.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readChoices } from '../../scripts/lxx/choices';

const row = (file: string, ref: string) => readChoices(readFileSync(`data/lxx/choices/${file}`, 'utf8'), file).get(ref);

describe('an indeclinable name after an article', () => {
  it('Gen.8:4#18 Ἀραράτ after τά (T-APN) is a chosen N-APN, not an unsure N-ASN', () => {
    const c = row('gen-02.tsv', 'Gen.8:4#18');
    expect(c?.parsing).toBe('N-APN');
    expect(c?.lemma.normalize('NFC')).toBe('Ἀραράτ'.normalize('NFC'));
    expect(c?.mark).toBe('');
  });
});
