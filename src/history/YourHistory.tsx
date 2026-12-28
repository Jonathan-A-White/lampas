// src/history/YourHistory.tsx — History is his (mw-fi2wq9i.12, the vault's plans/lampas-history-2026-12-23/design.md): the menu at the top of History (Download, Bring in a file, Pause, Delete a stop
// or a day, Delete everything), the sheet that deletes a place he tapped or its day, and the two lines that say History is paused or a place is being picked. The file is src/history/file.ts's;
// every change goes through live.ts editHistory, so the recorder never writes back what went. A delete that takes a visit away makes the talks forget their answers from History (mw-fi2wq9i.76) and holds from the tutor the lines those answers wrote (mw-fi2wq9i.85).
import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { downloadSeam } from '../audio/clip';
import { bookOf } from '../data/books';
import type { HistoryPlace, HistoryStop } from '../data/db';
import { holdHistoryLines } from '../data/repositories/memory';
import { listStops } from '../data/repositories/stops';
import { forgetHistoryAnswers } from '../data/repositories/talks';
import { useNoDoor } from '../tutor/door';
import { readText } from '../ui/readText';
import { useSheetBack } from '../ui/sheetBack';
import { useEscapeToClose } from '../ui/sheetDrag';
import { historyFileName, mergeStops, readHistoryFile, writeHistoryFile, type FileRead } from './file';
import { withoutStops, withoutVisits } from './journey';
import { editHistory, type Edit } from './live';
import { setHistoryPaused, useHistoryPaused } from './paused';
import { headingOfVisits, stayed, titleOfVisits } from './threadLayout';
import { placeName } from './useJourney';
import { spanOf } from './window';

const REFUSED: Record<Extract<FileRead, { ok: false }>['why'], string> = {
  newer: 'That file is from a newer Lampas, so update this one and bring it in again.',
  broken: 'That file is damaged or cut short, so nothing was brought in.',
  other: 'That file is not a Lampas history, so nothing was brought in.',
};
const FAILED = 'The phone would not save that, so your history is as it was.';

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The books of the visits of `stops` that are not in `kept`, a stop's own book with them. */
function booksGone(stops: HistoryStop[], kept: HistoryStop[]): string[] {
  const stay = new Set(kept.flatMap((stop) => stop.visits.map((v) => `${stop.id} ${v.start}`)));
  return stops.flatMap((stop) => {
    const gone = stop.visits.filter((v) => !stay.has(`${stop.id} ${v.start}`));
    return gone.length === 0 ? [] : [stop.place.book, ...gone.map((v) => v.chapter.book)];
  });
}

/** A delete. One that takes a visit away also makes the talks forget the answers made from History, which may name the place (mw-fi2wq9i.76), and holds from the tutor the lines such answers wrote:
 * with `everything` all of them, else those that name a book that went (mw-fi2wq9i.85). */
async function deleteFromHistory(edit: Edit, everything = false): Promise<void> {
  const books = new Set<string>();
  await editHistory((stops) => {
    const kept = edit(stops);
    for (const book of booksGone(stops, kept)) books.add(book);
    return kept;
  });
  if (books.size === 0) return;
  await forgetHistoryAnswers();
  await holdHistoryLines(everything ? undefined : [...books]);
}

const ROW = 'flex min-h-14 w-full shrink-0 flex-col justify-center rounded-xl border border-line px-4 py-2 text-left active:bg-line';
const BUTTON = 'min-h-12 min-w-12 rounded-xl border border-line px-4 font-medium text-accent active:bg-line';

function Row({ label, hint, onClick, bad }: { label: string; hint: string; onClick: () => void; bad?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={ROW}>
      <span className={`text-lg font-medium ${bad ? 'text-bad' : 'text-accent'}`}>{label}</span>{' '}
      <span className="text-sm text-muted">{hint}</span>
    </button>
  );
}

