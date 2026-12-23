// src/speech/passagePlayer.ts — the one passage player (mw-9q8wp1.4): reads a list of Bible references aloud, one after the other, over the app's read aloud
// (readAloud.ts startReading), in the language and weave the Reader reads in now (readViewSettings: English, Greek, or the Weave's mix). The reference pop-up's
// Play (src/markdown/ReferenceCard.tsx) gives it one reference; a list's Play all gives it the list. Lampas holds no Old Testament text, so an Old Testament
// reference is announced '<reference>: skipping, no Old Testament present' and the player goes on to the next; a New Testament one is announced by its heading
// ('John 10:27', in English, as written in full) before its verses, as the first entry of the same reading (mw-9q8wp1.9). Pause, Resume and Stop are the reading's own
// (the package's bar and these agree: a Pause on either moves both). Each reference is a reading of an answer (answer: PASSAGE_ID), so the Reader's highlight and
// its 'Reading verse N' line stay out of it, unless Follow along is on for a Play all (mw-zbgo4ep.72, followAlong.ts, `follow` in PlayOptions): then the reference is read as the Reader's own
// chapter reading (no `answer`: the highlight, the speaking bar with Pause, Resume, Restart and Stop, and 'verse-reading' are the Reader's), the Reader is taken to its chapter (`followTo`: the
// first move is a new Back step, the later ones replace it, so Back returns to the list), and the next reference or chapter takes him there by itself, across books; he is left where he is, and
// the reading goes on unfollowed, once he has opened another chapter or screen by hand (`lost`); and a Listen of its own key, whose natural end (readAloud.ts listenCompletedNow) is how the player knows to go on
// rather than being stopped: the reading's end by itself goes to the next reference, a Stop or another speech taking the voice ends the player.
// The voice is the Reader's rule (voiceDecision.ts decideVoice, mw-9q8wp1.10): a reference of one chapter of the MSB's English, in a book whose timings are in (timingsReady waits for them),
// under a Bible voice setting that lets David play, is read in David's recording from its first verse, verse by verse; any other reference (no timings, a Brenton or Greek or woven plan, a range
// of chapters, the phone voice, Recording on Wi-Fi only off Wi-Fi) is read in the phone's voice. David's recording has no heading to say: the reference is named by the list's bar.
import type { HeldPlace } from '../markdown/verseLinks';
import { loadChapter, sourceLanguage, type Chapter } from '../data/chapter';
import { lampasChapter, lampasNumber } from '../reader/septuagint';
import { openReader, readerOf, replaceReader, routeOf } from '../nav/route';
import { readViewSettings, settingsFor } from '../reader/useViewSettings';
import { wovenOf } from '../reader/useWoven';
import { followIsOn, subscribeFollow } from './followAlong';
import { CHAPTER_STEP, clearPlace, labelOf, savePlace } from './passagePlace';
import { getReading, listenCompletedNow, PASSAGE_LISTEN, pauseReading, planOf, resumeReading, startReading, stopReading, subscribeReading, type PlanVerse } from './readAloud';
import { bibleVoiceChosen } from './recordedVoice';
import { spokenReference } from './spokenReference';
import { decideVoice, timingsReady } from './voiceDecision';

/** A reference to read: its heading ('Hebrews 7:1-3') and its place when Lampas holds the text: what src/markdown/verseLinks.ts gives (null for an Old Testament reference the tutor named, until its card holds it too). */
export interface PassageRef {
  heading: string;
  held: HeldPlace | null;
  /** read whole chapters, from `held.chapter` through this one (a chapter alone, or 'Judges 1-5'), instead of the verses `held` names (mw-fnvjof.18) */
  through?: number;
}

export type PassageState = 'idle' | 'playing' | 'paused';

export interface PassagePlayer {
  state: PassageState;
  /** the reference being read (or paused at), null when idle */
  current: PassageRef | null;
}

/** The id the reading carries: below zero, so it is never an answer's or a verdict's (readAloud.ts startAnswer). */
const PASSAGE_ID = -7;
const KEY = PASSAGE_LISTEN;

