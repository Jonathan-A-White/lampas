// tests/unit/hands-free-car-word-beside-david.test.tsx — mw-fnvjof.17.443, found by mw-fnvjof.17.437 (his Nehemiah 7 in David on the car's Bluetooth, then the phone voice silent). A word tapped, or a
// Hands-free sentence ('Go ahead', the place it says), while a David reading is PAUSED (or playing) is the phone's voice too, said by Android's TTS engine as another app. Held the way David's element
// was kept before 437 (paused, but with its src, its player, the media session and audio focus) and with the wake's open microphone on the car's hands-free input (the call route), that word may be
// silent on the car. So the word is handed to the engine only once the wake has let go of the car's microphone, David's element is let go (its src taken off, the lock screen's session off), and Resume
// goes on from the second David was paused at. On the phone's own microphone nothing changes. The phone is voice-kit's honest microphone with named inputs (stubPhoneInputs), the wake the kit's fake
// fed by that stream (hearStreams), the speech engine, the audio element and the media session tests/support's honest fakes.
import 'fake-indexeddb/auto';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetTimings, loadBookTimings } from '../../src/data/audioTimings';
import { forgetChapters, loadChapter, type Chapter } from '../../src/data/chapter';
import { db } from '../../src/data/db';
import { setSetting } from '../../src/settings/store';
import { handsFreeMicSetting } from '../../src/settings/definitions/handsFreeMic';
import { clearBus } from '../../src/events/bus';
import { HandsFreeGate } from '../../src/handsFree/HandsFreeGate';
import { handsFreeSeam, resetHandsFree } from '../../src/handsFree/session';
import { setHandsFree } from '../../src/handsFree/switch';
import { setConnectionForTests } from '../../src/speech/connection';
import { SETTING_SAID_KEY, speakText, speakWord } from '../../src/speech/greek';
import { resetMediaSession } from '../../src/speech/mediaSession';
import { getReading, pauseReading, planOf, resumeReading, startReading, stopReading, type PlanVerse } from '../../src/speech/readAloud';
import { recordingElement, resetRecordedVoice, setBibleVoice } from '../../src/speech/recordedVoice';
import { decideVoice, forgetVoiceNotices } from '../../src/speech/voiceDecision';
import { stubAudio, type FakeAudio } from '../support/fake-audio';
import { stubChapterFetch } from '../support/chapter-fetch';
import { stubMediaSession, unstubMediaSession, type FakeMediaSession } from '../support/fake-media-session';
import { stubPhoneInputs, type PhoneInput, type PhoneInputs } from '../support/fake-mic';
import { stubRecognizer } from '../support/fake-recognizer';
import { ENGLISH_VOICE, HEBREW_VOICE, stubSpeech, type FakeSynth } from '../support/fake-speech';
import { hearStreams, serveWakeModel, stubWake, type WakeFake } from '../support/fake-wake';
import { quietInfo } from '../support/quiet-info';
import { ASYNC_WAIT_MS } from '../support/timeouts';

const timeout = ASYNC_WAIT_MS;
const CLIP_RATE = 16_000;
const EACH = 10;

const CAR: PhoneInput[] = [
  { deviceId: 'default', label: 'Default', groupId: 'phone-route', silent: true },
  { deviceId: 'car-hf', label: 'Car kit (hands-free)', groupId: 'car' },
  { deviceId: 'phone-mic', label: 'Phone microphone', groupId: 'phone' },
];
const NO_CAR: PhoneInput[] = [
  { deviceId: 'default', label: 'Default', groupId: 'phone' },
  { deviceId: 'phone-mic', label: 'Phone microphone', groupId: 'phone' },
];

let wake: WakeFake;
let synth: FakeSynth;
let audio: FakeAudio;
let session: FakeMediaSession;
let phone: PhoneInputs | null = null;
let neh7: Chapter;
/** The wake's microphone, David's element and the lock screen's session as each utterance was handed to the engine. */
interface AtSpeak {
  text: string;
  micOpen: boolean;
  elementPlaying: boolean;
  src: string | null;
  session: string;
}
let atSpeak: AtSpeak[] = [];

