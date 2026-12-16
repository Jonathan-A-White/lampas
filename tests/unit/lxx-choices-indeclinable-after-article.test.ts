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

  // mw-u2w5klk.913: the rows .891's sweep listed. A name the article is of takes the article's reading; where the article is not the name's (τῶν 'of the sons of', τῆς 'of Judah' after Bethlehem, τοῖς 'those in'), the row's reading stands, chosen.
  it.each([
    ['1ki-02.tsv', '1Ki.6:25#11', 'N-NSN', 'χερουβίμ', 'τὸ χερουβεὶν τὸ δεύτερον'],
    ['jos-03.tsv', 'Jos.13:5#20', 'N-ASN', 'Ἁερμών', 'τὸ ὄρος τὸ Ἁερμών'],
    ['jos-06.tsv', 'Jos.24:4#15', 'N-ASN', 'Σηείρ', 'τὸ ὄρος τὸ Σηείρ'],
    ['1sa-02.tsv', '1Sa.7:4#7', 'N-APF', 'Βααλείμ', 'τὰς Βααλείμ'],
    ['jdg-01.tsv', 'Jdg.1:20#6', 'N-ASF', 'Χεβρών', 'τὴν Χεβρών'],
    ['isa-03.tsv', 'Isa.15:9#5', 'N-NSN', 'Δειμών', 'τὸ ὕδωρ τὸ Δειμών'],
    ['jos-05.tsv', 'Jos.21:11#8', 'N-GSM', 'Ἐνάκ', 'μητρόπολιν τῶν Ἐνάκ, of the sons of Enak'],
    ['jos-05.tsv', 'Jos.22:34#7', 'N-GSM', 'Ῥουβήν', 'τῶν Ῥουβήν, of the sons of Reuben'],
    ['jos-05.tsv', 'Jos.22:34#10', 'N-GSM', 'Γάδ', 'τῶν Γάδ, of the sons of Gad'],
    ['1sa-07.tsv', '1Sa.30:28#7', 'N-DSF', 'Ἀμμαδεί', 'τοῖς Ἀμμαδεί, those in Ammadi'],
    ['rut-01.tsv', 'Rut.1:1#20', 'N-GSM', 'Ἰουδά', 'Βαιθλέεμ τῆς Ἰούδα, Bethlehem of Judah'],
    ['rut-01.tsv', 'Rut.1:2#19', 'N-GSM', 'Ἰουδά', 'Βαιθλέεμ τῆς Ἰούδα, Bethlehem of Judah'],
  ])('%s %s is a chosen %s %s (%s)', (file, ref, parsing, lemma) => {
    const c = row(file, ref);
    expect(c?.parsing).toBe(parsing);
    expect(c?.lemma.normalize('NFC')).toBe(lemma.normalize('NFC'));
    expect(c?.mark).toBe('');
  });
});