export const skippedLine = (heading: string): string => `${heading}: skipping, no Old Testament present`;
/** Offline only on the browser's word; a passage that failed to fetch while online could not be fetched (mw-lcv9z3g.4). */
const OFFLINE = (heading: string): string => (navigator.onLine === false ? `${heading}: not on this phone yet, and you are offline` : `${heading}: could not be fetched`);

const IDLE: PassagePlayer = { state: 'idle', current: null };
let player: PassagePlayer = IDLE;
let queue: PassageRef[] = [];
let at = 0;
/** which play() this is: a reference fetched for an older one is not read */
let turn = 0;
/** Pause was pressed between two references, with no reading of ours live to pause: the next reference waits (`startNext`) until Resume */
let gapPaused = false;
let startNext: (() => void) | null = null;
/** the reading that ended by itself has been handed on to the next reference, whose own reading has not begun */
let handedOff = false;
/** the chapter of the reference being read that the player is at, counted from the reference's first (a reference read through, 'Ezra 1-10', is read a chapter at a time; 0 otherwise) */
let sub = 0;
/** where this play() keeps its place (passagePlace.ts), or null: the key of the verse list or of the reference */
let placeKey: string | null = null;
/** the verse the first reference is to be read from, instead of its start: the place he left it at (mw-5r3p30.1236) */
let startVerse: number | null = null;
/** the verse numbers Lampas shows the verses of the reference being read by, by plan number (a Septuagint reference's differ from the plan's) */
let shownNow = new Map<number, number>();
/** the Lampas chapter of each verse of the reference being read, by plan number: a Septuagint verse of one Greek chapter can be the next Lampas chapter's */
let shownChapterNow = new Map<number, number>();
/** this play() is a Play all that may follow along: the Reader is taken to what is read while followAlong.ts says on (a reference card's Play is not) */
let followable = false;
/** the chapter the Reader was last taken to, or null before the first move */
let followed: { book: string; chapter: number } | null = null;
/** he has gone elsewhere since the Reader was taken to `followed`: the rest of this play() is not followed */
let lost = false;
/** the chapter being read now, so that turning Follow along on while it is read can start it again as the Reader's own */
let chapterNow: { ref: PassageRef; plan: ReferencePlan; held: HeldPlace } | null = null;
const listeners = new Set<(state: PassageState, current: PassageRef | null) => void>();

export const getPassagePlayer = (): PassagePlayer => player;