const stamps = (verses: Chapter['verses']): [number, number, number][] => verses.map((v, i) => [v.n, 5 + i * EACH, 5 + (i + 1) * EACH]);
const plain = (chapter: Chapter): PlanVerse[] => planOf(chapter.verses, 'english', null, 'hbo');

/** David has Nehemiah 7 only; everything else is the chapters' own fetch, and the wake model. */
function stubDavidsNeh7(): void {
  stubChapterFetch();
  const chapters = globalThis.fetch;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/msb-david/index.json')) return Promise.resolve(Response.json({ v: 1, edition: 'msb-david', voice: 'David', books: { neh: [7] } }));
    if (url.endsWith('/msb-david/neh.json'))
      return Promise.resolve(
        Response.json({ v: 1, edition: 'msb-david', book: 'neh', chapters: { 7: { audio: 'https://example.test/neh-7.mp3', duration: 5 + neh7.verses.length * EACH, verses: stamps(neh7.verses) } } }),
      );
    return chapters(input, init);
  });
  serveWakeModel();
}

beforeEach(async () => {
  cleanup();
  stopReading();
  resetHandsFree();
  clearBus();
  window.localStorage.clear();
  forgetVoiceNotices();
  forgetTimings();
  forgetChapters();
  resetRecordedVoice();
  wake = stubWake({ label: 'Default' });
  hearStreams(wake, CLIP_RATE);
  handsFreeSeam.quietMs = 300;
  stubRecognizer();
  synth = stubSpeech([ENGLISH_VOICE, HEBREW_VOICE]);
  audio = stubAudio();
  resetMediaSession();
  session = stubMediaSession();
  setConnectionForTests({ type: 'wifi' });
  stubChapterFetch();
  neh7 = await loadChapter('neh', 7);
  stubDavidsNeh7();
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => ({ addEventListener: () => {}, release: async () => {} }) } });
  quietInfo();
  atSpeak = [];
  const speak = synth.honest.synth.speak.bind(synth.honest.synth);
  synth.honest.synth.speak = (u) => {
    const el = recordingElement();
    atSpeak.push({ text: u.text, micOpen: wake.listening, elementPlaying: el !== null && audio.playing() === el, src: el?.getAttribute('src') ?? null, session: session.playbackState });
    speak(u);
  };
  await db.open();
  await db.settings.clear();
  // these tests are of the car's way: Microphone is Car (the phone's, the default, is tests/unit/wakeInput.test.ts and the last tests of hands-free-car-mic.test.tsx)
  await setSetting(handsFreeMicSetting, 'car');
});

