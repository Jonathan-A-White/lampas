// A model or recheck story's data gate (mw check --part 1) runs in the foreground (mw-u2w5klk.869): since mw-2k3zxmt mw check runs a
// data-scope part by a process of its own, and the call ends 'still running' before 10 minutes; the Builder runs the same command again.
// docs/lxx-derivation.md 'A model session' and its story template say so, and never tell a Builder to nohup, background or tail --pid.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const doc = readFileSync('docs/lxx-derivation.md', 'utf8');
const session = doc.split('## A model session')[1]?.split('\n## ')[0] ?? '';
const template = session.split('**The story template**')[1] ?? '';

describe('docs/lxx-derivation.md on the data gate of a model story', () => {
  it("'A model session' says to run mw check --part N in the foreground and again when a call ends 'still running'", () => {
    expect(session).toMatch(/mw check[^\n]*--part N/);
    expect(session).toMatch(/foreground/);
    expect(session).toMatch(/still running/);
    expect(session).toMatch(/one per Bash call/);
  });
  it('the story template carries the same instruction, for model and recheck stories', () => {
    expect(template).toMatch(/mw check[^\n]*--part 1/);
    expect(template).toMatch(/foreground/);
    expect(template).toMatch(/still running/);
    expect(template).toMatch(/[Rr]echeck story:[^\n]*same/);
  });
  it('neither the session nor the whole doc tells a Builder to nohup, background or tail --pid', () => {
    expect(session).not.toMatch(/nohup/);
    expect(session).not.toMatch(/tail --pid/);
    expect(doc).not.toMatch(/nohup|tail --pid/);
  });
});
