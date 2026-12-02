// src/ChapterPicker.tsx — the bottom sheet the Reader's title opens (mw-5r3p30.60): the 66 books of the Bible in canonical order (Genesis to Revelation) in a box of their own with a
// search field (a long list is a widget, docs/pwa-best-practices.md section 8), then, for the book he taps, a grid of its chapters (the counts of the New Testament come from
// data/index.json, those of the Old from src/data/books.ts). A tap on a chapter, of either testament, opens it in the Reader as a new Back step; the phone's Back, Done, Escape, a swipe down
// or a tap outside closes the picker (src/ui/sheetBack.ts). An Old Testament chapter is read in English (mw-uqlxea.2, docs/layout/reader.md 'An Old Testament chapter (English only)'); Read in Logos and Listen in Audible
// are on the Verse view a verse, a passage or the chapter opens (In Logos, Listen), not here and not at the chapter's foot (mw-5r3p30.1008).
// In choose mode (mw-umv8sp.3: the return sheet's Pick it myself, src/plan/WhereDidYouGetTo.tsx) a tap on any chapter, of either testament, hands it to `onChoose` and
// opens nothing. `heading` names the sheet in that mode ('Where are you starting?', src/plan/StartPlan.tsx).
// A book he has left shows, beside its name, a grey 'ch N' button: it opens the chapter last read at once (mw-5r3p30.1257); the name opens the grid.
// With the Reading plan on and a plan started (mw-umv8sp.5) every grid outlines the next chapter (an accent outline, data-next); a chapter done looks like any other, with no ✓ and
// no dimming (his feedback, mw-5r3p30.679: 'They are confusing.'): `marks` is the plan as src/plan/usePlan.ts reads it; `showPlan` false (StartPlan) draws none, as the plan being started has no next yet.
// The search takes a reference as well as a name (mw-5r3p30.622, src/nav/parseReference.ts readPlace, the one reader of a typed place): 'John 18:36' (Enter, or the Go to row)
// opens John 18 in the Reader with verse 36 brought to the top of the reading area (mw-5r3p30.678, not its Verse view), 'Ps 23' opens Psalms 23, 'John 99' says 'John has 21 chapters'; a book's name alone still filters the list.
import { Fragment, useEffect, useRef, useState } from 'react';
import { bookOf, isHebrewBook } from './data/books';
import { booksInOrder, getOtOrder, seamLabel, seamsOfBook, setOtOrder, tanakhPartOf, type OtOrder, type Seam } from './data/canonOrder';
import type { PlanChapter } from './data/plans';
import { type BookIndex, forgetCanonIndex, loadIndex } from './data/chapter';
import { getBookOpens, getLastChapters, type OpenChapter } from './data/readerChapter';
import { keyOf } from './data/repositories/readingPlan';
import { bookPart, readPlace, type PlaceRead } from './nav/parseReference';
import { bringVerse, openAtVerse } from './nav/readerRequest';
import { navigate, openReader } from './nav/route';
import { useStillLoading } from './reader/useStillLoading';
import { usePlan, type PlanView } from './plan/usePlan';
import { verseNumbersSetting } from './settings/definitions/verseNumbers';
import { useSetting } from './settings/store';
import { focusQuietly } from './ui/focus';
import { type ListItem, matching, matchingInOrder, matchingInOrderExactly } from './ui/listFilter';
import { DialogAskTutor } from './AskTutor';
import { OtOrderInfo } from './OtOrderInfo';
import { SeamNote, StitchMark } from './SeamNote';
import { useSheetTalk } from './tutor/sheetTalk';
import { useSheetBack } from './ui/sheetBack';
import { useEscapeToClose, useSheetDrag } from './ui/sheetDrag';

const ITEMS: Record<OtOrder, ListItem[]> = {
  christian: booksInOrder('christian').map((b) => ({ id: b.code, name: b.name })),
  jewish: booksInOrder('jewish').map((b) => ({ id: b.code, name: b.name })),
};

