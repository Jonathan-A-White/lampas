// src/reader/useOnward.ts — the rest of a pericope that runs past its chapter's end (mw-fnvjof.17.387): the Reader holds one chapter, so the passage under the heading of Isaiah 3:16 is 3:16-26 until
// the chapters after it are had; the pericope is the book's (src/data/passage.ts pericopeAt, 3:16-4:1), and its verse in chapter 4 is the Verse view's, the Talk's and the quiz's as well as the Listen's.
import { useEffect, useMemo, useState } from 'react';
import { loadChapter, type Chapter } from '../data/chapter';
import { loadPericope, withOnward, type Passage } from '../data/passage';

/** The passage as the pericope is: with `onward` set when it runs into a later chapter, once that is fetched (the passage as it is until then); undefined for no passage. A passage that ends before its chapter does is returned as it is. */
export function useOnward(chapter: Chapter | null, passage: Passage | undefined): Passage | undefined {
  const reaches = chapter !== null && passage !== undefined && passage.onward === undefined && passage.last >= (chapter.verses.at(-1)?.to ?? chapter.verses.at(-1)?.n ?? 0);
  const key = reaches ? `${chapter.code}.${chapter.chapter}.${passage.first}` : null;
  const [found, setFound] = useState<{ key: string; parts: Parameters<typeof withOnward>[1] } | null>(null);
  useEffect(() => {
    if (!key || !chapter || !passage) return;
    let current = true;
    loadPericope((c) => (c === chapter.chapter ? Promise.resolve(chapter) : loadChapter(chapter.code, c)), chapter.chapter, passage.first).then(
      (loaded) => current && setFound({ key, parts: loaded ? loaded.pericope.parts.slice(1) : [] }),
      () => current && setFound({ key, parts: [] }),
    );
    return () => {
      current = false;
    };
    // the key names the book, the chapter and the passage
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return useMemo(() => (passage && key && found?.key === key ? withOnward(passage, found.parts) : passage), [passage, key, found]);
}
