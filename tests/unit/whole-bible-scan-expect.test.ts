// The tests that walk every chapter of the Bible must not call expect() inside their walk (mw-fi2wq9i.49): there are hundreds of thousands of words, and one
// expect() for each outran the 40 s of a test on a loaded host. They collect the faults, each naming its book, chapter and verse, and expect the list to be empty.
// @vitest-environment node
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const SCANS = ['features/steps/data.steps.ts', 'tests/unit/own-forms.test.ts', 'tests/unit/uses.test.ts'];

/** The lines of the `expect(` calls inside a `for … of <something>.verses` loop. */
function expectsInVerseLoops(path: string): string[] {
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  const visit = (node: ts.Node, inVerses: boolean) => {
    if (inVerses && ts.isCallExpression(node) && node.expression.getText(source) === 'expect') {
      found.push(`${path}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}`);
    }
    const walksVerses = ts.isForOfStatement(node) && /\.verses\b/.test(node.expression.getText(source));
    ts.forEachChild(node, (child) => visit(child, inVerses || walksVerses));
  };
  visit(source, false);
  return found;
}

describe('the scans of the whole Bible', () => {
  it.each(SCANS)('%s calls expect() for no verse or word of its walk', (path) => {
    expect(expectsInVerseLoops(path)).toEqual([]);
  });
});
