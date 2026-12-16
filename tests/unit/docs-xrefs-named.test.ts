// mw-fnvjof.17.448: the cross-references' files are named where a later Builder looks first: docs/layout/data.md (the files),
// docs/commands.md 'Data and sweep commands' (the command) and a docs/layout file for src/kit/peek/.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string): string => readFileSync(join(process.cwd(), path), 'utf8');

describe('the cross-references build is named in the docs a Builder reads first', () => {
  it('docs/layout/data.md names public/xrefs/ and scripts/xrefs/', () => {
    const text = read('docs/layout/data.md');
    expect(text).toContain('public/xrefs/');
    expect(text).toContain('scripts/xrefs');
  });

  it("docs/commands.md 'Data and sweep commands' names npm run xrefs:build", () => {
    const text = read('docs/commands.md');
    const section = text.slice(text.indexOf('## Data and sweep commands'));
    expect(section).toContain('npm run xrefs:build');
  });

  it('a docs/layout file names src/kit/peek/', () => {
    const named = readdirSync(join(process.cwd(), 'docs/layout')).filter((f) => read(`docs/layout/${f}`).includes('src/kit/peek'));
    expect(named.length).toBeGreaterThan(0);
  });
});
