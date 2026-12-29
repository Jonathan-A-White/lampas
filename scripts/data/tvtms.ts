// scripts/data/tvtms.ts — the Greek-to-Lampas verse map (mw-u2w5klk.9, the Septuagint epic R1), read from STEPBible's TVTMS (Translators
// Versification Traditions with Methodology for Standardisation, CC BY 4.0, Tyndale House Cambridge). Lampas numbers the Old Testament the English
// way (the Berean tables'); the Septuagint's Greek (the Swete tradition, TVTMS's `Greek` column) does not: the Psalms are one number lower from
// Ps 10, Jeremiah 25-51 is in another order, Exodus 35-40 moves whole blocks, Daniel 3 carries the Song of the Three, Malachi's last three
// verses change places (docs/sources/septuagint-and-webster.md 'Versification' lists each with its rows).
// The pure parts (parseTvtms, buildMaps) take the file's text and are tested on a slice (tests/fixtures/lxx/tvtms-slice.txt); ensureTvtms fetches the
// pinned file into data/raw/lxx/ once. Only the condensed data is read (#DataStart(Condensed) .. #DataEnd(Condensed)); its rows hold one verse or
// range per tradition in a column named in the section's header, and the expanded data repeats them with tests that tell which tradition a Bible follows.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fetchTo } from './chapterWriter';

export const TVTMS_COMMIT = 'be4191f0082aeedddb0eff0c02c966292b2bd641';
export const TVTMS_FILE_NAME = 'TVTMS - Translators Versification Traditions with Methodology for Standardisation for Eng+Heb+Lat+Grk+Others - STEPBible.org CC BY.txt';
export const TVTMS_URL = `https://raw.githubusercontent.com/STEPBible/STEPBible-Data/${TVTMS_COMMIT}/Versification/${encodeURIComponent(TVTMS_FILE_NAME)}`;
/** Where the file is kept (data/raw is git-ignored). */
export const TVTMS_RAW = join('lxx', 'tvtms.txt');

/** Fetches the pinned TVTMS into <raw>/lxx/tvtms.txt unless it is there; returns its path. */
export async function ensureTvtms(rawDir: string): Promise<string> {
  const path = join(rawDir, TVTMS_RAW);
  if (!existsSync(path)) await fetchTo(TVTMS_URL, path);
  return path;
}

/** The 39 books of Lampas's Old Testament (public/data/index.json codes), the only books a Lampas reference can name. */
export const OT_BOOKS: readonly string[] = [
  'gen', 'exo', 'lev', 'num', 'deu', 'jos', 'jdg', 'rut', '1sa', '2sa', '1ki', '2ki', '1ch', '2ch', 'ezr', 'neh', 'est', 'job', 'psa', 'pro', 'ecc', 'sng',
  'isa', 'jer', 'lam', 'ezk', 'dan', 'hos', 'jol', 'amo', 'oba', 'jon', 'mic', 'nam', 'hab', 'zep', 'hag', 'zec', 'mal',
];

// ---------------------------------------------------------------- the rows

/** One row of the condensed data: the section it stands in, its alignment type (OneToOne, MergedPrevVerse, ...) and its cells by the section's column names. */
export interface TvtmsRow {
  section: string;
  type: string;
  cells: Record<string, string>;
}

const cleanName = (name: string | undefined): string => (name ?? '').replace(/\*/g, '').trim();
const BOOK = '\\d?[A-Za-z][A-Za-z0-9]{1,2}';
const PLAUSIBLE_CELL = new RegExp(`^\\s*(?:${BOOK}\\.|Absent|NoVerse)`);

/**
 * The condensed rows of the file. A section opens with `$Ref` and its column names on the same line, or alone (the Psalms), with its tests and a
 * `BIBLES` line of column names after it; a row is an alignment type and one cell per column, and a line that is a test, a comment or a note is skipped.
 */
export function parseTvtms(text: string): TvtmsRow[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith('#DataStart(Condensed)'));
  const end = lines.findIndex((l) => l.startsWith('#DataEnd(Condensed)'));
  if (start < 0 || end < start) throw new Error('TVTMS: no #DataStart(Condensed) .. #DataEnd(Condensed) in the file');
  const rows: TvtmsRow[] = [];
  let section = '';
  let header: string[] = [];
  for (const line of lines.slice(start + 1, end)) {
    const cells = line.split('\t');
    const first = cells[0].replace(/^\uFEFF/, '').trim();
    if (first.startsWith('$')) {
      section = first.slice(1).trim();
      header = cells.slice(1).map(cleanName);
      if (header.every((h) => h === '')) header = [];
      continue;
    }
    if (first === 'BIBLES') {
      header = cells.slice(1).map(cleanName);
      continue;
    }
    if (header.length === 0 || !/^[A-Za-z][A-Za-z/]*$/.test(first) || !PLAUSIBLE_CELL.test(cells[1] ?? '')) continue;
    const row: Record<string, string> = {};
    header.forEach((name, i) => {
      if (name && !(name in row)) row[name] = (cells[i + 1] ?? '').trim();
    });
    rows.push({ section, type: first, cells: row });
  }
  return rows;
}

// ---------------------------------------------------------------- references

/**
 * A reference is `<book> <chapter>:<verse>`, the book lower case as Lampas codes it (`psa 23:1`); a Psalm's title is verse `T` (`psa 22:T`), and a verse of a
 * Greek addition that stands inside a verse is `<verse>.<n>` (`est 1:1.3`; `.0` is the verse itself and is written without it).
 */
export const refOf = (book: string, chapter: number, verse: number | string): string => `${book} ${chapter}:${verse}`;

export interface Side {
  refs: string[];
  /** the verse is empty here and its text stands in `refs` (TVTMS `Absent [=Ref]`) */
  merged: boolean;
  /** there is no verse here (`Absent`, `NoVerse`) */
  absent: boolean;
  /** a piece of the cell could not be read */
  bad: boolean;
}

const PIECE = new RegExp(`^(?:(${BOOK})\\.)?(?:(\\d+):)?(Title|\\d+)(?:\\.(\\d+)(?:-(\\d+))?|-(\\d+)(?:\\.(\\d+))?)?$`);

/** Reads `Gen.1:2-5`, `Est.4:17.1-2`, `Exo.37:24-28.0` (a range that ends at a part of its last verse: `.0` is the verse itself), `Exo.37:1, 2.1`, `Est.11:2-12; 12:1-6` into reference keys; undefined when a piece is not of these forms. */
function expand(raw: string): string[] | undefined {
  const refs: string[] = [];
  let book = '';
  let chapter = 0;
  for (const piece of raw.split(/[;,]/).map((p) => p.trim()).filter(Boolean)) {
    const m = PIECE.exec(piece);
    if (!m) return undefined;
    if (m[1]) book = m[1].toLowerCase();
    if (m[2]) chapter = Number(m[2]);
    if (!book || !chapter) return undefined;
    if (m[3] === 'Title') {
      refs.push(refOf(book, chapter, 'T'));
      continue;
    }
    const verse = Number(m[3]);
    if (m[4] !== undefined) {
      const lo = Number(m[4]);
      const hi = m[5] !== undefined ? Number(m[5]) : lo;
      for (let s = lo; s <= hi; s++) refs.push(s === 0 ? refOf(book, chapter, verse) : refOf(book, chapter, `${verse}.${s}`));
    } else {
      const hi = m[6] !== undefined ? Number(m[6]) : verse;
      const endPart = m[7] !== undefined ? Number(m[7]) : 0;
      for (let v = verse; v <= hi; v++) refs.push(v === hi && endPart > 0 ? refOf(book, chapter, `${v}.${endPart}`) : refOf(book, chapter, v));
    }
  }
  return refs;
}

const isLampasRef = (ref: string): boolean => OT_BOOKS.includes(ref.slice(0, ref.indexOf(' '))) && !ref.includes('.');

/** One cell as a side of a pair. On the English side only Lampas verses count: a verse of an Addition (`Est.1:1.3`) or of a book Lampas lacks (`S3Y.1:5`) is `absent`. */
export function sideOf(raw: string, english: boolean): Side {
  const text = raw.trim();
  if (text === '' || /^NoVerse/.test(text)) return { refs: [], merged: false, absent: true, bad: false };
  const into = /^Absent\s*\[=\s*([^\]]+)\]/.exec(text);
  if (into) {
    const refs = expand(into[1].replace(/\(.*?\)/g, '').replace(/^\+/, ''));
    return refs ? { refs, merged: true, absent: false, bad: false } : { refs: [], merged: false, absent: true, bad: true };
  }
  if (/^Absent/.test(text)) return { refs: [], merged: false, absent: true, bad: false };
  const cleaned = text.replace(/\[[^\]]*\]/g, '').replace(/\(.*?\)/g, '').trim();
  const refs = expand(cleaned);
  if (!refs) return { refs: [], merged: false, absent: true, bad: true };
  const kept = english ? refs.filter(isLampasRef) : refs;
  return { refs: kept, merged: false, absent: kept.length === 0, bad: false };
}

// ---------------------------------------------------------------- the maps

/** same: not in the table, or the same number; one: renumbered, one verse to one; range: this verse is several verses there; part: this verse is a part of one there; none: no verse there. */
export type VerseState = 'same' | 'one' | 'range' | 'part' | 'none';
export interface Mapped {
  state: VerseState;
  refs: string[];
}

export interface TvtmsMaps {
  /** a Greek (Swete tradition) reference to Lampas's English-numbered reference(s) */
  toLampas(ref: string): Mapped;
  /** a Lampas reference to the Greek reference(s) */
  toGreek(ref: string): Mapped;
  /** a reference as the LXX2012 USFM numbers it (Brenton, a Psalm's title separate) to the Greek's; the same when the table has no Brenton column for it */
  lxx2012ToGreek(ref: string): Mapped;
  /** the rows that could not be read or fitted: what the sweep reports */
  problems: string[];
}

/** Which two cells of a row a map reads: the one it maps from and the one it maps to, undefined when the row's section lacks either. */
export type Pair = (row: TvtmsRow) => [from: string, to: string] | undefined;
export const column = (row: TvtmsRow, pick: (name: string) => boolean): string | undefined => {
  const name = Object.keys(row.cells).find(pick);
  return name === undefined ? undefined : row.cells[name];
};
const greekOf = (row: TvtmsRow): string | undefined => column(row, (n) => n === 'Greek');
/** The English column; where the section has one with a Psalm's title merged into verse 1 (Lampas's way, docs/sources/septuagint-and-webster.md) that one. */
const englishOf = (row: TvtmsRow): string | undefined => column(row, (n) => n === 'EngTitleMerged') ?? column(row, (n) => /^English/.test(n));
/** Brenton's own column of a section (`Greek2 (eg Brenton)`, `Greek3 (Brenton)`, `BrentonSeparate`: the title out of verse 1), the one LXX2012 follows where it has one. */
const brentonOf = (row: TvtmsRow): string | undefined => {
  const own = column(row, (n) => /Brenton/i.test(n) && !/Merged/i.test(n) && !/\d$/.test(n));
  // Jeremiah 49 (Greek 30, 25) names Greek2 "NETS", yet its Jer.30:33=Last and 25:39=Last are the verse counts of Brenton's chapters, which LXX2012 has
  return own ?? (row.section === 'Jer.49:1-49:39' ? column(row, (n) => /^Greek2/.test(n)) : undefined);
};

/**
 * LXX2012 numbers a Psalm as Brenton does, its title out of verse 1 (`\d`), where the Greek counts the title as verse 1. A section with no Brenton column of its
 * own whose title row puts the title at Greek verse 1 (Psa.3: English `Psa.3:Title` = Greek `Psa.3:1`) gets the shift by one worked out here: Greek verse 1 is
 * the title (`T`) and Greek verse n is Brenton's n-1.
 */
function shiftedGreek(cell: string): string | undefined {
  const refs = expand(cell.replace(/\[[^\]]*\]/g, '').trim());
  if (!refs || refs.some((r) => r.includes('.') || !/^psa /.test(r))) return undefined;
  return refs.map((r) => r.replace(/^psa (\d+):(\d+)$/, (_all, c: string, v: string) => (v === '1' ? `Psa.${c}:Title` : `Psa.${c}:${Number(v) - 1}`))).join(', ');
}
function lxx2012Pair(rows: readonly TvtmsRow[]): Pair {
  const titleAtOne = new Set(
    rows.filter((r) => /:Title$/.test(column(r, (n) => /^English/.test(n)) ?? '') && /^Psa\.\d+:1$/.test(greekOf(r) ?? '')).map((r) => r.section),
  );
  return (row) => {
    const brenton = brentonOf(row);
    if (brenton !== undefined) return greekOf(row) === undefined ? undefined : [brenton, greekOf(row) as string];
    const greek = greekOf(row);
    if (greek === undefined || !titleAtOne.has(row.section)) return undefined;
    const shifted = shiftedGreek(greek);
    return shifted === undefined ? undefined : [shifted, greek];
  };
}

interface Contribution {
  refs: string[];
  state: VerseState;
}

const PRIORITY: Record<VerseState, number> = { none: 0, same: 1, part: 2, one: 3, range: 4 };

function resolve(list: Contribution[]): Mapped {
  const live = list.filter((c) => c.state !== 'none');
  if (live.length === 0) return { state: 'none', refs: [] };
  const refs = [...new Set(live.flatMap((c) => c.refs))];
  if (refs.length > 1) return { state: 'range', refs };
  const state = live.map((c) => c.state).sort((a, b) => PRIORITY[b] - PRIORITY[a])[0];
  // one verse to one verse that shows as part and as one: it is one
  return { state: state === 'range' ? 'one' : state, refs };
}

export function mapOf(rows: readonly TvtmsRow[], pair: Pair, englishSide: 'from' | 'to' | undefined, problems: string[]): (ref: string) => Mapped {
  const table = new Map<string, Contribution[]>();
  const add = (key: string, c: Contribution): void => {
    const list = table.get(key);
    if (list) list.push(c);
    else table.set(key, [c]);
  };
  const late: Array<{ a: string[]; b: string[] }> = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const cells = pair(row);
    if (!cells) continue;
    const a = sideOf(cells[0], englishSide === 'from');
    const b = sideOf(cells[1], englishSide === 'to');
    if (a.bad || b.bad) {
      // the two cells in alphabetical order, so the same row read the other way round is the same note (buildMaps merges the maps' problems)
      const note = `${row.section}: ${row.type} ${[cells[0], cells[1]].sort().join(' | ')}`;
      if (!seen.has(note)) problems.push(`unreadable cell: ${note}`);
      seen.add(note);
      continue;
    }
    if (a.merged && b.merged) continue;
    if (a.merged) {
      // this side's verse is empty and its text stands in a.refs: the verse a.refs holds, in part, what b holds
      for (const x of a.refs) add(x, { refs: b.refs, state: b.absent ? 'none' : 'part' });
      continue;
    }
    if (b.merged) {
      for (const x of a.refs) add(x, { refs: b.refs, state: 'part' });
      continue;
    }
    if (a.refs.length === 0) continue;
    if (b.refs.length === 0) {
      for (const x of a.refs) add(x, { refs: [], state: 'none' });
    } else if (a.refs.length === b.refs.length) {
      a.refs.forEach((x, i) => add(x, { refs: [b.refs[i]], state: x === b.refs[i] ? 'same' : 'one' }));
    } else if (b.refs.length === 1) {
      for (const x of a.refs) add(x, { refs: b.refs, state: 'part' });
    } else if (a.refs.length === 1) {
      add(a.refs[0], { refs: b.refs, state: 'range' });
    } else {
      late.push({ a: a.refs, b: b.refs });
    }
  }
  // a row that sets several verses against a different number of verses (a typo in the table, or a merge it does not spell out) fills only what no other row says
  for (const { a, b } of late) {
    const tooUneven = Math.max(a.length, b.length) > 2 * Math.min(a.length, b.length);
    const note = [`${a[0]}..${a[a.length - 1]}`, `${b[0]}..${b[b.length - 1]}`].sort().join(' against ');
    let used = false;
    for (const x of a) {
      if (!tooUneven && !table.has(x)) {
        add(x, { refs: b, state: 'range' });
        used = true;
      }
    }
    problems.push(`${used ? 'uneven row used for the verses no other row names' : 'uneven row ignored'}: ${note}`);
  }
  return (ref) => {
    const list = table.get(ref);
    if (list) return resolve(list);
    // a Psalm's title the table does not place is one the Greek added (Ps 92 "for the day before the Sabbath"): the Hebrew and Lampas have no verse for it
    return ref.endsWith(':T') ? { state: 'none', refs: [] } : { state: 'same', refs: [ref] };
  };
}

/**
 * Rows the sources probe adds to the table (docs/sources/septuagint-and-webster.md 'Dan 3'): TVTMS puts the Hebrew 3:31-33 (English 4:1-3) at Latin 3:98-100 and
 * gives the Greek column `Absent`, but Swete's Greek has them as 3:98-100 and LXX2012 has the text at its 3:31-33 (carriedAsGreek). A live reading wins over `Absent`.
 */
export const SUPPLEMENT_ROWS: readonly TvtmsRow[] = [
  { section: 'Dan.3:23--4:3 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Dan.4:1-3', Greek: 'Dan.3:98-100' } },
  // mw-u2w5klk.529: the table's English `Exo.37:28.1` (the second half of 37:28, a sub-verse the English side drops) is the Greek 38:18, which had no Lampas verse
  { section: 'Exo.37:1-37:29', type: 'OneToOne', cells: { 'English KJV': 'Exo.37:28', Greek: 'Exo.38:18' } },
  // mw-u2w5klk.545: the table has no Pro.24, Pro.29, Pro.30 or Pro.31 section, but the Greek Proverbs sets the Hebrew 30:1-14, 24:23-34, 30:15-31:9 after 24:22 and the Hebrew 31:10-31 after 29:27 (Swete's Proverbs has 29 chapters,
  // his 24 has 77 verses and his 29 has 49). Read against Swete's verses: his 24:24 ('Τοὺς ἐμοὺς λόγους, υἱέ') is the English 30:1, 24:38 ('Ταῦτα δὲ λέγω ὑμῖν τοῖς σοφοῖς') the English 24:23, 24:50 ('Τῇ βδέλλῃ τρεῖς θυγατέρες')
  // the English 30:15, 24:69 ('Οἱ ἐμοὶ λόγοι εἴρηνται ὑπὸ θεοῦ') the English 31:1 and 29:28 ('Γυναῖκα ἀνδρείαν τίς εὑρήσει;') the English 31:10; each run has as many Greek verses as English ones. His 24:23 is a number with no word under it: no Lampas verse.
  { section: 'Pro.24:23--29:49 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'NoVerse', Greek: 'Pro.24:23' } },
  { section: 'Pro.24:23--29:49 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.30:1-14', Greek: 'Pro.24:24-37' } },
  { section: 'Pro.24:23--29:49 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.24:23-34', Greek: 'Pro.24:38-49' } },
  { section: 'Pro.24:23--29:49 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.30:15-33', Greek: 'Pro.24:50-68' } },
  { section: 'Pro.24:23--29:49 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.31:1-9', Greek: 'Pro.24:69-77' } },
  { section: 'Pro.24:23--29:49 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.31:10-31', Greek: 'Pro.29:28-49' } },
  // mw-u2w5klk.569: the table has no Jer.2 section either. Swete's Jeremiah 2 has 36 verses and his 2:36 ('ὅτι κατεφρόνησας σφόδρα ... καὶ αἱ χεῖρές σου ἐπὶ τῆς κεφαλῆς σου') holds the English 2:36 and 2:37 (Brenton's 2:36 and 2:37),
  // so the English 2:37 had no Greek verse
  { section: 'Jer.2:36-2:37 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Jer.2:36-37', Greek: 'Jer.2:36' } },
  // mw-u2w5klk.591: the table has no Job.10 section. Swete's Job 10 has 21 verses and his 10:21 ('πρὸ τοῦ με πορευθῆναι ὅθεν οὐκ ἀναστρέψω ... εἰς γῆν σκότους αἰωνίου, οὗ οὐκ ἔστιν φέγγος οὐδὲ ὁρᾷν ζωὴν βροτῶν')
  // holds the English 10:21 and 10:22 (Brenton's 10:21 and 10:22), so the English 10:22 had no Greek verse
  { section: 'Job.10:21-10:22 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Job.10:21-22', Greek: 'Job.10:21' } },
  // mw-u2w5klk.579: the table's Greek column ends Proverbs 18 at 22 and gives the English 18:23-24 and 19:1-2 no Greek, but Swete's 18 has 23 verses: his 18:23 ('ἀφροσύνη ἀνδρὸς λυμαίνεται τὰς ὁδοὺς αὐτοῦ') is Brenton's 19:3, and his 19 (26 verses, where the Hebrew's has 29)
  // runs three below it: 19:1 ('πλοῦτος προστίθησιν φίλους πολλούς') is the English 19:4, 19:14 the English 19:17 and 19:26 ('ἑτοιμάζονται ἀκολάστοις μάστιγες') the English 19:29, so the English 19:3 and 19:4-29 had Greek verses of other words
  { section: 'Pro.18:23--19:26 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.19:3', Greek: 'Pro.18:23' } },
  { section: 'Pro.18:23--19:26 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.19:4-29', Greek: 'Pro.19:1-26' } },
  // mw-u2w5klk.634: the table has no Pro.15 or Pro.16 section. Swete's 15 has 29 verses and his 16 has 33, where the English's 15 has 33: the sentences that follow his 15:29 ('ἢ πολλὰ γενήματα μετὰ ἀδικίας') are his 16:1 ('καρδία δὲ ἀνδρὸς λογιζέσθω δίκαια',
  // which Brenton's 15:29 goes on with), 16:2 ('θεωρῶν ὀφθαλμὸς καλὰ εὐφραίνει καρδίαν', the English 15:30), 16:3 ('ὃς ἀπωθεῖται παιδείαν μισεῖ ἑαυτόν', the English 15:32) and 16:4 ('φόβος θεοῦ παιδεία καὶ σοφία', the English 15:33); the English 15:31
  // ('The ear that hears the reproof of life') has no Greek verse.
  // mw-u2w5klk.704 (folds .702): his 16:5 ('πάντα τὰ ἔργα τοῦ ταπεινοῦ φανερὰ παρὰ τῷ θεῷ') is the English 16:2 ('All the works of the humble man are manifest with God') and his 16:6-9 ('ἀκάθαρτος παρὰ θεῷ πᾶς ὑψηλοκάρδιος' to
  // 'φυλάσσεται δὲ ὁ ἀσεβὴς εἰς ἡμέραν κακήν') are the four sentences of the English 16:5, where they had stood at the English 16:5-9 by number; the English 16:1, 16:3-4 and 16:6-9 have no Greek verse (his 16:10-33 keep the numbers they have)
  { section: 'Pro.15:29--16:9 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.15:29', Greek: 'Pro.15:29, Pro.16:1' } },
  { section: 'Pro.15:29--16:9 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.15:30', Greek: 'Pro.16:2' } },
  { section: 'Pro.15:29--16:9 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.15:31', Greek: 'Absent' } },
  { section: 'Pro.15:29--16:9 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.15:32-33', Greek: 'Pro.16:3-4' } },
  { section: 'Pro.15:29--16:9 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.16:1', Greek: 'Absent' } },
  { section: 'Pro.15:29--16:9 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.16:2', Greek: 'Pro.16:5' } },
  { section: 'Pro.15:29--16:9 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.16:3-4', Greek: 'Absent' } },
  { section: 'Pro.15:29--16:9 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.16:5', Greek: 'Pro.16:6-9' } },
  { section: 'Pro.15:29--16:9 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.16:6-9', Greek: 'Absent' } },
  // mw-u2w5klk.634: Swete's Proverbs 20 has 24 verses, where the English's has 30: the table (Rahlfs) puts the English 20:20-22 at its 20:9a-c and gives 20:14-19 no Greek, but Swete numbers the Greek in the order it stands (SWETE_GREEK_CELLS):
  // his 20:10-12 ('κακολογοῦντος πατέρα', 'μερὶς ἐπισπουδαζομένη', 'μὴ εἴπῃς Τίσομαι') are the English 20:20-22, his 20:13-16 ('στάθμιον μέγα καὶ μικρὸν', 'καὶ ὁ ποιῶν αὐτά', 'οὖς ἀκούει', 'μὴ ἀγάπα καταλαλεῖν') the English
  // 20:10-13 and his 20:17-24 ('βδέλυγμα Κυρίῳ δισσὸν στάθμιον' to 'ὑπώπια καὶ συντρίμματα') the English 20:23-30
  { section: 'Pro.20:10-30 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.20:10-13', Greek: 'Pro.20:13-16' } },
  { section: 'Pro.20:10-30 (Swete)', type: 'OneToOne', cells: { 'English KJV': 'Pro.20:23-30', Greek: 'Pro.20:17-24' } },
];

