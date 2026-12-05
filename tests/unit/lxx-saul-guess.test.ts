// Σαούλ (story mw-u2w5klk.589, a finding of mw-u2w5klk.562): the Hebrew name Saul was read by a form rule that did not offer every case, so the model's rows for it were written
// `guess` (0.40, 'the model chose outside the candidates'). The listing now offers Σαούλ in every case of N-?SM, so no choices row for it stays a guess; lxx:rechoose turned them into chosen rows.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = join('data', 'lxx', 'choices');

describe('no choices row for Σαούλ is a guess', () => {
  it('holds every row of the lemma Σαούλ at the chosen confidence, none marked guess', () => {
    const guesses: string[] = [];
    let rows = 0;
    for (const f of readdirSync(DIR).filter((n) => n.endsWith('.tsv')).sort()) {
      for (const line of readFileSync(join(DIR, f), 'utf8').split('\n')) {
        const c = line.split('\t');
        if (c.length !== 6 || c[2].normalize('NFC') !== 'Σαούλ') continue;
        rows++;
        if (c[3] === 'guess') guesses.push(`${f}: ${c[0]}`);
      }
    }
    expect(rows).toBeGreaterThan(300);
    expect(guesses).toEqual([]);
  });
});
