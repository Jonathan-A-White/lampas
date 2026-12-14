// tests/unit/lxx-align-mapping-current.test.ts — mw-u2w5klk.866: the pairing reports of these books say the Morpheus mapping the code is at (MAPPING_VERSION). The test in lxx-align-choose-gen.test.ts
// skips a report written at another mapping ('not judged here'), so a report left at the old one is never compared with a fresh run, and `npm run lxx:align-expect -- --book <code>` rewrites it in every checkout.
// A landing that raises MAPPING_VERSION regenerates these reports (docs/lxx-align.md 'A pairing pass'): `npm run lxx:link`, then `npm run lxx:align-expect -- --book <code>`, on a host with the Morpheus cache.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MAPPING_VERSION, mappingWord, recordedMapping } from '../../scripts/lxx/morpheus';

const CURRENT = ['gen', 'exo', 'jos', 'num', 'isa'];

describe('the pairing reports of the books kept at the current Morpheus mapping', () => {
  it.each(CURRENT)('%s.txt records the current mapping', (code) => {
    const text = readFileSync(join(process.cwd(), 'docs', 'lxx-align', `${code}.txt`), 'utf8');
    expect(recordedMapping(text)).toBe(mappingWord(MAPPING_VERSION));
  });
});