/**
 * The sections of the table whose Greek column is not Swete's numbering, though another column of the same section is (mw-u2w5klk.529): the column named is read as the Greek there. Each was read against Swete's verses and
 * Brenton's English, which numbers as he does:
 * - Job 16 and Ecc 7 (Latin): Swete's Job 16 has 23 verses (16:4 and 16:5 are the English 16:4, his 16:23 'ἔτη δὲ ἀριθμητὰ ἥκασιν' the English 16:22) and his Ecc 7 has 30 (7:30 'πλὴν ἴδε τοῦτο εὗρον' is the English 7:29, his 7:1 the English 6:12);
 * - Job 39:31-41:25 (Brenton): Swete's Job 39 has 35 verses ('Καὶ ἀπεκρίθη Κύριος ὁ θεὸς τῷ Ἰὼβ' at 39:31 is the English 40:1), his 40 has 27 and his 41 has 25;
 * - Gen 2 (Greek2, NETS; mw-u2w5klk.570): Swete's Genesis 2 has 24 verses and his 3:1 ('καὶ ἦσαν οἱ δύο γυμνοί ... Ὁ δὲ ὄφις ἦν φρονιμώτατος') holds the English 2:25 and 3:1, where the table's Greek has 2:25;
 * - Est 9:30-32 (Greek2, NETS; mw-u2w5klk.578): Swete's Esther 9 has 31 verses, as Brenton's (whose 9:29-30 is one verse): his 9:29 ('καὶ ἔγραψεν Ἐσθὴρ ἡ βασίλισσα ... τῶν Φρουραί') holds the English 9:29-30, his 9:30 ('καὶ Μαρδοχαῖος καὶ Ἐσθὴρ ἡ βασίλισσα ἔστησαν ἑαυτοῖς')
 *   is the English 9:31 and his 9:31 ('καὶ Ἐσθὴρ λόγῳ ἔστησεν εἰς τὸν αἰῶνα') the English 9:32, where the table's Greek has the English 9:30-32 at 9:30-32; Brenton's own 9:31-32 need LXX2012_ROWS (the section has no Brenton column);
 * - 2Sa 18:33--19:43 (Latin; mw-u2w5klk.571): Swete's 2 Samuel 19 has 43 verses and his 18:33 ('καὶ ἐταράχθη ὁ βασιλεύς ... Υἱέ μου υἱέ μου Ἀβεσσαλώμ') and 19:1 ('Καὶ ἀνηγγέλη τῷ Ἰωὰβ') are the English 18:33 and 19:1, where the table's Greek has them at 19:1 and 19:2;
 * - Ezk 20:45--21:32 (Latin; mw-u2w5klk.581): Swete's Ezekiel 20 has 49 verses and his 21 has 32, as the English: his 20:45 ('Καὶ ἐγένετο λόγος Κυρίου πρὸς μέ') and 21:1 are the English 20:45 and 21:1, where the table's Greek (Rahlfs) has them at 21:1 and 21:6, ending 21 at 37;
 * - 2Ki 11:21--12:21 (Latin; mw-u2w5klk.574): Swete's 2 Kings 12 has 21 verses and his 11:21 ('Υἱὸς ἐτῶν ἐπτὰ Ἰωὰς ἐν τῷ βασιλεύειν') and 12:1 ('ἐν ἔτει ἑβδόμῳ τῷ Εἰοὺ ἐβασίλευσεν Ἰωάς') are the English 11:21 and 12:1, where the table's Greek (Rahlfs) has 12:1 for the English 11:21 and ends 12 at 22;
 * - 1Ch 6 and 12 (Latin; mw-u2w5klk.575): Swete's 1 Chronicles 6 has 81 verses and his 12 has 40, as Brenton's (his 6:1 and 6:16 are both 'Υἱοὶ Λευεί', the English 6:1 and 6:16; his 12:4 'Σαμαίας ὁ Γαβαωνείτης' and 12:5 'Ἀζαὶ καὶ Ἀρειμοὺθ' the English 12:4 and 12:5),
 *   where the table's Greek (Rahlfs) has the English 6:1-15 at 5:27-41 and ends 6 at 66 and 12 at 41;
 * - 2Ch 2 and 14 (Latin; mw-u2w5klk.576): Swete's 2 Chronicles 2 has 18 verses and his 14 has 15, as Brenton's (his 2:1 'Καὶ εἶπεν Σαλωμὼν τοῦ οἰκοδομῆσαι οἶκον' and 14:1 'Καὶ ἀπέθανεν Ἀβιὰ' are the English 2:1 and 14:1),
 *   where the table's Greek (Rahlfs) has the English 2:1 and 14:1 at the end of 1:18 and 13:23 and ends 2 at 17 and 14 at 14;
 * - Exo 36 and 39 (Greek2, NETS): Swete's Exo 36 has 40 verses (36:38-39 are the plate, English 39:30; 36:40 the English 39:31) and his 39:14 'Καὶ ἤνεγκαν τὰς στολὰς πρὸς Μωυσῆν' is the English 39:33.
 */
const SWETE_COLUMN_SECTIONS: Readonly<Record<string, string>> = {
  'Job.16:4-16:22': 'Latin',
  'Ecc.6:12--7:29': 'Latin',
  'Job.40:1--41:34': 'Greek2 (eg Brenton)',
  'Exo.39:1-39:43': 'Greek2 (eg NETS)',
  'Gen.2:24--3:1': 'Greek2 (eg NETS)',
  'Est.9:30-32': 'Greek2 (eg NETS)',
  '2Sa.18:33--19:43': 'Latin',
  'Ezk.20:45--21:32': 'Latin',
  '2Ki.11:21--12:21': 'Latin',
  '1Ch.6:1-6:81': 'Latin',
  '1Ch.12:4-12:40': 'Latin',
  '2Ch.2:1-2:18': 'Latin',
  '2Ch.14:1-14:15': 'Latin',
  // mw-u2w5klk.544: Swete's Song of Solomon has 17, 12, 13 and 14 verses in chapters 5 to 8: his 5:17 ('Where has your beloved gone, fairest of women?') is the English 6:1 and his 6:12 the English 6:13 (the table's Latin column; its Greek has 5:16 and 6:12 as the last)
  'Sng.6:1--7:13': 'Latin',
};

/**
 * Rows of the table whose Greek cell is not Swete's numbering, given Swete's in its place, by section and the row's English cell (mw-u2w5klk.544). Swete's 1 Kings 10 numbers the Greek's added
 * 'arrangement of the provision' (the table's Greek 10:22.1-3, which it puts at the English 9:15, 17-22) as 10:23-25, and so numbers the verses after it three more than the table's Greek does: his 10:26-33 are
 * the English 10:23-29, his 10:29 ('four thousand mares') and 10:30 ('and he was ruler over all the kings from the river', the table's Greek 10:26.1) both the English 10:26.
 */
const SWETE_GREEK_CELLS: Readonly<Record<string, string>> = {
  // mw-u2w5klk.573: Swete's 1 Kings 4 has 33 verses, 5 has 17 and 6 has 34 (the table's Greek 19, 32 and 36): his 4:20-30 are Rahlfs' 4:27-34 with the English 4:22-24 between them, his 4:31-33 the Greek's added 3:1, 9:16 and 9:17,
  // his 5 is numbered as the English (5:1-16 the English 5:1-16, his 5:17 the end of the English 5:18) and his 6:2-5 are the English 5:17, 5:18, 6:37 and 6:38 (Rahlfs' 6:1a-d)
  // mw-u2w5klk.601: Swete's Haggai 1 ends at 14 and his 2:1 ('τῇ τετράδι καὶ εἰκάδι τοῦ μηνὸς τοῦ ἕκτου ... Τῷ μηνὶ τῷ ἑβδόμῳ μιᾷ καὶ εἰκάδι') holds the English 1:15 as well as 2:1, where the table's Greek has a 1:15
  'Hag.1:15|Hag.1:15': 'Hag.2:1',
  // mw-u2w5klk.601: Swete's Nahum 1:15 ('ἰδοὺ ἐπὶ τὰ ὄρη οἱ πόδες') and his two-word 2:1 ('Συντετέλεσται, ἐξῆρται') are both the English 1:15, where the table's Greek (Rahlfs) has them as its 2:1
  'Nam.1:15--2:13|Nam.1:15': 'Nam.1:15, Nam.2:1',
  '1Ki.2:8--7:23|1Ki.3:1': '1Ki.4:31',
  '1Ki.2:8--7:23|1Ki.4:22': '1Ki.4:22',
  '1Ki.2:8--7:23|1Ki.4:23': '1Ki.4:23',
  '1Ki.2:8--7:23|1Ki.4:24': '1Ki.4:24',
  '1Ki.2:8--7:23|1Ki.4:27': '1Ki.4:20',
  '1Ki.2:8--7:23|1Ki.4:28': '1Ki.4:21',
  '1Ki.2:8--7:23|1Ki.4:29': '1Ki.4:25',
  '1Ki.2:8--7:23|1Ki.4:30': '1Ki.4:26',
  '1Ki.2:8--7:23|1Ki.4:31-33': '1Ki.4:27-29',
  '1Ki.2:8--7:23|1Ki.4:34': '1Ki.4:30',
  '1Ki.2:8--7:23|1Ki.5:1-14': '1Ki.5:1-14',
  '1Ki.2:8--7:23|1Ki.5:15': '1Ki.5:15',
  '1Ki.2:8--7:23|1Ki.5:16': '1Ki.5:16',
  '1Ki.5:17--6:38|1Ki.5:17': '1Ki.6:2',
  '1Ki.5:17--6:38|1Ki.5:18': '1Ki.6:3',
  '1Ki.5:17--6:38|1Ki.6:37': '1Ki.6:4',
  '1Ki.5:17--6:38|1Ki.6:38': '1Ki.6:5',
  '1Ki.8:12--10:26|1Ki.9:16': '1Ki.4:32',
  '1Ki.8:12--10:26|1Ki.9:15': '1Ki.10:23',
  '1Ki.8:12--10:26|1Ki.9:17-19': 'Absent [=1Ki.10:23]',
  '1Ki.8:12--10:26|1Ki.9:20': '1Ki.10:24',
  '1Ki.8:12--10:26|1Ki.9:21': 'Absent [=1Ki.10:24]',
  '1Ki.8:12--10:26|1Ki.9:22': '1Ki.10:25',
  '1Ki.8:12--10:26|1Ki.10:26': '1Ki.10:29-30',
  // mw-u2w5klk.546: Swete's Exodus 38:17 is one long verse, the table's Greek 38:17.0-12 (the English 37:23-28.0 stand at its parts 17.7-12), so the English 37:24-27 and the first half of 37:28 are at his 38:17
  'Exo.37:1-37:29|Exo.37:24-28.0': 'Exo.38:17',
  // mw-u2w5klk.632: Swete's Exodus 28:23 ('καὶ λήμψεται Ἀαρὼν τὰ ὀνόματα τῶν υἱῶν Ἰσραήλ') is the English 28:29 (Aaron bears the names), his 28:24 ('θήσεις ἐπὶ τὸ λόγιον τῆς κρίσεως τοὺς κροσούς') the English 28:23-24 (the chains at the breastpiece's sides)
  // and his 28:25 the English 28:25 (the settings on the shoulder pieces); the Greek has no verse for the English 28:26-28 (the rings and the cord), and the table's Greek 28:22.1-6 (Rahlfs' long verse) are no verses of Swete's. His 28:26 on are the English 28:30 on, as the table has them
  'Exo.28:22-28:43|Exo.28:29': 'Exo.28:23',
  'Exo.28:22-28:43|Exo.28:23-28': 'Absent',
  // mw-u2w5klk.632: the table's Greek puts the English 37:10, 37:14 and 37:20-22 in the parts of a long verse (Rahlfs' 38:11 and 38:17, 38:11.1, 38:11.5 and 38:17.4-6), which Swete's verses are not: his 38:9 ('Καὶ ἐποίησεν τὴν τράπεζαν τὴν προκειμένην ἐκ χρυσίου καθαροῦ') is the English 37:10-11,
  // his 38:10 (the four rings and the poles) the English 37:13-14 and his 38:16 (the lampstand's lamps, 'στερεὸν ὅλον χρυσοῦν') the English 37:19-22
  'Exo.37:1-37:29|Exo.37:10': 'Exo.38:9',
  'Exo.37:1-37:29|Exo.37:14': 'Exo.38:10',
  'Exo.37:1-37:29|Exo.37:20-22': 'Exo.38:16',
  // mw-u2w5klk.632: the Greek2 (NETS) cell of the English 39:37 is '39:17,12', but Swete's 39:12 ('Τὸ δὲ λοιπὸν χρυσίον τοῦ ἀφαιρέματος ἐποίησαν σκεύη') is a plus after the English 39:32 (the same column puts it there too), and his 39:17 the lampstand's lamps and oil
  'Exo.39:1-39:43|Exo.39:37': 'Exo.39:17',
  // mw-u2w5klk.632: the table's merged row for the English 40:12-15 sets them against Swete's 40:12-13, so each of them answered both; his 40:12 ('καὶ τοὺς υἱοὺς αὐτοῦ προσάξεις, καὶ ἐνδύσεις αὐτοὺς χιτῶνας') is the English 40:14 and his 40:13 (the anointing) the English 40:15 (SWETE_GREEK_ROWS)
  'Exo.40:9-40:38|Exo.40:12-15': 'Absent',
  // mw-u2w5klk.569: Swete's Jeremiah 30 has 16 verses, Ammon first (his 30:1-5 are the English 49:1-5, then Kedar at 30:6-11 and Damascus at 30:12-16); the table's Greek puts Ammon at 30:17-21, after them, and its Greek2 (NETS) at 30:1-5
  'Jer.49:1-49:39|Jer.49:1-5': 'Jer.30:1-5',
  // mw-u2w5klk.634: the table's Greek (Rahlfs) puts the English 20:20-22 at its 20:9a-c (the sub-verses 20:9.1-3, which Swete's Greek does not have); Swete's 20:10-12 are those three verses (SUPPLEMENT_ROWS)
  'Pro.20:20-22|Pro.20:20': 'Pro.20:10',
  'Pro.20:20-22|Pro.20:21': 'Pro.20:11',
  'Pro.20:20-22|Pro.20:22': 'Pro.20:12',
};

/** The rows Swete's 1 Kings 10:26-33 and the verses between the table's Greek 10:23-29 add: the English 10:23-25 and 10:27-29 are not in the table, whose Greek has them at their own numbers. */
const SWETE_GREEK_ROWS: readonly TvtmsRow[] = [
  { section: '1Ki.8:12--10:26', type: 'OneToOne', cells: { 'English KJV': '1Ki.10:23-25', Greek: '1Ki.10:26-28' } },
  { section: '1Ki.8:12--10:26', type: 'OneToOne', cells: { 'English KJV': '1Ki.10:27-29', Greek: '1Ki.10:31-33' } },
  // mw-u2w5klk.573: Swete's 4:33 'And Solomon built Gezer' is the English 9:17 (first words), his 5:17 the end of the English 5:18 (which his 6:3 begins)
  { section: '1Ki.8:12--10:26', type: 'OneToOne', cells: { 'English KJV': '1Ki.9:17', Greek: '1Ki.4:33' } },
  { section: '1Ki.5:17--6:38', type: 'OneToOne', cells: { 'English KJV': '1Ki.5:18', Greek: '1Ki.5:17' } },
  // Swete's 1 Kings 6:6-34 are the English 6:2-36 (the table has no rows for them: its Greek 6:2-36 are the same numbers, which Swete's are not). Brenton's 6:3 ends with the 'he built the house and finished it' that is Swete's 6:8; his 6:14
  // is the English 6:9, and his Greek lacks the English 6:11-14 (the word of the Lord to Solomon) and 6:18 (the cedar carved with knops); his 6:18 holds the English 6:17 and 6:19, 6:21 the English 6:22 and 6:31 the English 6:33
  ...(
    [
      ['1Ki.6:2', '1Ki.6:6'],
      ['1Ki.6:3', '1Ki.6:7-8'],
      ['1Ki.6:4-9', '1Ki.6:9-14'],
      ['1Ki.6:10', '1Ki.6:15'],
      ['1Ki.6:11-14', 'NoVerse'],
      ['1Ki.6:15', '1Ki.6:16'],
      ['1Ki.6:16', '1Ki.6:17'],
      ['1Ki.6:17', '1Ki.6:18'],
      ['1Ki.6:18', 'NoVerse'],
      ['1Ki.6:19', '1Ki.6:18'],
      ['1Ki.6:20', '1Ki.6:19-20'],
      ['1Ki.6:21-22', '1Ki.6:21'],
      ['1Ki.6:23-30', '1Ki.6:22-29'],
      ['1Ki.6:31', '1Ki.6:30'],
      ['1Ki.6:32-33', '1Ki.6:31'],
      ['1Ki.6:34', '1Ki.6:32'],
      ['1Ki.6:35', '1Ki.6:33'],
      ['1Ki.6:36', '1Ki.6:34'],
    ] as const
  ).map(([english, greek]): TvtmsRow => ({ section: '1Ki.5:17--6:38', type: 'OneToOne', cells: { 'English KJV': english, Greek: greek } })),
  // mw-u2w5klk.569: Swete's Jeremiah 46:4-13 are verse numbers with no word under them (the Greek lacks the English 39:4-13, which the table's Greek cell says: 'Absent [Jer.46:4-13]'), and with no row they took the Lampas verses of the same number,
  // which Swete's 26:4-13 (Egypt, the English 46:4-13) are; they have no Lampas verse
  { section: 'Jer.39:1-39:18', type: 'OneToOne', cells: { 'English KJV': 'NoVerse', Greek: 'Jer.46:4-13' } },
  // mw-u2w5klk.601: Swete has no Haggai 1:15 (the English 1:15 is the first sentence of his 2:1: SWETE_GREEK_CELLS), so the table's Greek 1:15 has no Lampas verse
  { section: 'Hag.1:15', type: 'OneToOne', cells: { 'English KJV': 'NoVerse', Greek: 'Hag.1:15' } },
  // mw-u2w5klk.632: Swete's Exodus 28:24 is the English 28:23-24 (the chains on the breastpiece, which the Greek gives no rings to hold) and 28:25 the English 28:25 (SWETE_GREEK_CELLS leaves the English 28:26-28 no Greek verse); his 40:12 and 40:13 are the English 40:14 and 40:15
  { section: 'Exo.28:22-28:43', type: 'OneToOne', cells: { 'English KJV': 'Exo.28:23-24', Greek: 'Exo.28:24' } },
  { section: 'Exo.28:22-28:43', type: 'OneToOne', cells: { 'English KJV': 'Exo.28:25', Greek: 'Exo.28:25' } },
  { section: 'Exo.40:9-40:38', type: 'OneToOne', cells: { 'English KJV': 'Exo.40:14', Greek: 'Exo.40:12' } },
  { section: 'Exo.40:9-40:38', type: 'OneToOne', cells: { 'English KJV': 'Exo.40:15', Greek: 'Exo.40:13' } },
];

