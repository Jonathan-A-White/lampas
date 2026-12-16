// src/xrefs/useVerseXrefs.ts — the cross-references of the verse the Verse view shows, for its door 'References · N' (mw-fnvjof.17.430, src/xrefs/XrefDoor.tsx).
import { useMemo } from 'react';
import type { Chapter, Verse } from '../data/chapter';
import { useCrossRefs } from '../reader/crossRefs';
import { isSeptuagint } from '../reader/septuagint';
import { answeredVerses, groupsOf, septuagintGroups } from './letters';
import type { XrefGroup } from './load';
import { useXrefs } from './useXrefs';

const NONE: readonly XrefGroup[] = [];

/** The groups of the one verse the Verse view shows; none for a passage, while the setting is Off, and while the book's file is still coming. */
export function useVerseXrefs(chapterText: Chapter, verse: Verse, book: string, chapter: number): { groups: readonly XrefGroup[]; septuagint: boolean } {
  const { on } = useCrossRefs();
  const septuagint = isSeptuagint(chapterText);
  const one = verse.to === undefined;
  const books = useMemo(() => (!one ? [] : septuagint ? [...new Set(answeredVerses(verse).map((r) => r.book))] : [book]), [one, septuagint, verse, book]);
  const files = useXrefs(books, on && one);
  const groups = useMemo(() => (!files || !one ? NONE : septuagint ? septuagintGroups(verse, (code) => files.get(code)) : groupsOf(files.get(book), chapter, verse.n)), [files, one, septuagint, verse, book, chapter]);
  return { groups, septuagint };
}
