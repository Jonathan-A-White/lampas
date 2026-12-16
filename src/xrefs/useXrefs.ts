// src/xrefs/useXrefs.ts — the cross-references the Reader's chapter needs (mw-fnvjof.17.429): the files of its book, or for a Septuagint chapter the books of the Lampas verses its verses answer,
// fetched only while `on` (Settings > Reading > Cross-references is On) and once a book (src/xrefs/load.ts). Hidden by the Refs chip, the letters are not drawn but the files stay at hand.
import { useEffect, useLayoutEffect, useState } from 'react';
import { loadXrefBook, type XrefBookFile } from './load';

/** The books' files by book code once every one of them is read (a book with no file, or one whose fetch failed, is absent from it); null while `on` is false or they are still coming. */
export function useXrefs(books: readonly string[], on: boolean): ReadonlyMap<string, XrefBookFile> | null {
  const key = on ? [...new Set(books)].sort().join(',') : '';
  const [read, setRead] = useState<{ key: string; files: ReadonlyMap<string, XrefBookFile> } | null>(null);
  useEffect(() => {
    if (key === '') return;
    let live = true;
    const codes = key.split(',');
    void Promise.all(codes.map((code) => loadXrefBook(code))).then((files) => {
      if (!live) return;
      const map = new Map<string, XrefBookFile>();
      files.forEach((file, i) => {
        if (file) map.set(codes[i], file);
      });
      setRead({ key, files: map });
    });
    return () => {
      live = false;
    };
  }, [key]);
  return key !== '' && read?.key === key ? read.files : null;
}

/** The name of the page highlight that washes the phrase of the open letter (src/index.css ::highlight(xref-phrase)). */
export const XREF_WASH = 'xref-phrase';

interface HighlightApi {
  highlights?: Map<string, unknown>;
}

const registryOf = (): Map<string, unknown> | undefined => (typeof Highlight === 'undefined' ? undefined : (globalThis as unknown as { CSS?: HighlightApi }).CSS?.highlights);

/** The range an element marked [data-xref-wash] washes: all its text, or its first `data-xref-to` characters. */
function washRange(el: HTMLElement): Range {
  const range = el.ownerDocument.createRange();
  range.selectNodeContents(el);
  const to = el.dataset.xrefTo === undefined ? NaN : Number(el.dataset.xrefTo);
  if (!Number.isFinite(to)) return range;
  const walk = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let left = to;
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const length = node.textContent?.length ?? 0;
    if (left <= length) {
      range.setEnd(node, left);
      break;
    }
    left -= length;
  }
  return range;
}

/**
 * Washes the phrase of the open letter in `root` (the Reader's passage): one highlight over every element VerseText marked [data-xref-wash] (the CSS Custom Highlight API, as the copy mark is,
 * src/copy/useCopyDrag.ts): it paints behind the words and moves nothing. Laid again after each draw of the Reader, so the ranges follow the words as they are drawn; none marked, none washed.
 */
export function useXrefWash(root: HTMLElement | null): void {
  useLayoutEffect(() => {
    const registry = registryOf();
    if (!registry || !root) return;
    const ranges = Array.from(root.querySelectorAll<HTMLElement>('[data-xref-wash]'), washRange);
    if (ranges.length) registry.set(XREF_WASH, new Highlight(...ranges));
    else registry.delete(XREF_WASH);
  });
  useEffect(() => () => void registryOf()?.delete(XREF_WASH), []);
}
