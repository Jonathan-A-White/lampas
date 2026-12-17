// src/speech/recordedVoice.ts — the recorded voice (mw-82lb97i.3, docs/read-aloud.md 'The recorded voice'): a chapter that has verse timings (src/data/audioTimings.ts) is
// read by the publisher's own MP3, played from their server by ONE audio element made on first use and kept for the app's life, so a later chapter needs no new tap.
// It has no CORS attribute (the publisher's server sends no CORS headers: with one the element would refuse to play) and the MP3 is never fetched by script, copied or cached:
// the element plays it as any page's <audio> would. This file is the sound only: src/speech/readAloud.ts keeps the reading (its verses, its span, crossing, Listen),
// and asks this file to play from a verse to a second (playRecording), seek by verse (seekToVerse), pause, resume and stop. It tells its ONE listener the verse
// at each 'timeupdate' (never requestAnimationFrame alone, which stops when the page hides), the span's end (a timer aimed at it, re-aimed on a change of speed, a
// pause, a seek and each 'timeupdate', and 'timeupdate' past it), and a failure (play() refused, the element's 'error', or no 'playing' within PLAYING_WAIT_MS).
// The end is judged by where the SOUND is (soundAt, mw-82lb97i.18): the element's second moves in steps (at each 'timeupdate' on a phone, in bursts in Chromium), so a timer
// that read it alone found it a step behind, waited again and let the next 'timeupdate' land past the end: his John 1:50 ran on into 'Then He declar…' of verse 51.
// After that he still heard the first 'th' of 'Then' (mw-82lb97i.27). The timings were not it (verse 50's end lay in 0.4 s of digital silence before 'Then'), so the stop
// itself came late: a reading of the element can run BEHIND the sound for a second and then jump (on a loaded page 0.82 s of the recording a second of the clock, then
// +0.37 s in 0.175 s), and a timer aimed from such a reading fires past the end. So as the end comes near (NEAR_MS) the element is looked at every POLL_MS, the best
// reading of the last NEAR_MS is carried on by the clock (a reading is never ahead of the sound, only behind it), and the last FADE seconds before the stop are faded
// to silence by the element's volume, so the last of what a phone's output still holds when pause() is called was given to it quiet. How long a phone plays on after
// pause() is not measured: the fade shortens it by FADE, it cannot end it. The fade ends at SILENT_VOLUME, never 0 (mw-ar5k42b.46): headless Chromium takes an element at
// volume 0 or muted for silent and snaps its second to the wall clock, so a stop on time was read 0.84 to 1.1 s past the end.
// The clock carries a reading on at his speed, but where the element's second is read at every look (headless Chromium's) and runs slower than that speed (under host
// load 1.03 s a second at 1.25x, the audio itself slow) it is carried at the second's own speed, never slower than real time, or the sound was put 0.14 s ahead of itself
// and David stopped 111 to 185 ms before a span's end (mw-ar5k42b.23, carrySpeed).
// Whether he wants it is his Bible voice setting (wantsRecording(), mw-82lb97i.6); recordingFor() is the rule a tap decides by, with no wait.
// Before the phone's voice reads, the element is let go (releaseRecording, mw-fnvjof.17.437): paused, its src taken off and emptied, so no player of the page holds the phone's audio.
// A word said while the reading is held (parkRecording, mw-fnvjof.17.443) lets the element go the same way but keeps the reading's place: the second it was paused at is remembered and
// the next play (or seek) puts the src back there.
import type { Chapter } from '../data/chapter';
import { chapterTimingsNow, spanOf, verseAt, type ChapterTimings } from '../data/audioTimings';
import { bibleVoiceSetting, type BibleVoice } from '../settings/definitions/bibleVoice';
import { connectionKind } from './connection';
import type { PlanVerse } from './readAloud';

/** The recorded voices Lampas knows: the folder of their timings under /data/audio/. */
export type RecordedVoiceId = 'msb-david';

let chosen: BibleVoice = bibleVoiceSetting.default;

