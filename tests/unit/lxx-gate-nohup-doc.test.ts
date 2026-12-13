// A model or recheck story's data gate (mw check --part 1) takes about 23 minutes, longer than the 10 minute foreground call (mw-u2w5klk.856):
// docs/lxx-derivation.md 'A model session' and its story template tell the Builder to run it with nohup and wait on its pid with tail --pid.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const doc = readFileSync('docs/lxx-derivation.md', 'utf8');
const session = doc.split('## A model session')[1]?.split('\n## ')[0] ?? '';
const template = session.split('**The story template**')[1] ?? '';

describe('docs/lxx-derivation.md on the data gate of a model story', () => {
  it("'A model session' says to run mw check --part 1 with nohup and tail --pid, not in the foreground", () => {
    expect(session).toMatch(/mw check[^\n]*--part 1/);
    expect(session).toMatch(/nohup/);
    expect(session).toMatch(/tail --pid/);
  });
  it('the story template carries the same instruction, for model and recheck stories', () => {
    expect(template).toMatch(/mw check[^\n]*--part 1/);
    expect(template).toMatch(/nohup/);
    expect(template).toMatch(/tail --pid/);
    expect(template).toMatch(/[Rr]echeck story:[^\n]*(same|nohup)/);
  });
});
