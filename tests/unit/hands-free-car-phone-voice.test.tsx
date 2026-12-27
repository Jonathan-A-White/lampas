// tests/unit/hands-free-car-phone-voice.test.tsx — his report (mw-fnvjof.17.437, 2026-12-12): Nehemiah 7 in David on his car's Bluetooth, then at chapter 8 the phone voice "read a little bit ...
// and then it was silent I think it kept reading but it wouldn't come through the Bluetooth anymore". With Hands-free On in the car the wake listens on the car's hands-free microphone
// (wakeInput.ts, mw-5r3p30.1213), and an open microphone on a Bluetooth input puts the phone on the call route (Bluetooth SCO): Chrome's own sound (David's element) goes with it to the car,
// but the phone voice is spoken by Android's TTS engine, another app, whose sound is not carried by the call route. So while the phone voice reads a chapter and the wake's input is the car's,
// the wake lets go of the microphone (the voice waits for it to close and settle, as a tutor's answer does, mw-rl10piw.74), and listens again when David takes the reading back or it ends.
// On the phone's own microphone nothing changes: the wake is heard over the phone voice, to pause it (features/hands-free-loop.feature).
// The phone is voice-kit's honest microphone with named inputs (tests/support/fake-mic.ts stubPhoneInputs), the wake the kit's fake fed by that stream (fake-wake.ts hearStreams), the speech
// engine and the audio element tests/support's honest fakes.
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
import { continueInto } from '../../src/speech/crossing';
import { getReading, planOf, startReading, stopReading, type PlanVerse } from '../../src/speech/readAloud';
import { resetRecordedVoice, setBibleVoice } from '../../src/speech/recordedVoice';
import { decideVoice, forgetVoiceNotices } from '../../src/speech/voiceDecision';
import { stubAudio, type FakeAudio } from '../support/fake-audio';
import { stubChapterFetch } from '../support/chapter-fetch';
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
let phone: PhoneInputs | null = null;
let neh7: Chapter;
let neh8: Chapter;
/** Whether the wake's microphone was open as each utterance was handed to the engine. */
let micAtSpeak: boolean[] = [];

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
  setConnectionForTests({ type: 'wifi' });
  stubChapterFetch();
  neh7 = await loadChapter('neh', 7);
  neh8 = await loadChapter('neh', 8);
  stubDavidsNeh7();
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => ({ addEventListener: () => {}, release: async () => {} }) } });
  quietInfo();
  micAtSpeak = [];
  const speak = synth.honest.synth.speak.bind(synth.honest.synth);
  synth.honest.synth.speak = (u) => {
    micAtSpeak.push(wake.listening);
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

/** David reads Nehemiah 7 to its end (the wake listening all through), and the reading goes on into chapter 8, which he has not recorded: the phone voice reads it. */
async function davidThenThePhoneVoice(): Promise<void> {
  // 'Hands-free on' was said as it was turned On, before the wake opened
  micAtSpeak = [];
  setBibleVoice('msb-david');
  await loadBookTimings('neh');
  const say = decideVoice('neh', neh7, plain(neh7), true);
  expect(say.recorded).toBeDefined();
  startReading({ chapter: 7, plan: plain(neh7), from: 1, continuous: true, book: 'neh', span: 'book', recorded: say.recorded });
  audio.advanceTo(5 + EACH);
  expect(wake.listening).toBe(true);
  audio.advanceTo(5 + neh7.verses.length * EACH);
  await vi.waitFor(() => expect(getReading().crossing).toEqual({ book: 'neh', chapter: 8 }), { timeout });
  continueInto('neh', 8, neh8, plain(neh8));
  expect(getReading().recorded).toBe(false);
  await vi.waitFor(() => expect(micAtSpeak.length).toBeGreaterThan(0), { timeout });
}

describe("Hands-free on the car's Bluetooth, at the hand-over from David to the phone voice", () => {
  it("the wake lets go of the car's microphone before the phone voice speaks, and listens again when the reading is over", async () => {
    await handsFreeOn(CAR, 'Car kit (hands-free)');
    await davidThenThePhoneVoice();
    expect(micAtSpeak.every((open) => !open)).toBe(true);
    expect(phone?.openLabels()).toEqual([]);
    // the verse after it too
    synth.finish();
    for (let i = 0; i < 20 && synth.speaking && getReading().verse === 1; i++) synth.finish();
    await vi.waitFor(() => expect(getReading().verse).toBeGreaterThan(1), { timeout });
    expect(micAtSpeak.every((open) => !open)).toBe(true);
    stopReading();
    await waitFor(() => expect(wake.listening).toBe(true));
    await waitFor(() => expect(phone?.openLabels()).toEqual(['Car kit (hands-free)']));
  });

  it('a reading in David after one in the phone voice keeps the wake listening from its first second', async () => {
    await handsFreeOn(CAR, 'Car kit (hands-free)');
    await davidThenThePhoneVoice();
    stopReading();
    // the wake is open again (its stream opens a moment before the wake itself is running)
    await waitFor(() => expect(phone?.openLabels()).toEqual(['Car kit (hands-free)']));
    await waitFor(() => expect(wake.listening).toBe(true));
    const say = decideVoice('neh', neh7, plain(neh7), true);
    startReading({ chapter: 7, plan: plain(neh7), from: 1, continuous: true, book: 'neh', span: 'book', recorded: say.recorded });
    expect(getReading().recorded).toBe(true);
    expect(wake.listening).toBe(true);
    expect(phone?.openLabels()).toEqual(['Car kit (hands-free)']);
  });

  it("on the phone's own microphone the wake goes on listening over the phone voice, to pause it", async () => {
    await handsFreeOn(NO_CAR, 'Default');
    await davidThenThePhoneVoice();
    expect(micAtSpeak.every((open) => open)).toBe(true);
    expect(wake.listening).toBe(true);
  });
});
