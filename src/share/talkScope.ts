// src/share/talkScope.ts — the scope of the talk a conversation's key names (mw-y3qno5.2), made BEFORE the Talk sheet is drawn: the Share sheet stays up until it
// is ready, so one sheet takes the other's place in one commit (src/ui/sheetBack.ts hands the history entry over only within a commit).
import { useEffect, useMemo, useState } from 'react';
import { loadChapter, NO_CHAPTER, type Chapter, type Verse } from '../data/chapter';
import { titleOf } from '../data/books';
import { loadPericope, passageAt, passageVerse, titleOfOne, unitId, withOnward, type Pericope } from '../data/passage';
import type { TalkScope } from '../services/talk';
import { fitScreen } from '../tutor/screen';
import { placeOf, type TalkPlace } from './talkPlace';

/** The scope of a chapter's, verse's or passage's talk (or the quiz on one); null when the chapter has no such verse or passage. */
export function bibleScope(place: Extract<TalkPlace, { kind: 'bible' }>, chapter: Chapter, onward: Pericope['parts']): TalkScope | null {
  const chapterTitle = titleOf(place.book, place.chapter);
  if (place.unit === null) return { title: chapterTitle, chapter, verse: null, ...(place.quiz ? { quiz: true } : {}) };
  // one psalm's verse or passage is named 'Psalm 23:1', not 'Psalms 23:1' (mw-fnvjof.17.471)
  const title = titleOfOne(chapterTitle);
  const [first, last] = place.unit.split('-').map(Number);
  let verse: Verse | null | undefined;
  if (last === undefined) verse = chapter.verses.find((v) => v.n === first);
  else {
    const passage = passageAt(chapter.verses, first);
    // a passage that runs into a later chapter is kept under the key that says where it ends ('16-4:1'): it is that pericope, or no passage
    const whole = passage && acrossOf(place.unit) ? withOnward(passage, onward) : passage;
    verse = whole && (acrossOf(place.unit) ? unitIdOf(whole) === place.unit : passage?.last === last) ? passageVerse(whole) : undefined;
  }
  return verse ? { title, chapter, verse, ...(place.quiz ? { quiz: true } : {}) } : null;
}

/** The chapter and verse a passage's key ends at when it runs into a later chapter ('16-4:1' -> 4:1); undefined for a key that ends in its own chapter. */
const acrossOf = (unit: string): { chapter: number; to: number } | undefined => {
  const found = /^\d+-(\d+):(\d+)$/.exec(unit);
  return found ? { chapter: Number(found[1]), to: Number(found[2]) } : undefined;
};
const unitIdOf = (passage: Parameters<typeof passageVerse>[0]): string => unitId(passageVerse(passage));

/** The scope of a talk about a screen (kept under the key it was opened by: the results of a drill are a talk each), or of a talk of its own. */
function plainScope(place: Extract<TalkPlace, { kind: 'screen' | 'free' }>, ref: string): TalkScope {
  if (place.kind === 'screen') {
    // a lesson's talk carries the lesson it is about, so a talk carried on from Conversations is still about that lesson
    const facts = place.lesson ? [{ label: 'Lesson', value: place.lesson.title }, { label: 'Lesson id', value: place.lesson.id }] : [];
    return { title: place.name, chapter: NO_CHAPTER, verse: null, screen: fitScreen({ name: place.name, facts }), kept: ref };
  }
  return {
    title: 'New talk',
    chapter: NO_CHAPTER,
    verse: null,
    free: ref,
    screen: fitScreen({ name: 'A talk with the tutor', facts: [{ label: 'Where', value: 'Started from Share > Lampas; it is not about a screen or a text' }] }),
  };
}

/** What the talk `ref` is about, once it can be drawn: a text's chapter is fetched first. `failed` is a chapter that cannot be had (offline, never read) or a verse it lacks. */
export type TalkScopeState = { status: 'loading' } | { status: 'failed'; title: string; retry: () => void } | { status: 'ready'; scope: TalkScope; book: string; chapter: number };

/** The scope of the talk `ref` names; null for no talk (or a key this app does not make). */
export function useTalkScope(ref: string | null): TalkScopeState | null {
  const place = useMemo(() => (ref ? placeOf(ref) : null), [ref]);
  const [attempt, setAttempt] = useState(0);
  // the chapter fetched for the talk, or the failure, with the key it was fetched for; `onward` is the rest of a pericope that runs into the chapters after it, when the talk's key says it does
  const [fetched, setFetched] = useState<{ key: string; chapter: Chapter | null; onward: Pericope['parts'] } | null>(null);
  const bible = place?.kind === 'bible' ? place : null;
  // a pericope across a chapter end is fetched with its later chapters, so its unit is in the key (a unit that ends in its own chapter is not: the chapter is what is fetched)
  const key = bible ? `${bible.book}.${bible.chapter}.${attempt}${bible.unit && acrossOf(bible.unit) ? `.${bible.unit}` : ''}` : null;
  useEffect(() => {
    if (!bible || !key) return;
    let current = true;
    const across = bible.unit !== null && acrossOf(bible.unit) !== undefined;
    loadChapter(bible.book, bible.chapter)
      .then(async (chapter) => {
        // the pericope's later chapters, fetched as it asks for them (src/data/passage.ts loadPericope); a chapter that cannot be had leaves the key without a passage
        const first = bible.unit ? Number(bible.unit.split('-')[0]) : 0;
        const loaded = across ? await loadPericope((c) => (c === chapter.chapter ? Promise.resolve(chapter) : loadChapter(bible.book, c)), chapter.chapter, first) : undefined;
        return { chapter, onward: loaded ? loaded.pericope.parts.slice(1) : [] };
      })
      .then(
        ({ chapter, onward }) => current && setFetched({ key, chapter, onward }),
        () => current && setFetched({ key, chapter: null, onward: [] }),
      );
    return () => {
      current = false;
    };
    // the key names the book, the chapter, the attempt and a pericope's end
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return useMemo((): TalkScopeState | null => {
    if (!place || !ref) return null;
    if (place.kind !== 'bible') return { status: 'ready', scope: plainScope(place, ref), book: '', chapter: 0 };
    const retry = (): void => setAttempt((n) => n + 1);
    if (fetched?.key !== key) return { status: 'loading' };
    const scope = fetched.chapter ? bibleScope(place, fetched.chapter, fetched.onward) : null;
    if (!scope) return { status: 'failed', title: titleOf(place.book, place.chapter), retry };
    return { status: 'ready', scope, book: place.book, chapter: place.chapter };
  }, [place, ref, fetched, key]);
}