/** A row of a SWETE_COLUMN_SECTIONS section with its Greek cell the column Swete follows, or one of SWETE_GREEK_CELLS with Swete's cell; any other row as it is. */
const sweteColumnOf = (row: TvtmsRow): TvtmsRow => {
  const own = SWETE_COLUMN_SECTIONS[row.section];
  const cell = own === undefined ? undefined : row.cells[own];
  const followed = cell !== undefined && cell !== '' ? { ...row, cells: { ...row.cells, Greek: cell } } : row;
  // a row of a section that follows another column can still have Swete's own cell (Exo 39:37: the NETS column's second Greek verse is a plus, not the lampstand's oil)
  const english = column(followed, (n) => /^English/.test(n));
  const swete = english === undefined ? undefined : SWETE_GREEK_CELLS[`${row.section}|${english}`];
  return swete === undefined ? followed : { ...followed, cells: { ...followed.cells, Greek: swete } };
};

/**
 * The sections of the table where Swete's Greek is numbered as the English Bible numbers it, though the table's Greek column follows the Hebrew (Rahlfs) there (mw-u2w5klk.518). The table gives
 * Greek Joel 3:1-5 as the English 2:28-32 and Greek 4:1-21 as the English 3:1-21, but Swete's Joel has three chapters of 20, 32 and 21 verses: his 3:1 ('Διότι ἰδοὺ ἐγὼ ἐν ταῖς ἡμέραις ἐκείναις') is the English 3:1,
 * so the map's refs 2:28-32 for it were Greek 2:28-32's again. Each section is read against Swete's verses and the shipped English beside them (Brenton's English, set against the English Bible's verse of the same number and
 * of the number the table gives, scored better at its own number in every one): its rows are replaced by SWETE_ENGLISH_ROWS, which put each Greek verse at the English verse of its own number. Sections of chapters not
 * shipped (the rest of the sweep) are not here: there is no English beside the Greek to read them against yet.
 * Not here on purpose (mw-u2w5klk.531, read against Swete's verses, which keep the table's Greek column): Num.1:24-1:37 (his 1:24-25 are Judah, his 1:36-37 Gad), Num.12:16--13:33, Num.26:1-26:47 (his 26:24-27 are Gad),
 * Num.29:40--30:16 and 1Sa.23:29--24:22. An English-overlap score alone (Num 1: 0.21 against 0.17) is too small a signal to move a section here; read the verses.
 */
export const SWETE_ENGLISH_SECTIONS: ReadonlySet<string> = new Set(['Jol.2:28--3:21', 'Hos.1:10--2:23', 'Mic.5:1-5:15', 'Isa.9:1-9:21', 'Isa.63:19--64:12', 'Dan.5:31--6:28', '1Sa.20:42--21:15', 'Num.6:24-6:27', 'Num.10:34-10:36', 'Jos.24:29-24:31', 'Jos.8:30--9:27', 'Jer.9:1-9:26', 'Hos.11:12--12:14', 'Neh.3:30--4:23', 'Zec.1:18--2:13']);

export const SWETE_ENGLISH_ROWS: readonly TvtmsRow[] = (
  [
    ['Jol.2:28--3:21', 'Jol.2:28-32'],
    ['Jol.2:28--3:21', 'Jol.3:1-21'],
    ['Hos.1:10--2:23', 'Hos.1:10-11'],
    ['Hos.1:10--2:23', 'Hos.2:1-23'],
    ['Mic.5:1-5:15', 'Mic.5:1-15'],
    ['Isa.9:1-9:21', 'Isa.9:1-21'],
    ['Isa.63:19--64:12', 'Isa.63:18-19'],
    ['Isa.63:19--64:12', 'Isa.64:1-12'],
    ['Dan.5:31--6:28', 'Dan.5:31'],
    ['Dan.5:31--6:28', 'Dan.6:1-28'],
    // Swete's 1 Samuel 20:43 ('And he arose and departed; and Jonathan went into the city') is the second half of the English 20:42
    ['1Sa.20:42--21:15', '1Sa.20:42', '1Sa.20:42-43'],
    ['1Sa.20:42--21:15', '1Sa.21:1-15'],
    // the table puts the Greek in the Greek's own order (Num 6:24 at 6:27, Jos 24:29-31 turned about); Swete's verses stand in the English order, each Brenton's English of its own number
    ['Num.6:24-6:27', 'Num.6:24-27'],
    ['Num.10:34-10:36', 'Num.10:34-36'],
    ['Jos.24:29-24:31', 'Jos.24:29-33'],
    // mw-u2w5klk.529: Swete has the altar on Mount Gaebal at 9:3-8 (the table's Rahlfs sub-verses 9:2.1-6), so his 9:9-33 are the English 9:3-27 (his 9:28-33 the English 9:22-27); LXX2012_ROWS says the same of Brenton's own numbers
    ['Jos.8:30--9:27', 'Jos.8:30-35', 'Jos.9:3-8'],
    ['Jos.8:30--9:27', 'Jos.9:3-27', 'Jos.9:9-33'],
    // mw-u2w5klk.569: Swete's Jeremiah 9 has 26 verses as the English Bible numbers them (his 9:1 'Τίς δώσει κεφαλῇ μου ὕδωρ' is the English 9:1, Brenton's 9:1), where the table's Greek has the Hebrew's numbers (its Greek 8:23 is the English 9:1)
    ['Jer.9:1-9:26', 'Jer.9:1-26'],
    // mw-u2w5klk.569: Swete's Hosea 12 has 14 verses as the English numbers them (his 11:12 is the whole of the English 11:12 and his 12:1 'ὁ δὲ Ἐφράιμ πονηρὸν πνεῦμα' the English 12:1), where the table's Greek has 15, its 12:1 the end of the English 11:12
    ['Hos.11:12--12:14', 'Hos.11:12'],
    ['Hos.11:12--12:14', 'Hos.12:1-14'],
    // mw-u2w5klk.577: Swete's Nehemiah 3 has 32 verses and his 4 has 23 as the English numbers them (his 4:1 'Καὶ ἐγένετο ἡνίκα ἤκουσεν Ἀναβαλλὰτ' is the English 4:1, his 4:7 'Καὶ ἐγένετο ὡς ἤκουσεν Σαναβαλλὰτ' the English 4:7),
    // where the table's Greek (Rahlfs) ends 3 at 37 and 4 at 17; his 4:4-6 are the English 4:4-5 in three (4:5 'καὶ ἐπίστρεψον ὀνειδισμὸν αὐτῶν' is the second half of the English 4:4, 4:6 'καὶ μὴ καλύψῃς ἐπὶ ἀνομίαν' the English 4:5), and the English 4:6 has no Greek
    ['Neh.3:30--4:23', 'Neh.3:30-32'],
    ['Neh.3:30--4:23', 'Neh.4:1-3'],
    ['Neh.3:30--4:23', 'Neh.4:4', 'Neh.4:4-5'],
    ['Neh.3:30--4:23', 'Neh.4:5', 'Neh.4:6'],
    ['Neh.3:30--4:23', 'Neh.4:6', 'Absent'],
    ['Neh.3:30--4:23', 'Neh.4:7-23'],
    // mw-u2w5klk.601: Swete's Zechariah 1 has 21 verses and his 2 has 13 as the English numbers them (his 1:18 'Καὶ ἦρα τοὺς ὀφθαλμούς μου καὶ εἶδον, καὶ ἰδοὺ τέσσαρα κέρατα' and his 2:1 'Καὶ ἦρα τοὺς ὀφθαλμούς μου ... ἀνὴρ καὶ ἐν τῇ χειρὶ
    // αὐτοῦ σχοινίον γεωμετρικόν' are the English 1:18 and 2:1, Brenton's 1:18 and 2:1), where the table's Greek (Rahlfs) has the English 1:18-21 at 2:1-4 and ends 2 at 17
    ['Zec.1:18--2:13', 'Zec.1:18-21'],
    ['Zec.1:18--2:13', 'Zec.2:1-13'],
  ] as const satisfies ReadonlyArray<readonly [string, string, string?]>
).map(([section, english, greek]) => ({ section, type: 'OneToOne', cells: { 'English KJV': english, Greek: greek ?? english } }));

/**
 * Rows for LXX2012's own numbering where no column of TVTMS follows it (mw-u2w5klk.283 the Psalms, mw-u2w5klk.286 Genesis and Psalm 149), read by `lxx2012ToGreek` only; their `Brenton (LXX2012)` cell is
 * LXX2012's verse, their `Greek` cell Swete's. Each stands in for the table's section named in LXX2012_REPLACED or for one the table has no Brenton column for.
 * - Ps 10: LXX2012 has 8 verses and the title out of verse 1; it splits the Greek verse 1 ("In the Lord I have put my trust ... Flee to the mountains as a sparrow?")
 *   in two, so its 1 and 2 are the Greek's 1 and its 3-8 the Greek's 2-7 (TVTMS's BrentonSeparate has 7 verses, BrentonSeparate2 has 8 but counts the title as 1).
 * - Ps 113-115: LXX2012 numbers them in the Hebrew order. Its 113 (the Hebrew 114) is the Greek's 113:1-8, which the table's rows already give as the same; its 114
 *   (the Hebrew 115, 18 verses) is the Greek 113:9-26, its 115 (the Hebrew 116, 19 verses) the Greek 114:1-9 and 115:1-10 (LXX2012 115:10 is "I believed, therefore I have spoken").
 * mw-u2w5klk.286, from a sweep of every chapter the map answered 'same' for, read against Swete's verses (a Brenton verse that answers two Greek verses stands at the first):
 * - Gen 22: LXX2012 22:15 holds the Greek 15-16 ("... called Abraam the second time out of heaven, saying, I have sworn by myself"), so its 16-23 are the Greek 17-24.
 * - Gen 37: LXX2012 37:32 holds the Greek 32-33 ("... know if it be your son's coat ... It is my son's coat"; LXX2012_SPLITS stands the words from 'And he recognized it' at the Greek 37:33), so its 33-35 are the Greek 34-36 (TVTMS's section for 36:43--37:2
 *   already carries Brenton's 36:44 = Greek 37:1 and 37:1 = Greek 37:2).
 * - Gen 8 (mw-u2w5klk.349.248): LXX2012 8:3 holds the Greek 3-4 (LXX2012_SPLITS stands its tail, 'and the ark rested ...', at the Greek 8:4) and its 8:4 is the first clause of the Greek 8:5, beside its own 8:5.
 * - Ps 149: LXX2012 has 8 verses; its 8 holds the Greek 8-9 ("... to execute on them the judgment written: this honor have all his saints").
 * - Deu 5:17-18 (mw-u2w5klk.349.110): LXX2012 has 'murder' then 'adultery', the English Bible's order, and Swete μοιχεύσεις then φονεύσεις; the table's section Deu.5:17-5:18 says so but has no Brenton column.
 * mw-u2w5klk.349.130, each read against Swete's verses (a Brenton verse that answers two Greek verses stands at the first; one that spans several of its own numbers, a USFM `6-8`, has them all answer the one):
 * - Deu 14: LXX2012 has no 14:14 (the table's English-to-Greek rows say so, with no Brenton column), so its 15-29 are the Greek 14-28.
 * - Jos 6: LXX2012's 6:7 ('let seven priests ... proceed') is the Greek 6:8 and its 6:8 ('Charge the people to go round') the Greek 6:7.
 * - Exo 25: LXX2012 25:6 (oil and incense, which Swete has not) stands with the Greek 25:5, its 7-34 are the Greek 6-33 and its 35 holds the Greek 34 and 35; the table's section for it has no Brenton column.
 * - Exo 35: the table's Brenton column of Exo.35:8-35:27 (LXX2012_REPLACED) is not LXX2012's: its 35:8-19 are the Greek 35:8-19, the order the Greek has them in.
 * - Exo 40: LXX2012 joins 40:6-8, 10-11, 27-28, 29-30 and 31-33, so its 9 is the Greek 7, its 10-11 the Greek 8-9, its 12-26 the Greek 10-24, its 27-28 the Greek 25, 29-30 the Greek 26, 31-33 the Greek 27 and its 34-38 the Greek 28-32.
 * - Lev 6: LXX2012's 6:4 holds the Greek 4 and 5, its 5-7 are the Greek 6-8 and its 8 and 9 are both in the Greek 9 ('Charge Aaron and his sons, saying, This is the law ...').
 * - Lev 8: LXX2012's 8:18 holds the Greek 18 and 19, its 19-28 are the Greek 20-29 and its 29 and 30 are both in the Greek 30.
 * - Num 9: LXX2012's 9:18 holds the Greek 18 and 19, its 19-22 are the Greek 20-23.
 * - Num 21: LXX2012's 21:19 holds the Greek 19 and 20, its 20 is the Greek 21 and its 21 and 22 are both in the Greek 22.
 * - Num 27: LXX2012's 27:3 holds the Greek 3 and 4, its 4-6 are the Greek 5-7 and its 7 and 8 are both in the Greek 8.
 * mw-u2w5klk.349.137, each read against Swete's verses (the table's section Amo.6:10-6:14 has no Brenton column):
 * - Amos 6: LXX2012 has 15 verses and Swete 14: its 6:10 and 6:11 are both in the Greek 10, its 12-15 are the Greek 11-14.
 * - Judg 5: LXX2012's 5:32 ('And the land had rest forty years') ends the Greek 5:31, so its 31 and 32 are both the Greek 31.
 * - Jos 5 (mw-u2w5klk.349.146; the table's section Jos.5:14--6:27 has no Brenton column): LXX2012 has 16 verses and Swete 15: its 5:14 and 5:15 ('Joshua fell on his face') are both in the Greek 14 and its 16 ('Loose your shoe') is the Greek 15.
 * mw-u2w5klk.349.147, each read against Swete's verses (the table's section Jos.8:30--9:27 has a Brenton column that stands 8:30-35 at Rahlfs' sub-verses 9:2.1-6, which Swete does not number):
 * - Jos 8:30-35 and 9: Swete has the altar on Mount Gaebal at 9:3-8, after 9:2, so Brenton's 8:30-35 are the Greek 9:3-8, his 9:3-26 are the Greek 9:9-32 and his 9:27-29 (one USFM verse) the Greek 9:33;
 *   his 9:30-33 ('Then Joshua built an altar ...', an addition from the Alexandrian codex) repeat 8:30-35 and have no verse of Swete's of their own.
 * mw-u2w5klk.349.159, each read against Swete's verses:
 * - Jos 20: Swete numbers 4-6 with no word and has the cities of refuge at 7-9, so Brenton's 20:4-6 are the Greek 20:7-9.
 * - Jos 21: Brenton's 36 (Reuben's four cities) holds the Greek 36-37 and his 37 (Gad's) the Greek 38-39, so his 38-43 are the Greek 40-45; his 40 holds the long ending the Greek 42 has.
 * mw-u2w5klk.569: Jer 2:37 (Swete's 2:36 holds Brenton's 2:36 and 2:37).
 * mw-u2w5klk.591: Job 10:22 (Swete's 10:21 holds Brenton's 10:21 and 10:22).
 * mw-u2w5klk.552: Pro 24:23-34, 30 and 31 (Brenton numbers them as the Hebrew does, in the Greek's order) are SUPPLEMENT_ROWS' English runs again, with LXX2012's Brenton cell.
 * mw-u2w5klk.663, 1 Kings read against Swete's verses (LXX2012_SPLITS cuts the verses' unnumbered paragraphs off): Brenton's 3:1 holds the Greek 2:35a-46, its 4:34 ends with Swete's 4:31-33, its 7:1-12 are empty and its 7:13-51 are Swete's 7:1-37 (the
 *   paragraphs after 7:51 his 7:38-50), its 10:22 holds Swete's 10:22-25 and its 10:23-29 are Swete's 10:26-33; Swete's 8:12-13 have no word under them (his 8:53 holds that Greek), so Brenton's 8 stays on its own numbers.
 * mw-u2w5klk.349.150, read against Swete's verses:
 * - Obad 1: LXX2012's 1:2 ('Arise you, and let us rise up against her to war') is the end of the Greek 1 (Ἀνάστητε ... εἰς πόλεμον), and its 1:3 holds the Greek 2 ('Behold, I have made you small ...') and 3 ('The pride of your heart ...'); both have 21 verses, so its 4-21 are the Greek 4-21.
 */
