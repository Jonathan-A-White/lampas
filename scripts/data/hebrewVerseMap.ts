// scripts/data/hebrewVerseMap.ts — npm run data:hebrew-verses (mw-fnvjof.17.374, Jewish verse numbers part 1). Lampas numbers the Old Testament the English way (scripts/data/tvtms.ts
// header); the Hebrew (Masoretic) numbers differ in known places: a Psalm's title counts as verse 1 (Ps 3:1 is 3:2), Malachi 4:1-6 is 3:19-24, Joel 2:28-32 is 3:1-5 and Joel 3 is 4, Deu 12:32 is 13:1.
// This reads STEPBible's TVTMS (CC BY 4.0, already fetched by ensureTvtms) with parseTvtms: in each row the `English KJV` column, whose verse numbers Lampas's are, against the `Hebrew` column,
// and writes src/data/hebrewVerseMap.json, which src/data/hebrewVerse.ts reads. The file holds ONLY the verses whose Hebrew number differs, as runs per English chapter:
//   { "mal 4": [[1, 3, 3, 19], [4, 4, 3, 22], ...] }  — English verses 1 to 3 of Malachi 4 are Hebrew chapter 3, from verse 19 on (one verse each: 19, 20, 21).
// A run is [first English verse, last English verse, Hebrew chapter, Hebrew verse of the first]; the Hebrew verses of a run follow one another in one chapter, so the file is a few KB rather than a line a verse.
// A Psalm's title is not a verse of Lampas's (its verse 1 holds it), so a title row gives no entry; English Ps 51:1 is Hebrew 51:3, the first verse after the two verses of title.
// Deterministic: a second run writes the same bytes. The raw TVTMS goes to data/raw (git-ignored, skipped when present); the JSON is committed. Network only to fetch the pinned file.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeIfChanged } from './chapterWriter';
import { OT_BOOKS, column, ensureTvtms, mapOf, parseTvtms, sideOf, type TvtmsRow } from './tvtms';

/** Where the map is written: the bundle's data, which src/ imports. */
export const HEBREW_VERSE_MAP_FILE = 'src/data/hebrewVerseMap.json';
/** The story's size bar for the file. */
export const HEBREW_VERSE_MAP_MAX_BYTES = 50 * 1024;

/** [first English verse, last English verse, Hebrew chapter, Hebrew verse of the first English verse]. */
export type HebrewRun = [from: number, to: number, chapter: number, verse: number];
/** English chapter (`mal 4`, the book as Lampas codes it) to its runs, in verse order. */
export type HebrewVerseMapData = Record<string, HebrewRun[]>;

export interface HebrewVerseMapBuild {
  map: HebrewVerseMapData;
  /** English verses that are not one verse to one verse in TVTMS (a merged or split row type), and how the map treats each; problems the rows gave */
  notes: string[];
}

const hebrewOf = (row: TvtmsRow): string | undefined => column(row, (n) => n === 'Hebrew');
/** The KJV's own column: a Psalm's title is its own row (`Psa.3:Title`), where the title-merged column puts it into verse 1. */
const englishOf = (row: TvtmsRow): string | undefined => column(row, (n) => /^English/.test(n) && !/Title/.test(n));

const PLACE = /^(\S+) (\d+):(\d+)$/;

