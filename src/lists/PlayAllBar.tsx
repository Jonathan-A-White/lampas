// src/lists/PlayAllBar.tsx — Play all (mw-9q8wp1.5) for a verse list (VerseListScreen.tsx) and the Share sheet's Bible references (share/ShareReferences.tsx): 'Play all' reads every reference
// in the order shown through the passage player (src/speech/passagePlayer.ts), in the language the Reader reads in; an Old Testament reference is announced as skipped and the player goes on.
// Where he stopped is kept (src/speech/passagePlace.ts, mw-5r3p30.1236) for a list that has a `placeKey`: the button then reads 'Resume · <reference>:<verse>' and goes on from there, with a small
// 'From the start' beside it; the end of the list clears the place, and so does a swipe up on the Resume row (it forgets the place for good, until he next listens there); leaving the screen keeps it.
// 'Follow along' (mw-zbgo4ep.72, src/speech/followAlong.ts: off until he turns it on, kept on the device) is a checkbox beside the button and on the bar: on, the Reader is taken to the reference being
// read, its verse highlighted as the Reader's own Play does, and to each next reference by itself, across books; this screen is then left behind and no longer stops the reading, whose Pause, Resume,
// Restart and Stop are the Reader's speaking bar (passagePlayer.ts). The Share sheet's references have none (`followable` false): the Reader there takes the sheet's place and Back would cancel the share.
// A sheet of one of the list's references (ReferenceCard.tsx) that is tapped while Play all is going moves it there instead of starting a second reading (playAllHandle.ts, mw-zbgo4ep.73): the bar's
// 'k of N' and the list's place follow.
// While it plays the button gives way to a bar, 'Reading <reference> · k of N', with Pause (Play once paused) and Stop. The bar belongs to the references this screen started: if another
// reading takes the voice, the bar goes and 'Play all' returns. Leaving the screen (this unmounting, also when the list is put into Edit) stops what it started.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ListedReference } from '../nav/refsInText';
import { clearPlace, getPlace, resumeIndex, subscribePlace } from '../speech/passagePlace';
import { useFollow, setFollow } from '../speech/followAlong';
import { getPassagePlayer, isFollowing, onPassageChange, pausePassage, playPassages, resumePassage, stopPassage, type PassageRef } from '../speech/passagePlayer';
import { SWIPE_AWAY_CLASS, SWIPE_HINT_CLASS, SWIPE_LEAVING_CLASS, useSwipeAway } from '../ui/swipeAway';
import { playableOf } from './passageOf';
import { registerPlayAll } from './playAllHandle';

const BUTTON = 'min-h-12 rounded-lg border border-line px-4 text-base font-medium';

/** 'Follow along': whether the Reader is taken to what Play all reads (followAlong.ts). */
function FollowAlong() {
  const on = useFollow();
  return (
    <label className="flex min-h-12 items-center gap-2 text-base">
      <input type="checkbox" checked={on} onChange={(e) => setFollow(e.target.checked)} className="size-5 accent-accent" />
      Follow along
    </label>
  );
}

/** the passages the player was given by this screen, and where the first of them stands in the whole list */
interface Started {
  given: PassageRef[];
  base: number;
}

