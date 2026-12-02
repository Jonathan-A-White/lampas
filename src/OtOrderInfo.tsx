// src/OtOrderInfo.tsx — the sheet the (i) beside Choose a book's Christian | Jewish toggle opens (mw-fnvjof.17.373): a plain blurb for a Christian on why the Hebrew Bible lists the same books in another order.
// It ends with the seams (src/SeamNote.tsx) in a line each. Done, Back, Escape, a swipe down or a tap outside close it (src/ui/sheetBack.ts); it is drawn over the picker (z-20, the picker is z-10), so the picker's own Escape waits while it is open.
import { SEAMS } from './data/canonOrder';
import { SeamNote } from './SeamNote';
import { useNoDoor } from './tutor/door';
import { focusOnMount } from './ui/focus';
import { useSheetBack } from './ui/sheetBack';
import { useEscapeToClose, useSheetDrag } from './ui/sheetDrag';

/** The blurb's paragraphs, Plain words, no claim beyond the order. */
const OT_ORDER_BLURB: readonly string[] = [
  'The same books, in a different order. Your Bible lists the Old Testament from Genesis to Malachi. The Hebrew Bible lists the same books in three parts.',
  "The three parts are the Torah (the Law: Genesis to Deuteronomy), the Nevi'im (the Prophets: Joshua to Malachi, the history books and the prophets together) and the Ketuvim (the Writings: Psalms to Chronicles). Take the first letters of the three, Ta, Na, Kh, and you have TaNaKh, the Jewish name for the Old Testament.",
  "So the Hebrew Bible ends with Chronicles, not Malachi. Jesus' words in Luke 11:51, 'from the blood of Abel to the blood of Zechariah', reach across all of it: Abel is killed in Genesis, the first book, and Zechariah in 2 Chronicles, the last.",
  'Lampas keeps all 39 books as you know them (Samuel, Kings and Chronicles stay two books each). Only the order of the list changes.',
];

export function OtOrderInfo({ onClose }: { onClose: () => void }) {
  const { drag, handle } = useSheetDrag(onClose);
  useEscapeToClose(onClose);
  useSheetBack(onClose);
  // plain note: nothing on it to ask about, and the picker beneath keeps the ?
  useNoDoor();
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-end">
      <div data-testid="sheet-backdrop" aria-hidden="true" onClick={onClose} className="lp-fade-in absolute inset-0 bg-black/60" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="The Jewish order of the Old Testament"
        style={{ transform: drag ? `translateY(${drag}px)` : undefined }}
        className="lp-sheet-in relative flex max-h-[85dvh] flex-col rounded-t-2xl border-t border-line bg-surface px-4 pb-[calc(1rem+var(--lp-bar-inset))]"
      >
        <div data-testid="sheet-handle" {...handle} className="flex touch-none flex-col items-center pt-2">
          <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-line" />
          <div className="flex min-h-12 w-full items-center gap-2">
            <h2 className="min-w-0 flex-1 title-wrap text-xl font-semibold">Two orders, one Old Testament</h2>
            <button type="button" ref={focusOnMount} onClick={onClose} className="min-h-11 min-w-11 shrink-0 rounded-lg px-3 text-base font-medium text-accent">
              Done
            </button>
          </div>
        </div>
        <div data-ot-order-blurb className="min-h-0 flex-1 space-y-3 overflow-y-auto pb-2 pt-1 text-base">
          {OT_ORDER_BLURB.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {/* the seams (mw-fnvjof.17.376): where one part meets the next, and what stitches them; Choose a book marks them in the Jewish order */}
          <h3 className="pt-1 text-base font-semibold">Where the parts are stitched together</h3>
          <p>In the Jewish order the parts meet at three joins, each with words that echo across it. Choose a book marks these places with a stitch.</p>
          {SEAMS.map((s) => (
            <SeamNote key={s.id} seam={s} />
          ))}
        </div>
      </div>
    </div>
  );
}
