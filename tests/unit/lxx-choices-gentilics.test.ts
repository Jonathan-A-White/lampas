// mw-u2w5klk.878: a gentilic person-name guess row that keeps a lemma the listing does not offer says which lemma the listing offers and why this one is kept,
// and one gentilic is one lemma across the books (the Amalekite was Ἀμαληκείτης in three rows and Ἀμαληκίτης in a fourth).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NOTE_GUESS_CHECKED } from '../../scripts/lxx/choices';

const DIR = join('data', 'lxx', 'choices');
const rows = (): string[][] =>
  readdirSync(DIR)
    .filter((f) => f.endsWith('.tsv'))
    .flatMap((f) =>
      readFileSync(join(DIR, f), 'utf8')
        .split('\n')
        .map((l) => [f, ...l.split('\t')])
        .filter((c) => c.length === 7 && /^[1-3A-Za-z]{3}\.\d+:\d+#\d+$/.test(c[1])),
    );

describe('the gentilic guess rows of data/lxx/choices (mw-u2w5klk.878)', () => {
  it('leaves no -ίτης or -είτης guess row with the bare checked note: each names the listing\'s lemma and why its own is kept', () => {
    const bare = rows().filter((c) => c[4] === 'guess' && c[6] === NOTE_GUESS_CHECKED && /(ίτης|είτης)$/.test(c[3].normalize('NFC')));
    expect(bare.map((c) => c.slice(0, 4).join(' '))).toEqual([]);
    const said = rows().filter((c) => c[4] === 'guess' && c[6].startsWith(`${NOTE_GUESS_CHECKED}: `) && /(ίτης|είτης)$/.test(c[3].normalize('NFC')));
    for (const c of said) expect(c[6], c[1]).toMatch(/[Ͱ-Ͽἀ-῿]{4,}/);
    expect(said.map((c) => c[1]).sort()).toEqual(['1Sa.15:6#13', '1Sa.30:13#21', '1Sa.6:18#40', '2Sa.1:13#17', 'Gen.38:20#14', 'Jos.13:3#35']);
  });

  it('has one lemma for the Amalekite in every row', () => {
    const lemmas = new Set(rows().filter((c) => c[3].normalize('NFC').startsWith('Ἀμαληκ')).map((c) => c[3].normalize('NFC')));
    expect([...lemmas]).toEqual(['Ἀμαληκείτης']);
  });

  it('takes the listing\'s Αἰλαμείτης for the Elamites of Isa.11:11, as the two rows of Jer.36 do, as a chosen row', () => {
    const row = rows().find((c) => c[1] === 'Isa.11:11#37')!;
    expect(row.slice(2).join('\t')).toBe('N-GPM\tΑἰλαμείτης\t\t0.80\t');
  });
});