/** The recorded voice the Bible is read in, or null for the phone's voice: his Bible voice setting (src/settings/definitions/bibleVoice.ts, handed here by src/speech/settingsSync.ts)
 * with the kind of connection (src/speech/connection.ts): 'msb-david' always; 'msb-david-wifi' unless the phone says it is on mobile data (a phone that cannot tell, null, is taken for Wi-Fi: it is the start, and it could not be offered David otherwise,
 * mw-zbgo4ep.30); 'phone' never.
 * It is asked when a chapter starts (the tap, and each crossing into a next chapter), never in the middle of one: a chapter that began in one voice finishes in it. */
export function wantsRecording(): RecordedVoiceId | null {
  return recordingWanted(chosen);
}

/** The rule of wantsRecording for a Bible voice setting handed in (the Reader's, as it follows the setting: mw-zbgo4ep.33): whether David could play it on this connection. */
export function recordingWanted(voice: BibleVoice | undefined): RecordedVoiceId | null {
  if (voice === 'msb-david') return 'msb-david';
  if (voice === 'msb-david-wifi' && connectionKind() !== 'other') return 'msb-david';
  return null;
}

/** The Bible voice setting as last told here. */
export const bibleVoiceChosen = (): BibleVoice => chosen;

/** Recording on Wi-Fi only is chosen and the phone says it is on mobile data: David is held back, and the phone's voice reads (voiceDecision.ts says why). */
export const heldBackByData = (): boolean => chosen === 'msb-david-wifi' && connectionKind() === 'other';

/** Whether this chapter and these verses could be read by a recording at all, whatever he chose: the MSB's English (the New Testament, whose source is Greek, and the Old Testament, whose
 * source is Hebrew: David's Genesis, mw-zbgo4ep.38; never the Septuagint, whose English is Brenton's), every run English, and the phone online. Whether David recorded the chapter is the timings' say. */
export function recordingEligible(chapter: Chapter | null, verses: readonly PlanVerse[], anyRuns = false): chapter is Chapter {
  if (!chapter || verses.length === 0) return false;
  if (chapter.translation !== 'msb') return false;
  // `anyRuns`: a reading David began goes on in him whatever is woven into the next chapter (the recording reads the English; woven words stay on screen, not spoken: mw-fnvjof.17.436)
  if (!anyRuns && !verses.every((v) => v.runs.every((r) => r.language === 'english'))) return false;
  return !(typeof navigator !== 'undefined' && navigator.onLine === false);
}

/** Tells the voice his Bible voice setting holds (the settings sync's, and a jsdom test's). */
export function setBibleVoice(voice: BibleVoice): void {
  chosen = voice;
}

/** The timings to read `verses` of this chapter by, or undefined for the phone's voice: decided at the tap with nothing awaited. All must hold: he wants the recording,
 * the chapter is the MSB's (no Septuagint), every run of every verse to be read is English (the English view with nothing woven: the
 * recording reads the MSB's English only), the chapter's timings are already loaded and have every verse, and the phone is not offline. */
export function recordingFor(book: string, chapter: Chapter | null, verses: readonly PlanVerse[]): ChapterTimings | undefined {
  if (!wantsRecording() || !recordingEligible(chapter, verses)) return undefined;
  const timings = chapterTimingsNow(book, chapter.chapter);
  if (!timings || !verses.every((v) => spanOf(timings, v.n) !== null)) return undefined;
  return timings;
}

/** What the recording tells the reading. */
export interface RecordingListener {
  /** the verse at the recording's second changed */
  verse(n: number): void;
  /** the span's end was reached (or the recording's own end) */
  reached(): void;
  /** it cannot be played: the reading goes on in the phone's voice */
  failed(): void;
}

/** How long the element may take, from play() to its 'playing', before the reading goes to the phone's voice. */
export const PLAYING_WAIT_MS = 8000;

/** The wait, in ms, from `now` (seconds into the recording) to `end` at `rate`: the recording's seconds go by `rate` times as fast. Never below 0. */
export const endWaitMs = (end: number, now: number, rate: number): number => (Math.max(0, end - now) / (rate > 0 ? rate : 1)) * 1000;

/** A timer fires a little early or the recording stalls: the end counts as reached within this many seconds of it. */
const END_SLACK = 0.05;

