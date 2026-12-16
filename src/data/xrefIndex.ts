// src/data/xrefIndex.ts — the index of the cross-reference files (public/xrefs/index.json, held in the bundle as the sermon index is, src/data/sermonIndex.ts) and a book's address by its fingerprint. In src/data
// so that the offline copy (src/data/offlineCopy.ts, mw-fnvjof.17.432) and the Reader's loader (src/xrefs/load.ts) read the one table.
import index from '../../public/xrefs/index.json' with { type: 'json' };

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