/** How well a book's name fits what he typed, as listFilter's matchingInOrder tiers them: 0 the name starts with it, 1 holds it, 2 holds its letters in order and a word starts
 *  with the first, 3 holds its letters in order, 4 not at all (a slip away, or no match). */
function tierOf(name: string, typed: string): number {
  const squash = (t: string) => t.toLocaleLowerCase().replace(/[\s.]/g, '');
  const q = squash(typed);
  const n = squash(name);
  if (n.startsWith(q)) return 0;
  if (n.includes(q)) return 1;
  let at = 0;
  for (const letter of n) if (letter === q[at]) at += 1;
  if (at < q.length) return 4;
  return name.toLocaleLowerCase().split(/[\s.-]+/).some((w) => w.startsWith(q[0])) ? 2 : 3;
}

/** The books listFilter listed for `typed`, the book he opens more often first within each tier of match (a stable sort: ties and an empty search keep the list's order).
 *  A list that holds a book which does not fit (the slips fallback) is left as it came, as it is ordered by closeness. */
function byUse(shown: readonly ListItem[], typed: string, opens: Readonly<Record<string, number>>): ListItem[] {
  if (typed.trim() === '' || shown.some((b) => tierOf(b.name, typed) === 4)) return [...shown];
  return shown
    .map((b, i) => ({ b, i, tier: tierOf(b.name, typed), n: opens[b.id] ?? 0 }))
    .sort((a, b) => a.tier - b.tier || b.n - a.n || a.i - b.i)
    .map((r) => r.b);
}

/** How a chapter of the plan is marked: only the next one, outlined and said to a screen reader as the button's description. A chapter done is not marked. */
function markOf(marks: PlanView | undefined, code: string, chapter: number): { attrs: Record<string, string>; ring: string; description?: string } {
  if (marks?.next && keyOf(marks.next) === keyOf({ code, chapter })) return { attrs: { 'data-next': '' }, ring: 'ring-2 ring-inset ring-accent', description: 'Next in your plan' };
  return { attrs: {}, ring: '' };
}

/** One chapter number in a grid: 48 px, the chapter he is in filled, the next chapter of the plan outlined. */
function ChapterButton({ code, n, here, last, seam, marks, onPick }: { code: string; n: number; here?: boolean; last?: boolean; seam?: boolean; marks: PlanView | undefined; onPick: () => void }) {
  const mark = markOf(marks, code, n);
  // the chapter he was last on in a book he has left: a quiet dotted accent outline and a word for a screen reader, never the open chapter's fill (mw-5r3p30.1146)
  const lastRead = last && !here;
  return (
    <button
      type="button"
      data-chapter={n}
      {...mark.attrs}
      {...(lastRead ? { 'data-last-read': '' } : {})}
      {...(seam ? { 'data-seam-chapter': '' } : {})}
      aria-label={lastRead ? `Chapter ${n}, last read` : `Chapter ${n}`}
      aria-description={[mark.description, seam ? 'At a seam of the Tanakh' : undefined].filter(Boolean).join('. ') || undefined}
      aria-current={here ? 'true' : undefined}
      onClick={onPick}
      className={`relative min-h-12 rounded-xl border text-lg font-medium ${here ? 'border-accent bg-accent text-accent-fg' : `bg-surface ${lastRead ? 'border-dashed border-accent' : 'border-line'} ${mark.ring}`}`}
    >
      {n}
      {seam ? <StitchMark className="absolute right-1 top-1 h-3 w-3 opacity-70" /> : null}
    </button>
  );
}

