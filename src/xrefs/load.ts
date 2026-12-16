// src/xrefs/load.ts — the cross-references a book (mw-fnvjof.17.429; docs/design/cross-references.md 'Offline and data size'). public/xrefs/index.json is held in the bundle, as the sermon index
// is (src/data/sermonIndex.ts): the source, its tag and a fingerprint a book. A book's file, public/xrefs/<book>.json (written by `npm run xrefs:build`, scripts/xrefs/build.ts), is not in the bundle or
// the precache: the Reader fetches it as /xrefs/<book>.json?v=<fingerprint> once a book, only while Settings > Reading > Cross-references is On (src/xrefs/useXrefs.ts), and the worker keeps it in the
// data cache beside the chapters (src/dataCache.ts isVersionedXrefs, serveChapter).
import index from '../../public/xrefs/index.json' with { type: 'json' };

/** Where a phrase stands: the run of the verse's English (`e[]`) it starts in, where in that run it starts, and its length in the runs joined by a space (it may run on over later runs). */
export type XrefAt = [run: number, offset: number, length: number];

/** A passage: the book's place in CANON (src/data/canon.ts), the chapter and the verse, or the first and last verse of a run. */
export type XrefPassage = [book: number, chapter: number, verse: number] | [book: number, chapter: number, from: number, to: number];

/** One phrase of a verse and the passages that bear on it (scripts/xrefs/build.ts XrefGroup). */
export interface XrefGroup {
  /** the phrase: the verse's own words where it has a place, else the source's; absent when the source gives none */
  p?: string;
  /** where it stands; absent for the groups of the verse's one letter */
  at?: XrefAt;
  /** the passages, in the source's order */
  r: XrefPassage[];
  /** the places in `r` that stand after the fold, for a group over 12 */
  more?: number[];
}

/** public/xrefs/<book>.json: chapter, then verse, then the verse's groups in the order their phrases stand (the groups with no place first). */
export type XrefBookFile = Record<string, Record<string, XrefGroup[]>>;

export interface XrefIndex {
  source: string;
  tag: string;
  licence: string;
  /** each book's file by Lampas's book code: the first 12 hex of the SHA-256 of its bytes */
  books: Record<string, string>;
}

export const XREF_INDEX: XrefIndex = index as XrefIndex;

/** The address of a book's file, by its fingerprint: /xrefs/ezr.json?v=b5438ecba59c; null for a book with no file. */
export function xrefBookUrl(book: string, from: XrefIndex = XREF_INDEX): string | null {
  const fingerprint = from.books[book];
  return fingerprint ? `/xrefs/${book}.json?v=${fingerprint}` : null;
}

/** The files asked for, a book once: a refusal or a failed fetch is forgotten, so a later open asks again. */
const asked = new Map<string, Promise<XrefBookFile | null>>();

/** A book's cross-references, fetched once by the book's fingerprint and kept for the page's life; null for a book with none or a fetch that failed. */
export function loadXrefBook(book: string): Promise<XrefBookFile | null> {
  const kept = asked.get(book);
  if (kept) return kept;
  const url = xrefBookUrl(book);
  if (!url) return Promise.resolve(null);
  const loading = fetch(url)
    .then(async (response) => {
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      return (await response.json()) as XrefBookFile;
    })
    .catch(() => {
      asked.delete(book);
      return null;
    });
  asked.set(book, loading);
  return loading;
}

/** Forgets the files fetched (a test's fresh start). */
export function forgetXrefs(): void {
  asked.clear();
}
