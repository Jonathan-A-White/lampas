// The walk of a sheet's controls (noControlLeaves, features/steps/study-this.steps.tsx) lets the last draw's effects run before it moves again (mw-u2w5klk.912): a sheet takes its history
// entry in an effect React runs in a task after the draw, and a walk that taps or steps Back in between closed the word's sheet and every sheet under it on a loaded host ('the word's sheet is
// closed, after a tap on "ἀγάπη"', batch 1004). A draw is seen at once, its effects are not, so each tap and each Back is followed by `settled()` (turns of the task queue, not milliseconds),
// and a Back is waited for in its landing (the depth falling) before the sheets it draws are read.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(join(__dirname, '../../features/steps/study-this.steps.tsx'), 'utf8');
const walk = source.slice(source.indexOf('async function noControlLeaves('), source.indexOf('/** The Paradigm row of the word'));

describe('the walk of a sheet\'s controls', () => {
  it('lets the effects of a draw run after each tap (settled)', () => {
    expect(walk).toMatch(/await user\.click\(next\.button\);\s+tapped\.push\(next\.name\);\s+await settled\(\);/);
  });
  it('waits for a Back to land, then for the sheets it draws, then for their effects', () => {
    expect(walk).toMatch(/act\(\(\) => window\.history\.back\(\)\);[\s\S]*?toBeLessThan\(depthThen\)[\s\S]*?\.not\.toBe\(was\)\);\s+await settled\(\);/);
  });
  it('counts turns of the task queue, never milliseconds', () => {
    expect(walk).toMatch(/const settled = async[\s\S]*?await oneTurn\(\);/);
    expect(walk).not.toMatch(/setTimeout|waitForTimeout/);
  });
});
