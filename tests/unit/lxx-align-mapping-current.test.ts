// tests/unit/lxx-align-mapping-current.test.ts — mw-u2w5klk.866, widened by mw-u2w5klk.883: the pairing report of EVERY book (docs/lxx-align/<code>.txt) that records a Morpheus mapping says the mapping the code is at (MAPPING_VERSION). The test in lxx-align-choose-gen.test.ts
// skips a report written at another mapping ('not judged here'), so a report left at the old one is never compared with a fresh run, and `npm run lxx:align-expect -- --book <code>` rewrites it in every checkout.
// A landing that raises MAPPING_VERSION regenerates these reports (docs/lxx-align.md 'A pairing pass'): `npm run lxx:link`, then `npm run lxx:align-expect -- --book <code>`, on a host with the Morpheus cache, one book at a time.
// The *-notes.txt files are hand-written and name the mapping their book's report records only in a sentence: the second block checks that sentence against the report.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MAPPING_VERSION, mappingWord, recordedMapping } from '../../scripts/lxx/morpheus';

const DIR = join(process.cwd(), 'docs', 'lxx-align');
const read = (name: string): string => readFileSync(join(DIR, name), 'utf8');
const REPORTS = readdirSync(DIR)
  .filter((f) => /^[a-z0-9]{3}\.txt$/.test(f))
  .filter((f) => recordedMapping(read(f)) !== undefined)
  .map((f) => f.replace(/\.txt$/, ''))
  .sort();

describe('the pairing reports of every book that records a Morpheus mapping', () => {
  it('finds the reports', () => {
    expect(REPORTS.length).toBeGreaterThanOrEqual(30);
    for (const code of ['gen', 'exo', 'jos', 'num', 'isa', 'psa', '1sa']) expect(REPORTS).toContain(code);
  });

  it.each(REPORTS)('%s.txt records the current mapping', (code) => {
    expect(recordedMapping(read(`${code}.txt`))).toBe(mappingWord(MAPPING_VERSION));
  });
});

describe('the mapping a note or a test names for a book is the one its report records', () => {
  const NAMED = /docs\/lxx-align\/(\w{3})\.txt records 'Morpheus mapping: (\d+)\.'/g;
  const FILES = [
    ...readdirSync(DIR).filter((f) => f.endsWith('-notes.txt')).map((f) => join('docs', 'lxx-align', f)),
    ...readdirSync(join(process.cwd(), 'tests', 'unit')).filter((f) => f.startsWith('lxx-align')).map((f) => join('tests', 'unit', f)),
  ];
  it.each(FILES)('%s names the recorded mapping', (file) => {
    const text = readFileSync(join(process.cwd(), file), 'utf8');
    for (const m of text.matchAll(NAMED)) expect(m[2], `${file} says ${m[1]}.txt records ${m[2]}`).toBe(recordedMapping(read(`${m[1]}.txt`)));
  });
});
