// A contracted adjective in -εος (χρυσοῦς, ἀργυροῦς, χαλκοῦς, πορφυροῦς, σιδηροῦς) is an adjective, A-, not a noun (mapping 10 of scripts/lxx/morpheus.ts, story mw-u2w5klk.712). The choices and recheck rows
// a model session wrote under mapping 9 name these lemmas with a noun's N- code (Morpheus then gave χαλκοῖ as χάλκεος/N-NPM); under mapping 10 such a row names a reading the listing no longer
// has, and its word is pending again, so the chapter does not ship (1Ki.4 and 1Ki.7, Dan.2 and Dan.3; story mw-u2w5klk.722). Needs no Morpheus cache: it reads the committed rows alone.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const LEMMAS = ['χρύσεος', 'ἀργύρεος', 'χάλκεος', 'πορφύρεος', 'σιδήρεος'].map((l) => l.normalize('NFC'));
const DIRS = ['data/lxx/choices', 'data/lxx/recheck'];

/** The rows (file:line ref parsing lemma) of the choices and recheck files that name one of the contracted adjectives. */
function rowsNaming(): string[] {
  const out: string[] = [];
  for (const dir of DIRS) {
    for (const name of readdirSync(dir).filter((n) => n.endsWith('.tsv')).sort()) {
      readFileSync(join(dir, name), 'utf8')
        .split('\n')
        .forEach((line, i) => {
          const [ref = '', parsing = '', lemma = ''] = line.split('\t');
          if (!/^[1-3A-Za-z]{3}\.\d+:\d+#\d+$/.test(ref)) return;
          if (lemma.normalize('NFC').split(/,\s*/).some((l) => LEMMAS.includes(l))) out.push(`${dir}/${name}:${i + 1} ${ref} ${parsing} ${lemma}`);
        });
    }
  }
  return out;
}

describe('a row naming a contracted adjective in -εος carries an adjective code', () => {
  it('finds the rows to hold (the sweep is not empty)', () => {
    expect(rowsNaming().length).toBeGreaterThan(50);
  });

  it('has no row for χρύσεος, ἀργύρεος, χάλκεος, πορφύρεος or σιδήρεος with a noun code (N-)', () => {
    const nouns = rowsNaming().filter((r) => r.split(' ')[2]?.startsWith('N-'));
    expect(nouns).toEqual([]);
  });
});
