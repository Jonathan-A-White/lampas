// The Septuagint word card's steps read the card through inCard (a waitFor that finds the dialog afresh each try), never a get straight on `within(sheet())`: the dialog is there at
// once but its rows are drawn later, and on a loaded host a plain get fell with 'the card shows the Parsing' while the file passed alone (mw-fnvjof.17.317.19, found by mw-fnvjof.17.317.18).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

export const straightReads = (source: string): string[] =>
  source
    .split('\n')
    .flatMap((line, i) => (/within\(sheet\(\)\)\.get(All)?By/.test(line) ? [`septuagint.steps.tsx:${i + 1}`] : []));

describe('the Septuagint card steps', () => {
  it('flag a get straight on the card (the check can fail)', () => {
    expect(straightReads("expect(within(sheet()).getByRole('button', { name }))")).toHaveLength(1);
  });

  it('read the card with a wait, never a get straight on within(sheet())', () => {
    const source = readFileSync(join(__dirname, '../../features/steps/septuagint.steps.tsx'), 'utf8');
    expect(straightReads(source), 'use inCard((card) => ...) so the read waits').toEqual([]);
  });
});
