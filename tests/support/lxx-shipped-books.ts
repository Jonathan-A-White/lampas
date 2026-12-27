// tests/support/lxx-shipped-books.ts — the books the Septuagint ship ships: those with a choices file (scripts/lxx/ship.ts).
import { readdirSync } from 'node:fs';
import { CHOICES_DIR } from '../../scripts/lxx/release';

/** Swete's lower-case code of each book with a choices file, data/lxx/choices/<book>-*.tsv. */
export function shippedBooks(): string[] {
  const codes = new Set<string>();
  for (const f of readdirSync(CHOICES_DIR)) {
    const m = /^([a-z0-9]+)-.*\.tsv$/.exec(f);
    if (m) codes.add(m[1]);
  }
  return [...codes].sort();
}
