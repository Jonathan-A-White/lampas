// tests/support/morpheus-cache.ts — a Morpheus cache file placed where the readers look for it: <dir>/m<MAPPING_VERSION>/<book>.tsv (scripts/lxx/morpheus.ts morpheusCacheFile; story mw-u2w5klk.495).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { morpheusCacheFile } from '../../scripts/lxx/morpheus';

/** Writes `text` as the cache of `book` under `dir` and returns its path. */
export function putCache(dir: string, book: string, text = 'form\tanalyses\n'): string {
  const file = morpheusCacheFile(dir, book);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  return file;
}