/** The chapter numbers of one book: a grid of 48 px buttons. */
function Chapters({ code, current, last, seams, marks, onPick }: { code: string; current: OpenChapter; last: number | undefined; seams: readonly Seam[]; marks: PlanView | undefined; onPick: (chapter: number) => void }) {
  const [index, setIndex] = useState<BookIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (isHebrewBook(code)) return;
    let live = true;
    loadIndex().then(
      (i) => live && (setFailed(false), setIndex(i)),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [attempt, code]);
  // the Old Testament's counts are in the bundle (src/data/books.ts); the New Testament's come from the index
  const count = isHebrewBook(code) ? bookOf(code)?.chapters : index?.books.find((b) => b.code === code)?.chapters;
  // 'Loading chapters…' that goes on 8 s says so and offers Try again; the fetch itself is given up on at 30 s (mw-5r3p30.846)
  const still = useStillLoading(count === undefined && !failed);
  const tryAgain = () => {
    forgetCanonIndex();
    setAttempt((n) => n + 1);
  };
  if ((failed || still) && count === undefined) {
    return (
      <div role={failed ? 'alert' : 'status'} className="px-1 pt-2">
        <p className="text-base">{failed ? 'Could not load the list of chapters.' : 'Still loading the list of chapters.'}</p>
        <button type="button" onClick={tryAgain} className="mt-3 min-h-12 rounded-xl bg-accent px-6 text-base font-medium text-accent-fg">
          Try again
        </button>
      </div>
    );
  }
  if (count === undefined) {
    return (
      <p role="status" className="px-1 pt-2 text-muted">
        Loading chapters…
      </p>
    );
  }
  const atSeam = (n: number) => seams.some((s) => [s.before, s.after].some((side) => side.code === code && side.chapters.includes(n)));
  return (
    <>
      {seams.map((s) => (
        <SeamNote key={s.id} seam={s} className="mx-1 mb-2" />
      ))}
      <div role="group" aria-label={`${bookOf(code)?.name} chapters`} className="grid grid-cols-4 gap-2 px-1 pt-1">
        {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
          <ChapterButton key={n} code={code} n={n} here={current.book === code && current.chapter === n} last={last === n} seam={atSeam(n)} marks={marks} onPick={() => onPick(n)} />
        ))}
      </div>
    </>
  );
}

