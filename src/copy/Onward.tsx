// src/copy/Onward.tsx — the chapters drawn on under the chapter shown while a drag to copy runs past its last verse (mw-fnvjof.17.418, src/copy/useCopyDrag.ts): each under its own
// title ('Ezra 8'), its verses set as the Verse view sets a passage (PassageText: the Reader's blocks, face and size, in the view and weave the Reader reads that chapter in), so the
// held range can be seen and marked across the chapter's end. It is text to drag over and no more: nothing in it is tapped, focused or read by a screen reader as a second chapter
// (`inert`); the chapter shown stays the one chapter, and these go when no range holds them and they are out of sight.
import { sourceLanguage } from '../data/chapter';
import type { ReadingLayout } from '../layout/layouts';
import { PassageText } from '../reader/ChapterText';
import type { OnwardChapter } from './useCopyDrag';

const nothing = () => undefined;

export function Onward({ chapters, layout }: { chapters: readonly OnwardChapter[]; layout: ReadingLayout }) {
  return (
    <>
      {chapters.map(({ chapter, read }) => {
        const verses = chapter.verses;
        if (verses.length === 0) return null;
        const title = `${chapter.book} ${chapter.chapter}`;
        return (
          <section key={chapter.chapter} data-onward={chapter.chapter} inert className="px-2 pt-6">
            <h2 data-onward-title lang="en" className="mb-2 font-sans text-lg font-semibold leading-snug text-muted">
              {title}
            </h2>
            <PassageText
              passage={{ heading: title, first: verses[0].n, last: verses[verses.length - 1].n, verses }}
              view={read.view}
              source={sourceLanguage(chapter)}
              layout={layout}
              wovenOf={(verse) => read.woven?.[verses.indexOf(verse)] ?? null}
              reading={null}
              onLook={nothing}
            />
          </section>
        );
      })}
    </>
  );
}