/** The end timer is aimed this many seconds of the recording BEFORE the end (inside END_SLACK, so a timer on time stops there): a timer on a busy page fires late (on the
 * Laptop at load 30 by 50-100 ms, John 11:35 +59 ms and 17:3 +74 ms past the end when it was aimed at the end itself), and the stop is at or before the end, never past it.
 * Stopping in the 50 ms before the end cuts nothing: the timing maker's gap pass puts each verse's end 0.05 s after its last sound has died away (scripts/audio-timings/align.py END_AFTER_SOUND). */
export const END_LEAD = 0.04;

/** The longest the element's second is run on by the clock past its last move: a little over one 'timeupdate' (a phone fires one about every 250 ms). Also the furthest
 * the sound is ever taken to be ahead of the element's own second: a recording that stalls with no 'waiting' is cut short by no more than this. */
export const RUN_ON_MS = 300;

/** Within this many ms of the end (by the clock, at his speed) the end timer looks at the element every POLL_MS instead of waiting the whole way: a reading that fell
 * behind the sound is caught as it jumps on. Readings older than this are forgotten: one made while the recording was still starting up says nothing of the sound now. */
export const NEAR_MS = 700;
export const POLL_MS = 20;

/** The last seconds of the recording before the stop (END_SLACK before the span's end) are faded to silence by the element's volume: 1 until FADE before it, SILENT_VOLUME at it. */
export const FADE = 0.06;

/** The volume the stop ends in: -60 dB, which nothing can hear, and never exactly 0. Headless Chromium treats an element at volume 0 (or muted) as silent and its second then
 * snaps from the audio clock, which can run 0.8 to 1.1 s behind the sound for two seconds after a seek, to the wall clock: a stop on time by the clock was paused 0.84 to
 * 1.1 s past the end (John 6:11, 7:50, 2:18, 15:23; on a plain page volume 0 or muted jumped the second +0.98 s in 19 of 19, volume 0.0001 and above in 0 of 40, mw-ar5k42b.46). */
export const SILENT_VOLUME = 0.001;

/** The volume the element is given with the sound `at` seconds into the recording of a span that ends at `end`: 1, then down to SILENT_VOLUME over FADE, silent from END_SLACK before the end. */
export const fadeVolume = (end: number, at: number): number => {
  if (!Number.isFinite(end) || !Number.isFinite(at)) return 1;
  return Math.min(1, Math.max(SILENT_VOLUME, (end - END_SLACK - at) / FADE));
};

let element: HTMLAudioElement | null = null;
let rate = 1;
let timings: ChapterTimings | null = null;
let endSecond = Infinity;
let listener: RecordingListener | null = null;
let lastVerse: number | null = null;
/** where the reading asked to start: applied again once the recording's metadata is in, should the browser have dropped a seek made before it */
let pendingStart: number | null = null;
/** the src the element was given (without the media fragment): the chapter's recording that is loaded */
let loadedAudio: string | null = null;
/** The element was let go for a word said beside the reading (parkRecording): the second it was paused at, to put its src back at; null when it is not parked. */
let parkedAt: number | null = null;
/** the reading began at the chapter's beginning (a chapter, a book or the Bible, from its first verse; a chapter a reading goes on into): its first verse is played from
 * second 0, the narrator's announcement ('Audio Bible, John chapter one') included. A verse, a pericope or a reading from the middle of a chapter has none (mw-82lb97i.28). */
let withTitle = true;
/** the element is silenced (muted) until its second reaches where the reading asked to start (mw-82lb97i.28): a cold element sounds from second 0 until its seek lands */
let muting = false;
/** the reading wants sound now (play() asked for and not paused since): a play() refused after a pause is not a failure */
let wantPlaying = false;
/** the play() asked for last: an answer to an older one is ignored */
let playToken = 0;
let endTimer: ReturnType<typeof setTimeout> | null = null;
let endAimedMs: number | null = null;
let playingWatch: ReturnType<typeof setTimeout> | null = null;
/** the element's second when it was last seen to change, and the clock (performance.now()) then */
let seenSecond = Number.NaN;
let seenAt = 0;
/** its second has been seen to move on since the last play, seek or wait: only a recording seen to play is run on by the clock (one that stalls is not) */
let moving = false;
/** each second the element was seen to move on to in the last NEAR_MS, with the clock then: [second, clock] */
let readings: Array<[number, number]> = [];

