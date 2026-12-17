// mw-u2w5klk.935: μέλας ("black") and τάλας ("wretched") are adjectives (TBESG G:A); three shipped rows parsed μέλας as a noun
// (Sol.1:5#1 N-NSF, Sol.5:11#9 N-NPM, Zec.6:2#15 N-NPM) before the listing read Morpheus's table as the adjective (mw-u2w5klk.900).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = join('data', 'lxx', 'choices');
const rows = (): string[][] =>
  readdirSync(DIR)
    .filter((f) => f.endsWith('.tsv'))
    .flatMap((f) =>
      readFileSync(join(DIR, f), 'utf8')
        .split('\n')
        .map((l) => l.split('\t'))
        .filter((c) => c.length === 6 && /^[1-3A-Za-z]{3}\.\d+:\d+#\d+$/.test(c[0])),
    );

describe('the adjectives μέλας and τάλας in data/lxx/choices (mw-u2w5klk.935)', () => {
  it('parses no μέλας or τάλας row as a noun', () => {
    const lemma = (s: string): string => s.normalize('NFC');
    const nouns = rows().filter((c) => [lemma('μέλας'), lemma('τάλας')].includes(lemma(c[2])) && c[1].startsWith('N-'));
    expect(nouns.map((c) => `${c[0]} ${c[1]}`)).toEqual([]);
  });

  it('reads the three rows as adjectives', () => {
    const by = new Map(rows().map((c) => [c[0], c[1]]));
    expect(by.get('Sol.1:5#1')).toBe('A-NSF');
    expect(by.get('Sol.5:11#9')).toBe('A-NPM');
    expect(by.get('Zec.6:2#15')).toBe('A-NPM');
  });
});