afterEach(() => {
  cleanup();
  stopReading();
  resetHandsFree();
  delete handsFreeSeam.quietMs;
  wake.uninstall();
  phone?.uninstall();
  phone = null;
  setConnectionForTests(undefined);
  resetRecordedVoice();
  resetMediaSession();
  unstubMediaSession();
  forgetTimings();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Hands-free is On with these inputs and the wake has settled on `label`. */
async function handsFreeOn(inputs: PhoneInput[], label: string): Promise<void> {
  phone = stubPhoneInputs(inputs);
  render(<HandsFreeGate />);
  await act(async () => {
    await setHandsFree(true);
  });
  // the phone says 'Hands-free on' to its end (mw-rl10piw.80): no wait for the app to give up on it
  act(() => synth.finish());
  await waitFor(() => expect(wake.listening).toBe(true));
  await waitFor(() => expect(phone?.openLabels()).toEqual([label]));
}

/** David reads Nehemiah 7 (the wake listening all through), is at verse 2's second `at`, and is PAUSED there. */
async function davidPausedAt(at: number): Promise<void> {
  setBibleVoice('msb-david');
  await loadBookTimings('neh');
  const say = decideVoice('neh', neh7, plain(neh7), true);
  expect(say.recorded).toBeDefined();
  startReading({ chapter: 7, plan: plain(neh7), from: 1, continuous: true, book: 'neh', span: 'book', recorded: say.recorded });
  audio.advanceTo(at);
  expect(getReading().recorded).toBe(true);
  pauseReading();
  expect(getReading().status).toBe('paused');
  expect(wake.listening).toBe(true);
  atSpeak = [];
}

/** Every utterance found the wake's microphone shut, David's element let go (not playing, no src) and the lock screen's session not 'playing'. */
function expectLetGoAtEverySpeak(): void {
  expect(atSpeak.length).toBeGreaterThan(0);
  for (const at of atSpeak) {
    expect(at, `at "${at.text.slice(0, 40)}"`).toMatchObject({ micOpen: false, elementPlaying: false, src: null });
    expect(at.session).not.toBe('playing');
  }
}

describe("a word said beside a PAUSED David reading, on the car's Bluetooth", () => {
  it("is handed to the engine with the car's microphone shut and David's element let go, and the wake listens again after it", async () => {
    await handsFreeOn(CAR, 'Car kit (hands-free)');
    await davidPausedAt(5 + EACH + 3);
    act(() => {
      speakWord('λόγος', 'greek');
    });
    await vi.waitFor(() => expect(atSpeak.length).toBeGreaterThan(0), { timeout });
    expectLetGoAtEverySpeak();
    expect(phone?.openLabels()).toEqual([]);
    // the word is over: the wake is heard again, and the reading is still David's, paused
    for (let i = 0; i < 20 && synth.speaking; i++) synth.finishAll();
    await waitFor(() => expect(wake.listening).toBe(true), { timeout });
    expect(getReading()).toMatchObject({ status: 'paused', recorded: true });
  });

  it("a Hands-free sentence (the place it says) is said the same way", async () => {
    await handsFreeOn(CAR, 'Car kit (hands-free)');
    await davidPausedAt(5 + EACH + 3);
    act(() => {
      speakText('Nehemiah 7', SETTING_SAID_KEY, { language: 'english' });
    });
    await vi.waitFor(() => expect(atSpeak.length).toBeGreaterThan(0), { timeout });
    expectLetGoAtEverySpeak();
  });

  it('Resume goes on in David from the second he was paused at, after the word', async () => {
    await handsFreeOn(CAR, 'Car kit (hands-free)');
    await davidPausedAt(5 + EACH + 3);
    const before = recordingElement()?.currentTime ?? 0;
    expect(before).toBeGreaterThan(5 + EACH);
    act(() => {
      speakWord('λόγος', 'greek');
    });
    await vi.waitFor(() => expect(atSpeak.length).toBeGreaterThan(0), { timeout });
    for (let i = 0; i < 20 && synth.speaking; i++) synth.finishAll();
    await waitFor(() => expect(wake.listening).toBe(true), { timeout });
    const played = audio.played.length;
    act(() => resumeReading());
    expect(audio.played.length).toBe(played + 1);
    expect(audio.sources.at(-1)).toContain('https://example.test/neh-7.mp3');
    expect(audio.playedAt.at(-1)).toBeCloseTo(before, 1);
    expect(getReading()).toMatchObject({ status: 'reading', recorded: true });
  });

  it("on the phone's own microphone the word is said at once, with the wake listening, and David's element is let go", async () => {
    await handsFreeOn(NO_CAR, 'Default');
    await davidPausedAt(5 + EACH + 3);
    act(() => {
      speakWord('λόγος', 'greek');
    });
    expect(atSpeak.length).toBeGreaterThan(0);
    for (const at of atSpeak) expect(at).toMatchObject({ micOpen: true, elementPlaying: false, src: null });
    expect(wake.listening).toBe(true);
  });
});