/** Forgets the element's movement: after a play, a seek, a pause, a wait for data or a change of speed, its second is trusted alone until it is seen to move on again. */
function holdStill(): void {
  moving = false;
  readings = [];
  seenSecond = element?.currentTime ?? Number.NaN;
  seenAt = performance.now();
}

/** An element whose second moves at least this often (the middle of the gaps between its last readings, ms) is read at every look: it is no step behind the sound. */
export const FINE_GAP_MS = 60;
/** How many of the last gaps between readings are taken to say how often the element's second moves. */
const GAPS = 8;
/** The speed, in seconds of the recording a second, that a reading is carried on at is the element's own over the last NEAR_MS once that is measured from at least this many ms of readings. */
const SPEED_SPAN_MS = 300;
/** The element's own speed is carried a little over (a fraction): a reading is never ahead of the sound, so the carry errs short of it, not past. */
const SPEED_MARGIN = 1.02;

/** The speed, in seconds of the recording a second of the clock, that the readings of the last NEAR_MS are carried on at: his speed (`rate`), except where the element's second
 * is read at every look (moving at least every FINE_GAP_MS) and has run slower than his speed over these readings, and never slower than real time: then its own speed.
 * Under host load headless Chromium played 1.25x at 1.03 s a second and its second told the sound truly at every look; carried on at 1.25x the sound was put 0.14 s ahead of
 * itself and David stopped 111 to 185 ms before a span's end (mw-ar5k42b.23). An audio output does not play slower than real time and keep sounding, so a second that runs slower
 * than 1x at 1x lags the sound (mw-82lb97i.27) and is carried at his speed; and a second that moves in steps (a phone's, each 'timeupdate') has no speed to read, only its steps. */
function carrySpeed(): number {
  if (readings.length < 4) return rate;
  const recent = readings.slice(-(GAPS + 1));
  const gaps = recent.map(([, then], i) => (i === 0 ? 0 : then - recent[i - 1][1])).slice(1).sort((x, y) => x - y);
  if (gaps[Math.floor(gaps.length / 2)] > FINE_GAP_MS) return rate;
  const [first, last] = [readings[0], readings[readings.length - 1]];
  if (last[1] - first[1] < SPEED_SPAN_MS) return rate;
  const own = ((last[0] - first[0]) / (last[1] - first[1])) * 1000;
  return Math.min(rate, Math.max(Math.min(rate, 1), own * SPEED_MARGIN));
}

/** Where the sound is, in seconds of the recording, while it is seen to play forward: the furthest that any reading of the last NEAR_MS, carried on by the clock at carrySpeed(),
 * puts it, and never more than RUN_ON_MS ahead of the element's own second. The element's second moves in steps (each 'timeupdate') and can run behind the sound and jump on, so
 * read alone it can be well behind what is heard; it is never ahead of it. A recording not seen to move (a stall) is where its second says. */
function soundAt(): number {
  if (!element) return Number.NaN;
  const second = element.currentTime;
  const now = performance.now();
  if (second !== seenSecond) {
    const forward = wantPlaying && !element.seeking && second > seenSecond;
    if (!forward || !moving) readings = [];
    moving = forward;
    seenSecond = second;
    seenAt = now;
    if (moving) readings.push([second, now]);
  }
  if (!moving || !wantPlaying) return second;
  while (readings.length > 0 && now - readings[0][1] > NEAR_MS) readings.shift();
  const speed = carrySpeed();
  let at = second + (Math.min(Math.max(0, now - seenAt), RUN_ON_MS) / 1000) * speed;
  for (const [was, then] of readings) at = Math.max(at, was + ((now - then) / 1000) * speed);
  return Math.min(at, second + (RUN_ON_MS / 1000) * rate);
}

