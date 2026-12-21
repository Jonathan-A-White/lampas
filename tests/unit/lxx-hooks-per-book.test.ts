// tests/unit/lxx-hooks-per-book.test.ts — a hook of a Septuagint test never runs every sidecar book in series under its one budget (mw-u2w5klk.969).
// tests/unit/lxx-unpaired.test.ts ran lxx:unpaired over all 23 books in one beforeAll with one 1200 s budget: 716 s, 1112 s, then a timeout in full runs under load, and
// every book a model pass reaches adds its time. A book gets its own describe and its own hook, so the time a hook may take does not grow with the number of books.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = join(__dirname);
const files = readdirSync(dir).filter((f) => /^lxx-.*\.test\.ts$/.test(f) && f !== 'lxx-hooks-per-book.test.ts');

/** A loop over every sidecar book that awaits inside it: the books run in series in whatever hook holds it. */
const SERIES = /for\s*\(\s*const\s+\w+\s+of\s+expectBooks\(\)\s*\)[^\n]*\bawait\b/;

describe('the Septuagint tests', () => {
  it('has no hook that awaits every sidecar book in series (one describe and one hook per book, as lxx-unpaired.test.ts does)', () => {
    expect(files.length).toBeGreaterThan(0);
    const offenders = files.filter((f) => SERIES.test(readFileSync(join(dir, f), 'utf8')));
    expect(offenders, 'give each book its own describe and its own hook budget').toEqual([]);
  });
});
