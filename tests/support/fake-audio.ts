// tests/support/fake-audio.ts — the phone's audio element for the jsdom steps (jsdom plays nothing): play() is recorded with the path of the
// src it was asked to play and resolves, as the sound starts, and 'playing' follows it; the sound ends when the test says (end(), which fires 'ended' as a phone does) and
// pause() stops it. Used where the app plays a bundled clip (a one-letter Greek word's sound, mw-5r3p30.347) and the recorded voice (mw-82lb97i.3): the element's
// time moves only when the test moves it (advanceTo, which fires 'timeupdate' every quarter second of the recording as a phone does), and fail() fires 'error'. load() is
// recorded with the src it loaded ('' when the src was taken off: the element let go of its player, mw-fnvjof.17.437). A new src and load() set playbackRate back to defaultPlaybackRate, as a browser's load algorithm does (mw-fnvjof.21).
// Undo with vi.restoreAllMocks().
import { vi } from 'vitest';

export interface FakeAudio {
  /** the path of each src play() was called on, in order ('/sounds/modern/o.mp3') */
  played: string[];
  /** the whole src of each play(), in order ('https://...mp3') */
  sources: string[];
  /** the element's currentTime at each play(), in order */
  playedAt: number[];
  /** called at each play() with its path: a step that puts clips and the voice in one order counts what the voice was handed by then */
  onPlay: ((path: string) => void) | null;
  /** the element playing now, or null */
  playing(): HTMLMediaElement | null;
  /** the element play() was last called on, playing or paused, or null */
  last(): HTMLMediaElement | null;
  /** the clip playing now ends by itself */
  end(): void;
  /** the element playing now plays on to `second` of its recording ('timeupdate' every quarter second on the way) */
  advanceTo(second: number): void;
  /** the last element played fails to load or play ('error') */
  fail(): void;
  /** the src of each element at each load(), in order ('' for one with no src: an element emptied, its player let go) */
  loads: string[];
}

const pathOf = (src: string): string => (src.startsWith('blob:') ? src : decodeURIComponent(new URL(src, 'http://localhost/').pathname));

/** A browser fires 'timeupdate' about four times a second. */
const TICK = 0.25;

/** The load algorithm of the HTML spec sets playbackRate back to defaultPlaybackRate, and fires 'ratechange' when that changes it: a browser does it for every new src and every load(). */
function resetRate(el: HTMLMediaElement): void {
  if (el.playbackRate === el.defaultPlaybackRate) return;
  el.playbackRate = el.defaultPlaybackRate;
  el.dispatchEvent(new Event('ratechange'));
}

const ORIGINAL_SRC_SET = typeof HTMLMediaElement === 'undefined' ? undefined : Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src')?.set;

export function stubAudio(): FakeAudio {
  let now: HTMLMediaElement | null = null;
  let lastPlayed: HTMLMediaElement | null = null;
  const fake: FakeAudio = {
    played: [],
    sources: [],
    playedAt: [],
    onPlay: null,
    loads: [],
    playing: () => now,
    last: () => lastPlayed,
    end() {
      const el = now;
      now = null;
      el?.dispatchEvent(new Event('ended'));
    },
    advanceTo(second) {
      const el = now;
      if (!el) throw new Error('no audio element is playing');
      while (now === el && el.currentTime < second) {
        el.currentTime = Math.min(second, el.currentTime + TICK);
        el.dispatchEvent(new Event('timeupdate'));
      }
    },
    fail() {
      const el = lastPlayed;
      if (!el) throw new Error('no audio element was played');
      if (now === el) now = null;
      el.dispatchEvent(new Event('error'));
    },
  };
  const play = (el: HTMLMediaElement): Promise<void> => {
    const path = pathOf(el.src);
    fake.played.push(path);
    fake.sources.push(el.src);
    fake.playedAt.push(el.currentTime);
    now = el;
    lastPlayed = el;
    fake.onPlay?.(path);
    // a phone fires 'playing' once the sound has started
    queueMicrotask(() => {
      if (now === el) el.dispatchEvent(new Event('playing'));
    });
    return Promise.resolve();
  };
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
    return play(this);
  });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (this: HTMLMediaElement) {
    if (now === this) now = null;
  });
  // load() (jsdom has none) starts the element afresh from its src as a browser does: what played stops, and with no src the element holds nothing
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(function (this: HTMLMediaElement) {
    if (now === this) now = null;
    fake.loads.push(this.getAttribute('src') ?? '');
    resetRate(this);
  });
  // a new src runs the same load algorithm (load() does not run in jsdom, so the setter calls it)
  // (the original, taken once: a second stubAudio before restoreAllMocks would otherwise wrap its own mock)
  if (ORIGINAL_SRC_SET) {
    vi.spyOn(HTMLMediaElement.prototype, 'src', 'set').mockImplementation(function (this: HTMLMediaElement, value: string) {
      ORIGINAL_SRC_SET.call(this, value);
      resetRate(this);
    });
  }
  return fake;
}
