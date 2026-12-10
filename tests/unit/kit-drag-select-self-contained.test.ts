// tests/unit/kit-drag-select-self-contained.test.ts — src/kit/drag-select/ stands alone (mw-fnvjof.17.418, AC 9): no file of it imports anything outside the folder,
// and only react.ts imports a package (React). A later story lifts the folder into pwa-kit as it is; an import that leaves it would break that, so it fails here.
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const KIT = 'src/kit/drag-select';

/** Every module specifier a source file names: `from '…'`, a bare `import '…'`, and `import('…')`. */
export const specifiersOf = (text: string): string[] =>
  [...text.matchAll(/\bfrom\s*['"]([^'"]+)['"]|\bimport\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1] ?? m[2] ?? m[3]);

const files = () =>
  readdirSync(KIT, { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => ({ name: name.split(sep).join('/'), text: readFileSync(join(KIT, name), 'utf8') }));

describe('src/kit/drag-select', () => {
  it('has files to check', () => {
    expect(files().map((f) => f.name)).toEqual(expect.arrayContaining(['index.ts', 'range.ts', 'hold.ts', 'edgeScroll.ts', 'hit.ts', 'bindHold.ts', 'dragSelect.ts', 'react.ts']));
  });

  it('imports nothing that leaves the folder', () => {
    const root = resolve(KIT) + sep;
    const offences: string[] = [];
    for (const { name, text } of files()) {
      for (const spec of specifiersOf(text)) {
        if (!spec.startsWith('.')) continue;
        const target = resolve(KIT, name, '..', spec);
        if (!(target + sep).startsWith(root)) offences.push(`${KIT}/${name} imports '${spec}', which leaves the folder`);
      }
    }
    expect(offences).toEqual([]);
  });

  it('imports no package but React, and that in react.ts alone', () => {
    const offences: string[] = [];
    for (const { name, text } of files()) {
      for (const spec of specifiersOf(text)) {
        if (spec.startsWith('.')) continue;
        if (name === 'react.ts' && spec === 'react') continue;
        offences.push(`${KIT}/${name} imports the package '${spec}'`);
      }
    }
    expect(offences).toEqual([]);
  });

  it('the check itself sees an import that leaves the folder', () => {
    expect(specifiersOf(`import { copy } from '../../ui/clipboard';\nimport './side';\nconst x = await import("../far");`)).toEqual(['../../ui/clipboard', './side', '../far']);
  });
});