export const LXX2012_ROWS: readonly TvtmsRow[] = [
  ['Psa.10:Title', 'Absent [=Psa.10:1]'],
  ['Psa.10:1-2', 'Psa.10:1'],
  ['Psa.10:3-8', 'Psa.10:2-7'],
  ['Psa.114:1-18', 'Psa.113:9-26'],
  ['Psa.115:1-9', 'Psa.114:1-9'],
  ['Psa.115:10-19', 'Psa.115:1-10'],
  // mw-u2w5klk.578: Brenton's Esther 9:29-30 is one verse (Swete's 9:29), so his 9:31 and 9:32 are Swete's 9:30 and 9:31
  ['Est.9:31-32', 'Est.9:30-31'],
  // mw-u2w5klk.349.248: Brenton's Genesis 8:4 ('And the water continued to decrease until the tenth month.') is the first clause of Swete's 8:5 and his 8:3 holds Swete's 8:3 and, as its tail, 8:4 (the ark resting on Ararat: LXX2012_SPLITS)
  ['Gen.8:3', 'Gen.8:3-4'],
  ['Gen.8:4', 'Gen.8:5'],
  // mw-u2w5klk.349.253: Brenton's Jeremiah 2:1 ('And he said, Thus says the Lord,') and 7:27 ('Therefore you shall speak this word to them;') are the first Greek words of Swete's 2:2 (Καὶ εἶπεν Τάδε λέγει Κύριος) and 7:28 (Καὶ ἐρεῖς αὐτοῖς τὸν λόγον τοῦτον), whose 2:1 and 7:27 have no word
  ['Jer.2:1', 'Jer.2:2'],
  ['Jer.7:27', 'Jer.7:28'],
  // Brenton's Jeremiah 17:1 ('Cursed is the man who trusts in man') is Swete's 17:5 (Ἐπικατάρατος ὁ ἄνθρωπος ὃς τὴν ἐλπίδα ἔχει ἐπ᾽ ἄνθρωπον), whose 17:1-4 have no word; his next verse is numbered 17:6
  ['Jer.17:1', 'Jer.17:5'],
  ['Gen.22:15', 'Gen.22:15-16'],
  ['Gen.22:16-23', 'Gen.22:17-24'],
  ['Gen.37:32', 'Gen.37:32-33'],
  ['Gen.37:33-35', 'Gen.37:34-36'],
  ['Psa.149:8', 'Psa.149:8-9'],
  ['Deu.5:17', 'Deu.5:18'],
  ['Deu.5:18', 'Deu.5:17'],
  ['Deu.14:15-29', 'Deu.14:14-28'],
  ['Jos.5:14-15', 'Jos.5:14'],
  ['Jos.8:30-35', 'Jos.9:3-8'],
  ['Jos.9:3-26', 'Jos.9:9-32'],
  ['Jos.9:27-29', 'Jos.9:33'],
  ['Jos.9:30-33', 'NoVerse'],
  ['Jos.5:16', 'Jos.5:15'],
  // mw-u2w5klk.853 (fold of .349.192), read against Swete's verses: Brenton's USFM ranges 8:12-13, 8:25-26 and 10:14-15 are one verse of Swete's each (his 8:13, 8:26 and 10:15 are numbered with no word), and Brenton's 12:22 ('the king of Maredoth,
  // the king of Jecom of Chermel') is the end of Swete's 12:21 (βασιλέα Μαρεδὼθ καὶ βασιλέα Ἰεκὸμ τοῦ Χερμέλ), whose 12:22 has no word.
  ['Jos.8:12-13', 'Jos.8:12'],
  ['Jos.8:25-26', 'Jos.8:25'],
  ['Jos.10:14-15', 'Jos.10:14'],
  ['Jos.12:21-22', 'Jos.12:21'],
  ['Jos.20:4-6', 'Jos.20:7-9'],
  ['Jos.21:36', 'Jos.21:36-37'],
  ['Jos.21:37', 'Jos.21:38-39'],
  ['Jos.21:38-43', 'Jos.21:40-45'],
  ['Jos.6:7', 'Jos.6:8'],
  ['Jos.6:8', 'Jos.6:7'],
  ['Exo.25:6', 'Exo.25:5'],
  ['Exo.25:7-34', 'Exo.25:6-33'],
  ['Exo.25:35', 'Exo.25:34-35'],
  ['Exo.40:6-8', 'Exo.40:6'],
  ['Exo.40:9', 'Exo.40:7'],
  ['Exo.40:10-11', 'Exo.40:8-9'],
  ['Exo.40:12-26', 'Exo.40:10-24'],
  ['Exo.40:27-28', 'Exo.40:25'],
  ['Exo.40:29-30', 'Exo.40:26'],
  ['Exo.40:31-33', 'Exo.40:27'],
  ['Exo.40:34-38', 'Exo.40:28-32'],
  ['Lev.6:4', 'Lev.6:4-5'],
  ['Lev.6:5-7', 'Lev.6:6-8'],
  ['Lev.6:8-9', 'Lev.6:9'],
  ['Lev.8:18', 'Lev.8:18-19'],
  ['Lev.8:19-28', 'Lev.8:20-29'],
  ['Lev.8:29-30', 'Lev.8:30'],
  ['Num.9:18', 'Num.9:18-19'],
  ['Num.9:19-22', 'Num.9:20-23'],
  ['Num.21:19', 'Num.21:19-20'],
  ['Num.21:20', 'Num.21:21'],
  ['Num.21:21-22', 'Num.21:22'],
  ['Num.27:3', 'Num.27:3-4'],
  ['Num.27:4-6', 'Num.27:5-7'],
  ['Num.27:7-8', 'Num.27:8'],
  // mw-u2w5klk.349.208: Brenton's Isaiah 3:21 holds the Greek 3:21 to 3:23 (its 'ear-rings' end the Greek 3:20; LXX2012_SPLITS cuts the English of 3:22 and 3:23 off it), so his 3:22 to 3:24 are the Greek 3:24 to 3:26
  ['Isa.3:22', 'Isa.3:24'],
  ['Isa.3:23', 'Isa.3:25'],
  ['Isa.3:24', 'Isa.3:26'],
  ['Amo.6:10-11', 'Amo.6:10'],
  ['Amo.6:12-15', 'Amo.6:11-14'],
  ['Jdg.5:31-32', 'Jdg.5:31'],
  ['Oba.1:2', 'Oba.1:1'],
  ['Oba.1:3', 'Oba.1:2-3'],
  // mw-u2w5klk.552: Brenton's Proverbs keeps the Hebrew's numbers in the Greek's order (its 24 has 34 verses, its 30:1 is 'These things says the man to them that trust in God' and its 31:1 'My words have been spoken by God'),
  // so each run stands where SUPPLEMENT_ROWS stands the English of the same numbers (Swete's 24:24-77 and 29:28-49)
  ['Pro.30:1-14', 'Pro.24:24-37'],
  ['Pro.24:23-34', 'Pro.24:38-49'],
  ['Pro.30:15-33', 'Pro.24:50-68'],
  ['Pro.31:1-9', 'Pro.24:69-77'],
  ['Pro.31:10-31', 'Pro.29:28-49'],
  // mw-u2w5klk.579: Brenton's Proverbs 19 begins at the verse 3 ('The folly of a man spoils his ways'), which Swete numbers 18:23, and runs to 29 where his 19 ends at 26 (SUPPLEMENT_ROWS)
  ['Pro.19:3', 'Pro.18:23'],
  ['Pro.19:4-29', 'Pro.19:1-26'],
  // mw-u2w5klk.634: Brenton's Proverbs 15:29 goes on with Swete's 16:1 and 16:2 and has no 15:30-31; his 15:32-33 are Swete's 16:3-4, his 16:2 Swete's 16:5 and his 16:5 Swete's 16:6-9 (SUPPLEMENT_ROWS)
  ['Pro.15:29', 'Pro.15:29, Pro.16:1-2'],
  ['Pro.15:32-33', 'Pro.16:3-4'],
  ['Pro.16:2', 'Pro.16:5'],
  ['Pro.16:5', 'Pro.16:6-9'],
  // mw-u2w5klk.634: Brenton's Proverbs 20 keeps the Hebrew's numbers in the Greek's order: his 20:10 ('A large and small weight ... and so is he that makes them') is Swete's 20:13 and the start of his 20:14, his 20:11 the end of 20:14, 20:12-13 his 20:15-16,
  // 20:20-22 his 20:10-12 and 20:23-30 his 20:17-24; Brenton has no 20:14-19
  ['Pro.20:10', 'Pro.20:13-14'],
  ['Pro.20:11', 'Pro.20:14'],
  ['Pro.20:12-13', 'Pro.20:15-16'],
  ['Pro.20:20-22', 'Pro.20:10-12'],
  ['Pro.20:23-30', 'Pro.20:17-24'],
  // mw-u2w5klk.349.244: Brenton's Proverbs 7:6 holds Swete's 7:6 and, as its last words, 7:7 (LXX2012_SPLITS stands them at 7:7); his 7:7 ('passing by the corner in the passages near her house,') is Swete's 7:8 whole, whose 'and speaking,' is Brenton's 7:8 (the end of his 7:8 is Swete's 7:9)
  ['Pro.7:6', 'Pro.7:6-7'],
  ['Pro.7:7', 'Pro.7:8'],
  // mw-u2w5klk.569: Brenton's Jeremiah 2 has 37 verses and Swete 36: Swete's 2:36 holds Brenton's 2:36 and 2:37 (SUPPLEMENT_ROWS)
  ['Jer.2:37', 'Jer.2:36'],
  // mw-u2w5klk.591: Brenton's Job 10 has 22 verses and Swete 21: Swete's 10:21 holds Brenton's 10:21 and 10:22 (SUPPLEMENT_ROWS)
  ['Job.10:22', 'Job.10:21'],
  // mw-u2w5klk.601: Brenton's Nahum 2 has 13 verses and Swete 14: Brenton's 2:1 ('It is all over with him, he has been removed, one who has been delivered from affliction has come up panting') holds Swete's 2:1 and 2:2, so his 2:2-13 are Swete's 2:3-14
  ['Nam.2:1', 'Nam.2:1-2'],
  ['Nam.2:2-13', 'Nam.2:3-14'],
  // mw-u2w5klk.601: Brenton's Haggai 1:15 and 2:2 ('In the seventh month, on the twenty-first day') are the two sentences of Swete's 2:1; Brenton's chapter 2 has no 2:1, so his 2:3-24 are Swete's 2:2-23 (the table's Brenton column of Hag.2:1-23 is LXX2012_REPLACED)
  ['Hag.1:15', 'Hag.2:1'],
  ['Hag.2:2', 'Hag.2:1'],
  ['Hag.2:3-24', 'Hag.2:2-23'],
  // mw-u2w5klk.607: Brenton's 1 Kings 4 to 6 keep the Hebrew's numbers where Swete's 33, 17 and 34 verses follow the Greek (SWETE_GREEK_CELLS, SWETE_GREEK_ROWS), and the table has no Brenton column for these sections. Read against Brenton's USFM and Swete's verses:
  // 4:17-19 are Swete 4:19, 4:17, 4:18 and the USFM range 4:24-28 (the English 4:24) is Swete 4:24, so 4:29-33 are Swete 4:25-29 and 4:34 Swete 4:30-33 (Swete's 4:31-33, 'Solomon took Pharao's daughter', end Brenton's 4:34 as unnumbered text: mw-u2w5klk.663's LXX2012_SPLITS cut its three sentences off it);
  // 5:17 (the Alexandrian addition) is Swete 6:2 and 5:18 Swete 5:17; 6:1 holds Swete 6:1-5 (its unnumbered paragraphs 17) and 18) are the English 5:17-18 and 6:37-38); 6:2-9 are Swete 6:6-14 (6:3 holds 6:7-8, 'and he built the house and finished it'),
  // the USFM verse 6:10-14 is Swete 6:15 and 6:15-36 follow the English numbers of SWETE_GREEK_ROWS (6:17-18, 6:21-22 and 6:31-33 are USFM ranges, 6:31 holding 6:30 and 6:32-33 Swete's 6:31)
  ['1Ki.4:17', '1Ki.4:19'],
  ['1Ki.4:18', '1Ki.4:17'],
  ['1Ki.4:19', '1Ki.4:18'],
  ['1Ki.4:24-28', '1Ki.4:24'],
  ['1Ki.4:29-33', '1Ki.4:25-29'],
  ['1Ki.4:34', '1Ki.4:30-33'],
  ['1Ki.5:17', '1Ki.6:2'],
  ['1Ki.5:18', '1Ki.5:17'],
  ['1Ki.6:1', '1Ki.6:1-5'],
  ['1Ki.6:2', '1Ki.6:6'],
  ['1Ki.6:3', '1Ki.6:7-8'],
  ['1Ki.6:4-9', '1Ki.6:9-14'],
  ['1Ki.6:10-14', '1Ki.6:15'],
  ['1Ki.6:15', '1Ki.6:16'],
  ['1Ki.6:16', '1Ki.6:17'],
  ['1Ki.6:17-18', '1Ki.6:18'],
  ['1Ki.6:19', '1Ki.6:18'],
  ['1Ki.6:20', '1Ki.6:19-20'],
  ['1Ki.6:21-22', '1Ki.6:21'],
  ['1Ki.6:23-30', '1Ki.6:22-29'],
  ['1Ki.6:31', '1Ki.6:30'],
  ['1Ki.6:32-33', '1Ki.6:31'],
  ['1Ki.6:34', '1Ki.6:32'],
  ['1Ki.6:35', '1Ki.6:33'],
  ['1Ki.6:36', '1Ki.6:34'],
  // mw-u2w5klk.663: Brenton's 3:1 holds the Greek 2:35a-46 (LXX2012_SPLITS cuts the sentences of 2:36-46 off it); his 7:1-12 are empty and his 7:13-51 are Swete's 7:1-37, the unnumbered paragraphs after 7:51 his 7:38-50 (LXX2012_SPLITS); his 10:22 holds Swete's 10:22-25
  // and his 10:23-29 are Swete's 10:26-33. Brenton's 4:34 is Swete's 4:30-33 (the .607 rows above; LXX2012_SPLITS cuts the three sentences of 4:31-33 off it).
  ['1Ki.3:1', '1Ki.2:35-46'],
  ['1Ki.7:1-12', 'NoVerse'],
  ['1Ki.7:13-17', '1Ki.7:1-5'],
  ['1Ki.7:18', '1Ki.7:6-7'],
  ['1Ki.7:19', '1Ki.7:8'],
  ['1Ki.7:20-22', '1Ki.7:9'],
  ['1Ki.7:23', '1Ki.7:10'],
  ['1Ki.7:24', '1Ki.7:11'],
  ['1Ki.7:25', '1Ki.7:13'],
  ['1Ki.7:26', '1Ki.7:12'],
  ['1Ki.7:27-30', '1Ki.7:14-17'],
  ['1Ki.7:31-32', '1Ki.7:18'],
  ['1Ki.7:33-44', '1Ki.7:19-30'],
  ['1Ki.7:45', '1Ki.7:31'],
  ['1Ki.7:47', '1Ki.7:32-33'],
  ['1Ki.7:48-50', '1Ki.7:34-36'],
  ['1Ki.7:51', '1Ki.7:37-50'],
  // mw-u2w5klk.720: a Brenton verse that is one USFM range holds the words of the range's first number in Swete (his file numbers the later ones and puts no word under them), so the whole range stands at that verse: 9:14-25 at 9:14.
  ['1Ki.9:14-25', '1Ki.9:14'],
  ['1Ki.10:22', '1Ki.10:22-25'],
  ['1Ki.10:23-25', '1Ki.10:26-28'],
  ['1Ki.10:26', '1Ki.10:29-30'],
  ['1Ki.10:27-29', '1Ki.10:31-33'],
  // mw-u2w5klk.718: Brenton's 11:2-3 are Swete's 11:2; his 11:4 holds Swete's 11:3-5 (LXX2012_SPLITS cuts the sentences of 11:4 and 11:5 off it), his 11:5 is Swete's 11:6 (Astarte) and his 11:6-8 are Swete's 11:7-8 (LXX2012_SPLITS cuts 11:8 off them); 11:9 on are at their own numbers.
  ['1Ki.11:2-3', '1Ki.11:2'],
  ['1Ki.11:4', '1Ki.11:3-5'],
  ['1Ki.11:5', '1Ki.11:6'],
  ['1Ki.11:6-8', '1Ki.11:7-8'],
  // mw-u2w5klk.720: Brenton's 11:23-25 ('So Ader returned to his country ... he reigned in the land of Edom') are the end of Swete's 11:22, and his 11:38-39 are Swete's 11:38; likewise 12:1-2 at 12:1, 12:16-17 at 12:16, 15:5-6 at 15:5 and 22:46-50 at 22:46.
  ['1Ki.11:23-25', '1Ki.11:22'],
  ['1Ki.11:38-39', '1Ki.11:38'],
  ['1Ki.12:1-2', '1Ki.12:1'],
  ['1Ki.12:16-17', '1Ki.12:16'],
  ['1Ki.15:5-6', '1Ki.15:5'],
  ['1Ki.22:46-50', '1Ki.22:46'],
  // mw-u2w5klk.738: Brenton's Tobit 5:8 holds Swete's 5:8 ('Go and wait not') and 5:9 ('So he went in and said to his father', LXX2012_SPLITS), so his 5:9-21 are Swete's 5:10-22 and his 5:22 ('Then she made an end of weeping') Swete's 6:1;
  // his 6:1-9 are Swete's 6:2-10, his 6:10 Swete's 6:11 and the start of 6:12 (LXX2012_SPLITS), his 6:11 the middle of Swete's 6:12 and his 6:12 its end ('And the maid is fair and wise:', LXX2012_SPLITS) and the rest of 6:13; his 6:13-17 are Swete's 6:14-18.
  ['Tob.5:8', 'Tob.5:8-9'],
  ['Tob.5:9-21', 'Tob.5:10-22'],
  ['Tob.5:22', 'Tob.6:1'],
  ['Tob.6:1-9', 'Tob.6:2-10'],
  ['Tob.6:10', 'Tob.6:11-12'],
  ['Tob.6:11', 'Tob.6:12'],
  ['Tob.6:12', 'Tob.6:13'],
  ['Tob.6:13-17', 'Tob.6:14-18'],
  // and his Tobit 7:8 holds Swete's 7:8 and 7:9 (LXX2012_SPLITS), his 7:9-10 are Swete's 7:10, his 7:11-12 Swete's 7:11 and his 7:13-18 (Brenton has 18 verses, Swete 17) Swete's 7:12-17
  ['Tob.7:8', 'Tob.7:8-9'],
  ['Tob.7:9-10', 'Tob.7:10'],
  ['Tob.7:11-12', 'Tob.7:11'],
  ['Tob.7:13-18', 'Tob.7:12-17'],
  // mw-u2w5klk.738: Brenton's 1 Esdras 6:8 and 6:9 are the one sentence of Swete's 6:8 ('... the ancients of the Jews that were of the captivity' and 'Building an house to the Lord, great and new'), so his 6:10-34 are Swete's 6:9-33
  // and his 1 Esdras 1 (58 verses against Swete's 55): 1:5 begins with the end of Swete's 1:4 (LXX2012_SPLITS), 1:10-11 are Swete's 1:10, 1:12 is Swete's 1:11 with the first words of 1:13 (LXX2012_SPLITS), 1:13-16 are Swete's 1:12-15,
  // 1:17-18 are Swete's 1:16, 1:19-50 are Swete's 1:17-48, 1:51-52 are Swete's 1:49 and 1:53-58 are Swete's 1:50-55
  ['1Es.1:10-11', '1Es.1:10'],
  ['1Es.1:12', '1Es.1:11'],
  ['1Es.1:13-16', '1Es.1:12-15'],
  ['1Es.1:17-18', '1Es.1:16'],
  ['1Es.1:19-50', '1Es.1:17-48'],
  ['1Es.1:51-52', '1Es.1:49'],
  ['1Es.1:53-58', '1Es.1:50-55'],
  ['1Es.6:8-9', '1Es.6:8'],
  ['1Es.6:10-34', '1Es.6:9-33'],
  // mw-u2w5klk.349.477: verses the table gives no Greek verse, so their English was dropped. Jeremiah 27:21 (Πικρῶς ἐπίβηθι ἐπ᾽ αὐτὴν) and 34:1 (Οὕτως εἶπεν Κύριος Ποίησον δεσμοὺς)
  ['Jer.27:21', 'Jer.27:21'],
  ['Jer.34:1', 'Jer.34:1'],
  // Brenton's Psalm titles that the table has no Greek verse for: Swete counts each as part of the Psalm's verse 1 (Ἁλληλουιά, Ψαλμὸς τῷ Δαυείδ); his Psalm 115 is the Greek 114 and 115, so its 'Alleluia' is 114:1's
  ['Psa.32:Title', 'Psa.32:1'],
  ['Psa.42:Title', 'Psa.42:1'],
  ['Psa.70:Title', 'Psa.70:1'],
  ['Psa.90:Title', 'Psa.90:1'],
  ['Psa.92:Title', 'Psa.92:1'],
  ['Psa.93:Title', 'Psa.93:1'],
  ['Psa.94:Title', 'Psa.94:1'],
  ['Psa.95:Title', 'Psa.95:1'],
  ['Psa.96:Title', 'Psa.96:1'],
  ['Psa.97:Title', 'Psa.97:1'],
  ['Psa.98:Title', 'Psa.98:1'],
  ['Psa.103:Title', 'Psa.103:1'],
  ['Psa.104:Title', 'Psa.104:1'],
  ['Psa.105:Title', 'Psa.105:1'],
  ['Psa.106:Title', 'Psa.106:1'],
  ['Psa.110:Title', 'Psa.110:1'],
  ['Psa.111:Title', 'Psa.111:1'],
  ['Psa.112:Title', 'Psa.112:1'],
  ['Psa.113:Title', 'Psa.113:1'],
  ['Psa.116:Title', 'Psa.116:1'],
  ['Psa.117:Title', 'Psa.117:1'],
  ['Psa.118:Title', 'Psa.118:1'],
  ['Psa.124:Title', 'Psa.124:1'],
  ['Psa.134:Title', 'Psa.134:1'],
  ['Psa.135:Title', 'Psa.135:1'],
  ['Psa.136:Title', 'Psa.136:1'],
  ['Psa.145:Title', 'Psa.145:1'],
  ['Psa.146:Title', 'Psa.146:1'],
  ['Psa.147:Title', 'Psa.147:1'],
  ['Psa.148:Title', 'Psa.148:1'],
  ['Psa.149:Title', 'Psa.149:1'],
  ['Psa.150:Title', 'Psa.150:1'],
  ['Psa.151:Title', 'Psa.151:1'],
  ['Psa.115:Title', 'Psa.114:1'],
  // 1 Chronicles 1: Brenton's USFM range 1:18-24 ('and Arphaxad, Sala,') is the words of Swete's 1:24 (καὶ Ἀρφαξάδ, Σαλά), whose 1:18-23 have no word
  ['1Ch.1:18-24', '1Ch.1:24'],
  // Brenton's USFM range 1 Samuel 13:1-2 is Swete's 13:2 (Καὶ ἐκλέγεται Σαοὺλ ἑαυτῷ), whose 13:1 has no word
  ['1Sa.13:1-2', '1Sa.13:2'],
  // Brenton's Ezekiel 11:11 ('while I was prophesying, that Phaltias ... died') is Swete's 11:13 (καὶ ἐγένετο ἐν τῷ προφητεύειν με), whose 11:11-12 have no word
  ['Ezk.11:11', 'Ezk.11:13'],
  // Nehemiah 4: Brenton's USFM range 4:5-6 ('and do not cover their iniquity') is Swete's 4:6 (καὶ μὴ καλύψῃς ἐπὶ ἀνομίαν); his 4:4 ends with Swete's 4:5 (LXX2012_SPLITS)
  ['Neh.4:5-6', 'Neh.4:6'],
  // Brenton's book S3Y (the Prayer of Azariah and the Song of the Three) is Swete's Daniel 3:25-90, read verse by verse; the table's own S3Y rows number it one higher (its first verse is Brenton's 3:24, which eBible keeps at the end of 3:23)
  ['S3Y.1:1-27', 'Dan.3:25-51'],
  ['S3Y.1:28-29', 'Dan.3:52'],
  ['S3Y.1:30', 'Dan.3:53'],
  ['S3Y.1:31', 'Dan.3:55'],
  ['S3Y.1:32', 'Dan.3:54'],
  ['S3Y.1:33-34', 'Dan.3:56-57'],
  ['S3Y.1:35', 'Dan.3:59'],
  ['S3Y.1:36', 'Dan.3:58'],
  ['S3Y.1:37-45', 'Dan.3:60-68'],
  ['S3Y.1:46-47', 'Dan.3:71-72'],
  ['S3Y.1:48-49', 'Dan.3:69-70'],
  ['S3Y.1:50-67', 'Dan.3:73-90'],
].map(([lxx2012, greek]) => ({ section: 'LXX2012', type: 'OneToOne', cells: { 'Brenton (LXX2012)': lxx2012, Greek: greek } }));

/**
 * A verse of LXX2012 with some words that render the Greek verse next to the one it stands at (a split verse number a verse map cannot move whole). `usfm` is the verse as `refOf` writes it, and `greek` the Greek verse the
 * words stand at. A `head` is the first words of the verse, which end the Greek verse `greek` before the one the map puts the verse at: they stand at the end of that verse's English, after its own. A `tail` is the last
 * words of the verse, which begin the Greek verse `greek` after the one the map puts the verse at: they stand at the start of that verse's English, before its own. A `mid` is words from the MIDDLE of the verse
 * (the one place they occur in it) that render another Greek verse; `at` says where they stand there: the 'end' of the Greek verse's English when it is before the verse's own, its 'start' when after. A verse may have a head and a tail
 * (or several rows). A Psalm's title is a verse here too, `psa 50:T` (mw-u2w5klk.349.430). englishByGreekVerse throws when the verse does not begin (a head) or end (a tail) with the words, or hold them once (a mid), as the USFM has them.
 * This is the ONE verse-boundary table (mw-u2w5klk.349.208): the aligner (through englishByGreekVerse) and the sidecar check both read it, so a Brenton verse edge that holds the neighbouring Greek verse's English is a row here, not a leftover.
 * mw-u2w5klk.349.157 and .200, read against Swete's verses:
 * - Jonah 2:7: Brenton's 2:6 ends 'my head went down' and his 2:7 begins 'to the clefts of the mountains;', but Swete's 2:6 ends ἔδυ ἡ κεφαλή μου εἰς σχισμὰς ὀρέων, so the words belong at the Greek 2:6.
 * - Hosea 6:3 and 6:10 (the map puts Brenton's 6:3 at the Greek 6:2 and his 6:10 at the Greek 6:9): his 6:3 ends 'and shall know him:', Swete's καὶ γνωσόμεθα, the start of the Greek 6:3; his 6:10 ends 'in the house of Israel.',
 *   Swete's ἐν τῷ οἴκῳ τοῦ Ἰσραήλ, the start of the Greek 6:10.
 */
