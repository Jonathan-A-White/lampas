// A test that derives book after book trains the Septuagint parser once and hands it to every deriveBook call (story mw-fnvjof.17.491): deriveBook's default trains again at each call, about
// 3.6 s a book, and lxx-rechoose.test.ts (100 derivations) set the length of every full run. tests/unit/lxx-choices-unused.test.ts is the pattern: `const trained = train(input);` beside loadInput.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const LOOPING = ['tests/unit/lxx-rechoose.test.ts', 'tests/unit/lxx-choices-names-read.test.ts', 'tests/unit/lxx-choices-refused.test.ts'];

/** the code of a file without its comment lines */
const codeOf = (path: string): string[] =>
  readFileSync(path, 'utf8')
    .split('\n')
    .filter((l) => !/^\s*\/\//.test(l));

describe('the real-data tests that derive many books train the parser once', () => {
  it.each(LOOPING)('%s calls train( once', (path) => {
    expect(codeOf(path).filter((l) => /\btrain\(/.test(l))).toHaveLength(1);
  });

  it.each(LOOPING)('%s hands the trained parser to every deriveBook( call', (path) => {
    const calls = codeOf(path).filter((l) => /\bderiveBook\(/.test(l) && !/\bimport\b/.test(l));
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.filter((l) => !/deriveBook\(input, book, undefined, trained\b/.test(l))).toEqual([]);
  });
});
