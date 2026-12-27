// tests/unit/hands-free-wake-state.test.tsx — his report (mw-rl10piw.79, 2026-12-17, 0.7.647): on his phone the wake heard nothing for two minutes, twice, and the log he sent
// ('Send what Hands-free heard') said only "Nothing was logged in the last two minutes: Hands-free did not listen." So either the wake was not running (the microphone refused, stopped
// and never started again, held shut beside David's recording: mw-fnvjof.17.437 and .443) or it ran and heard nothing; the log could not tell which.
//  1. The log always carries the wake's state at send time and its last three changes with their reasons and times (wakeLog.ts logWakeState), even with nothing heard and nothing
//     else in the last two minutes.
//  2. The wake is running again within 3 s (WITHIN_MS) after: (a) David reads a chapter and the reading ends, (b) a phone-voice reading ends, (c) the app comes back from the background.
//     The 3 s are the app's own (mw-rl10piw.81): from Hands-free On the app's timers are on a held clock (tests/support/held-clock.ts), so a slow host adds nothing to them.
// The phone is voice-kit's honest microphone with named inputs (tests/support/fake-mic.ts stubPhoneInputs), the wake the kit's fake fed by that stream (fake-wake.ts hearStreams),
// the speech engine and the audio element tests/support's honest fakes.
import 'fake-indexeddb/auto';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetTimings, loadBookTimings } from '../../src/data/audioTimings';
import { forgetChapters, loadChapter, type Chapter } from '../../src/data/chapter';
import { db } from '../../src/data/db';
import { setSetting } from '../../src/settings/store';
import { handsFreeMicSetting } from '../../src/settings/definitions/handsFreeMic';
import { clearBus } from '../../src/events/bus';
import { HandsFreeGate } from '../../src/handsFree/HandsFreeGate';
import { handsFreeSeam, resetHandsFree } from '../../src/handsFree/session';
import { sendWhatHandsFreeHeard } from '../../src/handsFree/sendLog';
import { setHandsFree } from '../../src/handsFree/switch';
import { forgetWakeLog, logWakeState, wakeLogLines, wakeLogSeam, wakeStateNow } from '../../src/handsFree/wakeLog';
import { setConnectionForTests } from '../../src/speech/connection';
import { getReading, pauseReading, planOf, resumeReading, startReading, stopReading, type PlanVerse } from '../../src/speech/readAloud';
import { resetRecordedVoice, setBibleVoice } from '../../src/speech/recordedVoice';
import { decideVoice, forgetVoiceNotices } from '../../src/speech/voiceDecision';
import { stubAudio, type FakeAudio } from '../support/fake-audio';
import { stubChapterFetch } from '../support/chapter-fetch';
import { stubPhoneInputs, type PhoneInput, type PhoneInputs } from '../support/fake-mic';
import { stubRecognizer } from '../support/fake-recognizer';
import { ENGLISH_VOICE, HEBREW_VOICE, stubSpeech, type FakeSynth } from '../support/fake-speech';
import { hearStreams, serveWakeModel, stubWake, type WakeFake } from '../support/fake-wake';
import { holdTheClock, withinOnTheHeldClock } from '../support/held-clock';
import { quietInfo } from '../support/quiet-info';
import { ASYNC_WAIT_MS } from '../support/timeouts';

const sent = vi.hoisted(() => ({ requests: [] as { kind: string; request: Record<string, unknown> }[] }));
vi.mock('../../src/services/tutor', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/services/tutor')>();
  return {
    ...actual,
    askGrind: async (kind: string, request: Record<string, unknown>) => {
      sent.requests.push({ kind, request });
      return { status: 'sent' };
    },
  };
});

const timeout = ASYNC_WAIT_MS;
/** The suite's wait; under the held clock vi.waitFor moves the app's time on as it polls (Testing Library's waitFor does not). */
const until = (check: () => void) => vi.waitFor(check, { timeout });
const CLIP_RATE = 16_000;
const EACH = 10;
/** How soon the wake must be running again once what held it shut has ended. */
const WITHIN_MS = 3000;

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
  forgetWakeLog();
  sent.requests.length = 0;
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
  await db.open();
  await db.settings.clear();
  // these tests are of the car's way: Microphone is Car (the phone's, the default, is tests/unit/wakeInput.test.ts and the last tests of hands-free-car-mic.test.tsx)
  await setSetting(handsFreeMicSetting, 'car');
});