export function buildHebrewVerseMap(rows: readonly TvtmsRow[]): HebrewVerseMapBuild {
  const problems: string[] = [];
  const hebrew = mapOf(
    rows,
    (row) => {
      const a = englishOf(row);
      const b = hebrewOf(row);
      return a === undefined || b === undefined ? undefined : [a, b];
    },
    'from',
    problems,
  );
  // every English verse some row names, as [book, chapter, verse]
  const verses = new Map<string, [string, number, number]>();
  for (const row of rows) {
    const cell = englishOf(row);
    if (cell === undefined || hebrewOf(row) === undefined) continue;
    for (const ref of sideOf(cell, true).refs) {
      const m = PLACE.exec(ref);
      if (m) verses.set(ref, [m[1], Number(m[2]), Number(m[3])]);
    }
  }
  const notes: string[] = [];
  const byChapter = new Map<string, Array<[number, number, number]>>();
  for (const [ref, [book, chapter, verse]] of verses) {
    const mapped = hebrew(ref);
    if (mapped.state === 'range' || mapped.state === 'part' || mapped.state === 'none') {
      const treatment = mapped.refs.length === 0 ? 'no Hebrew verse, unchanged' : mapped.refs[0] === ref ? 'its first Hebrew place is its own number, unchanged' : `Hebrew ${mapped.refs[0]}`;
      notes.push(`${ref}: ${mapped.state === 'part' ? 'merged into or part of' : mapped.state === 'none' ? 'no counterpart' : 'split across'} ${mapped.refs.join(', ') || 'nothing'} (${treatment})`);
    }
    const first = mapped.refs[0] === undefined ? undefined : PLACE.exec(mapped.refs[0]);
    if (!first || mapped.state === 'none') continue;
    const [hChapter, hVerse] = [Number(first[2]), Number(first[3])];
    if (first[1] !== book || (hChapter === chapter && hVerse === verse)) continue;
    const key = `${book} ${chapter}`;
    const list = byChapter.get(key) ?? [];
    list.push([verse, hChapter, hVerse]);
    byChapter.set(key, list);
  }
  const bookOrder = (key: string): number => OT_BOOKS.indexOf(key.slice(0, key.indexOf(' ')));
  const keys = [...byChapter.keys()].sort((a, b) => bookOrder(a) - bookOrder(b) || Number(a.split(' ')[1]) - Number(b.split(' ')[1]));
  const map: HebrewVerseMapData = {};
  for (const key of keys) {
    const runs: HebrewRun[] = [];
    for (const [verse, hChapter, hVerse] of (byChapter.get(key) as Array<[number, number, number]>).sort((a, b) => a[0] - b[0])) {
      const last = runs[runs.length - 1];
      // the next English verse that follows the run's last, into the next Hebrew verse of the same chapter, joins it
      if (last && last[1] + 1 === verse && last[2] === hChapter && last[3] + (last[1] - last[0]) + 1 === hVerse) last[1] = verse;
      else runs.push([verse, verse, hChapter, hVerse]);
    }
    map[key] = runs;
  }
  return { map, notes: [...notes.sort(), ...problems.map((p) => `TVTMS: ${p}`)] };
}

/** The file's text: one chapter a line, so a change shows in a diff. */
export function hebrewMapText(map: HebrewVerseMapData): string {
  const lines = Object.entries(map).map(([key, runs]) => `  ${JSON.stringify(key)}: ${JSON.stringify(runs)}`);
  return `{\n${lines.join(',\n')}\n}\n`;
}

/** Reads the pinned TVTMS (fetching it into <rawDir>/lxx once), writes the map, prints its size and the sweep. */
export async function runHebrewVerseMap(options: { rawDir?: string; out?: string; log?: (line: string) => void } = {}): Promise<{ bytes: number; chapters: number; verses: number; notes: string[] }> {
  const log = options.log ?? (() => undefined);
  const path = await ensureTvtms(options.rawDir ?? 'data/raw');
  const { map, notes } = buildHebrewVerseMap(parseTvtms(readFileSync(path, 'utf8')));
  const text = hebrewMapText(map);
  const bytes = Buffer.byteLength(text);
  if (bytes >= HEBREW_VERSE_MAP_MAX_BYTES) throw new Error(`the Hebrew verse map is ${bytes} bytes, over the ${HEBREW_VERSE_MAP_MAX_BYTES} bar`);
  const out = options.out ?? HEBREW_VERSE_MAP_FILE;
  const changed = writeIfChanged(out, text);
  const verses = Object.values(map).reduce((n, runs) => n + runs.reduce((m, [from, to]) => m + (to - from + 1), 0), 0);
  log(`${out}: ${bytes} bytes (${(bytes / 1024).toFixed(1)} KB, bar ${HEBREW_VERSE_MAP_MAX_BYTES / 1024} KB), ${Object.keys(map).length} chapters, ${verses} verses whose Hebrew number differs${changed ? '' : ' (unchanged)'}`);
  for (const note of notes) log(`  ${note}`);
  return { bytes, chapters: Object.keys(map).length, verses, notes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runHebrewVerseMap({ log: console.log }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
