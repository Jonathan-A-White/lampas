// tests/unit/narration-instructions.test.ts — the narration instructions count a point told by what it comes to as caught (mw-fnvjof.17.358).
// The grist smoke of 2026-11-27 18:06Z: a narration of Genesis 1:3-5 ending "and that was the end of the first day" had the tutor list
// "There was evening and morning, the first day" as missed. The live proof is grinds/examples/narration/genesis-1-3-5-told-in-full.json;
// this pins the wording that keeps it caught, as a model reads it (the lines joined, as a paragraph is read).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import '../support/grinds-in-graph';

const instructions = readFileSync('grinds/narration.instructions.md', 'utf8').replace(/\s*\n\s*/g, ' ');

describe('the narration instructions on what is caught', () => {
  it('count a point told by what it comes to, without its details, as caught', () => {
    expect(instructions).toContain('A point told by what it comes to, without its details, is caught');
  });
  it('give the end of a day told in sum as a point caught, not missed', () => {
    expect(instructions).toContain(
      '`and that was the end of the first day` tells `there was evening, and there was morning, the first day`, so it is not missed',
    );
  });
});