afterEach(() => {
  cleanup();
  pageIs('visible');
  delete (document as unknown as Record<string, unknown>).visibilityState;
  delete (document as unknown as Record<string, unknown>).hidden;
  stopReading();
  resetHandsFree();
  forgetWakeLog();
  delete handsFreeSeam.quietMs;
  delete wakeLogSeam.now;
  wake.uninstall();
  phone?.uninstall();
  phone = null;
  setConnectionForTests(undefined);
  resetRecordedVoice();
  forgetTimings();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The page goes to the background or comes back, as a phone's browser tells it. */
function pageIs(state: 'hidden' | 'visible'): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => state === 'hidden' });
  document.dispatchEvent(new Event('visibilitychange'));
}

/** Hands-free is On with these inputs and the wake has settled on `label`. */
async function handsFreeOn(inputs: PhoneInput[], label: string): Promise<void> {
  phone = stubPhoneInputs(inputs);
  // every timer the app sets from here on is on the held clock, so what it chooses to wait is what runningWithin3s counts
  holdTheClock();
  render(<HandsFreeGate />);
  await act(async () => {
    await setHandsFree(true);
  });
  // the phone says 'Hands-free on' to its end (mw-rl10piw.80): no wait for the app to give up on it
  act(() => synth.finish());
  await until(() => expect(wake.listening).toBe(true));
  await until(() => expect(phone?.openLabels()).toEqual([label]));
}

/** The wake is running (listening, its microphone open on `label`) within WITHIN_MS of the app's own time, and the log's state says so. */
async function runningWithin3s(label: string): Promise<void> {
  const running = (): boolean => wake.listening && phone?.openLabels().join() === label && wakeStateNow()?.state === 'running';
  await withinOnTheHeldClock(WITHIN_MS, running);
  expect(wake.listening).toBe(true);
  expect(phone?.openLabels()).toEqual([label]);
  expect(wakeStateNow()?.state).toBe('running');
}

/** David reads Nehemiah 7 from its first verse; the chapter is all of it. */
async function davidReads(): Promise<void> {
  setBibleVoice('msb-david');
  await loadBookTimings('neh');
  const say = decideVoice('neh', neh7, plain(neh7), true);
  expect(say.recorded).toBeDefined();
  startReading({ chapter: 7, plan: plain(neh7), from: 1, continuous: true, book: 'neh', span: 'chapter', recorded: say.recorded });
  expect(getReading().recorded).toBe(true);
}

/** The phone voice reads Nehemiah 8 (David has not recorded it) from its first verse; the chapter is all of it. */
function phoneVoiceReads(): void {
  startReading({ chapter: 8, plan: plain(neh8), from: 1, continuous: true, book: 'neh', span: 'chapter' });
  expect(getReading().recorded).toBe(false);
}

/** The phone voice finishes each utterance until the reading is over. */
async function phoneVoiceReadsToTheEnd(): Promise<void> {
  for (let i = 0; i < 400 && getReading().status !== 'idle'; i++) {
    await vi.waitFor(() => expect(synth.speaking || getReading().status === 'idle').toBe(true), { timeout });
    if (synth.speaking) synth.finish();
  }
  expect(getReading().status).toBe('idle');
}

