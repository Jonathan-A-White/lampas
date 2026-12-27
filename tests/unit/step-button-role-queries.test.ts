// tests/unit/step-button-role-queries.test.ts — the recorded-voice, history, drill, paradigms and tutor-aloud steps find a button without a role query (mw-fi2wq9i.48, .69).
// A role query for a button works out the name of every button under its root, reading the computed style of what is under each, and again on every change of the page: over the
// whole App, within(<a sheet>) too, a loaded host outruns the wait. tests/support/find-button.ts (getButton, queryButton, findButton) reads labels and text and no style.
// Recipe to see it on a calm host: make window.getComputedStyle sleep 100 ms (Atomics.wait; 400 ms for paradigms) in tests/setup.ts and run the files. A `-t` filter must name the Background's step too.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const FILES = ['features/steps/recorded-voice.steps.tsx', 'features/steps/history.steps.tsx', 'features/steps/drill.steps.tsx', 'features/steps/paradigms.steps.tsx', 'features/steps/tutor-aloud.steps.tsx'];

describe('a step over the whole App', () => {
  it.each(FILES)('%s asks no role query for a button', (file) => {
    const offences = readFileSync(file, 'utf8')
      .split('\n')
      .flatMap((line, i) => (/(get|find|query)(All)?ByRole\(\s*'button'/.test(line) ? [`${file}:${i + 1} ${line.trim()}`] : []));
    expect(offences).toEqual([]);
  });
});
