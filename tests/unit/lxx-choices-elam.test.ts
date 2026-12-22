// The name Elam (Swete's Αἰλάμ, Αἰλάμ, Αἰλὰμ) is named by the capital lemma the listing offers, not by the lower-case αιλάμ (story mw-u2w5klk.971, a fold of .349.261): ten rows of seven books
// named it under αιλάμ, the common noun 'porch of the temple' (1 Kings 6 and 7, 2 Chronicles 3:4, Ezekiel 8:16 and 40 to 46), which is a different word. The files are read as they stand, no sources needed.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const REF = /^[1-3A-Za-z]{3}\.\d+:\d+#\d+$/;
interface Row {
  file: string;
  ref: string;
  parsing: string;
  lemma: string;
}
const choices = (): Row[] =>
  readdirSync('data/lxx/choices')
    .filter((f) => f.endsWith('.tsv'))
    .sort()
    .flatMap((file) =>
      readFileSync(join('data/lxx/choices', file), 'utf8')
        .split('\n')
        .map((line) => line.split('\t'))
        .filter((c) => c.length === 6 && REF.test(c[0]))
        .map((c) => ({ file, ref: c[0], parsing: c[1], lemma: c[2].normalize('NFC') })),
    );

// the ten words that are the name, each read in its verse: Elam as a man of Benjamin (1Ch.8:24, 8:39), a place of the Benjamites (1Ch.8:13), the king's land (Gen.14:1, 14:9; Jer.32:11), the gate of Elam (Dan.8:2),
// the sons of Elam (Neh.7:12), a king of Hebron's neighbour (Jos.10:3) and the court named for it (Eze.48:1)
const NAME = ['1Ch.8:13#11', '1Ch.8:24#6', '1Ch.8:39#6', 'Gen.14:1#17', 'Gen.14:9#4', 'Dan.8:2#30', 'Jer.32:11#4', 'Neh.7:12#2', 'Jos.10:3#7', 'Eze.48:1#27'];

describe('the name Elam is Αἰλάμ, not the porch αιλάμ (mw-u2w5klk.971)', () => {
  it('names each of the ten words of the name by the capital lemma Αἰλάμ', () => {
    const rows = choices();
    const got = NAME.map((ref) => `${ref} ${rows.find((r) => r.ref === ref)?.lemma}`);
    expect(got).toEqual(NAME.map((ref) => `${ref} ${'Αἰλάμ'.normalize('NFC')}`));
  });

  it('leaves the porch of the temple under αιλάμ in the books that name it (1 Kings, 2 Chronicles 3:4, Ezekiel 8 to 46) and names no other row so', () => {
    const porch = choices().filter((r) => r.lemma === 'αιλάμ');
    expect(porch.length).toBe(42);
    expect(porch.filter((r) => NAME.includes(r.ref))).toEqual([]);
    expect([...new Set(porch.map((r) => r.file))].sort()).toEqual(['1ki-02.tsv', '1ki-03.tsv', '2ch-01.tsv', 'eze-02.tsv', 'eze-08.tsv', 'eze-09.tsv', 'eze-10.tsv']);
  });
});