describe('the wake log carries the wake\'s state, even when nothing was heard', () => {
  it('an empty log still says the wake\'s state at send time and its last three changes, each with its reason and time', () => {
    let now = Date.parse('2026-12-17T01:20:00Z');
    wakeLogSeam.now = () => now;
    logWakeState('running', 'listening on "Car kit (hands-free)"');
    now += 10_000;
    logWakeState('held shut', 'the phone voice reads on the car\'s microphone');
    now += 10_000;
    logWakeState('restarting', 'the reading ended');
    now += 10_000;
    logWakeState('mic refused', 'NotAllowedError: Permission denied');
    now += 10_000;
    logWakeState('stopped', 'Hands-free was turned off');
    // five minutes go by with nothing logged: every ordinary line is gone
    now += 5 * 60_000;
    const lines = wakeLogLines();
    expect(lines.some((line) => /trying|hears|heard|state: /.test(line))).toBe(false);
    // the state now, since when, and why
    expect(lines).toContainEqual('01:25:40 wake state now: stopped since 01:20:40: Hands-free was turned off');
    // the last three changes, oldest first: 'running' and 'held shut' are older than these
    expect(lines.filter((line) => /wake state change/.test(line))).toEqual([
      '01:20:20 wake state change: restarting: the reading ended',
      '01:20:30 wake state change: mic refused: NotAllowedError: Permission denied',
      '01:20:40 wake state change: stopped: Hands-free was turned off',
    ]);
    expect(wakeStateNow()).toMatchObject({ state: 'stopped', why: 'Hands-free was turned off' });
  });

  it('the log he sends carries it in its text and in its summary, with no speech heard', async () => {
    forgetWakeLog();
    logWakeState('stopped', 'the page is in the background');
    await sendWhatHandsFreeHeard();
    expect(sent.requests).toHaveLength(1);
    const { request } = sent.requests[0];
    expect(String(request.text)).toMatch(/wake state now: stopped since \d\d:\d\d:\d\d: the page is in the background/);
    expect(String(request.text)).toMatch(/wake state change: stopped: the page is in the background/);
    expect(String(request.summary)).toContain('stopped: the page is in the background');
  });

  it('a wake that never started says so', () => {
    forgetWakeLog();
    expect(wakeLogLines()).toContainEqual(expect.stringMatching(/wake state now: not started/));
    expect(wakeStateNow()).toBeNull();
  });
});

describe.each([
  ["on the car's microphone", CAR, 'Car kit (hands-free)'],
  ["on the phone's own microphone", NO_CAR, 'Default'],
] as const)('the wake is running again within 3 s %s', (_name, inputs, label) => {
  it('(a) after David reads a chapter and the reading ends', async () => {
    await handsFreeOn([...inputs], label);
    await davidReads();
    audio.advanceTo(5 + EACH);
    expect(wake.listening).toBe(true);
    audio.advanceTo(5 + neh7.verses.length * EACH);
    await vi.waitFor(() => expect(getReading().status).toBe('idle'), { timeout });
    await runningWithin3s(label);
  });

  it('(b) after a phone-voice reading ends', async () => {
    await handsFreeOn([...inputs], label);
    phoneVoiceReads();
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    await phoneVoiceReadsToTheEnd();
    await runningWithin3s(label);
  });

  it('(b) after David, then a phone-voice reading, end', async () => {
    await handsFreeOn([...inputs], label);
    await davidReads();
    audio.advanceTo(5 + neh7.verses.length * EACH);
    await vi.waitFor(() => expect(getReading().status).toBe('idle'), { timeout });
    phoneVoiceReads();
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    await phoneVoiceReadsToTheEnd();
    await runningWithin3s(label);
  });

  it('(c) after the app comes back from the background', async () => {
    await handsFreeOn([...inputs], label);
    pageIs('hidden');
    await until(() => expect(wake.listening).toBe(false));
    expect(wakeStateNow()?.state).toBe('stopped');
    pageIs('visible');
    await runningWithin3s(label);
  });

  it('(c) after the app comes back from the background where a phone-voice reading was paused by it', async () => {
    await handsFreeOn([...inputs], label);
    phoneVoiceReads();
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    // the package pauses the phone's speech as the page goes to the background; the reading waits for his Resume
    pauseReading();
    pageIs('hidden');
    await until(() => expect(wake.listening).toBe(false));
    pageIs('visible');
    expect(getReading().status).toBe('paused');
    await runningWithin3s(label);
  });

  it('(c) after the app comes back from the background where David\'s reading ended meanwhile', async () => {
    await handsFreeOn([...inputs], label);
    await davidReads();
    audio.advanceTo(5 + EACH);
    pageIs('hidden');
    await until(() => expect(wake.listening).toBe(false));
    audio.advanceTo(5 + neh7.verses.length * EACH);
    await vi.waitFor(() => expect(getReading().status).toBe('idle'), { timeout });
    pageIs('visible');
    await runningWithin3s(label);
  });
});

