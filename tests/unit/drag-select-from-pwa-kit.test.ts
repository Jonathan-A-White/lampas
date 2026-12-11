// tests/unit/drag-select-from-pwa-kit.test.ts — Lampas reads drag-select from pwa-kit (mw-fnvjof.17.422): the folder src/kit/drag-select/ is gone (the piece and its four tests live in
// pwa-kit/drag-select since 0.15.0), and the code that drags to copy imports it from the package.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const sources = () =>
  readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => ({ name: `src/${name.split(sep).join('/')}`, text: readFileSync(join('src', name), 'utf8') }));

describe('drag-select comes from pwa-kit', () => {
  it('src/kit/drag-select/ is gone', () => {
    expect(existsSync('src/kit/drag-select')).toBe(false);
  });

  it('useCopyDrag imports the piece from pwa-kit/drag-select', () => {
    const text = readFileSync('src/copy/useCopyDrag.ts', 'utf8');
    expect(text).toMatch(/from\s*['"]pwa-kit\/drag-select['"]/);
  });

  it('no file of src/ imports a drag-select of Lampas\'s own', () => {
    const offences = sources()
      .filter(({ text }) => /from\s*['"]\.[^'"]*\/drag-select['"]/.test(text))
      .map(({ name }) => name);
    expect(offences).toEqual([]);
  });
});
