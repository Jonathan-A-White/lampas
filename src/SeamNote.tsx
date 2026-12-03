// src/SeamNote.tsx — the Tanakh's seams as the app draws them (mw-fnvjof.17.376): the stitch mark, the one-line note of a seam, and the note a Reader chapter at a seam carries at the top of its text.
// A seam is a join of the Jewish order (src/data/canonOrder.ts SEAMS): Deuteronomy 34 | Joshua 1, Malachi 4 | Psalms 1-2, 2 Chronicles 35-36 | Matthew 1. Choose a book marks the books and chapters at a seam in the Jewish
// order only (src/ChapterPicker.tsx), and the Reader shows the note on a seam chapter when the Jewish order is on, never in Christian order.
import { seamAt, type Seam } from './data/canonOrder';
import { useBookOrder } from './settings/useBookOrder';

/** A small stitch: a dashed seam with three short stitches across it. Drawn in the current colour; always aria-hidden, the control or note beside it says it in words. */
export function StitchMark({ className }: { className?: string }) {
  return (
    <svg data-stitch-mark aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className={className}>
      <path d="M8 1.5v13" strokeDasharray="2 2" />
      <path d="M4.5 4.5l7 1.5M4.5 8l7 1.5M4.5 11.5l7 1.5" />
    </svg>
  );
}

/** The note of one seam: the stitch mark and its one line. */
export function SeamNote({ seam, className }: { seam: Seam; className?: string }) {
  return (
    <aside role="note" data-seam-note={seam.id} className={`flex items-start gap-2 rounded-xl border border-line bg-accent/10 px-3 py-2 text-sm ${className ?? ''}`}>
      <StitchMark className="mt-0.5 shrink-0 text-accent" />
      <p className="min-w-0 flex-1">{seam.note}</p>
    </aside>
  );
}

/** The note at the top of a Reader chapter that stands at a seam, when the Jewish order is on; nothing in Christian order or at any other chapter. */
export function ReaderSeamNote({ book, chapter }: { book: string; chapter: number }) {
  const order = useBookOrder();
  const seam = seamAt(book, chapter);
  if (!seam || order !== 'jewish') return null;
  return <SeamNote seam={seam} className="mx-2 mb-2" />;
}