/** A sheet of History's: the phone's Back, Escape, Close and a tap outside close it. */
function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useSheetBack(onClose);
  useEscapeToClose(onClose);
  useNoDoor(); // keeps no door (mw-fi2wq9i.12): a menu of things to do with his history, with nothing on it to ask about
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      <div aria-hidden="true" data-history-backdrop onClick={onClose} className="absolute inset-0 bg-black/60" />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative flex [--lp-panel-max:92dvh] flex-col rounded-t-2xl border-t border-line bg-surface">
        <div className="flex shrink-0 items-center gap-2 px-4 pt-3 pb-2">
          <h2 className="min-w-0 flex-1 text-xl font-semibold wrap-break-word">{title}</h2>
          <button type="button" onClick={onClose} className="min-h-12 min-w-12 shrink-0 rounded-lg px-3 text-base font-medium text-accent active:bg-line">
            Close
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-4 pb-[calc(0.75rem+var(--lp-bar-inset))]">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** What the last thing done came to: said to a screen reader too. */
interface Said {
  words: string;
  bad?: true;
}

/** The menu's sheet. `onChoose`: he wants to pick a stop or a day to delete. */
function Menu({ onClose, onChoose }: { onClose: () => void; onChoose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const paused = useHistoryPaused();
  const [said, setSaid] = useState<Said>();
  /** the question before everything goes: how many places it would take */
  const [asking, setAsking] = useState<number>();
  // one thing at a time: a second tap while a file is being made or read does nothing
  const busy = useRef(false);
  const run = async (work: () => Promise<void>): Promise<void> => {
    if (busy.current) return;
    busy.current = true;
    try {
      await work();
    } catch (error) {
      console.error('History could not do that', error);
      setSaid({ words: FAILED, bad: true });
    } finally {
      busy.current = false;
    }
  };

  const download = () =>
    run(async () => {
      // what is waiting to be written, the time on screen with it, is in the file
      await editHistory((stops) => stops);
      const at = Date.now();
      const name = historyFileName(at);
      downloadSeam.save(name, new Blob([writeHistoryFile(await listStops(), at)], { type: 'application/json' }));
      setSaid({ words: `Saved ${name}.` });
    });

  const bringIn = (file: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!file) return;
    void run(async () => {
      const read = readHistoryFile(await readText(file), (code) => bookOf(code) !== undefined);
      if (!read.ok) return setSaid({ words: REFUSED[read.why], bad: true });
      const { added, updated } = mergeStops(await listStops(), read.stops);
      await editHistory((kept) => mergeStops(kept, read.stops).stops);
      setSaid({ words: added > 0 ? `Brought in ${plural(added, 'place')}.` : updated > 0 ? `Brought in new visits to ${plural(updated, 'place')}.` : 'Nothing new: your history already has all of that file.' });
    });
  };

  const askAll = () =>
    run(async () => {
      await editHistory((stops) => stops);
      setSaid(undefined);
      setAsking((await listStops()).length);
    });
  const deleteAll = () =>
    run(async () => {
      await deleteFromHistory(() => [], true);
      setAsking(undefined);
      setSaid({ words: 'Your history is deleted.' });
    });

  return (
    <Sheet title="Your history" onClose={onClose}>
      {asking === undefined ? (
        <>
          <p className="text-base text-muted">It is kept on this phone only, until you delete it.</p>
          <Row label="Download" hint="A file of it, to keep or to move to another phone" onClick={() => void download()} />
          <Row label="Bring in a file" hint="From another phone. Nothing here is taken away" onClick={() => input.current?.click()} />
          <input ref={input} type="file" accept="application/json,.json" aria-label="History file" tabIndex={-1} className="sr-only" onChange={(e) => bringIn(e.target.files?.[0])} />
          {paused ? (
            <Row label="Go on" hint="History is paused: keep places again" onClick={() => setHistoryPaused(false)} />
          ) : (
            <Row label="Pause" hint="No place is kept until you go on" onClick={() => setHistoryPaused(true)} />
          )}
          <Row label="Delete a stop or a day" hint="You tap the place" onClick={onChoose} />
          <Row label="Delete everything" hint="Asks first" bad onClick={() => void askAll()} />
        </>
      ) : (
        <>
          <p className="text-lg">
            {asking === 0 ? 'There is no place kept to delete.' : `This deletes ${asking === 1 ? 'the 1 place' : `all ${asking} places`} you have opened, with every visit and time kept. Your talks, words and settings stay. It cannot be undone.`}
          </p>
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button type="button" onClick={() => setAsking(undefined)} className={BUTTON}>
              Cancel
            </button>
            {asking === 0 ? null : (
              <button type="button" onClick={() => void deleteAll()} className="min-h-12 min-w-12 rounded-xl bg-bad px-4 font-medium text-canvas">
                Delete everything
              </button>
            )}
          </div>
        </>
      )}
      {said ? (
        <p role={said.bad ? 'alert' : 'status'} className={`text-base wrap-break-word ${said.bad ? 'text-bad' : ''}`}>
          {said.words}
        </p>
      ) : null}
    </Sheet>
  );
}

