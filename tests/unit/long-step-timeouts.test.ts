// @vitest-environment node
// tests/unit/long-step-timeouts.test.ts — the two step files whose steps run a long chain of writes or taps give their steps the one long budget (mw-qtu3zvz.290).
// In gate part 6 under load (the part took 815 s), 'When he chooses "Greek and Hebrew" under Which languages? again' (languages.steps.tsx) and 'no control of the word's sheet changes the
// page's address' (study-this.steps.tsx) failed and passed alone. The first step is a run of writes that every drawn Settings row re-reads over fake-indexeddb: 30 s alone beside the other
// file on a calm 8-core host, so the 90 s it was given is outrun at a load of three. The second taps every control of the sheets over a word, some hundred taps, and had only the preset's
// 40 s. Each wait inside them already goes on only while the screen or the store moves (waitWhileChanging), so a stuck step still fails after one ASYNC_WAIT_MS; what ran out was the step's
// own budget. The budget is LONG_STEP_TEST_MS (tests/support/timeouts.ts), set with vi.setConfig in each file, not a number of the file's own.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LONG_STEP_TEST_MS } from '../support/timeouts';

const FILES = ['features/steps/languages.steps.tsx', 'features/steps/study-this.steps.tsx'];

/** The slowest the choosing step took alone on a calm 8-core host (30 s, mw-qtu3zvz.290): the budget is a multiple of it that a load of 5 or more does not outrun. */
const CALM_SLOWEST_STEP_MS = 30_000;

describe('LONG_STEP_TEST_MS', () => {
  it('is at least five times the slowest step alone, and above the 90 s languages.steps.tsx had', () => {
    expect(LONG_STEP_TEST_MS).toBeGreaterThanOrEqual(5 * CALM_SLOWEST_STEP_MS);
    expect(LONG_STEP_TEST_MS).toBeGreaterThan(90_000);
  });
});

describe('the step files with a long chain in one step', () => {
  for (const file of FILES) {
    it(`${file} sets its testTimeout to LONG_STEP_TEST_MS`, () => {
      const text = readFileSync(file, 'utf8');
      expect(text, `${file} imports LONG_STEP_TEST_MS from tests/support/timeouts`).toMatch(/import \{[^}]*\bLONG_STEP_TEST_MS\b[^}]*\} from '\.\.\/\.\.\/tests\/support\/timeouts'/);
      expect(text, `${file} calls vi.setConfig with it`).toMatch(/vi\.setConfig\(\{ testTimeout: LONG_STEP_TEST_MS \}\)/);
      expect(text, `${file} has no testTimeout of its own`).not.toMatch(/testTimeout: [\d_]+/);
    });
  }
});
