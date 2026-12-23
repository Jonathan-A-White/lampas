// What a hold copied is said for a few seconds on a real timer (src/copy/useCopyHold.ts ROW_MS, COPIED_MS). A loaded host takes longer than that between the step that
// taps and the step that reads, so copy-hold.steps.tsx starts its test clock in open(), before the app is drawn, and holds both timers on it (mw-06ggew.55: 'the row
// says "Copied Romans 8:13-17"' read an empty row in a gate).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(join(__dirname, '../../features/steps/copy-hold.steps.tsx'), 'utf8');

describe('the copy-hold steps', () => {
  it('start the clock of the row and the toast before every scenario draws the app', () => {
    const open = /async function open\([\s\S]*?\n}\n/.exec(source)?.[0] ?? '';
    expect(open).toContain('render(<App />)');
    expect(open.slice(0, open.indexOf('render(<App />)')), 'open() draws the app with what was copied still timed by the host').toContain('startRowClock();');
    expect(source, 'the clock holds the toast of a heading as it holds the row').toContain('ms !== ROW_MS && ms !== COPIED_MS');
  });
});
