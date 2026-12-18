// src/ui/sheetBack.ts — the phone's Back on an open bottom sheet closes the sheet, as Done does, and leaves him on the screen
// beneath (mw-5r3p30.55). Every sheet calls useSheetBack(onClose) (the word, Grammar and Talk sheets; features/sheet-back.feature).
//
// A sheet that opens pushes one history entry at the same address, marked in history.state.sheet with its depth (1 for the
// first sheet, 2 for a sheet over it). Back pops that entry and a popstate to a shallower depth closes the sheet. A sheet that
// closes any other way (Done, a swipe down, a tap outside, Escape) takes its entry off again with history, so the next Back is
// not swallowed. Sheets that close in one commit are taken off with one history.go; a sheet that opens in the commit another
// closes in (Help with this word: the word sheet closes, the Talk sheet opens) keeps the entry instead of popping and pushing.
//
// Back steps back one sheet, but Done, a swipe down, a tap outside and Escape on the Grammar or idea sheet over a word card close the whole
// stack, the card too (mw-5r3p30.514): the word sheet gives those two sheets its own onClose as onDismiss, and its one commit takes every entry off.
//
// A move inside a sheet (a Related term on the Grammar sheet, an example word that swaps the word sheet's content) is one Back
// step too (mw-5r3p30.239): pushSheetStep pushes one more entry, deeper than every sheet's, and keeps the way back to the content
// the sheet showed. Back to the entry before runs that undo. A move that closes the sheets above its owner (an example word tapped
// on the Grammar or idea sheet) keeps their entries; the undo brings them back and they take their entries again instead of pushing.
//
// A reload (or the phone bringing a discarded page back) keeps the entries but not the sheets: the page comes up on an entry
// marked with a sheet depth and no sheet open. leaveStaleSheets (main.tsx, before the first render) goes back over those entries
// once, to the entry beneath them at the same address, so the first Back leaves the screen instead of stepping over each one
// (mw-5r3p30.505).
//
// Focus goes with the sheet (mw-cwf538.3, for TalkBack and a keyboard): when a sheet opens, focus moves to its heading (a dialog's first h1 to h3), and when it
// closes, back to what was focused when it opened (what he tapped), unless he has moved on and focus is somewhere else.
//
// A sheet the tutor takes him away from (the Talk sheet's go to a place, mw-t3xu9a.4) leaves its entry beneath the place's and marks it (leaveSheetForTutor): the Back that comes to
// that entry opens the sheet again, which takes the entry back, where any other stale entry is stepped over. The list of cross-references does the same from a card over it (its Open,
// mw-fnvjof.17.431, leaveSheetToReturn): the mark is on the card's entry, above the list's, so the Back that comes to it steps down to the list's entry first and opens the list there. Each
// sheet left so is remembered until Back reaches it, so a chain of them (a list, a passage, its list, another passage) unwinds one at a time.
//
// A sheet that opens or closes swallows taps for the settle moment (mw-i7xe0n.26): the app-wide guard sees it come and go (src/ui/tapGuard.ts), not this.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { focusQuietly } from './focus';

type SheetState = { sheet?: number } | null;

const depthOf = (): number => (window.history.state as SheetState)?.sheet ?? 0;

/** Sheets mounted now. */
let open = 0;
/** True from leaveStaleSheets until its go has landed: a sheet that mounts meanwhile takes no entry (see there). */
let leaving = false;
const watchers = new Set<() => void>();
const tellWatchers = (): void => watchers.forEach((w) => w());

/** True while any sheet is mounted (every sheet calls useSheetBack): the round Ask the tutor control hides itself meanwhile (src/AskTutor.tsx). */
export const useSheetOpen = (): boolean =>
  useSyncExternalStore(
    (listener) => {
      watchers.add(listener);
      return () => void watchers.delete(listener);
    },
    () => open > 0,
  );
/** Levels of the sheets mounted now, in the order they mounted. */
const mounted: number[] = [];

/** The in-sheet moves: the entry's depth -> how to put the content back, and the levels of the sheets that closed with the move. */
const steps = new Map<number, { undo: () => void; adopt: number[] }>();
/** The levels the sheets that the next undo brings back take as their own, instead of pushing entries. */
let adopt: number[] = [];
/** A move that closes sheets leaves their entries (the sheets come back on Back) for the commit that closes them. */
let suspending = false;