describe("a reading he paused (the page's going to the background does it, and so does the command 'pause') does not keep the wake shut", () => {
  /** Whether the wake's microphone was open as each utterance was handed to the engine, and as a paused one was resumed. */
  let micAtVoice: boolean[] = [];

  beforeEach(() => {
    micAtVoice = [];
    const speak = synth.honest.synth.speak.bind(synth.honest.synth);
    synth.honest.synth.speak = (u) => {
      micAtVoice.push(wake.listening);
      speak(u);
    };
    const resume = synth.honest.synth.resume.bind(synth.honest.synth);
    synth.honest.synth.resume = () => {
      micAtVoice.push(wake.listening);
      resume();
    };
  });

  it("on the car's microphone, the phone voice paused: the wake is running within 3 s, and his Resume reads on only once the microphone has closed", async () => {
    await handsFreeOn(CAR, 'Car kit (hands-free)');
    phoneVoiceReads();
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    expect(wake.listening).toBe(false);
    pauseReading();
    await vi.waitFor(() => expect(getReading().status).toBe('paused'), { timeout });
    await runningWithin3s('Car kit (hands-free)');
    micAtVoice = [];
    // 'Resume': the voice is the phone's, so the microphone is let go before it sounds
    resumeReading();
    await vi.waitFor(() => expect(getReading().status).toBe('reading'), { timeout });
    await vi.waitFor(() => expect(micAtVoice.length).toBeGreaterThan(0), { timeout });
    expect(micAtVoice.every((open) => !open)).toBe(true);
    expect(wake.listening).toBe(false);
    stopReading();
    await runningWithin3s('Car kit (hands-free)');
  });

  it("a paused tutor's answer: the wake is running within 3 s, and its Resume waits for the microphone to close", async () => {
    await handsFreeOn(NO_CAR, 'Default');
    startReading({ chapter: 8, plan: plain(neh8), from: 1, continuous: false, answer: 7 });
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    expect(wake.listening).toBe(false);
    pauseReading();
    await vi.waitFor(() => expect(getReading().status).toBe('paused'), { timeout });
    await runningWithin3s('Default');
    micAtVoice = [];
    resumeReading();
    await vi.waitFor(() => expect(micAtVoice.length).toBeGreaterThan(0), { timeout });
    expect(micAtVoice.every((open) => !open)).toBe(true);
    stopReading();
    await runningWithin3s('Default');
  });
});

describe('no input would open for a while (another app holds the microphone)', () => {
  it('the wake tries the inputs again by itself and is running within 3 s of the microphone being free', async () => {
    handsFreeSeam.retryMs = 500;
    // the car's microphone carries sound, then goes quiet: the wake leaves it and looks for another input
    const car: PhoneInput = { deviceId: 'car-hf', label: 'Car kit (hands-free)', groupId: 'car' };
    await handsFreeOn([car, { deviceId: 'default', label: 'Default', groupId: 'phone', silent: true }], 'Car kit (hands-free)');
    const devices = navigator.mediaDevices;
    const real = devices.getUserMedia.bind(devices);
    let busy = true;
    devices.getUserMedia = (constraints) => (busy ? Promise.reject(Object.assign(new Error('Could not start audio source'), { name: 'NotReadableError' })) : real(constraints));
    // the other app takes the microphone: from here the car's gives no sound (told now, not after a set time, so it cannot go before `busy`)
    car.soundMs = 0;
    await until(() => expect(wakeStateNow()?.state).toBe('stopped'));
    expect(wakeStateNow()?.why).toMatch(/no input would open/);
    busy = false;
    const running = (): boolean => wake.listening && wakeStateNow()?.state === 'running';
    await withinOnTheHeldClock(WITHIN_MS, running);
    expect(wake.listening).toBe(true);
    expect(wakeStateNow()?.state).toBe('running');
    delete handsFreeSeam.retryMs;
  });
});
