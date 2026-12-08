// tests/unit/summary-instructions.test.ts — the summary instructions count a point told by what it comes to as present (mw-fnvjof.17.400).
// The same gap as the narration grind's (mw-fnvjof.17.358, "There was evening and morning, the first day" listed as missed though he told it
// in sum): a summary tells most points in sum, and the rule had no worked case of one counted present. The live proof is
// grinds/examples/summary/genesis-1-3-5-first-day-told-in-sum.json; this pins the wording that keeps it present, as a model reads it
// (the lines joined, as a paragraph is read).
import { describe, expect, it } from 'vitest';
import '../support/grinds-in-graph';
import { instructionsOf } from '../../scripts/grind-parts';

const instructions = instructionsOf('summary').replace(/\s*\n\s*/g, ' ');

describe('the summary instructions on what is present', () => {
  it('count a point told by what it comes to, without its details, as present', () => {
    expect(instructions).toContain('A point told by what it comes to, without its details, is present');
  });
  it('give the end of a day told in sum as a point present, not missing', () => {
    expect(instructions).toContain(
      '`and that was the end of the first day` tells `there was evening, and there was morning, the first day`, so it is not missing',
    );
  });
});