/** Gives the element the volume of the fade at the second the sound is at (1 anywhere but the last moments of the span). */
function fade(at: number): void {
  if (!element) return;
  const volume = wantPlaying ? fadeVolume(endSecond, at) : 1;
  if (element.volume !== volume) element.volume = volume;
}

/** Silences the element, or lets it sound: the mute is the element's own flag, apart from the volume the end's fade moves. */
function mute(on: boolean): void {
  muting = on;
  if (element && element.muted !== on) element.muted = on;
}

/** Lets the element sound once its second is at the start the reading asked for (and no seek is under way). Called at 'playing', 'seeked' and each 'timeupdate'. */
function openAtStart(): void {
  if (!muting || !element || element.seeking) return;
  if (pendingStart !== null && element.currentTime + END_SLACK < pendingStart) return;
  mute(false);
}

function clearEndTimer(): void {
  if (endTimer !== null) clearTimeout(endTimer);
  endTimer = null;
  endAimedMs = null;
}

function clearPlayingWatch(): void {
  if (playingWatch !== null) clearTimeout(playingWatch);
  playingWatch = null;
}

/** Aims the end timer at END_LEAD before the span's end from the second the sound is at, at its speed; a paused or ended recording has none. Far from the end the
 * timer wakes NEAR_MS before it; from there it looks again every POLL_MS, fading the volume as the end comes, until the sound is within END_SLACK of the end. */
function aimEnd(): void {
  clearEndTimer();
  if (!element || !wantPlaying || !listener || !Number.isFinite(endSecond)) return;
  const at = soundAt();
  fade(at);
  const wait = endWaitMs(endSecond - END_LEAD, at, rate);
  endAimedMs = wait;
  endTimer = setTimeout(
    () => {
      endTimer = null;
      endAimedMs = null;
      if (!element || !wantPlaying) return;
      // not there yet (the look before the end, a stall, a timer that came early): aim again rather than cut a word off
      if (soundAt() < endSecond - END_SLACK) return aimEnd();
      reach();
    },
    wait > NEAR_MS ? wait - NEAR_MS : Math.min(wait, POLL_MS),
  );
}

/** The wait from now to the span's end that the end timer is aimed by, in ms, or null when none is (a test's). */
export const endTimerMs = (): number | null => endAimedMs;

function reach(): void {
  const to = listener;
  // silent before the pause: nothing more is given to the phone's output at any volume (SILENT_VOLUME, never 0)
  if (element && element.volume > SILENT_VOLUME) element.volume = SILENT_VOLUME;
  halt();
  to?.reached();
}

function fail(): void {
  const to = listener;
  halt();
  to?.failed();
}

/** Pauses the element and drops the listener: nothing more is told. */
function halt(): void {
  parkedAt = null;
  wantPlaying = false;
  playToken++;
  listener = null;
  pendingStart = null;
  clearEndTimer();
  clearPlayingWatch();
  mute(false);
  element?.pause();
  holdStill();
}

function tell(): void {
  if (!element || !timings || !listener) return;
  const now = element.currentTime;
  if (pendingStart !== null) {
    if (now + END_SLACK < pendingStart) return; // the start's seek is not in yet
    pendingStart = null;
  }
  mute(false);
  // at the span's end the verse after it is never told (it may start on the very second the span ends)
  const at = soundAt();
  fade(at);
  if (at >= endSecond - END_SLACK) return reach();
  const n = verseAt(timings, now);
  if (n !== null && n !== lastVerse) {
    lastVerse = n;
    listener.verse(n);
  }
  // the second is fresh: the end timer is aimed again from it, so it never waits for the next 'timeupdate'
  aimEnd();
}

