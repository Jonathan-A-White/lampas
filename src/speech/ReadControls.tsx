// src/speech/ReadControls.tsx — the read-aloud buttons: Read from the top / Read from here in the reader's header, the play
// button on a verse, and the line shown while a reading is going. The header's button is Play while nothing is read; while
// the chapter is read it is Pause and Stop, and while paused Play and Stop. The state is src/speech/readAloud.ts's.
import { oneTap } from '../ui/settle';
import { SWIPE_AWAY_CLASS, SWIPE_HINT_CLASS, SWIPE_LEAVING_CLASS, useSwipeAway } from '../ui/swipeAway';
import type { Place } from './passagePlace';
import { pauseReading, resumeReading, stopReading, type ReadingState } from './readAloud';

const ICON_PATHS = {
  play: 'M8 5v14l11-7L8 5Z',
  stop: 'M6 6h12v12H6V6Z',
  pause: 'M7 5h4v14H7V5Zm6 0h4v14h-4V5Z',
};

export function Icon({ kind }: { kind: 'play' | 'stop' | 'pause' }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
      <path d={ICON_PATHS[kind]} />
    </svg>
  );
}

/** The play button on a verse: reads that verse, and stops it when it is the verse being read. */
export function VersePlay({ playing, onPlay, className }: { playing: boolean; onPlay: () => void; className?: string }) {
  return (
    <button
      type="button"
      data-verse-play
      aria-label="Hear the verse"
      aria-pressed={playing}
      onClick={() => oneTap('verse-play', () => (playing ? stopReading() : onPlay()))}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-accent active:bg-line ${className ?? ''}`}
    >
      <Icon kind={playing ? 'stop' : 'play'} />
    </button>
  );
}

const HEADER_BUTTON = 'flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-accent active:bg-line';

/** The header's reading buttons. Nothing being read (or a talk answer, which has its own Stop): the one Play button, which
 * reads from verse 1 or from the selected verse. While the chapter is read the package's bar (src/speech/SpeakingBarSlot.tsx) has Pause /
 * Resume, Restart and Stop, and the header has none. Only a reading the bar does not hold (the voice was taken by a word said alone, or it
 * waits at the door of the next chapter) keeps Pause or Play, which goes on from the verse it waits at, and Stop. */
export function ReadFromButton({ from, reading, onRead }: { from: number | null; reading: ReadingState; onRead: () => void }) {
  if (reading.status === 'idle' || reading.answer !== null) {
    return (
      <button type="button" aria-label={from === null ? 'Read from the top' : 'Read from here'} onClick={() => oneTap('read-from', onRead)} className={HEADER_BUTTON}>
        <Icon kind="play" />
      </button>
    );
  }
  if (reading.onBar) return null;
  const paused = reading.status === 'paused';
  return (
    <>
      <button type="button" aria-label={paused ? 'Play' : 'Pause'} onClick={() => oneTap('read-from', paused ? resumeReading : pauseReading)} className={HEADER_BUTTON}>
        <Icon kind={paused ? 'play' : 'pause'} />
      </button>
      <button type="button" aria-label="Stop" onClick={() => oneTap('read-from', stopReading)} className={HEADER_BUTTON}>
        <Icon kind="stop" />
      </button>
    </>
  );
}

/** Shown while a reading is going or paused: which verse, and the one line about a missing Greek voice. Its buttons are the
 * header's (ReadFromButton). */
export function ReadingBar({ reading }: { reading: ReadingState }) {
  if (reading.status === 'idle' || reading.answer !== null) return null;
  const paused = reading.status === 'paused';
  return (
    <div className="shrink-0 border-b border-line bg-surface">
      <div role="group" aria-label="Reading" data-reading-bar className="flex items-center gap-2 px-3 py-1">
        <span className="min-w-0 flex-1 truncate chrome-text text-muted">
          {paused ? 'Paused at' : 'Reading'}
          {reading.verse === null ? '' : ` verse ${reading.verse}`}
        </span>
      </div>
      {reading.notice ? (
        <p role="status" className="px-4 pb-2 chrome-small text-muted">
          {reading.notice}
        </p>
      ) : null}
    </div>
  );
}

/** Where he left the chapter (src/speech/passagePlace.ts chapterKey, mw-5r3p30.1239): Resume goes on from that verse, 'From the start' forgets it and reads from verse 1. Drawn while nothing is read. A swipe up on the bar (src/ui/swipeAway.ts) forgets the saved place for good, 'From the start' without the reading (mw-fnvjof.17.399, his word): the bar slides up and fades, then `onForget` clears the place, and it is offered again only after he next listens in the chapter and a new place is saved. A small grab handle on its top edge hints that it can be swiped. */
export function ResumeOffer({ kept, onResume, onStart, onForget }: { kept: Place; onResume: () => void; onStart: () => void; onForget?: () => void }) {
  const { away, leaving, bind } = useSwipeAway(kept.label, onForget);
  if (away) return null;
  return (
    <div
      role="group"
      aria-label="Where you left off"
      data-resume-offer
      data-leaving={leaving ? '' : undefined}
      {...bind}
      className={`relative flex shrink-0 items-center gap-2 border-b border-line bg-surface px-3 py-1 ${SWIPE_AWAY_CLASS} ${leaving ? SWIPE_LEAVING_CLASS : ''}`}
    >
      <span aria-hidden="true" data-swipe-hint className={SWIPE_HINT_CLASS} />
      <button type="button" onClick={() => oneTap('resume-offer', onResume)} className="inline-flex min-h-11 min-w-0 items-center gap-1 rounded-lg px-2 chrome-text font-medium text-accent active:bg-line">
        <span aria-hidden="true">▶</span>
        <span className="truncate">Resume · {kept.label}</span>
      </button>
      <button type="button" onClick={() => oneTap('resume-offer', onStart)} className="inline-flex min-h-11 items-center rounded-lg px-2 chrome-text text-muted underline active:bg-line">
        From the start
      </button>
    </div>
  );
}