/** The button at the top of History, and its menu. */
export function YourHistory({ onChoose }: { onChoose: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label="Your history" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-accent active:bg-line">
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width={24} height={24} fill="currentColor">
          <circle cx="5" cy="12" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="19" cy="12" r="2" />
        </svg>
      </button>
      {open ? (
        <Menu
          onClose={() => setOpen(false)}
          onChoose={() => {
            setOpen(false);
            onChoose();
          }}
        />
      ) : null}
    </>
  );
}

/** A stop he tapped to delete, and when the time on it that he tapped began. */
export interface Picked {
  stop: HistoryStop;
  at: number;
}

export function PickedSheet({ picked: { stop, at }, numbering, onClose }: { picked: Picked; numbering?: Parameters<typeof placeName>[1]; onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  const d = new Date(at);
  const two = (n: number): string => String(n).padStart(2, '0');
  const date = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const day = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(at);
  const title = titleOfVisits(stop.place, stop.visits, (place: HistoryPlace) => placeName(place, numbering));
  const heading = headingOfVisits(stop, stop.visits);
  const time = stayed(stop.visits.reduce((ms, v) => ms + v.length, 0)).short;
  const change = (edit: (stops: HistoryStop[]) => HistoryStop[]): void => {
    deleteFromHistory(edit).then(onClose, (error: unknown) => {
      console.error('History could not delete that', error);
      setFailed(true);
    });
  };
  const deleteStop = () => change((stops) => withoutStops(stops, new Set([stop.id])));
  const deleteDay = () => {
    const { from, to } = spanOf({ on: date }, Date.now());
    change((stops) => withoutVisits(stops, (v) => v.start >= from && v.start < to));
  };
  return (
    <Sheet title={title} onClose={onClose}>
      {heading === undefined ? null : <p className="text-base text-muted">{heading}</p>}
      <Row label="Delete this stop" hint={`${plural(stop.visits.length, 'visit')}, ${time}`} bad onClick={deleteStop} />
      <Row label="Delete this day" hint={`Every place opened on ${day}`} bad onClick={deleteDay} />
      <button type="button" onClick={onClose} className={`${BUTTON} self-end`}>
        Cancel
      </button>
      {failed ? (
        <p role="alert" className="text-base text-bad">
          {FAILED}
        </p>
      ) : null}
    </Sheet>
  );
}

const NOTE = 'mt-2 flex shrink-0 items-center gap-3 border-y border-line bg-surface py-2 pr-3 pl-4';

/** History says it is paused, with the way to go on. */
export function PausedNote() {
  return (
    <div className={NOTE}>
      <p role="status" className="min-w-0 flex-1 text-base">
        History is paused: no place is being kept.
      </p>
      <button type="button" onClick={() => setHistoryPaused(false)} className={`${BUTTON} shrink-0`}>
        Go on
      </button>
    </div>
  );
}

/** He is picking a place to delete. */
export function ChoosingNote({ onDone }: { onDone: () => void }) {
  return (
    <div className={NOTE}>
      <p role="status" className="min-w-0 flex-1 text-base">
        Tap a place to delete it, or its day.
      </p>
      <button type="button" onClick={onDone} className={`${BUTTON} shrink-0`}>
        Done
      </button>
    </div>
  );
}