function make(): HTMLAudioElement {
  const audio = new Audio();
  audio.preload = 'auto';
  audio.preservesPitch = true;
  audio.defaultPlaybackRate = rate; // a load sets playbackRate back to this: his speed, not 1 (mw-fnvjof.21)
  audio.playbackRate = rate;
  audio.addEventListener('timeupdate', () => {
    if (wantPlaying) tell();
  });
  audio.addEventListener('playing', () => {
    clearPlayingWatch();
    holdStill();
    openAtStart();
    aimEnd();
  });
  audio.addEventListener('seeking', () => holdStill());
  // no data yet: the sound has stopped where the element's second is
  audio.addEventListener('waiting', () => {
    holdStill();
    aimEnd();
  });
  audio.addEventListener('seeked', () => {
    holdStill();
    openAtStart();
    aimEnd();
  });
  audio.addEventListener('ratechange', () => {
    // A load (a new src, load()) sets the element's rate back to its default; his speed is kept in the default too, and a rate that is not his is put back
    if (audio.playbackRate !== rate) audio.playbackRate = rate;
    readings = []; // made at the speed before
    aimEnd();
  });
  audio.addEventListener('loadedmetadata', () => {
    if (pendingStart === null) return;
    if (Math.abs(audio.currentTime - pendingStart) > END_SLACK) audio.currentTime = pendingStart;
    // The media fragment (#t=) has put the second at the start already: nothing sounds until its seek is in, so the mute is lifted now, a task before 'seeked' and 'playing',
    // which come as the sound does and, run late on a busy host, lost its first 24 ms (mw-fnvjof.17.248).
    else if (muting) mute(false);
  });
  audio.addEventListener('ended', () => {
    if (listener && wantPlaying) reach();
  });
  audio.addEventListener('error', () => {
    if (listener) fail();
  });
  return audio;
}

/** The one element, made on first use. */
function audio(): HTMLAudioElement {
  element ??= make();
  return element;
}

/** The one element, or null before the first recording (a test's, and the media session's later). */
export const recordingElement = (): HTMLAudioElement | null => element;

/** Plays the element now: from a tap, nothing may be awaited before this. A refusal, or no 'playing' in time, is a failure. */
function play(): void {
  const el = audio();
  unpark(el);
  wantPlaying = true;
  const mine = ++playToken;
  el.defaultPlaybackRate = rate;
  el.playbackRate = rate;
  if (el.volume !== 1) el.volume = 1; // a stop at a span's end left it faded to silence
  // an element with no metadata yet (or not at the start asked for) sounds from second 0 until its seek lands: it is silent until the second is there
  mute(pendingStart !== null && pendingStart > END_SLACK && (el.readyState < 1 || Math.abs(el.currentTime - pendingStart) > END_SLACK));
  holdStill();
  clearPlayingWatch();
  playingWatch = setTimeout(() => {
    playingWatch = null;
    if (mine === playToken && wantPlaying && listener) fail();
  }, PLAYING_WAIT_MS);
  let started: Promise<void> | undefined;
  try {
    started = el.play();
  } catch {
    return fail();
  }
  started?.catch(() => {
    if (mine === playToken && wantPlaying && listener) fail();
  });
  aimEnd();
}

/** The second verse `n` is played from: second 0 for the recording's first verse when the reading has its announcement, else the verse's own start. */
function startOf(recording: ChapterTimings, n: number, title: boolean): number | null {
  const span = spanOf(recording, n);
  if (!span) return null;
  return title && recording.verses[0]?.[0] === n ? 0 : span.start;
}

/** Plays `recording` from the start of verse `from` to `until` seconds, telling `to` as it goes. `title` (the default) plays the recording's first verse from second 0, the
 * narrator's announcement included: a chapter, a book or the Bible from its beginning. A verse or a pericope passes false and starts at the verse's own second
 * (mw-82lb97i.28). The src carries the start as a media fragment (#t=) where the element is loaded afresh, so the browser begins there, and the element is silent until its
 * second is at the start. The element and its src are kept when it is the recording already loaded. Call it straight from the tap. `held` loads and seeks it all but does not
 * play: it waits at the verse's start, and resumeRecording plays it (a paused reading opened on a new chapter, mw-82lb97i.47). */
export function playRecording(recording: ChapterTimings, from: number, until: number, to: RecordingListener, title = true, held = false): boolean {
  halt();
  const el = audio();
  withTitle = title;
  const start = startOf(recording, from, title);
  if (timings !== recording || loadedAudio !== recording.audio || el.getAttribute('src') === null) {
    el.src = start !== null && start > 0 ? `${recording.audio}#t=${start}` : recording.audio;
    loadedAudio = recording.audio;
  }
  timings = recording;
  listener = to;
  endSecond = until;
  if (!seekToVerse(from)) {
    listener = null;
    return false;
  }
  if (held) {
    wantPlaying = false;
    playToken++;
    mute(false);
  } else play();
  return true;
}

