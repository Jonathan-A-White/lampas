// scripts/xrefs-build.ts — npm run xrefs:build (mw-fnvjof.17.427; docs/data.md 'Cross-references'; the design: docs/design/cross-references.md).
// Run by hand, not in the gate. Fetches CrossReferences.org's bible-cross-references at tag v2.3 and OpenBible.info's cross-references.zip into
// data/raw/xrefs/ (git-ignored) unless they are there, checks each against its pin (scripts/data/pins.ts: other bytes stop it, naming both hashes),
// reads tsv/crossreferences_bsb.tsv and cross_references.txt, places each phrase in the English of public/data (scripts/xrefs/build.ts) and writes
// public/xrefs/index.json and a file a book, the same bytes on every run. It prints its counts; a second run writes nothing.
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeIfChanged } from './data/chapterWriter';
import { unzip } from './data/lxx2012';
import { OPENBIBLE_XREFS_SHA256, XREFS_TAG_SHA256, loadPinnedBytes } from './data/pins';
import { downloadTo } from './sermons-build';
import { XREF_SOURCE, buildXrefs, readChapterRuns, xrefFiles, type XrefReport } from './xrefs/build';
import { parseVotes } from './xrefs/refs';

export const XREFS_TAG_URL = `${XREF_SOURCE.repo}/archive/refs/tags/${XREF_SOURCE.tag}.zip`;
export const OPENBIBLE_XREFS_URL = 'https://a.openbible.info/data/cross-references.zip';

export interface XrefsBuildOptions {
  /** data/raw/xrefs */
  rawDir?: string;
  /** public/xrefs */
  outDir?: string;
  /** public/data, whose English the phrases are found in */
  dataDir?: string;
  download?: (url: string, dest: string) => Promise<void>;
  log?: (line: string) => void;
}

/** The one entry of a zip whose name ends with `suffix`. */
function entryOf(zip: Buffer, suffix: string, what: string): string {
  const found = unzip(zip).filter((e) => e.name.endsWith(suffix));
  if (found.length !== 1) throw new Error(`${what}: ${found.length} entries end with ${suffix}`);
  return found[0].data.toString('utf8');
}

const percent = (n: number, of: number): string => `${((100 * n) / Math.max(1, of)).toFixed(2)}%`;

/** The lines the build prints: phrases placed and not, by testament; the references and rows dropped, by verse. */
export function reportLines(report: XrefReport): string[] {
  const lines: string[] = [];
  for (const [name, c] of [['Old Testament', report.ot], ['New Testament', report.nt]] as const) {
    const all = c.placed + c.notFound + c.empty;
    lines.push(`${name}: ${all} phrases, ${c.placed} placed (${percent(c.placed, all)}), ${c.notFound + c.empty} not placed (${c.notFound} not found word for word, ${c.empty} empty in the source)`);
  }
  lines.push(`${report.rows} rows read; ${report.references} references kept, making ${report.passages} passages; ${report.voted} references with a vote at OpenBible.info; ${report.folded} groups over the fold`);
  lines.push(`${report.movedRomans} rows and references moved from Romans 16:25-27 to 14:24-26; ${report.trimmed} passages kept to the verses Lampas has`);
  const by = (r: Record<string, number>): string => Object.entries(r).map(([verse, n]) => `${verse} ${n}`).join(', ') || 'none';
  lines.push(`references dropped, by verse: ${by(report.droppedReferences)}`);
  lines.push(`rows dropped (a verse Lampas's texts do not have): ${by(report.droppedRows)}`);
  return lines;
}

export async function runXrefsBuild(options: XrefsBuildOptions = {}): Promise<{ written: number; report: XrefReport }> {
  const { rawDir = 'data/raw/xrefs', outDir = 'public/xrefs', dataDir = 'public/data', download = downloadTo, log = () => undefined } = options;
  const tagZip = await loadPinnedBytes({ path: join(rawDir, `bible-cross-references-${XREF_SOURCE.tag}.zip`), url: XREFS_TAG_URL, sha256: XREFS_TAG_SHA256, download, log });
  const votesZip = await loadPinnedBytes({ path: join(rawDir, 'openbible-cross-references.zip'), url: OPENBIBLE_XREFS_URL, sha256: OPENBIBLE_XREFS_SHA256, download, log });
  const tsv = entryOf(tagZip, `/${XREF_SOURCE.file}`, XREFS_TAG_URL);
  const { votes, date } = parseVotes(entryOf(votesZip, 'cross_references.txt', OPENBIBLE_XREFS_URL));
  const { books, report } = buildXrefs({ tsv, votes, chapter: readChapterRuns(dataDir) });
  const files = xrefFiles(books, date);
  let written = 0;
  for (const [path, body] of files) if (writeIfChanged(join(outDir, path), body)) written++;
  if (existsSync(outDir)) {
    for (const name of readdirSync(outDir)) {
      if (!files.has(name)) {
        rmSync(join(outDir, name), { recursive: true });
        written++;
      }
    }
  }
  for (const line of reportLines(report)) log(line);
  const bytes = [...files.values()].reduce((n, body) => n + Buffer.byteLength(body), 0);
  const largest = [...files].sort((a, b) => Buffer.byteLength(b[1]) - Buffer.byteLength(a[1]))[0];
  log(`${files.size} files, ${bytes} bytes (the largest ${largest[0]}, ${Buffer.byteLength(largest[1])}); ${written} files written`);
  return { written, report };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runXrefsBuild({ log: console.log }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