export type Lxx2012Split = { usfm: string; greek: string } & (
  | { head: string; tail?: undefined; mid?: undefined; at?: undefined }
  | { tail: string; head?: undefined; mid?: undefined; at?: undefined }
  | { mid: string; at: 'end' | 'start'; head?: undefined; tail?: undefined }
);

export const LXX2012_SPLITS: ReadonlyArray<Lxx2012Split> = [
  // Jeremiah 27:20 ends ἐπὶ τῆς γῆς, λέγει Κύριος, which Brenton's 27:21 begins with (mw-u2w5klk.349.477)
  { usfm: 'jer 27:21', head: 'on the land, says the Lord.', greek: 'jer 27:20' },
  { usfm: 'jon 2:7', head: 'to the clefts of the mountains;', greek: 'jon 2:6' },
  { usfm: 'hos 6:3', tail: 'and shall know him:', greek: 'hos 6:3' },
  { usfm: 'hos 6:10', tail: 'in the house of Israel.', greek: 'hos 6:10' },
  // mw-u2w5klk.349.208 (Brenton's verse edge holds the neighbouring Greek verse), each read against Swete's verses:
  // Genesis 47:4 holds, after its own 'we will dwell in the land of Gesem.', the English of the Greek 47:5 up to its last sentence (Κατοικείτωσαν ... ἤκουσεν Φαραὼ βασιλεὺς Αἰγύπτου).
  { usfm: 'gen 47:4', tail: 'And Pharao said to Joseph, Let them dwell in the land of Gesem; and if you know that there are among them able men, make them overseers of my cattle. So Jacob and his sons came into Egypt, to Joseph; and Pharao, king of Egypt, heard of it.', greek: 'gen 47:5' },
  // Exodus 6:17 ends 'And the sons of Caath,' (the Greek 6:18's καὶ υἱοὶ Καάθ), 11:9 begins 'And Moses went forth from Pharao with wrath.' (the end of the Greek 11:8: ἐξῆλθεν δὲ Μωυσῆς ἀπὸ Φαραὼ μετὰ θυμοῦ) and 18:17 ends
  // 'You do not this thing rightly,' (the Greek 18:18's Οὐκ ὀρθῶς σὺ ποιεῖς τὸ ῥῆμα τοῦτο).
  { usfm: 'exo 6:17', tail: 'And the sons of Caath,', greek: 'exo 6:18' },
  { usfm: 'exo 11:9', head: 'And Moses went forth from Pharao with wrath.', greek: 'exo 11:8' },
  { usfm: 'exo 18:17', tail: 'You do not this thing rightly,', greek: 'exo 18:18' },
  // Joshua 6:14 begins with the end of the Greek 6:13 (καὶ ὁ λοιπὸς ὄχλος ἅπας περιεκύκλωσε τὴν πόλιν ἐγγύθεν), 7:2 ends with the start of the Greek 7:3 (καὶ ἀνέβησαν οἱ ἄνδρες καὶ κατεσκέψαντο τὴν Γαί), 8:19 begins
  // with the end of the Greek 8:18 (καὶ ἐξέτεινεν Ἰησοῦς τὴν χεῖρα αὐτοῦ, τὸν γαῖσον, ἐπὶ τὴν πόλιν) and 13:8 begins with the end of the Greek 13:7 (ἀπὸ τοῦ Ἰορδάνου ἕως τῆς θαλάσσης ... ἡ θάλασσα ἡ μεγάλη ὁριεῖ).
  { usfm: 'jos 6:14', head: 'And all the rest of the multitude compassed the city six times from within a short distance,', greek: 'jos 6:13' },
  { usfm: 'jos 7:2', tail: 'and the men went up and spied Gai.', greek: 'jos 7:3' },
  { usfm: 'jos 8:19', head: 'And Joshua stretched out his hand and his spear toward the city,', greek: 'jos 8:18' },
  { usfm: 'jos 13:8', head: 'From Jordan to the great sea westward you shall give it them: the great sea shall be the boundary.', greek: 'jos 13:7' },
  // Psalm 16:3 ends 'I am purposed that my mouth shall not speak amiss.' (the Greek 16:4's ὅπως ἂν μὴ λαλήσῃ τὸ στόμα μου), 16:8 holds 'from those that resist your right hand:' (the end of the Greek 16:7, ἐκ τῶν ἀνθεστηκότων
  // τῇ δεξιᾷ σου), 33:16 ends 'The righteous cried, and the Lord listened to them,' (the Greek 33:18's ἐκέκραξαν οἱ δίκαιοι ... εἰσήκουσεν αὐτῶν) and 33:19 holds 'Lord' (the Greek 33:21's first word, Κύριος).
  { usfm: 'psa 16:3', tail: 'I am purposed that my mouth shall not speak amiss.', greek: 'psa 16:4' },
  { usfm: 'psa 16:8', mid: 'from those that resist your right hand:', at: 'end', greek: 'psa 16:7' },
  { usfm: 'psa 33:16', tail: 'The righteous cried, and the Lord listened to them,', greek: 'psa 33:18' },
  { usfm: 'psa 33:19', mid: 'Lord', at: 'start', greek: 'psa 33:21' },
  // Isaiah 3:9 begins 'Therefore now their glory has been brought low,' (the end of the Greek 3:8: διότι νῦν ἐταπεινώθη ἡ δόξα αὐτῶν) and 3:10 begins 'Woe to their soul, for they have devised an evil counsel against themselves,' (the end of the
  // Greek 3:9: οὐαὶ τῇ ψυχῇ αὐτῶν ... καθ᾽ ἑαυτῶν); 3:17 ends 'in that day;' (the start of the Greek 3:18); Brenton's 3:21 is the Greek 3:21 to 3:23, and 'and the ear-rings,' ends the Greek 3:20 (καὶ τὰ ἐνώτια).
  { usfm: 'isa 3:9', head: 'Therefore now their glory has been brought low,', greek: 'isa 3:8' },
  { usfm: 'isa 3:10', head: 'Woe to their soul, for they have devised an evil counsel against themselves,', greek: 'isa 3:9' },
  { usfm: 'isa 3:17', tail: 'in that day;', greek: 'isa 3:18' },
  { usfm: 'isa 3:21', head: 'and the ear-rings,', greek: 'isa 3:20' },
  { usfm: 'isa 3:21', mid: 'and the shawls to be worn in the house, and the Spartan transparent dresses,', at: 'start', greek: 'isa 3:22' },
  { usfm: 'isa 3:21', tail: 'and those made of fine linen, and the purple ones, and the scarlet ones, and the fine linen, interwoven with gold and purple, and the light coverings for couches.', greek: 'isa 3:23' },
  // Isaiah 6:8 ends 'And he said, Go, and say to this people,' (the start of the Greek 6:9), 13:21 ends with the English of the Greek 13:22's start (satyrs, hedgehogs), and 18:3 begins 'Now' and holds 'the rivers of the land',
  // which end the Greek 18:2 (νῦν οἱ ποταμοὶ τῆς γῆς).
  { usfm: 'isa 6:8', tail: 'And he said, Go, and say to this people,', greek: 'isa 6:9' },
  { usfm: 'isa 13:21', tail: 'and satyrs shall dwell there; and hedgehogs shall make their nests in their houses. It will come soon, and will not wait.', greek: 'isa 13:22' },
  { usfm: 'isa 18:3', head: 'Now', greek: 'isa 18:2' },
  { usfm: 'isa 18:3', mid: 'the rivers of the land', at: 'end', greek: 'isa 18:2' },
  // Judges 2:13 begins 'And they provoked the Lord,' (the end of the Greek 2:12, καὶ παρώργισαν τὸν κύριον) and 2:16 ends 'and yet they listened not to the judges,' (the start of the Greek 2:17, καὶ γε τῶν κριτῶν οὐχ ὑπήκουσαν);
  // Obadiah 1:3 holds the Greek 1:2 and 1:3 (his verse map gives it the first), and its last sentence, 'The pride of your heart ...', is the Greek 1:3.
  { usfm: 'jdg 2:13', head: 'And they provoked the Lord,', greek: 'jdg 2:12' },
  { usfm: 'jdg 2:16', tail: 'and yet they listened not to the judges,', greek: 'jdg 2:17' },
  { usfm: 'oba 1:3', tail: 'The pride of your heart has elated you, dwelling as you do in the holes of the rocks, as one that exalts his habitation, saying in his heart, Who will bring me down to the ground?', greek: 'oba 1:3' },
  // mw-u2w5klk.349.209 (Genesis, each read against Swete's verses): 13:11 ends 'And Abram lived in the land of Chanaan.' (the Greek 13:12's Ἀβρὰμ δὲ κατῴκησεν ἐν γῇ Χανάαν); 22:15 holds the Greek 22:15 and 22:16 (LXX2012_ROWS), and from
  // 'saying, I have sworn by myself' it is the Greek 22:16 (λέγων Κατ᾽ ἐμαυτοῦ ὤμοσα); 23:5 ends 'Not so, Sir,' (the Greek 23:6's Μή, κύριε); 24:18 ends 'till he ceased drinking.' (the Greek 24:19's ἕως ἐπαύσατο πίνων) and 24:27 begins
  // 'and said,' (the end of the Greek 24:26, καὶ εἶπεν); 25:20 begins 'Abraam begot Isaac.' (the end of the Greek 25:19, Ἀβραὰμ ἐγέννησεν τὸν Ἰσαάκ); 27:44 ends 'until your brother's anger' (the Greek 27:45's ἕως τοῦ ἀποστρέψαι τὸν θυμὸν ...);
  // 30:9 ends 'and he went in to her.' (the Greek 30:10's εἰσῆλθεν δὲ πρὸς αὐτὴν Ἰακώβ); 31:53 ends 'and Jacob swore by the Fear of his father Isaac.' (the Greek 31:54's καὶ ὤμοσεν Ἰακὼβ κατὰ τοῦ φόβου τοῦ πατρὸς αὐτοῦ Ἰσαάκ);
  // 44:5 begins 'Why have you stolen my silver cup?' (the end of the Greek 44:4, ἵνα τί ἐκλέψατέ μου τὸ κόνδυ τὸ ἀργυροῦν); 46:13 begins 'And the sons of Phares were Esron, and Jemuel.' (the end of the Greek 46:12) and 49:2 begins
  // 'Assemble yourselves, that I may tell you ... in the last days.' (the end of the Greek 49:1, Συνάχθητε ... ἐπ᾽ ἐσχάτων τῶν ἡμέρων). Genesis 31:50's 'God is witness between me and you.' and all of 31:51 have no Greek in Swete: not edges.
  // mw-u2w5klk.349.248: Genesis 8:3 ends 'and the ark rested in the seventh month, on the twenty-seventh day of the month, on the mountains of Ararat.' (Swete's 8:4, καὶ ἐκάθισεν ἡ κιβωτὸς ἐν τῷ μηνὶ τῷ ἑβδόμῳ ... ἐπὶ τὰ ὄρη τὰ Ἀραράτ), and his 8:4 is the Greek 8:5's first clause (LXX2012_ROWS)
  { usfm: 'gen 8:3', tail: 'and the ark rested in the seventh month, on the twenty-seventh day of the month, on the mountains of Ararat.', greek: 'gen 8:4' },
  // mw-u2w5klk.349.253 (Jeremiah, read against Swete's verses): 4:1 ends 'and swear,' (the Greek 4:2's καὶ ὀμόσῃ) and 4:19 ends 'and of distress: it calls on destruction;' (the Greek 4:20's καὶ ταλαιπωρίαν συντριμμὸν ἐπικαλεῖται); 5:17 begins
  // 'and they shall devour your harvest,' (the end of the Greek 5:16, καὶ κατέδονται τὸν θερισμὸν ὑμῶν) and 6:8 holds 'with pain and the scourge,' (the end of the Greek 6:7, πόνῳ καὶ μάστιγι).
  { usfm: 'jer 4:1', tail: 'and swear,', greek: 'jer 4:2' },
  { usfm: 'jer 4:19', tail: 'and of distress: it calls on destruction;', greek: 'jer 4:20' },
  { usfm: 'jer 5:17', head: 'and they shall devour your harvest,', greek: 'jer 5:16' },
  { usfm: 'jer 6:8', mid: 'with pain and the scourge,', at: 'end', greek: 'jer 6:7' },
  { usfm: 'gen 13:11', tail: 'And Abram lived in the land of Chanaan.', greek: 'gen 13:12' },
  { usfm: 'gen 22:15', tail: 'saying, I have sworn by myself, says the Lord, because you have done this thing, and on my account have not spared your beloved son,', greek: 'gen 22:16' },
  { usfm: 'gen 23:5', tail: 'Not so, Sir,', greek: 'gen 23:6' },
  { usfm: 'gen 24:18', tail: 'till he ceased drinking.', greek: 'gen 24:19' },
  { usfm: 'gen 24:27', head: 'and said,', greek: 'gen 24:26' },
  { usfm: 'gen 25:20', head: 'Abraam begot Isaac.', greek: 'gen 25:19' },
  { usfm: 'gen 27:44', tail: "until your brother's anger", greek: 'gen 27:45' },
  { usfm: 'gen 30:9', tail: 'and he went in to her.', greek: 'gen 30:10' },
  { usfm: 'gen 31:53', tail: 'and Jacob swore by the Fear of his father Isaac.', greek: 'gen 31:54' },
  // mw-u2w5klk.349.217: Genesis 37:32 holds the Greek 37:32 and 37:33 (LXX2012_ROWS), and from 'And he recognized it' it is the Greek 37:33 (καὶ ἐπέγνω αὐτὸ καὶ εἶπεν Χιτὼν τοῦ υἱοῦ μού ἐστιν ...).
  { usfm: 'gen 37:32', tail: "And he recognized it, and said, It is my son's coat, an evil wild beast has devoured him; a wild beast has carried off Joseph.", greek: 'gen 37:33' },
  { usfm: 'gen 44:5', head: 'Why have you⌃ stolen my silver cup?', greek: 'gen 44:4' },
  { usfm: 'gen 46:13', head: 'And the sons of Phares were Esron, and Jemuel.', greek: 'gen 46:12' },
  { usfm: 'gen 49:2', head: 'Assemble yourselves, that I may tell you what shall happen to you in the last days.', greek: 'gen 49:1' },
  // mw-u2w5klk.852 (the verse edges of Hosea 6, Job 3 and 11 and Micah 2 and 7, each read against Swete's verses):
  // Hosea 6:9 (the Greek 6:8) opens 'there the city Galaad despised me,' but Swete's 6:7 ends ἐκεῖ κατεφρόνησέν μου, so 'there' and 'despised me,' stand at the Greek 6:7, 'the city Galaad working vanity' at its own 6:8.
  { usfm: 'hos 6:9', head: 'there', greek: 'hos 6:7' },
  { usfm: 'hos 6:9', mid: 'despised me,', at: 'end', greek: 'hos 6:7' },
  // Job 3:6 opens 'let that day and night be cursed,' but Swete's 3:5 ends καταραθείη ἡ ἡμέρα, so 'let that day' and 'be cursed,' stand at the Greek 3:5 and 'and night' (καὶ ἡ νὺξ ἐκείνη) stays at 3:6.
  // Job 11:2 ends 'blessed is the short lived offspring of woman.' which is the start of Swete's 11:3 (εὐλογημένος γεννητὸς γυναικὸς ὀλιγόβιος).
  { usfm: 'job 3:6', head: 'let that day', greek: 'job 3:5' },
  { usfm: 'job 3:6', mid: 'be cursed,', at: 'end', greek: 'job 3:5' },
  { usfm: 'job 11:2', tail: 'blessed is the short lived offspring of woman.', greek: 'job 11:3' },
  // Micah 2:6 holds in its middle 'in the assembly of the Lord,' (Swete's 2:5 ends ἐν ἐκκλησίᾳ Κυρίου), 2:12 ends 'through the breach made before them:' (the start of Swete's 2:13, διὰ τῆς διακοπῆς πρὸ προσώπου αὐτῶν) and
  // 7:4 begins 'therefore I will take away their goods' (the end of Swete's 7:3, καὶ ἐξελοῦμαι τὰ ἀγαθὰ αὐτῶν).
  { usfm: 'mic 2:6', mid: 'in the assembly of the Lord,', at: 'end', greek: 'mic 2:5' },
  { usfm: 'mic 2:12', tail: 'through the breach made before them:', greek: 'mic 2:13' },
  { usfm: 'mic 7:4', head: 'therefore I will take away their goods', greek: 'mic 7:3' },
  // mw-u2w5klk.349.244 (Proverbs 1 to 8, each read against Swete's verses): Brenton's 1:22 ends 'and are become subject to reproofs.' (Swete's 1:23 καὶ ὑπεύθυνοι ἐγένοντο ἐλέγχοις); his 3:4 begins 'so shall you find favor:' (the end of Swete's 3:3, καὶ εὑρήσεις χάριν);
  // 4:4 ends 'forget them not:' (Swete's 4:5 μὴ ἐπιλάθῃ); 5:2 ends 'Give no heed to a worthless woman;' (Swete's 5:3 μὴ πρόσεχε φαύλῃ γυναικί); 7:6 ends 'at one whom she may see ... void of understanding,' (Swete's 7:7); 7:8 ends 'in the dark of the evening,' (Swete's 7:9 ἐν σκότει ἑσπερινῷ,
  // 7:7 is Swete's 7:8: LXX2012_ROWS); 7:22 ends 'or as a hart shot in the liver with an arrow:' (Swete's 7:23) and 8:32 ends 'blessed is the man who shall listen to me, and the mortal who shall keep my ways;' (Swete's 8:34, the verse after the 8:33 Swete does not have).
  { usfm: 'pro 1:22', tail: 'and are become subject to reproofs.', greek: 'pro 1:23' },
  { usfm: 'pro 3:4', head: 'so shall you find favor:', greek: 'pro 3:3' },
  { usfm: 'pro 4:4', tail: 'forget them not:', greek: 'pro 4:5' },
  { usfm: 'pro 5:2', tail: 'Give no heed to a worthless woman;', greek: 'pro 5:3' },
  { usfm: 'pro 7:6', tail: 'at one whom she may see of the senseless ones, a young man void of understanding,', greek: 'pro 7:7' },
  { usfm: 'pro 7:8', tail: 'in the dark of the evening,', greek: 'pro 7:9' },
  { usfm: 'pro 7:22', tail: 'or as a hart shot in the liver with an arrow:', greek: 'pro 7:23' },
  { usfm: 'pro 8:32', tail: 'blessed is the man who shall listen to me, and the mortal who shall keep my ways;', greek: 'pro 8:34' },
  // mw-u2w5klk.663 (1 Kings, each read against Swete's verses; each row cuts the end of the verse, so they run from the last sentence back):
  // Brenton's 3:1 holds, after its own first sentences (Swete's 2:35), the Greek's 2:35a-46 as unnumbered paragraphs: its \vp 36) to 45) are Swete's 2:36-45, 46) and the paragraphs after it ('And king Solomon was very prudent', 'And these were the princes',
  // 'And Solomon had forty thousand brood mares') Swete's 2:46.
  { usfm: '1ki 3:1', tail: 'And Solomon had forty thousand brood mares for his chariots, and twelve thousand horses. And he reigned over all the kings from the river and to the land of the Philistines, and to the borders of Egypt: so Solomon the son of David reigned over Israel and Juda in Jerusalem.', greek: '1ki 2:46' },
  { usfm: '1ki 3:1', tail: 'And these were the princes of Solomon; Azariu son of Sadoc the priest, and Orniu son of Nathan chief of the officers, and he went to his house; and Suba the scribe, and Basa son of Achithalam recorder, and Abi son of Joab commander-in-chief, and Achire son of Edrai was over the levies, and Banaeas son of Jodae over the household and over the brick work, and Cachur the son of Nathan was counsellor.', greek: '1ki 2:46' },
  { usfm: '1ki 3:1', tail: 'And king Solomon was very prudent and wise: and Juda and Israel were very many, as the sand which is by the sea for multitude, eating, and drinking, and rejoicing: and Solomon was chief in all the kingdoms, and they brought gifts, and served Solomon all the days of his life. And Solomon began to open the domains of Libanus, and he built Thermae in the wilderness. And this was the daily provision of Solomon, thirty measures of fine flour, and sixty measures of ground meal, ten choice calves, and twenty oxen from the pastures, and one hundred sheep, besides stags, and does, and choice fed birds. For he ruled in all the country on this side the river, from Raphi to Gaza, over all the kings on this side the river: and he was at peace on all sides round about; and Juda and Israel lived safely, every one under his vine and under his fig tree, eating and drinand feasting, from Dan even to Bersabee, all the days of Solomon.', greek: '1ki 2:46' },
  { usfm: '1ki 3:1', tail: 'And Solomon commanded Banaeas the son of Jodae, and he went forth and killed him.', greek: '1ki 2:46' },
  { usfm: '1ki 3:1', tail: 'And king Solomon is blessed, and the throne of David shall be established before the Lord for ever.', greek: '1ki 2:45' },
  { usfm: '1ki 3:1', tail: 'And the king said to Semei, You know all your mischief which your heart knows, which you did to David my father: and the Lord has recompensed your mischief on your own head.', greek: '1ki 2:44' },
  { usfm: '1ki 3:1', tail: 'And why have you not kept the oath of the Lord, and the commandment which I commanded you?', greek: '1ki 2:43' },
  { usfm: '1ki 3:1', tail: 'And the king sent and called Semei, and said to him, Did I not adjure you by the Lord, and testify to you, saying, In whatever day you shall go out of Jerusalem, and go to the right or left, know certainly that you shall assuredly die?', greek: '1ki 2:42' },
  { usfm: '1ki 3:1', tail: 'And it was told Solomon, saying, Semei is gone out of Jerusalem to Geth, and has brought back his servants.', greek: '1ki 2:41' },
  { usfm: '1ki 3:1', tail: 'And Semei rose up, and saddled his ass, and went to Geth to Anchus to seek out his servants: and Semei went, and brought his servants out of Geth.', greek: '1ki 2:40' },
  { usfm: '1ki 3:1', tail: 'And it came to pass after the three years, that two servants of Semei ran away to Anchus son of Maacha king of Geth: and it was told Semei, saying, Behold, your servants are in Geth.', greek: '1ki 2:39' },
  { usfm: '1ki 3:1', tail: 'And Semei said to the king, Good is the word that you have spoken, my lord O king: thus will your servant do. And Semei lived in Jerusalem three years.', greek: '1ki 2:38' },
  { usfm: '1ki 3:1', tail: 'And it shall come to pass in the day that you shall go forth and cross over the brook Kedron, know assuredly that you shall certainly die: your blood shall be upon your head. And the king caused him to swear in that day.', greek: '1ki 2:37' },
  { usfm: '1ki 3:1', tail: 'And the king called Semei, and said to him, Build you a house in Jerusalem, and dwell there, and you shall not go out thence any whither.', greek: '1ki 2:36' },
  // 4:34 ends with three sentences that are Swete's 4:31 (Pharao's daughter), 4:32 (Pharao took Gazer) and 4:33 (Solomon rebuilt Gazer).
  { usfm: '1ki 4:34', tail: 'and Solomon rebuilt Gazer.', greek: '1ki 4:33' },
  { usfm: '1ki 4:34', tail: 'Then went up Pharao the king of Egypt, and took Gazer, and burnt it and the Chananite dwelling in Mergab; and Pharao gave them as a dowry to his daughter the wife of Solomon:', greek: '1ki 4:32' },
  { usfm: '1ki 4:34', tail: 'And Solomon took to himself the daughter of Pharao to wife, and brought her into the city of David until he had finished the house of the Lord, and his own house, and the wall of Jerusalem.', greek: '1ki 4:31' },
  // 7:18 ends with the setting up of the two pillars (Swete's 7:7); 7:47 ends with 'In the country round about Jordan' (his 7:33); 7:51 holds Swete's 7:37 and, as its unnumbered paragraphs \vp 1) to 12), his 7:38-50.
  { usfm: '1ki 7:18', tail: 'And he set up the pillars of the porch of the temple: and he set up the one pillar, and called its name Jachum: and he set up the second pillar, and called its name Boloz.', greek: '1ki 7:7' },
  { usfm: '1ki 7:47', tail: 'In the country round about Jordan did he cast them, in the clay land between Socchoth and Sira.', greek: '1ki 7:33' },
  { usfm: '1ki 7:51', tail: 'and Solomon finished all his house.', greek: '1ki 7:50' },
  { usfm: '1ki 7:51', tail: 'There were three rows of hewn stones round about the great hall, and a row of sculptured cedar:', greek: '1ki 7:49' },
  { usfm: '1ki 7:51', tail: 'And above with costly stones, according to the measure of hewn stones, and with cedars.', greek: '1ki 7:48' },
  { usfm: '1ki 7:51', tail: 'founded with large costly stones, stones of ten cubits and eight cubits long.', greek: '1ki 7:47' },
  { usfm: '1ki 7:51', tail: 'All these were of costly stones, sculptured at intervals within even from the foundation even to the top, and outward to the great court,', greek: '1ki 7:46' },
  { usfm: '1ki 7:51', tail: 'And their house where he would dwell, had one court communicating with these according to this work; and he built the house for the daughter of Pharao whom Solomon had taken, according to this porch.', greek: '1ki 7:45' },
  { usfm: '1ki 7:51', tail: 'And there was the Porch of seats where he would judge, the porch of judgment.', greek: '1ki 7:44' },
  { usfm: '1ki 7:51', tail: 'And he made the porch of the pillars, they were fifty cubits long and fifty broad, the porch joining them in front; and the other pillars and the thick beam were in front of the house by the porches.', greek: '1ki 7:43' },
  { usfm: '1ki 7:51', tail: 'And all the doors and spaces formed like chambers were square, and from door to door was a correspondence in three rows.', greek: '1ki 7:42' },
  { usfm: '1ki 7:51', tail: 'and there were three chambers, and space against space in three rows.', greek: '1ki 7:41' },
  { usfm: '1ki 7:51', tail: 'And he formed the house with chambers above on the sides of the pillars, and the number of the pillars was each row forty and five,', greek: '1ki 7:40' },
  { usfm: '1ki 7:51', tail: 'And he built the house with the wood of Libanus; its length was one hundred cubits, and its breadth was fifty cubits, and its height was of thirty cubits, and it was made with three rows of cedar pillars, and the pillars had side-pieces of cedar.', greek: '1ki 7:39' },
  { usfm: '1ki 7:51', tail: 'And Solomon built a house for himself in thirteen years.', greek: '1ki 7:38' },
  // 1 Kings 11:4 holds Swete's 11:3 (old age), then, as unnumbered paragraphs, his 11:4 (the strange women turned away his heart) and 11:5 (the high place for Chamos); 11:6-8 holds his 11:7 and, as an unnumbered paragraph, his 11:8 (Solomon did evil).
  { usfm: '1ki 11:4', tail: 'Then Solomon built a high place to Chamos the idol of Moab, and to their king the idol of the children of Ammon,', greek: '1ki 11:5' },
  { usfm: '1ki 11:4', tail: 'And the strange women turned away his heart after their gods.', greek: '1ki 11:4' },
  { usfm: '1ki 11:6', tail: 'And Solomon did that which was evil in the sight of the Lord: he went not after the Lord, as David his father.', greek: '1ki 11:8' },
  // mw-u2w5klk.719: 1 Kings 22:5 begins with Josaphat's answer to the king's question of 22:4 (Swete's 22:4 ends 'Καθὼς ἐγώ, καὶ σὺ οὕτως, ... οἱ ἵπποι σου'); only 'Enquire, I pray you, of the Lord today' is Swete's 22:5.
  { usfm: '1ki 22:5', head: 'And Josaphat said, As I am, so are you also; as my people, so is your people; as my horses, so are your horses.', greek: '1ki 22:4' },
  // 10:22 holds Swete's 10:22 and, from 'This was the arrangement of the provision', his 10:23-25; 10:26 ends with 'and he ruled over all the kings from the river' (his 10:30).
  { usfm: '1ki 10:22', tail: 'But of the children of Israel Solomon made nothing; for they were the warriors, and his servants and rulers, and captains of the third order, and the captains of his chariots, and his horsemen.', greek: '1ki 10:25' },
  { usfm: '1ki 10:22', tail: 'and the fortification of Solomon which he purposed to build in Jerusalem and in all the land, so that none of the people should rule over him that was left of the Chettite and the Amorite, and the Pherezite, and the Chananite, and the Evite, and the Jebusite, and the Gergesite, who were not of the children of Israel, their descendants who had been left with him in the land, whom the children of Israel could not utterly destroy; and Solomon made them tributaries until this day.', greek: '1ki 10:24' },
  { usfm: '1ki 10:22', tail: 'This was the arrangement of the provision which king Solomon fetched to build the house of the Lord, and the house of the king, and the wall of Jerusalem, and the citadel; to fortify the city of David, and Assur, and Magdal, and Gazer, and Baethoron the upper, and Jethermath, and all the cities of the chariots, and all the cities of the horsemen,', greek: '1ki 10:23' },
  { usfm: '1ki 10:26', tail: 'and he ruled over all the kings from the river to the land of the Philistines, and to the borders of Egypt.', greek: '1ki 10:30' },
  // mw-u2w5klk.704, Proverbs (each read against Swete's verses, written from the last sentence back): Brenton's 15:29 holds, after its own two sentences (Swete's 15:29), the Greek 16:1 (καρδία δὲ ἀνδρὸς λογιζέσθω δίκαια) and 16:2 (θεωρῶν ὀφθαλμὸς καλὰ εὐφραίνει καρδίαν);
  // his 16:5 holds the Greek 16:6 (ἀκάθαρτος παρὰ θεῷ πᾶς ὑψηλοκάρδιος), 16:7 (ἀρχὴ ὁδοῦ ἀγαθῆς), 16:8 (ὁ ζητῶν τὸν κύριον) and 16:9 (πάντα τὰ ἔργα τοῦ κυρίου), one sentence each; his 20:10 ends with 'and so is he that makes them.', Swete's 20:14 (καὶ ὁ ποιῶν αὐτά).
  { usfm: 'pro 15:29', tail: 'The eye that sees rightly rejoices the heart; and a good report fattens the bones.', greek: 'pro 16:2' },
  { usfm: 'pro 15:29', tail: 'Let the heart of a man think justly, that his steps may be rightly ordered of God.', greek: 'pro 16:1' },
  { usfm: 'pro 16:5', tail: 'All of the works of the Lord are done with righteousness; and the ungodly man is kept for the evil day.', greek: 'pro 16:9' },
  { usfm: 'pro 16:5', tail: 'He that seeks the Lord shall find knowledge with righteousness: and they that rightly seek him shall find peace.', greek: 'pro 16:8' },
  { usfm: 'pro 16:5', tail: 'The beginning of a good way is to do justly; and it is more acceptable with God than to offer sacrifices.', greek: 'pro 16:7' },
  { usfm: 'pro 20:10', tail: 'and so is he that makes them.', greek: 'pro 20:14' },
  // mw-u2w5klk.738, Tobit (each read against Swete's verses): 5:8 ends with Swete's 5:9 (Καὶ εἰσελθὼν εἶπεν τῷ πατρί Ἰδοὺ ... πορευθῆναι μετὰ σοῦ); 6:10 ends with 'I will speak for her ...' (Swete's 6:12 λαλήσω περὶ αὐτῆς τοῦ δοθῆναί σοι αὐτὴν εἰς γυναῖκα);
  // 6:12 begins 'And the maid is fair and wise:' (the end of Swete's 6:12, καὶ τὸ κοράσιον καλὸν καὶ φρόνιμόν ἐστιν) and goes on with the Greek 6:13.
  { usfm: 'tob 5:8', tail: 'So he went in and said to his father, Behold, I have found one which will go with me. Then he said, Call him to me, that I may know of what tribe he is, and whether he be a trusty man to go with you.', greek: 'tob 5:9' },
  { usfm: 'tob 6:10', tail: 'I will speak for her, that she may be given you for a wife.', greek: 'tob 6:12' },
  { usfm: 'tob 6:12', head: 'And the maid is fair and wise:', greek: 'tob 6:12' },
  // 7:8 ends, after 'Moreover they entertained them cheerfully;' (Swete's 7:8), with his 7:9 (καὶ ἔθυσαν κριὸν προβάτων ... καὶ τελεσθήτω τὸ πρᾶγμα)
  { usfm: 'tob 7:8', tail: 'and after that they had killed a ram of the flock, they set store of meat on the table. Then said Tobias to Raphael, Brother Azarias, speak of those things of which you did talk in the way, and let this business be dispatched.', greek: 'tob 7:9' },
  // 1 Esdras 1:5 begins with the end of Swete's 1:4 (καὶ κατὰ τὴν γραφὴν Δαυεὶδ βασιλέως Ἰσραὴλ καὶ κατὰ τὴν μεγαλειότητα Σαλωμὼν τοῦ υἱοῦ αὐτοῦ), 1:13 with the end of his 1:11 (καὶ ἀπήνεγκαν πᾶσι τοῖς ἐκ τοῦ λαοῦ; the map puts 1:13 at his 1:12)
  { usfm: '1es 1:5', head: 'According as David the king of Israel prescribed, and according to the magnificence of Solomon his son:', greek: '1es 1:4' },
  { usfm: '1es 1:13', head: 'And set them before all the people:', greek: '1es 1:11' },
  // mw-u2w5klk.737, Esther 8 (read against Swete's verses): Brenton's 8:13 holds, after the Hebrew's 'And let the copies be posted ...' sentence, the Greek's Addition E (the letter, which Swete has in his 8:12 after the Hebrew's 12), and ends with that sentence again, which is
  // Swete's 8:13 (τὰ δὲ ἀντίγραφα ἐκτιθέσθωσαν ...). The first copy of the sentence (the head) stands, in Brenton's own order, before the letter at 8:12 and the letter (the mid) after it; the second stays at 8:13, 27 words against Swete's 23 (both copies there would be 54, over twice his Greek). The head is taken first, so it is written first.
  { usfm: 'est 8:13', head: 'And let the copies be posted in conspicuous places throughout the kingdom, and let all the Jews be ready against this day, to fight against their enemies.', greek: 'est 8:12' },
  { usfm: 'est 8:13', mid: 'And the following is the copy of the letter of the orders. [The great king Artaxerxes sends greetings to the rulers of provinces in one hundred and twenty-seven satrapies, from India to Ethiopia, even to those who are faithful to our interests. Many who have been frequently honored by the most abundant kindness of their benefactors have conceived ambitious designs, and not only endeavor to hurt our subjects, but moreover, not being able to bear prosperity, they also endeavor to plot against their own benefactors. And they not only would utterly abolish gratitude from among men, but also, elated by the boastings of men who are strangers to all that is good, they supposed that they shall escape the sin-hating vengeance of the ever-seeing God. And oftentimes evil exhortation has made partakers of the guilt of shedding innocent blood, and has involved in irremediable calamities, many of those who had been appointed to offices of authority, who had been entrusted with the management of their friends\' affairs; while men, by the false sophistry of an evil disposition, have deceived the simple candour of the ruling powers. And it is possible to see this, not so much from more ancient traditionary accounts, as it is immediately in your power to see it by examining what things have been wickedly perpetrated by the baseness of men unworthily holding power. And it is right to take heed with regard to the future, that we may maintain the government in undisturbed peace for all men, adopting needful changes, and ever judging those cases which come under our notice, with truly equitable decision. For whereas Aman, a Macedonian, the son of Amadathes, in reality an alien from the blood of the Persians, and differing widely from our mild course of government, having been hospitable entertained by us, obtained so large a share of our universal kindness, as to be called our father, and to continue the person next to the royal throne, reverenced of all; he however, overcome by the pride of his station, endeavored to deprive us of our dominion, and our life: having by various and subtle artifices demanded for destruction both Mardochaeus our deliverer and perpetual benefactor, and Esther the blameless consort of our kingdom, with their whole nation. For by these methods he thought, having surprised us in a defenceless state, to transfer the dominion of the Persians to the Macedonians. But we find that the Jews, who have been consigned to destruction by the most abominable of men, are not malefactors, but living according to the justest laws, and being the sons of the living God, the most high and mighty, who maintains the kingdom. to us as well as to our forefathers, in the most excellent order. You⌃ will therefore do well in refusing to obey the letter sent by Aman the son of Amadathes, because he that has done these things, has been hanged with his whole family at the gates of Susa, Almighty God having swiftly returned to him a worthy recompence, We enjoin you then, having openly published a copy of this letter in every place, to give the Jews permission to use their own lawful customs, and to strengthen them, that on the thirteenth of the twelfth month Adar, on the self-same day, they may defend themselves against those who attack them in a time of affliction. For in the place of the destruction of the chosen race, Almighty God has granted them this time of gladness. Do you⌃ therefore also, among your notable feasts, keep a distinct day with all festivity, that both now and hereafter it may be a day of deliverance to us and who are well disposed toward the Persians, but to those that plotted against us a memorial of destruction. And every city and province collectively, which shall not do accordingly, shall be consumed with vengeance by spear and fire: it shall be made not only inaccessible to men, but most hateful to wild beasts and birds for ever.]', at: 'end', greek: 'est 8:12' },
  // mw-u2w5klk.853 (Amos, each read against Swete's verses): Brenton's 3:13 'Hear, O you priests,' has 'priests' of the end of Swete's 3:12 (Δαμασκῷ ἱερεῖς); 5:1 ends 'is fallen; it shall no more rise.' (the start of the Greek 5:2, ἔπεσεν, οὐκέτι μὴ προσθήσει τοῦ ἀναστῆναι);
  // 6:2 begins 'O house of Israel,' (the end of the Greek 6:1, οἶκος τοῦ Ἰσραήλ); his 6:10 begins 'But a remnant shall be left behind,' (the end of the Greek 6:9, καὶ ὑπολειφθήσονται οἱ κατάλοιποι); 7:5 ends 'Repent, O Lord, for this.' (the start of the Greek 7:6, μετανόησον, Κύριε, ἐπὶ τούτῳ);
  // 7:17 ends 'Thus has the Lord God showed me.' (the start of the Greek 8:1, Οὕτως ἔδειξέν μοι κύριος Κύριος) and his 8:2 begins 'And he said, What see you, Amos? And I said, A fowler's basket.' (the end of the Greek 8:1; the Greek 8:2 begins καὶ εἶπεν Κύριος πρὸς μέ).
  { usfm: 'amo 3:13', mid: 'priests,', at: 'end', greek: 'amo 3:12' },
  { usfm: 'amo 5:1', tail: 'is fallen; it shall no more rise.', greek: 'amo 5:2' },
  { usfm: 'amo 6:2', head: 'O house of Israel,', greek: 'amo 6:1' },
  { usfm: 'amo 6:10', head: 'But a remnant shall be left behind,', greek: 'amo 6:9' },
  { usfm: 'amo 7:5', tail: 'Repent, O Lord, for this.', greek: 'amo 7:6' },
  { usfm: 'amo 7:17', tail: 'Thus has the Lord God showed me.', greek: 'amo 8:1' },
  { usfm: 'amo 8:2', head: "And he said, What see you, Amos? And I said, A fowler's basket.", greek: 'amo 8:1' },
  // Psalm 30:17 (the USFM's 30:16, a verse after the title) begins 'and from them that persecute me.' (Swete's 30:16 ends καὶ ἐκ τῶν καταδιωκόντων με).
  { usfm: 'psa 30:16', head: 'and from them that persecute me.', greek: 'psa 30:16' },
  // mw-u2w5klk.876 (Leviticus, each edge read against Swete's verses): 1:1 ends 'Speak to the children of Israel, and you shall say to them,' (Swete's 1:2, Λάλησον τοῖς υἱοῖς Ἰσραὴλ καὶ ἐρεῖς πρὸς αὐτούς); 1:11 begins
  // 'And he shall lay his hand on its head;' (the end of Swete's 1:10, καὶ ἐπιθήσει τὴν χεῖρα ἐπὶ τὴν κεφαλὴν αὐτοῦ); 2:9 holds 'shall approach the altar,' (the end of Swete's 2:8, καὶ προσεγγίσας πρὸς τὸ θυσιαστήριον);
  // 6:4 holds Swete's 6:4 and 6:5 (LXX2012_ROWS) and from 'of any kind,' it is the Greek 6:5 (ἀπὸ παντὸς πράγματος οὗ ὤμοσεν ...); 8:18 holds Swete's 8:18 and 8:19 and from 'And Moses killed the ram:' it is the Greek 8:19;
  // 8:19 ends 'and he washed the belly and the feet with water.' (the start of Swete's 8:21, καὶ τὴν κοιλίαν καὶ τοὺς πόδας ἔπλυνεν ὕδατι) and 8:21 ends 'and he killed him;' (the start of Swete's 8:23, καὶ ἔσφαξεν αὐτόν).
  { usfm: 'lev 1:1', tail: 'Speak to the children of Israel, and you shall say to them,', greek: 'lev 1:2' },
  { usfm: 'lev 1:11', head: 'And he shall lay his hand on its head;', greek: 'lev 1:10' },
  { usfm: 'lev 2:9', mid: 'shall approach the altar,', at: 'end', greek: 'lev 2:8' },
  { usfm: 'lev 6:4', tail: 'of any kind, about which he swore unjustly, he shall even restore it in full; and he shall add to it a fifth part besides; he shall restore it to him whose it is in the day in which he happens to be convicted.', greek: 'lev 6:5' },
  { usfm: 'lev 8:18', tail: 'And Moses killed the ram: and Moses poured the blood on the altar round about.', greek: 'lev 8:19' },
  { usfm: 'lev 8:19', tail: 'and he washed the belly and the feet with water.', greek: 'lev 8:21' },
  { usfm: 'lev 8:21', tail: 'and he killed him;', greek: 'lev 8:23' },
  // Numbers 1:2 ends 'every male' (the start of Swete's 1:3, πᾶς ἄρσην), 1:10 begins 'Of the sons of Joseph, of Ephraim, Elisama the son of Emiud:' (the end of Swete's 1:9, τῶν υἱῶν Ἰωσήφ, τῶν Ἐφράιμ Ἐλεισαμὰ υἱὸς Ἐμιούδ)
  // and 3:27 ends 'according to number.' (the start of Swete's 3:28, κατὰ ἀριθμόν).
  { usfm: 'num 1:2', tail: 'every male', greek: 'num 1:3' },
  { usfm: 'num 1:10', head: 'Of the sons of Joseph, of Ephraim, Elisama the son of Emiud:', greek: 'num 1:9' },
  { usfm: 'num 3:27', tail: 'according to number.', greek: 'num 3:28' },
  // mw-u2w5klk.875 (the 1 Samuel rows .853 read against Swete's verses and did not land; 1 Samuel 1 to 8): Brenton's 1:19 ends 'and she conceived.' (the start of Swete's 1:20, καὶ συνέλαβεν), his 1:25 begins with the end of Swete's 1:24
  // ('And they brought him before the Lord; and his father killed his offering ... and he brought near the child,'), his 1:28 ends 'and she said,' (the start of Swete's 2:1), 2:9 begins 'granting his petition to him that prays; and he blesses the years of the righteous,'
  // (the end of Swete's 2:8), 2:10 ends 'And she left him there before the Lord,' (the start of Swete's 2:11), 2:13 begins "And the priest's claim from every one of the people that sacrificed was this:" (the end of Swete's 2:12), 4:8 begins 'Woe to us, O Lord,
  // deliver us today for such a thing has not happened aforetime:' (the end of Swete's 4:7), 4:16 begins 'And Heli said to them that stood round about him, What is the voice of this sound?' (the end of Swete's 4:15), 5:12 begins 'For there was a very great
  // confusion in all the city, when the ark of the God of Israel entered there;' (the end of Swete's 5:11) and 6:5 begins 'According to the number of the lords of the Philistines, five golden tumors, for the plague was on you, and on your rulers, and on the people;' (the end of Swete's 6:4).
  { usfm: '1sa 1:19', tail: 'and she conceived.', greek: '1sa 1:20' },
  { usfm: '1sa 1:25', head: 'And they brought him before the Lord; and his father killed his offering which he offered from year to year to the Lord; and he brought near the child,', greek: '1sa 1:24' },
  { usfm: '1sa 1:28', tail: 'and she said,', greek: '1sa 2:1' },
  { usfm: '1sa 2:9', head: 'granting his petition to him that prays; and he blesses the years of the righteous,', greek: '1sa 2:8' },
  { usfm: '1sa 2:10', tail: 'And she left him there before the Lord,', greek: '1sa 2:11' },
  { usfm: '1sa 2:13', head: "And the priest's claim from every one of the people that sacrificed was this:", greek: '1sa 2:12' },
  { usfm: '1sa 4:8', head: 'Woe to us, O Lord, deliver us today for such a thing has not happened aforetime:', greek: '1sa 4:7' },
  { usfm: '1sa 4:16', head: 'And Heli said to them that stood round about him, What is the voice of this sound?', greek: '1sa 4:15' },
  { usfm: '1sa 5:12', head: 'For there was a very great confusion in all the city, when the ark of the God of Israel entered there;', greek: '1sa 5:11' },
  { usfm: '1sa 6:5', head: 'According to the number of the lords of the Philistines, five golden tumors, for the plague was on you, and on your rulers, and on the people;', greek: '1sa 6:4' },
  // mw-u2w5klk.877 (the verse edges of the 2 Samuel and Ecclesiastes sidecars, each read against Swete's verses): Brenton's 2 Samuel 2:30 ends 'and Asael.' (the start of Swete's 2:31, καὶ Ἀσαήλ), his 3:35 begins 'And all the people assembled to weep for him.'
  // (the end of Swete's 3:34, καὶ συνήχθη πᾶς ὁ λαὸς τοῦ κλαῦσαι αὐτόν) and his 6:3 ends 'with the ark.' (the start of Swete's 6:4, σὺν τῇ κιβωτῷ); Ecclesiastes 1:6 begins 'arising there' (the end of Swete's 1:5, αὐτὸς ἀνατέλλων ἐκεῖ),
  // 1:16 ends 'also I applied my heart to know wisdom and knowledge.' (Swete's 1:17, καὶ ἔδωκα καρδίαν μου τοῦ γνῶναι σοφίαν καὶ γνῶσιν) and 8:1 begins 'Who knows the wise? and who knows the interpretation of a saying?' (the end of Swete's 7:30, Τίς οἶδεν σοφούς; καὶ τίς οἶδεν λύσιν ῥήματος;).
  { usfm: '2sa 2:30', tail: 'and Asael.', greek: '2sa 2:31' },
  { usfm: '2sa 3:35', head: 'And all the people assembled to weep for him.', greek: '2sa 3:34' },
  { usfm: '2sa 6:3', tail: 'with the ark.', greek: '2sa 6:4' },
  { usfm: 'ecc 1:6', head: 'arising there', greek: 'ecc 1:5' },
  { usfm: 'ecc 1:16', tail: 'also I applied my heart to know wisdom and knowledge.', greek: 'ecc 1:17' },
  { usfm: 'ecc 8:1', head: 'Who knows the wise? and who knows the interpretation of a saying?', greek: 'ecc 7:30' },
  // mw-u2w5klk.349.419 (2 Kings, each edge read against Swete's verses): Brenton's 5:17 ends 'by reason of this thing.' (the start of Swete's 5:18, τῷ ῥήματι τούτῳ; his own footnote says it probably belongs to 18), his 5:26
  // begins with the end of Swete's 5:25 (Πόθεν Γιεζεί; καὶ εἶπεν Γιεζεί Οὐ πεπόρευται ὁ δοῦλός σου ἔνθα καὶ ἔνθα) and his 6:3 begins 'And he said, Go.' (the end of Swete's 6:2, καὶ εἶπεν Δεῦτε).
  { usfm: '2ki 5:17', tail: 'by reason of this thing.', greek: '2ki 5:18' },
  { usfm: '2ki 5:26', head: 'Whence come you, Giezi? and Giezi said, Your servant has not been hither or there.', greek: '2ki 5:25' },
  { usfm: '2ki 6:3', head: 'And he said, Go.', greek: '2ki 6:2' },
  // mw-u2w5klk.349.443: Brenton's Daniel 9:4 ends 'we have sinned,', which Swete prints as the first word of 9:5 (ἡμάρτομεν).
  { usfm: 'dan 9:4', tail: 'we have sinned,', greek: 'dan 9:5' },
  // mw-u2w5klk.349.450: Brenton's Daniel 2:39 begins with the last clause of Swete's 2:38 (σὺ εἶ ἡ κεφαλὴ ἡ χρυσῆ), his 3:8 ends with words whose Greek opens 3:9 (εἶπον ... τῷ βασιλεῖ)
  // and his 7:28 begins with the last clause of Swete's 7:27 (ἕως καταστροφῆς τοῦ λόγου).
  { usfm: 'dan 2:39', head: 'You are the head of gold.', greek: 'dan 2:38' },
  { usfm: 'dan 3:8', tail: 'to the king, saying,', greek: 'dan 3:9' },
  { usfm: 'dan 7:28', head: 'Hitherto is the end of the matter.', greek: 'dan 7:27' },
  // mw-u2w5klk.349.465, the verse edges of the chapters the pairing passes take next, each read against Swete's verses.
  // 2 Kings 11:6 opens with the end of Swete's 11:5 (τὸ τρίτον ἐξ ὑμῶν εἰσελθέτω τὸ σάββατον καὶ φυλάξετε φυλακὴν οἴκου τοῦ βασιλέως ἐν τῷ πυλῶνι); 16:13 ends with the start of 16:14 (τὸ χαλκοῦν τὸ ἀπέναντι Κυρίου).
  { usfm: '2ki 11:6', head: "Let a third part of you go in on the sabbath-day, and keep you⌃ the watch of the king's house in the porch;", greek: '2ki 11:5' },
  { usfm: '2ki 16:13', tail: 'that was before the Lord.', greek: '2ki 16:14' },
  // Deuteronomy 6:3 ends with the start of Swete's 6:4 (Καὶ ταῦτα τὰ δικαιώματα καὶ τὰ κρίματα ... ἐκ γῆς Αἰγύπτου).
  { usfm: 'deu 6:3', tail: 'and these are the ordinances, and the judgments, which the Lord commanded the children of Israel in the wilderness, when they had gone forth from the land of Egypt.', greek: 'deu 6:4' },
  // Ezekiel 13:6 opens with the end of Swete's 13:5 (οὐκ ἀνέστησαν οἱ λέγοντες Ἐν ἡμέρᾳ Κυρίου).
  { usfm: 'ezk 13:6', head: 'In the day of the Lord, have not stood,', greek: 'ezk 13:5' },
  // Isaiah: 1:14 opens with 1:13's νηστείαν καὶ ἀργίαν; 9:15 with 9:14's πρεσβύτην ... αὕτη ἡ ἀρχή; 10:23 with 10:22's λόγον συντελῶν καὶ συντέμνων ἐν δικαιοσύνῃ; 17:3 ends with 17:4's Τάδε λέγει Κύριος σαβαώθ;
  // 21:8 opens with 21:7's ἀκρόασαι ἀκρόασιν πολλήν; 21:10 ends with 21:11's heading Τὸ ὅραμα τῆς Ἰδουμαίας; 22:24 ends with 22:25's τῇ ἡμέρᾳ ἐκείνῃ.
  { usfm: 'isa 1:14', head: 'your fasting, and rest from work,', greek: 'isa 1:13' },
  { usfm: 'isa 9:15', head: 'the old man, and them that respect persons, this is the head;', greek: 'isa 9:14' },
  { usfm: 'isa 10:23', head: 'He will finish the work, and cut it short in righteousness:', greek: 'isa 10:22' },
  { usfm: 'isa 17:3', tail: 'thus says the Lord of hosts.', greek: 'isa 17:4' },
  { usfm: 'isa 21:8', head: 'Listen with great attention,', greek: 'isa 21:7' },
  { usfm: 'isa 21:10', tail: 'THE VISION OF IDUMEA.', greek: 'isa 21:11' },
  { usfm: 'isa 22:24', tail: 'in that day.', greek: 'isa 22:25' },
  // Jeremiah: 15:15 ends with 15:16's ὑπὸ τῶν ἀθετούντων τοὺς λόγους σου; 17:23 opens with the end of 17:22 (καὶ οὐκ ἤκουσαν καὶ οὐκ ἔκλιναν τὸ οὖς αὐτῶν); 18:2 with the end of 18:1 (Ἰερεμίαν λέγων).
  { usfm: 'jer 15:15', tail: 'from those who set at nothing your words;', greek: 'jer 15:16' },
  { usfm: 'jer 17:23', head: 'But they listened not, and inclined not their ear,', greek: 'jer 17:22' },
  { usfm: 'jer 18:2', head: 'Jeremias, saying,', greek: 'jer 18:1' },
  // Job: 17:2 ends with 17:3's ἔκλεψαν δέ μου τὰ ὑπάρχοντα ἀλλότριοι; 18:12 opens with 18:11's ἐν λιμῷ στενῷ and 18:20 with 18:19's ἀλλ᾽ ἐν τοῖς αὐτοῦ ζήσονται ἕτεροι; 21:11 ends with 21:12's ἀναλαβόντες ψαλτήριον καὶ κιθάραν.
  { usfm: 'job 17:2', tail: 'and strangers have stolen my goods.', greek: 'job 17:3' },
  { usfm: 'job 18:12', head: 'vex him with distressing hunger:', greek: 'job 18:11' },
  { usfm: 'job 18:20', head: 'But strangers shall dwell in his possessions:', greek: 'job 18:19' },
  { usfm: 'job 21:11', tail: 'taking up the lute and harp;', greek: 'job 21:12' },
  // Numbers 9:18 holds Swete's 9:18 and 9:19 (LXX2012_ROWS), and from 'And whenever the cloud shall be drawn' it is the Greek 9:19 (καὶ ὅταν ἐφέλκηται ἡ νεφέλη).
  { usfm: 'num 9:18', tail: 'And whenever the cloud shall be drawn over the tabernacle for many days, then the children of Israel shall keep the charge of God, and they shall not remove.', greek: 'num 9:19' },
  // Proverbs: 11:10 ends with 11:11's στόμασιν δὲ ἀσεβῶν κατεσκάφη; 16:27 opens with the end of 16:26 (ὁ μέντοι σκολιὸς ἐπὶ τῷ ἑαυτοῦ στόματι φορεῖ τὴν ἀπώλειαν).
  { usfm: 'pro 11:10', tail: 'but by the mouth of ungodly men it is overthrown.', greek: 'pro 11:11' },
  { usfm: 'pro 16:27', head: 'But the perverse bears destruction upon his own mouth:', greek: 'pro 16:26' },
  // Psalm 73:6 opens with the end of Swete's 73:5 ('they cut down', ἐξέκοψαν) and holds its ὡς ἐν δρυμῷ ξύλων ἀξίναις ('with axes as in a wood of trees;').
  { usfm: 'psa 73:6', head: 'they cut down', greek: 'psa 73:5' },
  { usfm: 'psa 73:6', mid: 'with axes as in a wood of trees;', at: 'end', greek: 'psa 73:5' },
  // mw-u2w5klk.349.477: Greek verses that shipped with no English while Brenton has its words at the verse beside, each read against Swete's verses
  // 1 Kings 6: Brenton's 6:1 ends with his paragraph 18) and the sentences of the fourth and eleventh years (καὶ ἐπελέκησαν οἱ υἱοὶ Σαλωμών, the Greek 6:3; ἐν τῷ ἔτει τῷ τετάρτῳ, 6:4; ἐν ἑνδεκάτῳ ἐνιαυτῷ, 6:5)
  { usfm: '1ki 6:1', tail: 'In the eleventh year, in the month Baal, this is the eighth month, the house was completed according to all its plan, and according to all its arrangement.', greek: '1ki 6:5' },
  { usfm: '1ki 6:1', tail: 'In the fourth year he laid the foundation of the house of the Lord, in the month Ziu, even in the second month.', greek: '1ki 6:4' },
  { usfm: '1ki 6:1', tail: 'And the men of Solomon, and the men of Chiram hewed the stones, and laid them for a foundation.', greek: '1ki 6:3' },
  // 6:3 ends with the Greek 6:8 (καὶ ᾠκοδόμησεν τὸν οἶκον καὶ συνετέλεσεν αὐτόν), 6:20 with the Greek 6:20 (καὶ περιέσχεν αὐτὸν χρυσίῳ) and the range 6:31-33 with the Greek 6:31 (στοαὶ τετραπλῶς)
  { usfm: '1ki 6:3', tail: 'and he built the house, and finished it.', greek: '1ki 6:8' },
  { usfm: '1ki 6:20', tail: 'And he covered it with perfect gold, and he made an altar in front of the oracle, and covered it with gold.', greek: '1ki 6:20' },
  { usfm: '1ki 6:31', tail: 'there were porches in a four-fold way.', greek: '1ki 6:31' },
  // mw-u2w5klk.349.483, the last three edges of 1 Kings: 2:1 ends with the first words of the Greek 2:2 (Ἐγώ εἰμι πορεύομαι); 2:35 holds, as Brenton's second copy of it, the last sentence of the Greek 2:46 (Σαλωμὼν υἱὸς Δαυεὶδ ἐβασίλευσεν);
  // and 6:1, after its own words, has the king's command of the stones, the Greek 6:2 (καὶ αἴρουσιν λίθους μεγάλους τιμίους), said already by his 5:17. The 6:1 row is the last of the 6:1 rows: the others cut the end of the verse first.
  { usfm: '1ki 2:1', tail: 'I go the way of all the earth:', greek: '1ki 2:2' },
  { usfm: '1ki 2:35', mid: 'And Solomon son of David reigned over Israel and Juda in Jerusalem:', at: 'end', greek: '1ki 2:46' },
  { usfm: '1ki 6:1', tail: 'that the king commanded that they should take great and costly stones for the foundation of the house, and hewn stones.', greek: '1ki 6:2' },
  // Καὶ ἀνέστη Δαυεὶδ καὶ ἀπῆλθεν (1 Samuel 20:43)
  { usfm: '1sa 20:42', tail: 'And David arose and departed, and Jonathan went into the city.', greek: '1sa 20:43' },
  // Καὶ ἐλάλησεν Μωυσῆς εἰς τὰ ὦτα πάσης ἐκκλησίας (Deuteronomy 31:30)
  { usfm: 'deu 31:29', tail: 'And Moses spoke all the words of this song even to the end, in the ears of the whole assembly.', greek: 'deu 31:30' },
  // καὶ ἐν τῇ λυχνίᾳ τέσσαρες κρατῆρες (Exodus 25:35) and καὶ ἁγιάσεις τὸ θυσιαστήριον (40:9)
  { usfm: 'exo 25:35', tail: 'and in the candlestick four bowls fashioned like almonds.', greek: 'exo 25:35' },
  { usfm: 'exo 40:10', tail: 'and you shall hallow the altar, and the altar shall be most holy.', greek: 'exo 40:9' },
  // διὰ τοῦτο εἰπὸν αὐτοῖς (Ezekiel 33:25)
  { usfm: 'ezk 33:27', head: 'Therefore say to them,', greek: 'ezk 33:25' },
  // ἐξηράνθη ὁ χόρτος καὶ τὸ ἄνθος ἐξέπεσεν (Isaiah 40:7)
  { usfm: 'isa 40:8', head: 'The grass withers, and the flower fades:', greek: 'isa 40:7' },
  // ἀργύριον προσβλητὸν (Jeremiah 10:9, which Brenton has no more of: no Tharsis and no Mophaz)
  { usfm: 'jer 10:5', mid: 'it is forged silver', at: 'start', greek: 'jer 10:9' },
  // πῶς ἡσυχάσει; καὶ Κύριος ἐνετείλατο αὐτῇ (Jeremiah 29:7)
  { usfm: 'jer 29:7', head: 'How shall it be quiet, whereas the Lord has given it a commission against Ascalon, and against the regions on the sea-coast, to awake against the remaining countries!', greek: 'jer 29:7' },
  // διὰ τοῦτο ἐπ᾽ αὐτῷ ἐσπούδακα· νουθετούμενος δὲ ἐφρόντισα αὐτοῦ (Job 23:14)
  { usfm: 'job 23:15', head: 'Therefore am I troubled at him; and when I was reproved, I thought of him.', greek: 'job 23:14' },
  // καὶ τὴν Δεκμὼν ... πόλεις τέσσαρες (Joshua 21:37) and καὶ τὴν Ἑσβὼν ... αἱ πᾶσαι πόλεις τέσσαρες (21:39)
  { usfm: 'jos 21:36', tail: 'and Decmon and its suburbs; and Mapha and its suburbs; four cities.', greek: 'jos 21:37' },
  { usfm: 'jos 21:37', tail: 'and Esbon and its suburbs; and Jazer and its suburbs: the cities were four in all.', greek: 'jos 21:39' },
  // ἀνέβη ἐμφυσῶν εἰς πρόσωπόν σου (Nahum 2:2)
  { usfm: 'nam 2:1', tail: 'one who has been delivered from affliction has come up panting into your presence, watch the way, strengthen your loins, be very valiant in your strength.', greek: 'nam 2:2' },
  // καὶ ἐπίστρεψον ὀνειδισμὸν αὐτῶν εἰς κεφαλὴν αὐτῶν (Nehemiah 4:5)
  { usfm: 'neh 4:4', tail: 'and return you their reproach upon their head, and make them a scorn in a land of captivity,', greek: 'neh 4:5' },
  // καὶ ἀπὸ Βαμὼθ εἰς Ἰανήν (Numbers 21:20) and μὴ ἐξαλειφθήτω τὸ ὄνομα τοῦ πατρὸς ἡμῶν (27:4)
  { usfm: 'num 21:19', tail: 'and from Bamoth to Janen, which is in the plain of Moab as seen from the top of the quarried rock that looks toward the wilderness.', greek: 'num 21:20' },
  { usfm: 'num 27:3', tail: "Let not the name of our father be blotted out of the midst of his people, because he has no son: give us an inheritance in the midst of our father's brethren.", greek: 'num 27:4' },
  // τοῦ ποιῆσαι ἐν αὐτοῖς κρίμα ἔνγραπτον (Psalm 149:9)
  { usfm: 'psa 149:8', tail: 'to execute on them the judgment written: this honor have all his saints.', greek: 'psa 149:9' },
  // Daniel 3:23 ends with Brenton's own 3:24, the verse before the Prayer (ὕμνησαν τῷ κυρίῳ, the Greek 3:24)
  { usfm: 'dan 3:23', tail: 'and walked in the midst of the flame, singing praise to God, and blessing the Lord.', greek: 'dan 3:24' },
  // mw-u2w5klk.349.430, the verse edges and Psalm titles of chapters already paired, each read against Swete's verses.
  // 1 Chronicles 1: Swete tells 1:46-50 a second time under 1:51, so Brenton's Sebla and Saul (1:47-49) render its καὶ ἐβασίλευσεν ἀντ᾽ αὐτοῦ Σαμαὰ ἐκ Μασέκκας ... Σαοὺλ ἐκ Ῥοβὼθ τῆς παρὰ ποταμόν. καὶ ἀπέθανεν Σαούλ. All three
  // are `mid` 'end' or `head` rows: each is appended to 1:51 in verse order, before 1:51's own words are (they are read after).
  { usfm: '1ch 1:47', mid: 'Sebla of Masecca', at: 'end', greek: '1ch 1:51' },
  { usfm: '1ch 1:48', head: 'And Sebla died, and Saul of Rhoboth by the river reigned in his stead.', greek: '1ch 1:51' },
  { usfm: '1ch 1:49', head: 'And Saul died, and', greek: '1ch 1:51' },
  // 1:54 opens ἡγεμὼν Μεδιήλ; the six sons of 2:1 end Swete's 2:1 (Ῥουβήν ... Ζαβουλών); 4:36 ends υἱοῦ Σαφάλ; 6:41 ends υἱοῦ Ἀζειά (Brenton's Adai) and 6:45 υἱοῦ Ἀμεσσειά; 8:2 opens Ἰωὰ τὸν τέταρτον; 8:20 ends καὶ Ἐλιηλεί;
  // 11:5 opens εἶπαν τῷ Δαυείδ.
  { usfm: '1ch 1:53', tail: 'prince Magediel,', greek: '1ch 1:54' },
  { usfm: '1ch 2:2', head: 'Ruben, Symeon, Levi, Juda, Issachar, Zabulon,', greek: '1ch 2:1' },
  { usfm: '1ch 4:37', head: 'and Zuza the son of Saphai,', greek: '1ch 4:36' },
  { usfm: '1ch 6:42', head: 'the son of Adai,', greek: '1ch 6:41' },
  { usfm: '1ch 6:46', head: 'the son of Amessias,', greek: '1ch 6:45' },
  { usfm: '1ch 8:1', tail: 'Noa the fourth,', greek: '1ch 8:2' },
  { usfm: '1ch 8:21', head: 'and Elieli,', greek: '1ch 8:20' },
  { usfm: '1ch 11:4', tail: 'said to David,', greek: '1ch 11:5' },
  // Psalm titles (the USFM's `\d`, refOf's verse 'T'): Swete counts the second sentence of each as the Greek verse 2 (ἐν τῷ ἐλθεῖν πρὸς αὐτὸν Ναθάν; ἐν τῷ ἐλθεῖν Δωήκ ... Ἀβιμέλεχ; τοὺς Ζειφαίους; ὁπότε ἐνεπύρισεν τὴν Μεσοποταμίαν).
  { usfm: 'psa 50:T', tail: 'when Nathan the prophet came to him, when he had gone to Bersabee.', greek: 'psa 50:2' },
  { usfm: 'psa 51:T', tail: 'when Doec the Idumean came and told Saul, and said to him, David is gone to the house of Abimelech.', greek: 'psa 51:2' },
  { usfm: 'psa 53:T', tail: 'when the Ziphites came and said to Saul, Behold, is not David hid with us?', greek: 'psa 53:2' },
  { usfm: 'psa 59:T', tail: 'when he had burned Mesopotamia of Syria, and Syria Sobal, and Joab had returned and struck in the valley of salt twelve thousand.', greek: 'psa 59:2' },
  // Psalm verse edges, the usfm the USFM's verse (the title's verses are not in its count): 39:11 opens τὴν δικαιοσύνην μου; 43:22 is οὐχὶ ὁ θεὸς ἐκζητήσει ταῦτα; 44:14 ends πεποικιλμένη (the 'embroidered clothing' of 44:15);
  // 52:6 is ἐκεῖ φοβηθήσονται φόβον; 54:12 opens καὶ ἀδικία; 55:8 ends ὁ θεός; 58:13 ends καὶ ἐξ ἀρᾶς καὶ ψεύδους διαγγελήσονται (συντέλειαι, the 'utter destruction', opens 58:14); 59:9 ends Ἰούδας βασιλεύς μου.
  { usfm: 'psa 39:9', tail: 'my righteousness.', greek: 'psa 39:11' },
  { usfm: 'psa 43:20', tail: 'shall not God search these things out?', greek: 'psa 43:22' },
  { usfm: 'psa 44:14', head: 'in embroidered clothing:', greek: 'psa 44:14' },
  { usfm: 'psa 52:4', tail: 'There were they greatly afraid, where there was no fear:', greek: 'psa 52:6' },
  { usfm: 'psa 54:10', mid: 'and unrighteousness', at: 'start', greek: 'psa 54:12' },
  { usfm: 'psa 55:8', head: 'O God,', greek: 'psa 55:8' },
  { usfm: 'psa 58:13', head: 'And for their cursing and falsehood', greek: 'psa 58:13' },
  { usfm: 'psa 58:13', mid: 'be denounced:', at: 'end', greek: 'psa 58:13' },
  { usfm: 'psa 59:8', head: 'Judas is my king;', greek: 'psa 59:9' },
  // Daniel 2:15 opens καὶ ἐπυνθάνετο αὐτοῦ λέγων: the 'saying,' that ends Brenton's 2:14 is that λέγων.
  { usfm: 'dan 2:14', tail: 'saying,', greek: 'dan 2:15' },
  // 1 Kings 1:23 opens καὶ ἀνηγγέλη τῷ βασιλεῖ; 2 Chronicles 10:16 opens καὶ παντὸς Ἰσραήλ; Ecclesiastes 9:1 ends ματαιότης ἐν τοῖς πᾶσιν.
  { usfm: '1ki 1:22', tail: 'And it was reported to the king,', greek: '1ki 1:23' },
  { usfm: '2ch 10:15', tail: 'and concerning all Israel;', greek: '2ch 10:16' },
  { usfm: 'ecc 9:2', head: 'Vanity is in all:', greek: 'ecc 9:1' },
  // Ezekiel 1:25 ends ὑπὲρ κεφαλῆς αὐτῶν; 3:17 opens Υἱὲ ἀνθρώπου; 5:8 opens διὰ τοῦτο τάδε λέγει Κύριος; 7:10 ends ἡ ὕβρις ἐξανέστηκεν.
  { usfm: 'ezk 1:26', head: 'that was over their head,', greek: 'ezk 1:25' },
  { usfm: 'ezk 3:16', tail: 'Son of man,', greek: 'ezk 3:17' },
  { usfm: 'ezk 5:7', tail: 'therefore thus says the Lord;', greek: 'ezk 5:8' },
  { usfm: 'ezk 7:11', head: 'pride has sprung up,', greek: 'ezk 7:10' },
  // mw-u2w5klk.349.482: Ezekiel 7:4 opens ἐπὶ σὲ τὸν κατοικοῦντα τὴν γῆν; 7:10 opens Ἰδοὺ τὸ πέρας ἥκει.
  { usfm: 'ezk 7:3', tail: 'on you,', greek: 'ezk 7:4' },
  { usfm: 'ezk 7:9', tail: 'Behold, the end is come.', greek: 'ezk 7:10' },
  // Genesis 22:22 opens καὶ τὸν Χάσζαδ and 22:23 Βαθουὴλ ἐγέννησεν τὴν Ῥεβέκκαν (Brenton's verses 20 and 21 are Swete's 21 and 22); Joshua 6:7 opens καὶ εἶπεν αὐτοῖς λέγων.
  { usfm: 'gen 22:20', tail: 'and Chazad, and', greek: 'gen 22:22' },
  { usfm: 'gen 22:21', tail: 'and Bathuel begot Rebecca;', greek: 'gen 22:23' },
  { usfm: 'jos 6:6', tail: 'and spoke to them, saying,', greek: 'jos 6:7' },
  // mw-u2w5klk.349.474, the verse edges of chapters with no pairing pass filed, each read against Swete's verses (the Greek named is the neighbour's).
  // 1 Kings: 13:9 opens ὅτι οὕτως ἐνετείλατό μοι ἐν λόγῳ Κύριος λέγων; 13:30 ὁ προφήτης τοῦ θάψαι αὐτὸν ἐν τῷ τάφῳ ἑαυτοῦ; 16:11 ends καὶ ἐπάταξεν ὅλον τὸν οἶκον Βαασά; 22:26 ends καὶ τῷ Ἰωὰς υἱῷ τοῦ βασιλέως.
  { usfm: '1ki 13:8', tail: 'for thus the Lord charged me by his word, saying,', greek: '1ki 13:9' },
  { usfm: '1ki 13:29', tail: 'to bury him in his own tomb,', greek: '1ki 13:30' },
  { usfm: '1ki 16:12', head: 'that he struck all the house of Baasa,', greek: '1ki 16:11' },
  { usfm: '1ki 22:27', head: "and tell Joas the king's son", greek: '1ki 22:26' },
  // 2 Chronicles 30:18 ends Κύριος ἀγαθὸς ἐξιλάσθω.
  { usfm: '2ch 30:19', head: 'The good Lord be merciful', greek: '2ch 30:18' },
  // 2 Samuel: Brenton's 23:31 is the end of Swete's 23:30 (Γαδαβιὴλ υἱὸς τοῦ Ἀραβωθαίου), and the end of his 23:29 is Swete's 23:31 (Ἀσβὼθ ὁ Βαρδιαμείτης) and the start of 23:32 (Ἐμασοὺ ὁ Σαλαβωνείτης); 23:37 opens Ἐλειὲ ὁ Ἀμμανείτης.
  { usfm: '2sa 23:29', tail: 'Emasu the Salabonite:', greek: '2sa 23:32' },
  { usfm: '2sa 23:29', tail: 'Asmoth the Bardiamite;', greek: '2sa 23:31' },
  { usfm: '2sa 23:31', head: 'Gadabiel son of the Arabothaeite.', greek: '2sa 23:30' },
  { usfm: '2sa 23:36', tail: 'Elie the Ammanite.', greek: '2sa 23:37' },
  // Deuteronomy 18:10 ends φαρμακοῖς; 20:16 opens ὧν Κύριος ὁ θεός σου δίδωσίν σοι κληρονομεῖν τὴν γῆν αὐτῶν. Esther 9:11 opens ἐν αὐτῇ τῇ ἡμέρᾳ. Exodus 31:16 ends διαθήκη αἰώνιος.
  { usfm: 'deu 18:11', head: 'a sorcerer', greek: 'deu 18:10' },
  { usfm: 'deu 20:15', tail: 'which the Lord your God gives you to inherit their land.', greek: 'deu 20:16' },
  { usfm: 'est 9:10', tail: 'on the same day:', greek: 'est 9:11' },
  { usfm: 'exo 31:17', head: 'It is a perpetual covenant', greek: 'exo 31:16' },
  // Ezekiel: 21:15 opens ὅπως μὴ θραυσθῇ ἡ καρδία; 21:26 τάδε λέγει Κύριος; 29:14 ends καὶ ἔσται ἀρχὴ ταπεινὴ; 39:12 is καὶ κατορύξουσιν ἐκεῖ τὸν Γὼγ ... τὸ πολυάνδριον τοῦ Γώγ and 39:13 opens καὶ κατορύξουσιν αὐτοὺς οἶκος Ἰσραὴλ (Brenton's whole 39:12).
  { usfm: 'ezk 21:14', tail: 'lest the heart should faint', greek: 'ezk 21:15' },
  { usfm: 'ezk 21:25', tail: 'thus says the Lord;', greek: 'ezk 21:26' },
  { usfm: 'ezk 29:15', head: 'and it shall be a base kingdom', greek: 'ezk 29:14' },
  { usfm: 'ezk 39:11', tail: 'and there they shall bury Gog and all his multitude: and the place shall then be called the burial-place of Gog.', greek: 'ezk 39:12' },
  { usfm: 'ezk 39:12', head: 'And the house of Israel shall bury them, that the land may be cleansed in the space of seven months.', greek: 'ezk 39:13' },
  // Ezra 8:34 ends ἐν τῷ καιρῷ ἐκείνῳ. Hosea 10:3 ends ὁ δὲ βασιλεὺς τί ποιήσει ἡμῖν.
  { usfm: 'ezr 8:35', head: 'At that time', greek: 'ezr 8:34' },
  { usfm: 'hos 10:4', head: 'and what should a king do for us,', greek: 'hos 10:3' },
  // Isaiah: 27:4 ends κατακέκαυμαι; 34:10 καὶ εἰς χρόνον πολύν; 37:3 opens καὶ εἶπαν αὐτῷ Τάδε λέγει Ἑζεκίας; 46:2 ἐκλελυμένῳ καὶ πεινῶντι, οὐκ ἰσχύοντι ἅμα; 48:3 τὰ πρότερα ἔτι ἀνήγγειλα.
  { usfm: 'isa 27:5', head: 'I am burnt up;', greek: 'isa 27:4' },
  { usfm: 'isa 34:11', head: 'and for a long time', greek: 'isa 34:10' },
  { usfm: 'isa 37:2', tail: 'And they said to him, Thus says Ezekias,', greek: 'isa 37:3' },
  { usfm: 'isa 46:1', tail: 'exhausted, hungry, and at the same time helpless man;', greek: 'isa 46:2' },
  { usfm: 'isa 48:2', tail: 'The former things I have already declared;', greek: 'isa 48:3' },
  // Jeremiah (Swete's numbers): 27:42 opens τόξον καὶ ἐνχειρίδιον; 33:8 ends Θανάτῳ ἀποθανῇ; 38:15 opens Οὕτως εἶπεν Κύριος; 39:14 Οὕτως εἶπεν Κύριος Παντοκράτωρ; 49:15 ends Ἐὰν ὑμεῖς δῶτε τὸ πρόσωπον ὑμῶν εἰς Αἴγυπτον ... κατοικεῖν.
  { usfm: 'jer 27:41', tail: 'holding bow and dagger:', greek: 'jer 27:42' },
  { usfm: 'jer 33:9', head: 'You shall surely die,', greek: 'jer 33:8' },
  { usfm: 'jer 38:14', tail: 'thus says the Lord.', greek: 'jer 38:15' },
  { usfm: 'jer 39:13', tail: 'Thus says the Lord Almighty;', greek: 'jer 39:14' },
  { usfm: 'jer 49:16', head: 'If you⌃ set your face toward Egypt, and go in there to dwell;', greek: 'jer 49:15' },
  // Job: 33:9 opens διότι λέγεις Καθαρός εἰμι; 36:16 ends ἄβυσσος, κατάχυσις ὑποκάτω αὐτῆς, καὶ κατέβη τράπεζά σου; 38:27 opens τοῦ χορτάσαι ἄβατον καὶ ἀοίκητον. Joshua 21:20 ends ἀπὸ φυλῆς Ἐφράιμ.
  { usfm: 'job 33:8', tail: 'because you say, I am pure, not having sinned;', greek: 'job 33:9' },
  { usfm: 'job 36:17', head: 'there is a deep gulf and a rushing stream beneath it, and your table came down full of fatness.', greek: 'job 36:16' },
  { usfm: 'job 38:26', tail: 'so as to feed the untrodden and uninhabited land,', greek: 'job 38:27' },
  { usfm: 'jos 21:21', head: 'out of the tribe of Ephraim;', greek: 'jos 21:20' },
  // Lamentations: 3:53 is ἐθανάτωσαν ἐν λάκκῳ ζωήν μου ('without cause,' is δωρεάν at the end of 3:52); 4:18 opens Τιαδή. Ἀπεσκοπεύσαμεν εἰς ἔθνος οὐ σῶζον and 4:19 Κώφ. Ἤγγικεν ὁ καιρὸς ἡμῶν.
  { usfm: 'lam 3:52', mid: 'destroyed my life in a pit', at: 'start', greek: 'lam 3:53' },
  { usfm: 'lam 4:17', tail: 'TSADE. We looked to a nation that could not save.', greek: 'lam 4:18' },
  { usfm: 'lam 4:18', tail: 'KOPH. Our time has drawn near, our days are fulfilled, our time is come.', greek: 'lam 4:19' },
  // Malachi 3:9 ends τὸ ἔτος συνετελέσθη. Nahum 3:3 ends ἀπὸ πλήθους πορνείας. Nehemiah 6:12 ends καὶ Τωβιὰ καὶ Σαναβαλλὰτ ἐμισθώσαντο; 10:14 ends υἱοὶ Βανί.
  { usfm: 'mal 3:10', head: 'The year is completed,', greek: 'mal 3:9' },
  { usfm: 'nam 3:4', head: 'because of the abundance of fornication:', greek: 'nam 3:3' },
  { usfm: 'neh 6:13', head: 'and Tobias and Sanaballat had hired', greek: 'neh 6:12' },
  { usfm: 'neh 10:15', head: 'the sons of Bani,', greek: 'neh 10:14' },
  // Numbers 15:20 opens ἀπαρχὴν φυράματος ὑμῶν; 16:37 ends τῶν ἁμαρτωλῶν τούτων ἐν ταῖς ψυχαῖς αὐτῶν.
  { usfm: 'num 15:19', tail: 'the first fruits of your dough.', greek: 'num 15:20' },
  { usfm: 'num 16:38', head: 'of these sinners against their own souls,', greek: 'num 16:37' },
  // Proverbs: 23:31 is μὴ μεθύσκεσθε ἐν οἴνοις; 24:72 opens μετὰ βουλῆς πάντα ποίει; 25:8 ends ἡνίκα ἄν σε ὀνειδίσῃ ὁ σὸς φίλος; Swete's 29:44 (ἰσχὺν καὶ εὐπρέπειαν ἐνεδύσατο) is Brenton's 31:25, and his 31:26 is 29:45's τὸ στόμα δὲ ἀνοίγει σοφοῖς νομοθέσμως (mw-u2w5klk.349.485).
  { usfm: 'pro 23:30', tail: 'Be not drunk with wine; but converse with just men, and converse with them openly.', greek: 'pro 23:31' },
  { usfm: 'pro 31:3', tail: 'Do all things with counsel: drink wine with counsel.', greek: 'pro 24:72' },
  { usfm: 'pro 25:9', head: 'Whenever your friend shall reproach you,', greek: 'pro 25:8' },
  { usfm: 'pro 31:25', head: 'She puts on strength and honor; and rejoices in the last days.', greek: 'pro 29:44' },
  { usfm: 'pro 31:26', head: 'But she opens her mouth wisely, and according to law.', greek: 'pro 29:45' },
  // Psalms (the USFM's verse, the title not counted): Swete's 89:14 ends εὐφράνθημεν ἐν πάσαις ταῖς ἡμέραις ἡμῶν; 100:3 ends οὐκ ἐκολλήθη μοι καρδία σκαμβή; 101:7 ends ὡσεὶ νυκτικόραξ ἐν οἰκοπέδῳ; 107:8 opens ὁ θεὸς ἐλάλησεν ἐν τῷ ἁγίῳ αὐτοῦ; 145:9 Κύριος φυλάσσει τοὺς προσηλύτους.
  { usfm: 'psa 89:15', head: 'let us rejoice in all our days,', greek: 'psa 89:14' },
  { usfm: 'psa 100:4', head: 'A perverse heart has not cleaved to me;', greek: 'psa 100:3' },
  { usfm: 'psa 101:7', head: 'I have become like an owl in a ruined house.', greek: 'psa 101:7' },
  { usfm: 'psa 107:6', tail: 'God has spoken in his sanctuary;', greek: 'psa 107:8' },
  { usfm: 'psa 145:8', tail: 'the Lord preserves the strangers;', greek: 'psa 145:9' },
  // Song of Solomon 7:1 opens Τί ὄψεσθε ἐν τῇ Σουμανείτιδι; ἡ ἐρχομένη ὡς χοροὶ τῶν παρεμβολῶν.
  { usfm: 'sng 6:12', tail: 'What will you⌃ see in the Sunamite? She comes as bands of armies.', greek: 'sng 7:1' },
  // The story's sweep of the same chapters: Judges 5:11 opens διηγεῖσθε; Ezekiel 21:21 ends ἐκ δεξιῶν αὐτοῦ; Numbers 16:13 ends κατάρχεις ἡμῶν ἄρχων.
  { usfm: 'jdg 5:10', tail: 'declare', greek: 'jdg 5:11' },
  { usfm: 'ezk 21:22', head: 'On his right', greek: 'ezk 21:21' },
  { usfm: 'num 16:14', head: 'You are a prince,', greek: 'num 16:13' },
  // mw-u2w5klk.349.485 (with .486 and .487), each read against Swete's verses: Psalm 89:11 ends ἀπὸ τοῦ φόβου τοῦ θυμοῦ σου ἐξαριθμήσασθαι; Song of Solomon 6:10 ends ἐκεῖ δώσω τοὺς μαστούς μου σοί; Proverbs 29:45 ends
  // ἡ δὲ ἐλεημοσύνη αὐτῆς. Its sweep: Proverbs 29:43 is στόμα αὐτῆς διήνοιξεν προσεχόντως καὶ ἐννόμως, καὶ τάξιν ἐστείλατο τῇ γλώσσῃ αὐτῆς (the end of Brenton's 31:24); Psalm 93:18 ends τὸ ἔλεός σου, Κύριε, βοηθεῖ μοι
  // and 125:2 ends Ἐμεγάλυνεν Κύριος τοῦ ποιῆσαι μετ᾽ αὐτῶν.
  { usfm: 'psa 89:12', head: 'and who knows how to number his days because of the fear of your wrath?', greek: 'psa 89:11' },
  { usfm: 'sng 6:11', head: 'There I will give you my breasts:', greek: 'sng 6:10' },
  { usfm: 'pro 31:28', head: 'And her kindness to them', greek: 'pro 29:45' },
  { usfm: 'pro 31:24', tail: 'she opens her mouth heedfully and with propriety, and controls her tongue.', greek: 'pro 29:43' },
  { usfm: 'psa 93:19', head: 'your mercy, O Lord, helped me.', greek: 'psa 93:18' },
  { usfm: 'psa 125:3', head: 'The Lord has done great things among them.', greek: 'psa 125:2' },
];