/** Moves the recording to the start of verse `n` (second 0 for the recording's first verse when the reading has its announcement): the start, Restart and a tapped verse all come here. False when it has no such verse. */
export function seekToVerse(n: number): boolean {
  if (!timings || !element) return false;
  const start = startOf(timings, n, withTitle);
  if (start === null) return false;
  pendingStart = start;
  // a parked element has no src to seek: the place it goes back to moves
  if (parkedAt !== null) {
    parkedAt = start;
    lastVerse = n;
    return true;
  }
  element.currentTime = start;
  lastVerse = n;
  holdStill();
  aimEnd();
  return true;
}

/** Holds the recording at the second it is at. */
export function pauseRecording(): void {
  if (!element) return;
  wantPlaying = false;
  playToken++;
  clearEndTimer();
  clearPlayingWatch();
  mute(false);
  element.pause();
  holdStill();
}

/** Lets go of the element for a word the phone's voice says beside the reading (mw-fnvjof.17.443), keeping the reading's place: held at its second, then paused, its src taken off and emptied
 * (releaseRecording's why: a paused element that still has its src keeps its player, session and audio focus, and the phone's voice may be silent on his car's Bluetooth). The next play
 * (resumeRecording) and seek put the src back at that second. Nothing when no recording is loaded or it is parked already. */
export function parkRecording(): void {
  if (!element || !listener || parkedAt !== null || element.getAttribute('src') === null) return;
  pauseRecording();
  parkedAt = element.currentTime;
  element.removeAttribute('src');
  element.load();
  pendingStart = null;
  holdStill();
}

/** Puts the src back where a parked element was let go: the next play starts from that second (silent until its seek has landed, as a cold element is). */
function unpark(el: HTMLAudioElement): void {
  if (parkedAt === null) return;
  const at = parkedAt;
  parkedAt = null;
  if (loadedAudio === null) return;
  pendingStart = at;
  el.src = at > 0 ? `${loadedAudio}#t=${at}` : loadedAudio;
  el.currentTime = at;
}

/** Plays on from the second it was paused at. */
export function resumeRecording(): void {
  if (!element || !listener) return;
  play();
}

/** Stops the recording and forgets its listener: every new reading and every Stop comes here. */
export function stopRecording(): void {
  halt();
}

/** Lets go of the recording altogether before the phone's voice reads (mw-fnvjof.17.437): the element is paused, its src taken off and emptied (load()), so the browser drops its player
 * and, with it, the media session and audio focus a player holds even paused (Chrome on Android keeps both for a paused element that still has its src). The phone's voice is another app's
 * sound there (Android's TTS engine), and his car went silent when it began after David's. The element itself is kept (made once, for the app's life); the next recording sets its src afresh.
 * Nothing when no recording is loaded. */
export function releaseRecording(): void {
  if (!element) return;
  if (wantPlaying || listener) halt();
  if (element.getAttribute('src') === null) return;
  element.pause();
  mute(false);
  if (element.volume !== 1) element.volume = 1; // a stop at a span's end left it faded to silence
  element.removeAttribute('src');
  element.load();
  loadedAudio = null;
  timings = null;
  lastVerse = null;
  pendingStart = null;
  holdStill();
}

/** His English speed: the recording plays at it, keeping its pitch; a change while it plays takes effect at once. */
export function setRecordedRate(next: number): void {
  if (!(next > 0)) return;
  rate = next;
  readings = []; // made at the speed before
  if (element) {
    element.defaultPlaybackRate = rate;
    element.playbackRate = rate;
    aimEnd();
  }
}

/** Forgets the element and everything about it (a test's: each scenario starts with no element). */
export function resetRecordedVoice(): void {
  halt();
  chosen = bibleVoiceSetting.default;
  element = null;
  loadedAudio = null;
  withTitle = true;
  muting = false;
  timings = null;
  lastVerse = null;
  endSecond = Infinity;
  rate = 1;
}
