// src/kit/peek/ is a Lego piece (docs/design/cross-references.md 'Lego pieces', mw-fnvjof.17.427): a later story lifts it to pwa-kit, so no file in it
// may reach outside the folder. React is the one package it may name.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = 'src/kit/peek';
const CODE = /\.(ts|tsx)$/;

function filesOf(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesOf(join(dir, e.name)) : CODE.test(e.name) ? [join(dir, e.name)] : []));
}

/** Every module a file names: `import ... from 'x'`, `export ... from 'x'`, `import('x')` and `import 'x'`. */
function importsOf(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])([^'"]+)\1/g)) out.push(m[2]);
  return out;
}

const allowed = (spec: string): boolean => spec === 'react' || spec.startsWith('react/') || (spec.startsWith('./') && !spec.includes('..'));

describe('src/kit/peek imports nothing from outside the folder', () => {
  const files = filesOf(DIR);

  it('has files, and a README that starts with an example over rows of a table', () => {
    expect(files.map((f) => f.slice(DIR.length + 1))).toEqual(expect.arrayContaining(['fold.ts', 'PeekList.tsx', 'trail.ts', 'react.tsx']));
    const readme = readFileSync(join(DIR, 'README.md'), 'utf8');
    expect(readme).toMatch(/foldByRank/);
    expect(readme).toMatch(/PeekList/);
    expect(readme).toMatch(/createTrail/);
    expect(readme).toMatch(/TrailChip/);
    expect(readme).toMatch(/row/i);
  });

  it('reads the imports a file can name', () => {
    expect(importsOf("import { a } from './a';\nimport type { B } from \"../b\";\nexport * from './c';\nconst d = import('d');\nimport 'e.css';")).toEqual(['./a', '../b', './c', 'd', 'e.css']);
  });

  for (const file of files) {
    it(`${file} names only its own folder and React`, () => {
      const outside = importsOf(readFileSync(file, 'utf8')).filter((spec) => !allowed(spec));
      expect(outside, file).toEqual([]);
    });
  }
});