/** The sections of the table whose Brenton column is not LXX2012's numbering, which LXX2012_ROWS replaces for `lxx2012ToGreek` (Psa.11:1-11:7 holds Ps 10's rows; Exo.35:8-35:27's rows leave LXX2012's 35:8-19 where the Greek has them; Jos.8:30--9:27's stand 8:30-35 at 9:2.1-6). */
const LXX2012_REPLACED: ReadonlySet<string> = new Set(['Psa.11:1-11:7', 'Exo.35:8-35:27', 'Jos.8:30--9:27', 'Hag.2:1-23']);

/** The three maps of the rows, each total: a reference the table lacks maps to itself with the state `same`. */
export function buildMaps(tableRows: readonly TvtmsRow[]): TvtmsMaps {
  const rows = [...tableRows.filter((r) => !SWETE_ENGLISH_SECTIONS.has(r.section)).map(sweteColumnOf), ...SUPPLEMENT_ROWS, ...SWETE_GREEK_ROWS, ...SWETE_ENGLISH_ROWS];
  const lxx2012Rows = [...rows.filter((r) => !LXX2012_REPLACED.has(r.section)), ...LXX2012_ROWS];
  const problems: string[] = [];
  const both = (a: (r: TvtmsRow) => string | undefined, b: (r: TvtmsRow) => string | undefined): Pair => (r) => {
    const x = a(r);
    const y = b(r);
    return x === undefined || y === undefined ? undefined : [x, y];
  };
  // each map reads its own cells (the LXX2012 map reads Brenton's), so each reports its own problems; a row two maps read in opposite directions is told once
  const toLampas = mapOf(rows, both(greekOf, englishOf), 'to', problems);
  const toGreekProblems: string[] = [];
  const toGreek = mapOf(rows, both(englishOf, greekOf), 'from', toGreekProblems);
  const lxx2012Problems: string[] = [];
  const lxx2012ToGreek = mapOf(lxx2012Rows, lxx2012Pair(lxx2012Rows), undefined, lxx2012Problems);
  const told = new Set(problems.map((p) => p.slice(p.indexOf(': ') + 2)));
  for (const p of [...toGreekProblems, ...lxx2012Problems]) {
    const key = p.slice(p.indexOf(': ') + 2);
    if (told.has(key)) continue;
    told.add(key);
    problems.push(p);
  }
  return { toLampas, toGreek, lxx2012ToGreek, problems };
}