/** The depth to settle at once this commit's effects have run, when a sheet closed and left its entry on top. */
let settleAt: number | null = null;

/** When settle last asked for its step Back and the traversal has not landed yet (performance.now()), else null: afterSheetEntryGone waits for that landing past its 400 ms. */
let goAskedAt: number | null = null;
/** The longest afterSheetEntryGone waits for a step Back that was asked: a go with nowhere to land never brings a popstate. */
const LANDING_CAP_MS = 3000;

function settle(): void {
  const target = settleAt;
  settleAt = null;
  if (target === null) return;
  // the entries of moves made on the sheets that closed are about to go
  for (const depth of [...steps.keys()]) if (depth > target) steps.delete(depth);
  const extra = depthOf() - target;
  if (extra > 0) {
    goAskedAt = performance.now();
    window.history.go(-extra);
  }
}

/** A sheet left to be opened again (mw-t3xu9a.4, mw-fnvjof.17.431): the depth of the entry marked, the level of the sheet (its entry's depth: the marked one, or one beneath it), how to open
 * the sheet again, and how long the sheet may take to come before the entry it was kept for is let go. */
type Return = { depth: number; level: number; reopen: () => void; patience: number };
/** The sheets left to be opened again, by the mark on their entries. */
const comingBack = new Map<string, Return>();
/** A sheet whose marked entry Back has reached, on its way down to the sheet's own entry (the entries of what was over it are stepped over first). */
let descending: Return | null = null;
let marks = 0;

/**
 * Call it in the move that closes a sheet to take him to a place the tutor named (the Talk sheet's go), just before the address changes: the sheet's entry stays beneath the
 * place's, marked, and the Back that comes to it opens the sheet again with `reopen` (the sheet takes the entry it had, no new one), instead of stepping over it. A Back to
 * any other stale entry, and a sheet that was not remembered, are stepped over as ever.
 */
export function leaveSheetForTutor(reopen: () => void): void {
  leaveSheetToReturn(reopen, depthOf());
}

/**
 * leaveSheetForTutor for a sheet at `level` (what useSheetBack gave it) that may have sheets over it (the list of cross-references under a reference card, whose Open leaves): the entry he
 * is on is marked, and the Back that comes to it steps down over the entries above `level` and opens the sheet again there with `reopen`, which takes its entry. `patience` is how long the
 * sheet may take to come (a Reader that loads its chapter again before it draws the list); past it the entry is let go and the next Back steps over it.
 */
export function leaveSheetToReturn(reopen: () => void, level: number, patience = 500): void {
  const depth = depthOf();
  if (depth <= 0 || level <= 0) return;
  marks += 1;
  const token = `${Date.now()}.${depth}.${marks}`;
  window.history.replaceState({ ...(window.history.state as object | null), returnTo: token }, '', window.location.href);
  comingBack.set(token, { depth, level: Math.min(level, depth), reopen, patience });
}

/** Opens the sheet left at `back.level` again: it takes the entry it had. */
function bringBack(back: Return): void {
  const { reopen, level } = back;
  const mine = [level];
  adopt = mine;
  const here = window.location.href;
  reopen();
  // A screen that went away cannot open its sheet: once `patience` has passed and he is no longer on the entry it was kept for, the entry is let go, and the next Back steps over it.
  // While he is still on it with no sheet open, the sheet may yet come (a Reader that loads its chapter slowly) and must take it, not push one more (mw-fnvjof.17.481).
  // Only this return's own adoption is let go: in a chain, the timer of the return before fired during the next one, before its list had drawn, and took that list's entry from it.
  const letGo = (): void => {
    if (adopt !== mine || !mine.includes(level)) return; // the sheet came, or a later return or move has set what is adopted
    if (open === 0 && depthOf() === level && window.location.href === here) {
      setTimeout(letGo, back.patience);
      return;
    }
    adopt = [];
  };
  setTimeout(letGo, back.patience);
}

/** An entry of a sheet that is no longer open (Back from a page opened over it, or Forward to it): step over it. */
function skipStale(): void {
  const depth = depthOf();
  if (descending) {
    const back = descending;
    descending = null;
    if (depth === back.level && depth > open) {
      bringBack(back);
      return;
    }
  }
  const token = (window.history.state as { returnTo?: string } | null)?.returnTo;
  const back = token === undefined ? undefined : comingBack.get(token);
  if (back && depth === back.depth && depth > open) {
    comingBack.delete(token as string);
    if (back.level < depth) {
      // the entries of what was over the sheet (the card he opened from) are stepped over to the sheet's own
      descending = back;
      window.history.go(back.level - depth);
      return;
    }
    bringBack(back);
    return;
  }
  if (depth > open && !steps.has(depth) && !steps.has(depth + 1)) window.history.back();
}

