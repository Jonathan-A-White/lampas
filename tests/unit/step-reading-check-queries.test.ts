// tests/unit/step-reading-check-queries.test.ts — the reading-check and grammar-approach steps look for a button or a Talk sheet without a role query
// over the whole screen (mw-fi2wq9i.41). screen.getByRole('button', { name }) works out the name and visibility of every word button of the Reader behind the Verse view:
// ~900 style reads, 1.5 to 3 s of the step 'he holds the bar for 2 seconds and lets go' at load 17, and on a loaded host the step outran 40 s.
// tests/support/find-button.ts reads each button's label and no style. A query inside a small box (within(panel()), within(walk())) is not meant.
// grammar-approach read its Talk sheet the same way inside a 20 s wait, which the query outran: features/steps/open-tutor.ts talkSheet is the cheap look.
// The Reading check box is the same (mw-fi2wq9i.44): its waits computed styles on every look and starved the app's own timers, so panel() finds it by label.
// Recipe to see it: make window.getComputedStyle sleep 50 ms in tests/setup.ts and run the two files.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const CASES: ReadonlyArray<[file: string, what: string, offence: RegExp]> = [
  ['features/steps/reading-check.steps.tsx', 'a button', /screen\.(find|get|query)(All)?ByRole\('button'/],
  ['features/steps/reading-check.steps.tsx', 'the Reading check box', /screen\.(find|get|query)(All)?ByRole\('region', \{ name: 'Reading check'/],
  ['features/steps/grammar-approach.steps.tsx', 'a dialog', /screen\.(find|get|query)(All)?ByRole\('dialog', \{ name: \/\^Talk /],
];

describe('the steps over the Reader', () => {
  it.each(CASES)('%s asks no role query over the whole screen for %s', (file, _what, offence) => {
    const offences = readFileSync(file, 'utf8')
      .split('\n')
      .flatMap((line, i) => (offence.test(line) ? [`${file}:${i + 1} ${line.trim()}`] : []));
    expect(offences).toEqual([]);
  });
});
