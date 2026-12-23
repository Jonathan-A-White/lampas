// A parsing Lampas cannot put in words holds its whole Greek chapter back (scripts/lxx/release.ts), so no choices or recheck row may name one (story mw-u2w5klk.349.420):
// 2Ki.2:14#20 ἀφφώ named TAGNT's INJ-HEB, which decodeParse does not know, and 2 Kings 2 was not shipped. The files are read as they stand, no sources needed.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeParse } from '../../src/data/parseCode';

const REF = /^[1-3A-Za-z]{3}\.\d+:\d+#\d+$/;
const rows = (dir: string): Array<{ file: string; ref: string; parsing: string }> =>
  readdirSync(join('data/lxx', dir))
    .filter((f) => f.endsWith('.tsv'))
    .sort()
    .flatMap((file) =>
      readFileSync(join('data/lxx', dir, file), 'utf8')
        .split('\n')
        .map((line) => line.split('\t'))
        .filter((c) => c.length === 6 && REF.test(c[0]))
        .map((c) => ({ file: `${dir}/${file}`, ref: c[0], parsing: c[1] })),
    );

const sayable = (parsing: string): boolean => {
  try {
    decodeParse(parsing);
    return true;
  } catch {
    return false;
  }
};

describe('the parsing a row names can be put in words (mw-u2w5klk.349.420)', () => {
  it('names no parsing decodeParse refuses, in the choices and the recheck files', () => {
    const all = [...rows('choices'), ...rows('recheck')];
    expect(all.length).toBeGreaterThan(1000);
    expect(all.filter((r) => !sayable(r.parsing)).map((r) => `${r.file} ${r.ref} ${r.parsing}`)).toEqual([]);
  });
});
