// The paradigm core is learn-kit/table's (mw-g2cslw4.2): Lampas's drill, fill, layout, index and extent files import it and keep none of its logic, only the
// wrapper that reads a cell's ideas as the kit's needs and a levels row as the kit's level. The behaviour is held by the paradigm-*.test.ts files, unedited.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const FILES = ['src/data/paradigms/drill.ts', 'src/data/paradigms/fill.ts', 'src/data/paradigms/layout.ts', 'src/data/paradigms/index.ts', 'src/data/grammar/extent.ts'];
const read = (file: string): string => readFileSync(file, 'utf8');

// what each file held before, and now lives in the kit: a line that does the work, not a name that is re-exported
const MOVED: Record<string, RegExp[]> = {
  'src/data/paradigms/drill.ts': [/graded\.set\(/, /new Set\(\[\.\.\.drill\.kept/, /missWritten: true/],
  'src/data/paradigms/fill.ts': [/Fisher|Math\.floor\(random/, /fill\.placed\.size \+ fill\.shown\.size/, /tiles\.filter\(/],
  'src/data/paradigms/layout.ts': [/CELL_EXTRA_REM|HEADING_EM_PER_LETTER|LEAST_REM/, /function runsOf/, /function blocksOf/],
  'src/data/paradigms/index.ts': [/cell\.ideas\.every/, /const his = isAvailable/, /\.filter\(\(cell\) => !cell\.absent\)/],
  'src/data/grammar/extent.ts': [/level === 'solid' \|\|/],
};

describe('the paradigm core is learn-kit/table', () => {
  for (const file of FILES) {
    it(`${file} imports from learn-kit/table`, () => {
      expect(read(file)).toMatch(/from 'learn-kit\/table'/);
    });
    it(`${file} keeps no copy of the moved logic`, () => {
      const text = read(file);
      for (const copy of MOVED[file]) expect(text).not.toMatch(copy);
    });
  }
});