/** 'Play all' for `refs` (listed references, in the order to be read), or, while they are being read, the bar. `placeKey` (passagePlace.ts listKey) keeps where he stopped: Resume. */
export function PlayAll({ refs, placeKey, followable = true }: { refs: readonly ListedReference[]; placeKey?: string; followable?: boolean }) {
  const player = useSyncExternalStore(onPassageChange, getPassagePlayer, getPassagePlayer);
  const passages = useMemo(() => refs.map(playableOf), [refs]);
  const place = useSyncExternalStore(subscribePlace, () => (placeKey ? getPlace(placeKey) : null), () => null);
  const resumeAt = resumeIndex(place, passages.map((p) => p.heading));
  // a swipe up on the Resume row forgets the saved place for good (mw-fnvjof.17.399, his word): the row slides up and fades, then the list's place is cleared and 'Play all' is left;
  // Resume is offered again only after he next listens to this list and a new place is saved (src/ui/swipeAway.ts). A small grab handle on the row hints that it can be swiped.
  const { away, leaving, bind } = useSwipeAway(
    place?.label ?? '',
    placeKey ? () => clearPlace(placeKey) : undefined,
  );
  // the passages the player was given by this screen: a change of the list while it plays (the other order) does not take the bar away
  const [started, setStarted] = useState<Started | null>(null);
  // what the unmount reads: the state's value is stale in a cleanup that was made once
  const mirror = useRef<PassageRef[] | null>(null);
  const play = (from: number, verse?: number) => {
    const given = passages.slice(from);
    mirror.current = given;
    setStarted({ given, base: from });
    playPassages(given, { verse, place: placeKey, follow: followable });
  };
  // what a reference sheet of this list moves Play all with while it is going (playAllHandle.ts, mw-zbgo4ep.73): it reads the latest list and `play` through refs
  const latest = useRef({ passages, play });
  useEffect(() => {
    latest.current = { passages, play };
  });
  useEffect(
    () =>
      registerPlayAll({
        going: () => {
          const current = getPassagePlayer().current;
          return mirror.current !== null && current !== null && mirror.current.includes(current);
        },
        indexOf: (heading) => latest.current.passages.findIndex((p) => p.heading === heading),
        move: (index, verse) => latest.current.play(index, verse),
      }),
    [],
  );
  useEffect(
    () => () => {
      const mine = mirror.current;
      const current = getPassagePlayer().current;
      // a play that follows along has taken him to the Reader, which is what unmounted this: the reading goes on there
      if (mine && current && mine.includes(current) && !isFollowing()) stopPassage();
    },
    [],
  );
  const at = started && player.current ? started.given.indexOf(player.current) : -1;
  if (player.state === 'idle' || at < 0) {
    if (passages.length === 0) return null;
    const resuming = place !== null && resumeAt >= 0 && !away;
    return (
      <div
        {...(resuming ? bind : {})}
        data-resume-row={resuming ? '' : undefined}
        data-leaving={resuming && leaving ? '' : undefined}
        className={`flex flex-wrap items-center gap-2 ${resuming ? `relative pt-2 ${SWIPE_AWAY_CLASS}` : ''} ${resuming && leaving ? SWIPE_LEAVING_CLASS : ''}`}
      >
        {resuming ? <span aria-hidden="true" data-swipe-hint className={SWIPE_HINT_CLASS} /> : null}
        <button type="button" onClick={() => (resuming ? play(resumeAt, place.verse) : play(0))} className={`${BUTTON} text-accent`}>
          <span aria-hidden="true">▶ </span>
          {resuming ? `Resume · ${place.label}` : 'Play all'}
        </button>
        {resuming ? (
          <button
            type="button"
            onClick={() => {
              if (placeKey) clearPlace(placeKey);
              play(0);
            }}
            className="min-h-11 rounded-lg px-3 text-base text-muted underline"
          >
            From the start
          </button>
        ) : null}
        {followable ? <FollowAlong /> : null}
      </div>
    );
  }
  const total = started ? started.base + started.given.length : passages.length;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-2">
      <p role="status" aria-label="Playing the list" className="min-w-0 flex-1 break-words text-base font-medium">
        {`Reading ${player.current?.heading ?? ''} · ${(started?.base ?? 0) + at + 1} of ${total}`}
      </p>
      {player.state === 'playing' ? (
        <button type="button" onClick={pausePassage} className={BUTTON}>
          Pause
        </button>
      ) : (
        <button type="button" onClick={resumePassage} className={BUTTON}>
          Play
        </button>
      )}
      <button type="button" onClick={stopPassage} className={BUTTON}>
        Stop
      </button>
      {followable ? <FollowAlong /> : null}
    </div>
  );
}