/** Tells `listener` each time the player's state or reference changes; returns the way to stop telling. */
export function onPassageChange(listener: (state: PassageState, current: PassageRef | null) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function set(next: PassagePlayer): void {
  if (next.state === player.state && next.current === player.current) return;
  player = next;
  [...listeners].forEach((l) => l(next.state, next.current));
}

/** How many chapters after its first a reference reads on through (0 for the verses of one chapter, a chapter alone, or an Old Testament card with no place). */
const lastSubOf = (ref: PassageRef, held: HeldPlace): number => (ref.through !== undefined && ref.through > held.chapter ? ref.through - held.chapter : 0);

/** The chapter of `ref` the player is at, `sub` chapters on from its first: the verses `ref` names (one chapter), or, for a reference read through, every verse of that one chapter. A chapter's
 * verses are numbered as the chapter has them, so each chapter is its own plan and its own voice decision (mw-zbgo4ep.71); a kept place steps a later chapter's verse by CHAPTER_STEP (passagePlace.ts). */
function planOfReference(ref: PassageRef, held: HeldPlace, sub: number): Promise<ReferencePlan> {
  if (ref.through === undefined) return planOfChapter(held, false);
  return planOfChapter({ ...held, chapter: held.chapter + sub }, true);
}

/** A reference's plan, and for each of its verses (by plan number) the verse number Lampas shows it by: a Septuagint verse's Greek number is not the verse he knows it by (Greek 9:22 is Psalm 10:1). */
interface ReferencePlan {
  /** the one chapter this plan is of, for the voice's decision */
  chapter: Chapter;
  plan: PlanVerse[];
  shown: Map<number, number>;
  /** for each verse (by plan number) the Lampas chapter it is in (Greek Psalm 9:22 is in Psalm 10) */
  shownChapter: Map<number, number>;
}

async function planOfChapter(held: HeldPlace, whole: boolean): Promise<ReferencePlan> {
  const [chapter, saved] = await Promise.all([loadChapter(held.book, held.chapter), readViewSettings()]);
  const settings = settingsFor(saved, chapter);
  const woven = wovenOf(chapter, settings);
  // a reference is in Lampas's verses: a Septuagint chapter's are its `ref`s (Greek 9:22 is Psalm 10:1), not the Greek numbers (mw-u2w5klk.18)
  const wanted = chapter.verses.map((v, i) => ({ v, i })).filter(({ v }) => whole || (lampasNumber(chapter, v) >= held.first && lampasNumber(chapter, v) <= held.last));
  const plan = planOf(
    wanted.map(({ v }) => v),
    settings.view,
    woven ? wanted.map(({ i }) => woven[i] ?? null) : null,
    sourceLanguage(chapter),
  );
  return { chapter, plan, shown: new Map(wanted.map(({ v }) => [v.n, lampasNumber(chapter, v)])), shownChapter: new Map(wanted.map(({ v }) => [v.n, lampasChapter(chapter, v, held.chapter)])) };
}

/** One line said in English, as a reading of its own. */
function say(line: string): void {
  startReading({ chapter: 0, plan: [{ n: PASSAGE_ID, runs: [{ text: spokenReference(line), language: 'english' }] }], from: PASSAGE_ID, continuous: false, answer: PASSAGE_ID, listen: KEY });
}

/** The reference's heading as the first entry of its plan, said in English before the verses. It is a plan entry of its own (verse 0, which no chapter has), so
 * the heading and the verses are one reading and one Listen: the heading's end is not the reference's end, and Pause, Resume and Stop reach it as they reach a verse. */
const HEADING_N = 0;

/** The reference cannot be read (not fetched, or no verses): said so, and, the line over, the reference's remaining chapters are not tried: the list goes on to its next reference. */
function giveUp(ref: PassageRef, held: HeldPlace | null): void {
  if (held) sub = lastSubOf(ref, held);
  say(OFFLINE(ref.heading));
}

/** Begins the chapter `sub` of `ref` (the reference's only chapter, unless it is read through a range): `held` is the reference's place, whose chapter is the first. */
function begin(ref: PassageRef, referencePlan: ReferencePlan, held: HeldPlace, from?: number): void {
  const { chapter, plan, shown, shownChapter } = referencePlan;
  if (!plan[0]) return giveUp(ref, held);
  shownNow = shown;
  shownChapterNow = shownChapter;
  chapterNow = { ref, plan: referencePlan, held };
  const here = held.chapter + sub;
  // Follow along: the reading is the Reader's own (no `answer`), and the Reader is at its chapter; otherwise it is the list's, an answer reading the Reader's highlight stays out of
  const own = followTo(held.book, shownChapter.get(plan[0].n) ?? here) ? {} : { answer: PASSAGE_ID };
  // the voice, decided as the Reader decides it, for this chapter alone (no question: a list reads on by itself, mayAsk false, so on mobile data the phone's voice reads with the one-time notice)
  const voice = decideVoice(held.book, chapter, plan, false);
  // where he left off: the first reference's first chapter's verse he was at, when it is still in the plan (the view or weave may have changed it since)
  const resumed = startVerse !== null && ref === queue[0] && at === 0 && plan.some((v) => v.n === startVerse);
  const resumeAt = from !== undefined && plan.some((v) => v.n === from) ? from : resumed && startVerse !== null ? startVerse : null;
  startVerse = null;
  if (voice.recorded) {
    // David's recording: the verses only, from where he left off or the chapter's first verse; a chapter's announcement is not played (title false) as it is for a Listen on a pericope
    return startReading({ chapter: here, plan, from: resumeAt ?? plan[0].n, continuous: true, inBook: held.book, span: 'chapter', title: false, ...own, listen: KEY, recorded: voice.recorded, notice: voice.notice });
  }
  // the phone's voice says the heading where it starts the reference, not before a later chapter of it, nor again where he left off
  if (resumeAt !== null || sub > 0) return startReading({ chapter: here, plan, from: resumeAt ?? plan[0].n, continuous: true, inBook: held.book, span: 'chapter', ...own, listen: KEY, notice: voice.notice });
  const heading: PlanVerse = { n: HEADING_N, runs: [{ text: spokenReference(ref.heading), language: 'english' }] };
  startReading({ chapter: here, plan: [heading, ...plan], from: HEADING_N, continuous: true, inBook: held.book, span: 'chapter', ...own, listen: KEY, notice: voice.notice });
}

/** Whether the Reader is on `book` `chapter` now. */
function readerIsAt(book: string, chapter: number): boolean {
  const hash = window.location.hash;
  if (routeOf(hash) !== 'home') return false;
  const at = readerOf(hash);
  return (at.book ?? 'rom') === book && at.chapter === chapter;
}

/** Takes the Reader to `chapter` of `book` when Follow along is on for this play() and he has not gone elsewhere; true when the reading is to be the Reader's own. The first move is a new Back
 * step (Back returns to the list), the later ones take the place of that step; if he is no longer where he was taken (another chapter, another screen), he is not taken again. */
function followTo(book: string, chapter: number): boolean {
  if (!followable || lost || !followIsOn()) return false;
  if (followed && !readerIsAt(followed.book, followed.chapter)) {
    lost = true;
    return false;
  }
  if (!readerIsAt(book, chapter)) {
    // the first move is his Play: a jump; the later ones are the voice running on
    if (followed) replaceReader({ book, chapter }, { running: true });
    else openReader({ book, chapter }, { means: 'reference' });
  }
  followed = { book, chapter };
  return true;
}

/** Whether this play() is being followed now: the list screen that started it may be gone (the Reader took its place) and must not stop it. */
export const isFollowing = (): boolean => player.state !== 'idle' && followable && !lost && followed !== null && followIsOn();

/** Follow along was turned on while a chapter is being read by the list: it goes on as the Reader's own, from the verse it is at. A pause, or the wait between two references, is left as it is: the next
 * reference is followed. */
function onFollowChange(): void {
  if (!followable || player.state !== 'playing' || !followIsOn()) return;
  lost = false;
  followed = null;
  const live = getReading();
  if (!chapterNow || live.listen !== KEY || live.status !== 'reading' || live.answer === null) return;
  const { ref, plan, held } = chapterNow;
  begin(ref, plan, held, live.verse !== null && live.verse > HEADING_N ? live.verse : undefined);
}

subscribeFollow(onFollowChange);

/** Starts a reference's reading now, or, when Pause was pressed in the wait before it, when Resume is. */
function startOrHold(mine: number, start: () => void): void {
  if (mine !== turn) return;
  if (gapPaused) startNext = start;
  else start();
}

function readNext(mine: number): void {
  if (mine !== turn) return;
  const ref = queue[at];
  if (!ref) {
    if (placeKey) clearPlace(placeKey);
    return set(IDLE);
  }
  set({ state: gapPaused ? 'paused' : 'playing', current: ref });
  const { held } = ref;
  if (!held) return startOrHold(mine, () => say(skippedLine(ref.heading)));
  // a place kept beyond the range (the reference was edited since) starts the reference over
  if (sub > lastSubOf(ref, held)) {
    sub = 0;
    startVerse = null;
  }
  // the book's timings are waited for (a list starts by itself, with no Reader warming them): decideVoice finds them in, or the phone's voice reads
  planOfReference(ref, held, sub).then(
    (plan) => void timingsReady(held.book, bibleVoiceChosen()).then(() => startOrHold(mine, () => begin(ref, plan, held))),
    () => startOrHold(mine, () => giveUp(ref, held)),
  );
}

/** The reading changed: follow it. Its natural end goes on to the next reference; anything else that ends it ends the player. */
function onReading(): void {
  if (player.state === 'idle') return;
  const reading = getReading();
  if (reading.status === 'idle') {
    // between two references there is a moment with no reading: it is not an end, and the next one is already being fetched
    if (listenCompletedNow() !== KEY) return end();
    // already handed off to the next reference, which is being fetched: a second notice of the same end does not skip it
    if (handedOff) return;
    handedOff = true;
    const mine = turn;
    const ref = queue[at];
    // a reference read through goes on to its next chapter, read and voiced on its own, before the list's next reference
    if (ref?.held && sub < lastSubOf(ref, ref.held)) {
      sub++;
      queueMicrotask(() => readNext(mine));
      return;
    }
    at++;
    sub = 0;
    // the next reference is where he is now, at its start; past the last one the list or reference is done
    const next = queue[at];
    if (placeKey) {
      if (next) savePlace(placeKey, { heading: next.heading, verse: 0, label: next.heading });
      else clearPlace(placeKey);
    }
    // the reading that just ended finishes announcing itself first
    queueMicrotask(() => readNext(mine));
    return;
  }
  if (reading.listen !== KEY) return end();
  handedOff = false;
  keepPlace(reading.verse);
  set({ state: reading.status === 'paused' ? 'paused' : 'playing', current: player.current });
}

/** The verse of the reference being read is where he is: kept, for Resume (a reading of the heading is its verse 0, a line said alone has none). */
function keepPlace(verse: number | null): void {
  const ref = player.current;
  if (!placeKey || !ref?.held || verse === null || verse < 0) return;
  // the place's verse is the chapter's plan number, a later chapter's stepped by CHAPTER_STEP (passagePlace.ts)
  const kept = sub * CHAPTER_STEP + verse;
  savePlace(placeKey, { heading: ref.heading, verse: kept, label: labelOf(ref.heading, ref.held.chapter, ref.through !== undefined, sub * CHAPTER_STEP + (shownNow.get(verse) ?? verse), shownChapterNow.get(verse)) });
}

function end(): void {
  turn++;
  queue = [];
  gapPaused = false;
  startNext = null;
  handedOff = false;
  sub = 0;
  startVerse = null;
  placeKey = null;
  shownNow = new Map();
  shownChapterNow = new Map();
  followable = false;
  followed = null;
  lost = false;
  chapterNow = null;
  set(IDLE);
}

subscribeReading(onReading);

export interface PlayOptions {
  /** the verse (in the reading's plan: passagePlace.ts) the first reference is read from, instead of its start */
  verse?: number;
  /** the key (passagePlace.ts listKey, refKey) the place is kept under as the voice reads, so a later Play can resume there; the end of `refs` clears it */
  place?: string;
  /** this is a Play all: Follow along (followAlong.ts) may take the Reader to what is read */
  follow?: boolean;
}

/** Reads `refs` aloud in order, from the first; whatever was being read gives way. Call it straight from the tap. */
export function playPassages(refs: PassageRef[], options: PlayOptions = {}): void {
  turn++;
  queue = refs;
  placeKey = options.place ?? null;
  followable = options.follow === true;
  followed = null;
  lost = false;
  // the kept verse is the chapter's plan number, a later chapter's stepped by CHAPTER_STEP: it names the chapter of a range he left off in, and the verse in it
  const kept = options.verse !== undefined && options.verse > HEADING_N ? options.verse : null;
  sub = kept === null ? 0 : Math.floor(kept / CHAPTER_STEP);
  startVerse = kept === null ? null : kept - sub * CHAPTER_STEP;
  at = 0;
  gapPaused = false;
  startNext = null;
  handedOff = false;
  readNext(turn);
}

/** Pauses where the voice is; the reading goes on from that sentence on resumePassage. Between two references there is no reading to pause: the
 * player pauses on the next one, which is not spoken until Resume (then from its start). */
export function pausePassage(): void {
  if (player.state !== 'playing') return;
  if (getReading().listen === KEY && getReading().status !== 'idle') return pauseReading();
  const next = queue[at];
  if (!next) return;
  gapPaused = true;
  set({ state: 'paused', current: next });
}

export function resumePassage(): void {
  if (player.state !== 'paused') return;
  if (!gapPaused) return resumeReading();
  gapPaused = false;
  set({ state: 'playing', current: player.current });
  const start = startNext;
  startNext = null;
  start?.();
}

/** Stops for good: the speech is cancelled and the rest of the list is not read. Another reading in progress is left alone. */
export function stopPassage(): void {
  if (player.state === 'idle') return;
  end();
  if (getReading().listen === KEY) stopReading();
}
