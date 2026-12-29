// A step that reads a fact off a word sheet right after `await sheet()` waits for it (findAllByText): the dialog is there at once but its rows are drawn once the
// settings store has been read, and any extra early read or write on it (the startBackgroundWrites of App) fails a read with no wait (mw-r9xo1pj.34, found by mw-r9xo1pj.20).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const STEPS = join(__dirname, '../../features/steps');

/** Every file under features/steps and its sub-folders. */
const stepFiles = readdirSync(STEPS, { recursive: true, encoding: 'utf8' });

const wordSheetSteps = (names: string[]): string[] => names.filter((n) => /word-sheet.*\.steps\.tsx?$/.test(n));

describe('the steps that read a word sheet', () => {
  it('are looked for in the sub-folders too', () => {
    expect(stepFiles).toContain('bible-talk/answer.steps.tsx');
    expect(wordSheetSteps(['word-sheet.steps.tsx', 'bible-talk/word-sheet-talk.steps.tsx', 'bible-talk/answer.steps.tsx'])).toEqual(['word-sheet.steps.tsx', 'bible-talk/word-sheet-talk.steps.tsx']);
  });

  it('read its text with a find, never a get straight after await sheet()', () => {
    const straight: string[] = [];
    for (const name of wordSheetSteps(stepFiles)) {
      readFileSync(join(STEPS, name), 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (/within\(await sheet\(\)\)\.get(All)?ByText\(/.test(line)) straight.push(`${name}:${i + 1}`);
        });
    }
    expect(straight, 'a get straight after await sheet(); use within(await sheet()).findAllByText').toEqual([]);
  });
});