/**
 * On a load that finds a sheet mark in history.state, no sheet is open (a reload drops them): go back over the entries they left,
 * to the one beneath at the same address. When the browser kept no entries beneath (go has nowhere to land), the mark is taken off
 * the entry instead, so a later sheet counts from 0.
 */
export function leaveStaleSheets(): void {
  const stale = depthOf();
  if (stale <= 0) return;
  leaving = true;
  // The go lands after the first render on a loaded host, and a screen that draws its sheet at once (Share) has mounted it by then without an entry of its
  // own (the stale one is still on top): when the go has landed, the sheets open now take entries again, and the landing is no Back that closes them.
  const landed = () => {
    window.removeEventListener('popstate', landed);
    leaving = false;
    for (const level of [...mounted].sort((a, b) => a - b)) {
      window.history.pushState({ ...(window.history.state as object | null), sheet: level }, '', window.location.href);
    }
  };
  window.addEventListener('popstate', landed);
  window.history.go(-stale);
  setTimeout(() => {
    leaving = false;
    window.removeEventListener('popstate', landed);
    if (open > 0 || depthOf() === 0) return;
    const rest = { ...(window.history.state as Record<string, unknown> | null) };
    delete rest.sheet;
    window.history.replaceState(rest, '', window.location.href);
  }, 1000);
}

/** Back over a move made inside a sheet: put the content back as it was before the move. */
function undoSteps(): void {
  const depth = depthOf();
  const due = [...steps.keys()].filter((at) => at > depth).sort((a, b) => b - a);
  for (const at of due) {
    const step = steps.get(at);
    steps.delete(at);
    if (!step) continue;
    adopt = step.adopt;
    step.undo();
  }
}

let guarded = false;
function guard(): void {
  if (guarded) return;
  guarded = true;
  window.addEventListener('popstate', () => {
    goAskedAt = null;
  });
  window.addEventListener('popstate', skipStale);
  window.addEventListener('popstate', undoSteps);
}

/**
 * One Back step for a move inside a sheet whose owner is at `ownerLevel` (what useSheetBack gave it): call it just before the
 * content changes. `undo` puts the content back as it was; Back runs it. With `closing`, the sheets mounted above the owner are
 * about to close with this move: their entries stay, and when `undo` brings them back they take those entries again.
 */
export function pushSheetStep(undo: () => void, ownerLevel: number, closing = false): void {
  adopt = []; // a Back that brought sheets back has finished by the next move
  const depth = depthOf() + 1;
  window.history.pushState({ ...(window.history.state as object | null), sheet: depth }, '', window.location.href);
  steps.set(depth, { undo, adopt: closing ? mounted.filter((level) => level > ownerLevel).sort((a, b) => a - b) : [] });
  if (closing) {
    suspending = true;
    setTimeout(() => {
      suspending = false;
    }, 0);
  }
}

/** The close of each sheet mounted now, by its level (what useSheetBack was last given). */
const closers = new Map<number, { current: () => void }>();

/**
 * Closes every sheet that is open, the top one first, as Done on each would (a screen that takes him elsewhere, 'Read it' on Try it, leaves none behind). Call it just before
 * the move that changes the address, in the same handler: the sheets' entries are then left beneath, and Back steps over them (skipStale).
 */
export function closeAllSheets(): void {
  for (const [, close] of [...closers].sort((a, b) => b[0] - a[0])) close.current();
}

/**
 * Takes him from the open sheets to a place of its own (a Definition link, 'Read it' on Try it, a menu row): closes every sheet as closeAllSheets does, waits until their entries have
 * gone (the one step Back that closing them takes off), then runs `go`, which pushes the place. The place then follows the screen he was on directly, so Back and Forward are one step each:
 * pushed above the sheets' leftover entries, Forward from the screen he returned to would land on a stale sheet entry and bounce back (mw-5r3p30.1210). With no sheet open, `go` runs at once.
 */
