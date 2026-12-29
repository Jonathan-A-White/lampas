// @vitest-environment node
// tests/unit/install-scripts.test.ts: every package with an install script has its answer in package.json's allowScripts, or npm ci warns that it is not yet covered (mw-jvmsskf).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Locked {
  version?: string;
  hasInstallScript?: boolean;
  os?: string[];
}

const read = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));

describe('allowScripts in package.json', () => {
  it('answers for every package in the lock file that runs an install script on Linux', () => {
    const { packages } = read('package-lock.json') as { packages: Record<string, Locked> };
    const { allowScripts } = read('package.json') as { allowScripts: Record<string, boolean> };
    const unanswered = Object.entries(packages)
      // a package for another system (fsevents, Mac only) is not installed on the hosts, and npm does not list it
      .filter(([, locked]) => locked.hasInstallScript && (!locked.os || locked.os.includes('linux')))
      .map(([path, locked]) => ({ name: path.split('node_modules/').pop()!, version: locked.version }))
      .filter(({ name, version }) => !(name in allowScripts) && !(`${name}@${version}` in allowScripts))
      .map(({ name, version }) => `${name}@${version}`);
    expect(unanswered).toEqual([]);
  });
});
