// tests/unit/lxx-gen-sara.test.ts — Sarai and Sarah in Genesis (story mw-u2w5klk.599, a finding of mw-u2w5klk.555).
// Swete spells Sarai Σάρα up to Genesis 17:15 and Sarah Σάρρα from 17:15 on: 'οὐ κληθήσεται τὸ ὄνομα αὐτῆς Σάρα, ἀλλὰ Σάρρα' is a renaming in the text, so the two spellings are two names. The model had
// written the 14 forms of Σάρα before it as lemma Σάρρα (the New Testament's), outside the candidates, so each stood a guess (0.40); the listing offers the form's own Σάρα, and they are chosen with it (0.80).
// The rows of Σάρρα from 17:15#18 on are the listing's own and keep their lemma.
// Gen.16:1#1 opens its verse, where Swete capitalises any word, so the capital rule left it with Morpheus's σάρον alone and its row stood a guess; a verse's first word Morpheus reads only as a common word, never written in lower case, is owed the name its shape gives (story mw-u2w5klk.616).
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { derivedBook } from '../../scripts/lxx/batches';
import { lxxRealData } from '../support/lxx-real-data';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const DIR = 'data/lxx/choices';
const rows = readdirSync(DIR)
  .filter((f) => f.startsWith('gen-') && f.endsWith('.tsv'))
  .flatMap((f) => readFileSync(join(DIR, f), 'utf8').split('\n').map((l) => l.split('\t')));

const SARA = [
  'Gen.11:29#12', 'Gen.11:30#3', 'Gen.11:31#20', 'Gen.12:11#11', 'Gen.12:17#16', 'Gen.16:2#3', 'Gen.16:3#3',
  'Gen.16:1#1', 'Gen.16:5#3', 'Gen.16:6#5', 'Gen.16:6#23', 'Gen.16:8#9', 'Gen.16:8#19', 'Gen.17:15#7', 'Gen.17:15#16',
];

describe('Genesis, Σάρα before 17:15', () => {
  it.each(SARA)('%s is chosen with its own lemma Σάρα, unmarked at 0.80', (ref) => {
    const row = rows.find((r) => r[0] === ref);
    expect(row?.[2].normalize('NFC')).toBe('Σάρα');
    expect(row?.slice(3, 6)).toEqual(['', '0.80', '']);
  });

  it('leaves no guess row naming Σάρα or Σάρρα in Genesis', () => {
    const left = rows.filter((r) => r.length === 6 && r[3] === 'guess' && /^Σάρρ?α$/.test(r[2].normalize('NFC')));
    expect(left.map((r) => [r[0], r[2].normalize('NFC')])).toEqual([]);
  });
});

const real = lxxRealData();
describe.skipIf(!real.run)('Genesis, Σάρρα from 17:15', () => {
  it('lists Σάρα N-NSF as a candidate of Gen.16:1#1, the word that opens the verse, beside Morpheus\'s σάρον', { timeout: HOOK_TIMEOUT_MS }, async () => {
    const result = await derivedBook('gen', { rawDir: real.rawDir, outDir: dirname(real.morpheusDir) });
    const word = result.pending.find((w) => w.ref === 'Gen.16:1#1');
    expect(word?.candidates.map((c) => `${c.lemma.normalize('NFC')} ${c.morph}`)).toContain('Σάρα N-NSF');
  });

  it('has the listing settle Gen.17:15#18 with Σάρρα, the new name', { timeout: HOOK_TIMEOUT_MS }, async () => {
    const result = await derivedBook('gen', { rawDir: real.rawDir, outDir: dirname(real.morpheusDir) });
    expect(result.derived.find((w) => w.ref === 'Gen.17:15#18')?.lemma.normalize('NFC')).toBe('Σάρρα');
  });
});