export function leaveSheetsThen(go: () => void): void {
  const hadEntries = mounted.length > 0 && depthOf() > 0;
  closeAllSheets();
  if (!hadEntries) {
    go();
    return;
  }
  afterSheetEntryGone(go);
}

/** The headings of the sheets open now, the newest last ('Talk', 'Word'): where-he-is (src/tutor/registry.ts) tells the tutor which are on screen. */
export function openSheetTitles(): string[] {
  return [...document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]')]
    .map((dialog) => dialog.querySelector('h1, h2, h3')?.textContent?.trim() || dialog.getAttribute('aria-label') || '')
    .filter((title) => title !== '');
}

/** The sheets mounted above `level`. */
export const sheetsAbove = (level: number): number => mounted.filter((at) => at > level).length;

/** Moves focus to the heading of the newest dialog on the page, which is the sheet that just mounted. A heading is not a control: it takes focus by script only (tabindex -1), and no ring is drawn on it. */
function focusHeading(): void {
  const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]');
  const heading = dialogs[dialogs.length - 1]?.querySelector<HTMLElement>('h1, h2, h3');
  if (!heading) return;
  heading.tabIndex = -1;
  heading.style.outline = 'none';
  focusQuietly(heading);
}

/** Back closes this sheet (calls `onClose`); closing it by other means removes its history entry. Call once in every sheet. Gives
 * a function that reads the sheet's level, for pushSheetStep. */
export function useSheetBack(onClose: () => void): () => number {
  const close = useRef(onClose);
  const levelRef = useRef(0);
  // what had focus when the sheet was drawn for the first time: the tap that opened it (read while rendering, before the sheet's own focus moves)
  const [opener] = useState(() => document.activeElement);
  const levelNow = useCallback(() => levelRef.current, []);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    guard();
    const top = depthOf();
    let level: number;
    if (leaving) {
      level = Math.max(0, ...mounted) + 1; // the entry beneath the stale ones is not on top yet: leaveStaleSheets pushes this sheet's entry once it lands
    } else if (adopt.length > 0 && adopt[0] <= top) {
      level = adopt.shift() ?? top + 1; // brought back by Back over a move: its entry is still there
    } else if (settleAt !== null && settleAt + 1 <= top) {
      level = settleAt + 1; // the entry of a sheet that just closed is this sheet's
    } else {
      level = top + 1;
      window.history.pushState({ ...(window.history.state as object | null), sheet: level }, '', window.location.href);
    }
    if (settleAt !== null) settleAt = level;
    levelRef.current = level;
    mounted.push(level);
    closers.set(level, close);
    open += 1;
    tellWatchers();
    focusHeading();
    const onPop = () => {
      if (depthOf() < level) close.current();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      open -= 1;
      mounted.splice(mounted.indexOf(level), 1);
      closers.delete(level);
      tellWatchers();
      // focus goes back to what opened the sheet, if it is still there and nothing else has taken focus since the sheet went
      if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected && (document.activeElement === null || document.activeElement === document.body)) focusQuietly(opener);
      if (suspending) return; // closed by a move inside the owner: the entry stays for the Back that brings it back
      if (depthOf() >= level) {
        settleAt = settleAt === null ? level - 1 : Math.min(settleAt, level - 1);
        queueMicrotask(settle);
      }
    };
  }, [opener]);
  return levelNow;
}

/** Runs `then` once the history entry of a sheet that has just closed, which closing it takes off with a step Back, has gone, or at the latest a moment later: a screen opened before then
 *  would be opened over an entry that is about to be popped. (The reference card's Open, the chooser's Manage.)
 *  The moment is 400 ms, but not while the step Back is asked and has not landed: a loaded phone can land it later, and a screen opened first would be popped back by it
 *  (Settings from the Menu popped back to the Reader, mw-fnvjof.17.326); it then waits for the landing, up to LANDING_CAP_MS from the ask. */
export function afterSheetEntryGone(then: () => void): void {
  let done = false;
  let timer: ReturnType<typeof setTimeout>;
  const run = (): void => {
    if (done) return;
    done = true;
    window.removeEventListener('popstate', run);
    clearTimeout(timer);
    then();
  };
  const fallback = (): void => {
    const waiting = goAskedAt === null ? 0 : LANDING_CAP_MS - (performance.now() - goAskedAt);
    if (waiting > 0) timer = setTimeout(fallback, waiting);
    else run();
  };
  timer = setTimeout(fallback, 400);
  window.addEventListener('popstate', run);
}
