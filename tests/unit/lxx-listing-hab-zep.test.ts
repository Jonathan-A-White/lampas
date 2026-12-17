// Listing gaps from Habakkuk and Zephaniah batch 1 (story mw-u2w5klk.893, from the closing comments of mw-u2w5klk.254 and .256): a masculine name in -ου that Morpheus reads only as a neuter name's genitive
// (Zep.1:1#13 Ἀμορίου, Ἀμόριον N-GSN) has the masculine name's readings beside it; a compound Morpheus writes with a hyphen and the listing joins as the lexicon has it (Zep.3:19#17 ἐκπεπιεσμένην, ἐκ-πιέζω)
// is listed with Morpheus's label in the support column, not a count of 0 the New Testament never gave. Never the network: the fakes of tests/unit/lxx-listing-gaps.test.ts.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NOTE_NOT_IN_NT, capitalNamesBesideMorpheus, type PendingWord, type WordCandidate } from '../../scripts/lxx/derive';
import { completeReadings } from '../../scripts/lxx/complete';
import { listingLines } from '../../scripts/lxx/pending';
import { nameBesideMorpheus } from '../../scripts/lxx/parser';
import { readTbesg } from '../../scripts/lxx/tbesg';
import type { SweteWord } from '../../scripts/lxx/swete';

const nfc = (s: string): string => s.normalize('NFC');
const names = (cs: ReadonlyArray<{ lemma: string; morph: string }>): string[] => cs.map((c) => `${c.lemma} ${c.morph}`);
const morpheus = (lemma: string, morph: string): WordCandidate => ({ lemma: nfc(lemma), morph, support: 0, share: 0, via: ['Morpheus: the second method, a build tool'], source: 'morpheus' });
const row = (n: number, lemma: string, pos: string): string => `G${9800 + n}\tG${9800 + n} =\tG${9800 + n}\t${lemma}\tx\t${pos ? `G:${pos}` : ''}\tgloss\t`;

describe('a masculine name Morpheus reads only as a neuter name\'s genitive (mw-u2w5klk.893)', () => {
  it('offers the masculine genitive of Ἀμορίου (Zep.1:1#13) beside Morpheus\'s Ἀμόριον N-GSN', () => {
    const got = names(nameBesideMorpheus(nfc('Ἀμορίου'), [{ lemma: nfc('Ἀμόριον'), morph: 'N-GSN' }]));
    expect(got).toEqual(expect.arrayContaining([nfc('Ἀμορίας N-GSM')]));
  });

  it('lists it in the pending word, with Morpheus\'s reading kept', () => {
    const word: PendingWord = { ref: 'Zep.1:1#13', candidates: [morpheus('Ἀμόριον', 'N-GSN')], notes: [NOTE_NOT_IN_NT] };
    const got = capitalNamesBesideMorpheus(word, nfc('Ἀμορίου'), false, false);
    expect(names(got.candidates)).toEqual(expect.arrayContaining([nfc('Ἀμόριον N-GSN'), nfc('Ἀμορίας N-GSM')]));
  });

  it('leaves a neuter plural place alone (Γαλγάλοις is Γάλγαλα N-DPN, no masculine name)', () => {
    expect(nameBesideMorpheus(nfc('Γαλγάλοις'), [{ lemma: nfc('Γάλγαλα'), morph: 'N-DPN' }])).toEqual([]);
  });

  it('leaves a neuter nominative or accusative alone (Ἰταβύριον)', () => {
    expect(nameBesideMorpheus(nfc('Ἰταβύριον'), [{ lemma: nfc('Ἰταβύριον'), morph: 'N-ASN' }])).toEqual([]);
  });
});

describe('a compound Morpheus writes with a hyphen is listed with Morpheus\'s label (mw-u2w5klk.893)', () => {
  const lexicon = readTbesg([['ἐκπιέζω', 'V']].map(([l, p], i) => row(i, l, p)).join('\n'));
  const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
  const form = nfc('ἐκπεπιεσμένην');
  const swete: SweteWord = { ref: 'Zep.3:19#17', verse: 'Zep.3:19', line: 1, display: form, form };

  it('shows (morpheus), not (0), for the joined ἐκπιέζω V-RPP-ASF (Zep.3:19#17)', () => {
    const word: PendingWord = { ref: swete.ref, candidates: [morpheus('ἐκ-πιέζω', 'V-RMP-ASF'), morpheus('ἐκ-πιέζω', 'V-RPP-ASF')], notes: [NOTE_NOT_IN_NT] };
    const [done] = completeReadings([word], () => form, undefined, parser, {});
    const line = listingLines([swete], [done]).join('\n');
    expect(line).toContain(nfc('ἐκπιέζω V-RPP-ASF (morpheus)'));
    expect(line).toContain(nfc('ἐκπιέζω V-RMP-ASF (morpheus)'));
    expect(line).not.toContain('(0)');
  });
});

describe('an Attic future in -ῶνται of a verb in -άζω is no present (mw-u2w5klk.893, Zep.2:9#38 διαρπῶνται)', () => {
  const lexicon = readTbesg([['διαρπάζω', 'V']].map(([l, p], i) => row(i, l, p)).join('\n'));
  const parser = { lexicon, ntPos: new Map<string, Set<string>>() };
  const form = nfc('διαρπῶνται');

  it('lists the future middle alone: the present of διαρπάζω is διαρπάζονται, and no verb διαρπάω exists to read -ῶνται as a present of', () => {
    const word: PendingWord = { ref: 'Zep.2:9#38', candidates: [morpheus('διαρπάζω', 'V-FMI-3P')], notes: [NOTE_NOT_IN_NT] };
    const [done] = completeReadings([word], () => form, undefined, parser, {});
    const got = names(done.candidates.filter((c) => !c.hidden));
    expect(got).toEqual([nfc('διαρπάζω V-FMI-3P')]);
  });
});

describe('Zep.1:1#13 Ἀμορίου is a chosen row under the lemma the listing offers (mw-u2w5klk.933)', () => {
  const rows = readFileSync('data/lxx/choices/zep-01.tsv', 'utf8').split('\n').filter((l) => l.startsWith('Zep.1:1#13\t'));

  it('holds one row, N-GSM Ἀμορίας, unmarked at 0.80 with no note: the listing offers Ἀμορίας N-GSM (the first test above), not Ἀμαρίας', () => {
    expect(rows).toHaveLength(1);
    const [, parsing, lemma, mark, confidence, note] = rows[0].split('\t');
    expect([parsing, nfc(lemma), mark, confidence, note]).toEqual(['N-GSM', nfc('Ἀμορίας'), '', '0.80', '']);
  });
});
