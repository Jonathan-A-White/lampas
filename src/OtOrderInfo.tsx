// src/OtOrderInfo.tsx — the sheet the (i) beside Settings > Reading > Book order opens (mw-fnvjof.17.373, moved from Choose a book by mw-fnvjof.17.385): a plain blurb on why the Hebrew Bible and the Christian Old Testament list the same books in their two orders, each given its paragraph, about as long as the other.
// It ends with the seams (src/SeamNote.tsx) in a line each. Done, Back, Escape, a swipe down or a tap outside close it (src/ui/sheetBack.ts); it is drawn over Settings (z-20), whose own Escape waits while it is open.
import { SEAMS } from './data/canonOrder';
import { NoteText, SeamNote } from './SeamNote';
import { useNoDoor } from './tutor/door';
import { focusOnMount } from './ui/focus';
import { useSheetBack } from './ui/sheetBack';
import { useEscapeToClose, useSheetDrag } from './ui/sheetDrag';

/** The blurb's opening: the same books, a different order. */
export const OT_ORDER_INTRO =
  'The same 39 books, in a different order. Your Bible lists the Old Testament from Genesis to Malachi. The Hebrew Bible lists the same books in three parts. Neither order is wrong: each was made by people who knew these books well, for a reason.';

/** Why the Hebrew Bible runs Torah, Nevi'im, Ketuvim (ending with Chronicles). Pinned by tests/unit/ot-order-blurb.test.tsx to be about as long as CHRISTIAN_ORDER_PARAGRAPH. */
export const JEWISH_ORDER_PARAGRAPH =
  "The Hebrew Bible is arranged by the part each book played in Israel's life. First the Torah (the Law, Genesis to Deuteronomy): the five books of Moses, the foundation that everything else rests on. Then the Nevi'im (the Prophets): Joshua, Judges, Samuel and Kings, the story of the land told as the prophets told it, and then the prophets who spoke to the nation. Last the Ketuvim (the Writings): the Psalms, the wisdom books and the later histories. Take the first letters of the three parts, Ta, Na, Kh, and you have TaNaKh, the Jewish name for the Old Testament. It ends with Chronicles, not Malachi, which is why Luke 11:51 (\u201Cfrom the blood of Abel to the blood of Zechariah\u201D) reaches across all of it: Abel is killed in Genesis, the first book, and Zechariah in 2 Chronicles, the last.";

/** Why the Christian Old Testament runs law, history, poetry and wisdom, prophets (ending with Malachi before the Gospels). */
export const CHRISTIAN_ORDER_PARAGRAPH =
  "The Christian order follows the Greek Septuagint, the Old Testament the first Christians read, which grouped the books by the kind of writing they are. First the Law (Genesis to Deuteronomy). Then the history books, from Joshua to Esther, so the story of Israel runs in order from the land to the exile and the return, with Ruth placed after Judges, where its story is set. Then the poetry and wisdom books, Job to the Song of Solomon. Last the prophets, Isaiah to Malachi, with Daniel among them. The books read as one story running forward in time, and the prophets leave it looking ahead: Malachi closes with the promise of one who comes before the Lord, and the Gospels follow at once. That is why the Old Testament ends with Malachi, and the New Testament opens straight after it, with the one the prophets pointed to.";

/** The closing paragraph: what Lampas does with either order. */
export const OT_ORDER_OUTRO = 'Lampas keeps all 39 books as you know them (Samuel, Kings and Chronicles stay two books each). Only the order of the list changes. Choose it in Settings under Book order, or hold the book name at the top of the Reader.';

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
        aria-label="The two orders of the Old Testament"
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
          <p>{OT_ORDER_INTRO}</p>
          <h3 className="pt-1 text-base font-semibold">Why the Hebrew Bible runs Torah, Nevi&rsquo;im, Ketuvim</h3>
          <p data-ot-order-why="jewish"><NoteText text={JEWISH_ORDER_PARAGRAPH} /></p>
          <h3 className="pt-1 text-base font-semibold">Why the Christian Old Testament runs law, history, poetry, prophets</h3>
          <p data-ot-order-why="christian">{CHRISTIAN_ORDER_PARAGRAPH}</p>
          <p>{OT_ORDER_OUTRO}</p>
          {/* the seams (mw-fnvjof.17.376): where one part meets the next, and what stitches them; Choose a book marks them in the Jewish order */}
          <h3 className="pt-1 text-base font-semibold">Where the parts are stitched together</h3>
          <p>In the Jewish order the parts meet at three joins, each with words that echo across it. Choose a book marks these places with a stitch when Book order is Jewish.</p>
          {SEAMS.map((s) => (
            <SeamNote key={s.id} seam={s} />
          ))}
        </div>
      </div>
    </div>
  );
}
