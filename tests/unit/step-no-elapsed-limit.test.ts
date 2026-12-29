// @vitest-environment node
// tests/unit/step-no-elapsed-limit.test.ts — no step puts an upper limit on the time it took by the host's clock (mw-rl10piw.84): a slow host runs the same
// code for longer, and refuses another story's landing. A step counts what was done, or counts on the app's own held clock (tests/support/held-clock.ts).
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** `expect(Date.now() - from).toBeLessThan(…)`, and the same with performance.now(), directly or through a const. */
function elapsedLimits(source: string): string[] {
  const took = [...source.matchAll(/\b(?:const|let)\s+(\w+)\s*=\s*(?:Date|performance)\.now\(\)\s*-/g)].map((m) => m[1]);
  const elapsed = ['(?:Date|performance)\\.now\\(\\)\\s*-[^;]*', ...took.map((name) => `${name}\\s*`)].join('|');
  return source.match(new RegExp(`expect\\(\\s*(?:${elapsed})\\)\\s*\\.toBeLessThan(?:OrEqual)?\\([^;]*`, 'g')) ?? [];
}

/** Every step file under features/steps and its sub-folders. */
const stepFiles = readdirSync('features/steps', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f));

describe("a step's limit on elapsed time", () => {
  it('is seen when written directly or through a const', () => {
    expect(elapsedLimits('expect(performance.now() - started).toBeLessThan(30_000);')).toHaveLength(1);
    expect(elapsedLimits('const took = Date.now() - from;\nexpect(took).toBeLessThanOrEqual(3000);')).toHaveLength(1);
    expect(elapsedLimits('const at = Date.now() - DAY;\nexpect(row.due).toBeLessThanOrEqual(Date.now() + DAY);')).toEqual([]);
  });

  it('is looked for in the sub-folders too', () => {
    expect(stepFiles).toContain('bible-talk/answer.steps.tsx');
  });

  it('is in no step file', () => {
    expect(stepFiles.length).toBeGreaterThan(100);
    expect(stepFiles.flatMap((f) => elapsedLimits(readFileSync(`features/steps/${f}`, 'utf8')).map((found) => `${f}: ${found}`))).toEqual([]);
  });
});
