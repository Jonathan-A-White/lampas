// The spelling of the lemma a choices or recheck row names (story mw-u2w5klk.808, a fold of .512, .723, .770, .814): the files are read as they stand, no sources needed.
//   - a middle deponent's lemma is written with the -ομαι the listing has (scripts/lxx/parser.ts DEPONENT_LEMMAS): a row that names πορεύω for ἐπορεύθην ships the same lemma (the candidate's), but is
//     the very row mw-u2w5klk.512 found, and a person reading the file sees an active verb the listing does not have;
//   - a guess row names a name in -ίτις or -ίτης with the acute on the ι the listing writes (Μωαβείτις), never with a circumflex (Μωαβεῖτις is the short endings' accent, carried over);
//   - 1Ki.2:35#231 τὰ Βαλλάθ is the neuter plural (N-APN) the article before it says, not the model's unsure N-ASN.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEPONENT_LEMMAS } from '../../scripts/lxx/parser';

const REF = /^[1-3A-Za-z]{3}\.\d+:\d+#\d+$/;
interface Row {
  file: string;
  ref: string;
  parsing: string;
  lemma: string;
  mark: string;
  confidence: string;
}
const rows = (dir: string): Row[] =>
  readdirSync(join('data/lxx', dir))
    .filter((f) => f.endsWith('.tsv'))
    .sort()
    .flatMap((file) =>
      readFileSync(join('data/lxx', dir, file), 'utf8')
        .split('\n')
        .map((line) => line.split('\t'))
        .filter((c) => c.length === 6 && REF.test(c[0]))
        .map((c) => ({ file: `${dir}/${file}`, ref: c[0], parsing: c[1], lemma: c[2].normalize('NFC'), mark: c[3], confidence: c[4] })),
    );
const all = [...rows('choices'), ...rows('recheck')];

describe('the lemma a row names (mw-u2w5klk.808)', () => {
  it('writes a middle deponent with its -ομαι: no row names πορεύω, ἐκπορεύω, εἰσπορεύω, διαπορεύω or προπορεύω', () => {
    const active = all.filter((r) => DEPONENT_LEMMAS.has(r.lemma)).map((r) => `${r.file} ${r.ref} ${r.lemma}`);
    expect(active).toEqual([]);
  });

  it('names a guessed name in -ίτις or -ίτης with the acute of the listing, not a circumflex', () => {
    const circumflex = all.filter((r) => r.mark === 'guess' && /ῖτ(ις|ης)$/.test(r.lemma)).map((r) => `${r.file} ${r.ref} ${r.lemma}`);
    expect(circumflex).toEqual([]);
  });

  // mw-u2w5klk.955: the listing offers the dictionary's headword beside Morpheus's variant one (scripts/lxx/complete.ts MORPHEUS_VARIANT_VERBS), so the row names the headword
  it('reads Zec.11:17#7 as καταλείπω V-2RAP-NPM, the headword, not the variant καταλιμπάνω', () => {
    expect(rows('choices').find((r) => r.ref === 'Zec.11:17#7')).toMatchObject({ parsing: 'V-2RAP-NPM', lemma: 'καταλείπω', mark: '', confidence: '0.80' });
  });

  // mw-u2w5klk.965: the sweep of .955: no row names a variant headword of Morpheus's (καταλιμπάνω and its compounds, κυκλάζω, ἑψάω, ἐξαείρω) where the listing offers the dictionary's
  it('names no verb by Morpheus\'s variant headword (-λιμπάνω, κυκλάζω, ἑψάω, ἐξαείρω): the dictionary\'s headword is offered beside it', () => {
    const variant = all.filter((r) => /(λιμπάνω|κυκλάζω|ἑψάω|ἐξαείρω)$/.test(r.lemma)).map((r) => `${r.file} ${r.ref} ${r.lemma}`);
    expect(variant).toEqual([]);
  });

  it('reads 1Ki.2:35#231 Βαλλάθ and Num.33:47#12 Ἀβαρείμ after the plural article τά as N-APN, chosen rows', () => {
    const row = (ref: string): Row | undefined => rows('choices').find((r) => r.ref === ref);
    expect(row('1Ki.2:35#231')).toMatchObject({ parsing: 'N-APN', lemma: 'Βαλλάθ', mark: '', confidence: '0.80' });
    expect(row('Num.33:47#12')).toMatchObject({ parsing: 'N-APN', lemma: 'Ἀβαρείμ', mark: '', confidence: '0.80' });
  });
});