export function ChapterPicker({
  current,
  onClose,
  onChoose,
  heading,
  showPlan = true,
}: {
  current: OpenChapter;
  onClose: () => void;
  onChoose?: (chapter: PlanChapter) => void;
  heading?: string;
  showPlan?: boolean;
}) {
  const plan = usePlan();
  const marks = showPlan ? plan?.started : undefined;
  const [book, setBook] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  // the chapter last open in each book, read as the sheet opens: the Reader keeps it (setOpenChapter). Choose mode (a plan's place) is not about where he read, so it shows none.
  const [lastRead] = useState(() => (onChoose ? {} : getLastChapters()));
  // how often he has opened a chapter of each book, read as the sheet opens; in choose mode (a plan's place) the list is not about what he reads, so it ranks by none
  const [opens] = useState(() => (onChoose ? {} : getBookOpens()));
  /** A book he has left and has a last chapter in: the row says which, quietly. The book he is in has the chapter open and says it by its colour. */
  const wasRead = (code: string) => code !== current.book && lastRead[code] !== undefined;
  // the order the Old Testament is listed in (mw-fnvjof.17.373): Christian or the Tanakh's, kept on this phone; the (i) opens a blurb over the sheet
  const [order, setOrder] = useState<OtOrder>(getOtOrder);
  const [info, setInfo] = useState(false);
  // the book whose seam note is open under its row: a tap on its stitch mark opens it, another puts it away (mw-fnvjof.17.376)
  const [seamOpen, setSeamOpen] = useState<string | null>(null);
  const chooseOrder = (next: OtOrder) => {
    setOrder(next);
    setOtOrder(next);
  };
  const { drag, handle } = useSheetDrag(onClose);
  // Escape closes the blurb first, then the sheet
  useEscapeToClose(onClose, !info);
  useSheetBack(onClose);
  const box = useRef<HTMLDivElement>(null);
  // The search field has the focus when the sheet opens and when the books come back from a chapter grid, so the keyboard is up and ready to type (mw-5r3p30.711).
  // Not a ref callback: useSheetBack, above, moves focus to the heading once the sheet has mounted, and this effect runs after it, still inside the tap that opened the sheet.
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!book) focusQuietly(search.current);
  }, [book]);
  // The list opens with the book he is in at the middle of the box (moving this box and nothing else).
  useEffect(() => {
    const list = box.current;
    const row = list?.querySelector<HTMLElement>(`[data-book="${current.book}"]`);
    if (list && row) list.scrollTop = Math.max(0, row.offsetTop - list.clientHeight / 2 + row.offsetHeight / 2);
  }, [current.book]);

  // a place in the Apocrypha is read (readPlace) but Lampas holds no text of it and the picker lists 66 books: it is no place here, only the tutor's link takes him there
  // Verse numbers: Jewish reads a typed Old Testament place in the Hebrew Bible's numbers (mw-fnvjof.17.375): 'Malachi 3:19' is Malachi 4:1
  const verseNumbers = useSetting(verseNumbersSetting) ?? verseNumbersSetting.default;
  const read = readPlace(query, verseNumbers);
  const typed: PlaceRead = read.kind === 'place' && read.testament === 'ap' ? { kind: 'none' } : read;
  // a name filters by its letters in order, names that start with it first; a start that fits more than one book ('J 3') is no place and lists the books it fits
  // and when none does, the books one slip away ('mwt' lists Matthew, mw-fnvjof.17.8); a place or a chapter the book lacks keeps the exact filter, so that 'jo 3' lists no book beside its Go to row
  // among books that fit equally well, the one he opens more often comes first (mw-5r3p30.1147)
  const shown =
    typed.kind === 'none'
      ? byUse(matchingInOrder(ITEMS[order], bookPart(query)), bookPart(query), opens)
      : byUse(matchingInOrderExactly(ITEMS[order], query), query, opens);
  // In Jewish order, with nothing typed, a heading stands where each part of the Tanakh begins and where the New Testament does (mw-fnvjof.17.373); a search lists its matches alone
  const partStarts = new Map<string, { heading: string; letter?: string }>();
  if (order === 'jewish' && typed.kind === 'none' && query.trim() === '') {
    let last: string | undefined;
    for (const b of shown) {
      const part = tanakhPartOf(b.id);
      const key = part?.id ?? 'nt';
      if (key !== last) partStarts.set(b.id, part ? { heading: part.heading, letter: part.letter } : { heading: 'New Testament' });
      last = key;
    }
  }
  const preface = !onChoose && matching([{ id: 'preface', name: 'Preface' }], query).length > 0;
  const name = book ? bookOf(book)?.name : undefined;
  // z-10 and drawn after the Talk sheet, so a Talk drawn inside this layer is what stands in front: the ? asks about the chapter he is reading, the book he has opened and what he typed (mw-5r3p30.953, mw-5r3p30.1122)
  const ask = useSheetTalk({
    name: 'Choose a chapter',
    facts: [
      { label: onChoose ? 'Place now' : 'Reading now', value: current.title },
      { label: 'Choosing for', value: heading ?? '' },
      { label: 'Book opened', value: name ?? '' },
      { label: 'Searching for', value: query.trim() },
    ],
    suggestions: ['Where in the Bible should I read next?', 'Which book would you start with, and why?'],
  });
  // a chapter of `code` (the book whose grid is open, or the book whose 'ch N' he tapped in the list)
  const pick = (chapter: number, code: string | null = book) => {
    if (!code) return;
    if (onChoose) return onChoose({ code, chapter });
    // The open chapter again is only a close; another is a new Back step (the picker's own entry stays beneath it and Back skips it).
    if (code === current.book && chapter === current.chapter) onClose();
    else openReader({ book: code, chapter });
  };
  // What he typed is a place: a chapter of the New Testament opens in the Reader (a verse, or a range, brought to the top, src/reader/useBringVerse.ts), one of the Old
  // opens its book with the chapter chosen; in choose mode the chapter is handed over.
  const goTo = (place: Extract<PlaceRead, { kind: 'place' }>) => {
    if (onChoose) return onChoose({ code: place.book, chapter: place.chapter });
    const { book: code, chapter, verse } = place;
    const here = code === current.book && chapter === current.chapter;
    if (verse === undefined) return here ? onClose() : openReader({ book: code, chapter });
    // a verse (or a range, which starts at its first verse) is a place in the Bible, not a request for its Verse view (mw-5r3p30.678): the Reader opens on the chapter
    // with the verse brought to the top and the rest above and below it. The chapter he is in is not opened again, so the picker is closed by hand.
    if (here) {
      onClose();
      bringVerse(code, chapter, verse);
    } else openAtVerse(code, chapter, verse);
  };
  const placeName = (place: Extract<PlaceRead, { kind: 'place' }>): string => {
    const named = bookOf(place.book)?.name ?? place.book;
    // the place as he typed it: in the Hebrew numbers the Go to row says them, though it opens Lampas's verse
    const as = place.hebrew ?? place;
    return `${named} ${as.chapter}${as.verse === undefined ? '' : `:${as.verse}`}`;
  };

  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-end">
      <div data-testid="sheet-backdrop" aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-black/60" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={heading ?? 'Choose a chapter'}
        style={{ transform: drag ? `translateY(${drag}px)` : undefined }}
        className="relative flex h-[85dvh] flex-col rounded-t-2xl border-t border-line bg-surface"
      >
        <div data-testid="sheet-handle" {...handle} className="relative flex shrink-0 touch-none flex-col items-center px-4 pt-2">
          <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-line" />
          <div className="flex min-h-12 w-full items-center gap-2">
            {book ? (
              <button type="button" onClick={() => setBook(null)} className="min-h-11 shrink-0 rounded-lg pr-2 text-base font-medium text-accent">
                ‹ Books
              </button>
            ) : null}
            <h2 className="min-w-0 flex-1 break-words text-xl font-semibold">{name ?? heading ?? 'Choose a book'}</h2>
            <button type="button" onClick={onClose} className="min-h-11 min-w-11 shrink-0 rounded-lg px-3 text-base font-medium text-accent">
              Done
            </button>
          </div>
        </div>
        {book ? null : (
          <form
            className="shrink-0 border-t border-line px-4 pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.kind === 'place') goTo(typed);
            }}
          >
            <input
              type="search"
              ref={search}
              value={query}
              placeholder="Search 66 books or type John 18:36"
              aria-label="Search books"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="search"
              onChange={(e) => {
                setQuery(e.target.value);
                // the list opened centred on his book: what he types brings the first matches to the top of the box, not above the field (mw-5r3p30.1118)
                if (box.current) box.current.scrollTop = 0;
              }}
              className="min-h-12 w-full rounded-lg border border-line bg-surface px-3 text-base text-fg"
            />
          </form>
        )}
        <div
          ref={box}
          data-testid="chapter-picker-box"
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1rem+var(--lp-end-inset))] pt-2"
        >
          {book ? (
            <Chapters code={book} current={current} last={lastRead[book]} seams={order === 'jewish' ? seamsOfBook(book) : []} marks={marks} onPick={(n) => pick(n)} />
          ) : (
            <>
          {/* the Old Testament's order (mw-fnvjof.17.373): at the top of the list, not pinned, so a phone turned sideways or at 200% text keeps its list (mw-fnvjof.17.379);
              two lines: the label with the (i), then the toggle across the sheet, as 'Christian' and 'Jewish' at 200% do not fit beside them */}
          <div data-ot-order className="mb-3">
            <div className="flex items-center gap-2">
              <span id="ot-order-label" className="min-w-0 flex-1 text-sm text-muted">
                Old Testament order
              </span>
              <button
                type="button"
                data-ot-order-info
                aria-label="About the two orders"
                onClick={() => setInfo(true)}
                className="flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-lg text-base font-medium text-accent"
              >
                <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full border border-accent text-sm">
                  i
                </span>
              </button>
            </div>
            <div role="group" aria-labelledby="ot-order-label" className="flex rounded-lg border border-line p-0.5">
              {(['christian', 'jewish'] as const).map((o) => (
                <button
                  key={o}
                  type="button"
                  data-ot-order-choice={o}
                  aria-pressed={order === o}
                  onClick={() => chooseOrder(o)}
                  className={`min-h-11 min-w-0 flex-1 rounded-md px-2 text-base font-medium ${order === o ? 'bg-accent text-accent-fg' : 'text-fg'}`}
                >
                  {o === 'christian' ? 'Christian' : 'Jewish'}
                </button>
              ))}
            </div>
          </div>
              {preface ? (
                <button
                  type="button"
                  data-preface
                  aria-label="Preface"
                  onClick={() => navigate('preface')}
                  className="mb-3 flex min-h-12 w-full items-center justify-between gap-2 rounded-lg border border-line px-3 text-left text-lg"
                >
                  <span>Preface</span>
                  <span className="shrink-0 text-sm font-medium text-muted">About the text</span>
                </button>
              ) : null}
              {typed.kind === 'place' ? (
                <button
                  type="button"
                  data-go-to
                  onClick={() => goTo(typed)}
                  className="mb-3 flex min-h-12 w-full items-center justify-between gap-2 rounded-lg border border-accent px-3 text-left text-lg font-medium text-accent"
                >
                  <span>{`Go to ${placeName(typed)}`}</span>
                </button>
              ) : null}
              {typed.kind === 'bad' ? (
                <p role="status" className="px-1 py-3 text-base">
                  {typed.message}
                </p>
              ) : null}
              {shown.length === 0 ? (
                preface || typed.kind !== 'none' ? null : <p className="px-1 py-3 text-base text-muted">No book matches</p>
              ) : (
                <div role="group" aria-label="Books" className="rounded-lg border border-line">
                  {shown.map((b) => (
                    <Fragment key={b.id}>
                      {partStarts.get(b.id) ? (
                        <h3 data-part-heading={partStarts.get(b.id)?.heading} className="flex items-baseline justify-between gap-2 border-t border-line bg-accent/10 px-3 py-2 text-base font-semibold first:border-t-0">
                          <span>{partStarts.get(b.id)?.heading}</span>
                          {partStarts.get(b.id)?.letter ? (
                            <span aria-hidden="true" className="text-sm font-medium text-muted">
                              {partStarts.get(b.id)?.letter}
                            </span>
                          ) : null}
                        </h3>
                      ) : null}
                      {/* a row is two sibling buttons, never one inside the other (mw-5r3p30.1257): the name opens the chapter grid, the grey 'ch N' opens the chapter last read at once */}
                      <div data-book-row={b.id} className="flex items-stretch border-t border-line first:border-t-0">
                      <button
                        type="button"
                        data-book={b.id}
                        aria-current={b.id === current.book ? 'true' : undefined}
                        onClick={() => setBook(b.id)}
                        className={`flex min-h-12 min-w-0 flex-1 items-center py-1 pl-3 text-left text-lg ${wasRead(b.id) ? 'pr-2' : 'pr-3'} ${b.id === current.book ? 'font-semibold text-accent' : ''}`}
                      >
                        <span data-book-name>{b.name}</span>
                      </button>
                      {wasRead(b.id) ? (
                        <button
                          type="button"
                          data-last-chapter
                          aria-label={`Open ${b.name} ${lastRead[b.id]}, last read`}
                          onClick={() => pick(lastRead[b.id], b.id)}
                          className="min-h-12 min-w-12 shrink-0 px-3 text-sm text-muted"
                        >{`ch ${lastRead[b.id]}`}</button>
                      ) : null}
                      {order === 'jewish' && seamsOfBook(b.id).length > 0 ? (
                        <button
                          type="button"
                          data-seam-mark
                          aria-label={seamLabel(seamsOfBook(b.id)[0])}
                          aria-expanded={seamOpen === b.id}
                          onClick={() => setSeamOpen(seamOpen === b.id ? null : b.id)}
                          className="flex min-h-12 min-w-12 shrink-0 items-center justify-center text-accent"
                        >
                          <StitchMark />
                        </button>
                      ) : null}
                      </div>
                      {order === 'jewish' && seamOpen === b.id ? seamsOfBook(b.id).map((s) => <SeamNote key={s.id} seam={s} className="mx-2 mb-2" />) : null}
                    </Fragment>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {info ? <OtOrderInfo onClose={() => setInfo(false)} /> : null}
      <DialogAskTutor {...ask} />
    </div>
  );
}
