// tests/unit/hands-free-car-mic.test.tsx — 'Hey Lampas' over his car's Bluetooth (mw-5r3p30.1213). His words: "I can't actually get it to work when it's connected
// through my car's Bluetooth it only seems to work if I disconnect from my car's Bluetooth". With the car connected the phone's default input is the car's
// Bluetooth route, which carries no sound, and the wake listener opened the default and never chose another. Now it opens a live input: the shared chooser's
// Bluetooth pick (voice-kit/composer chooseInput) first, never Android's 'Headset earpiece' or 'Speakerphone' route as the default, and an input that gives
// nothing but silence is left for the next one; a log line names the input it listens on.
// The phone is voice-kit's honest microphone with the inputs each case names (tests/support/fake-mic.ts stubPhoneInputs); the wake is the kit's fake, made to
// hand on the samples of the stream it is given as the real startWake does (tests/support/fake-wake.ts hearStreams).
import 'fake-indexeddb/auto';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetSilentInputs } from 'voice-kit/composer';
import { db } from '../../src/data/db';
import { setSetting } from '../../src/settings/store';
import { handsFreeMicSetting } from '../../src/settings/definitions/handsFreeMic';
import { HandsFreeGate } from '../../src/handsFree/HandsFreeGate';
import { handsFreeSeam, resetHandsFree } from '../../src/handsFree/session';
import { HANDS_FREE_ON, setHandsFree } from '../../src/handsFree/switch';
import { wakeFoundSilent } from '../../src/handsFree/wakeInput';
import { wakeLogSeam } from '../../src/handsFree/wakeLog';
import { stopReading } from '../../src/speech/readAloud';
import { stubPhoneInputs, type PhoneInput, type PhoneInputs } from '../support/fake-mic';
import { FakeRecognizer, stubRecognizer } from '../support/fake-recognizer';
import { ENGLISH_VOICE, stubSpeech, type FakeSynth } from '../support/fake-speech';
import { hearStreams, serveWakeModel, stubWake, type HeardStreams, type WakeFake } from '../support/fake-wake';
import { quietInfo } from '../support/quiet-info';

/** The rate the honest microphone's clip is recorded at. */
const CLIP_RATE = 16_000;

let wake: WakeFake;
let heard: HeardStreams;
let voice: FakeSynth;
let phone: PhoneInputs | null = null;
let info: ReturnType<typeof quietInfo>;

beforeEach(async () => {
  resetHandsFree();
  // the wake's own microphone (when it is handed no stream) is the phone's default input
  wake = stubWake({ label: 'Default' });
  heard = hearStreams(wake, CLIP_RATE);
  // a silent input is known in 300 ms of samples here, not the phone's 3 s; inputs that would not open are tried again as soon, not after the phone's 5 s
  handsFreeSeam.quietMs = 300;
  handsFreeSeam.retryMs = 300;
  stubRecognizer();
  voice = stubSpeech([ENGLISH_VOICE]);
  vi.stubGlobal('fetch', () => Promise.resolve(new Response('not found', { status: 404 })));
  serveWakeModel();
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: { request: async () => ({ addEventListener: () => {}, release: async () => {} }) },
  });
  info = quietInfo();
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
  delete handsFreeSeam.retryMs;
  delete wakeLogSeam.reportMs;
  wake.uninstall();
  phone?.uninstall();
  phone = null;
  info.mockRestore();
  vi.unstubAllGlobals();
});

/** The phone has these inputs; Hands-free is turned On and the wake is listening. */
async function turnOnWith(inputs: readonly PhoneInput[]): Promise<void> {
  phone = stubPhoneInputs(inputs);
  render(<HandsFreeGate />);
  await act(async () => {
    await setHandsFree(true);
  });
  // the phone says 'Hands-free on' to its end; the microphone opens after it
  act(() => voice.finish());
  await waitFor(() => expect(wake.listening).toBe(true));
  // the wake opened because the sentence was over, not because the app gave up waiting for its end (speech/greek.ts SAID_WAIT_MS, 5 s: mw-rl10piw.80)
  expect(voice.honest.log.map(({ text, outcome }) => ({ text, outcome }))).toContainEqual({ text: HANDS_FREE_ON, outcome: 'ended' });
}

/** The lines the app logged. */
const logged = (): string[] => info.mock.calls.map((call: unknown[]) => call.map(String).join(' '));

/** Every microphone asked for by its exact id, and how many times the default was asked for (`audio: true`, no id). */
function asked(): { ids: string[]; defaults: number } {
  const requests = phone?.honest.requests ?? [];
  const ids: string[] = [];
  let defaults = 0;
  for (const request of requests as MediaStreamConstraints[]) {
    const audio = request.audio;
    if (typeof audio === 'object' && audio.deviceId && typeof audio.deviceId === 'object' && 'exact' in audio.deviceId) ids.push(String(audio.deviceId.exact));
    else defaults++;
  }
  return { ids, defaults };
}

describe("'Hey Lampas' over the car's Bluetooth", () => {
  it("listens on the phone's live microphone, not the car's silent Bluetooth route that is the default; a log line names it", async () => {
    await turnOnWith([
      { deviceId: 'default', label: 'Default', groupId: 'car', silent: true },
      { deviceId: 'car-bt', label: 'Bluetooth headset', groupId: 'car', silent: true },
      { deviceId: 'phone-mic', label: 'Phone microphone', groupId: 'phone' },
    ]);
    await waitFor(() => expect(heard.heardOn.at(-1)).toBe('Phone microphone'));
    expect(wake.listening).toBe(true);
    await waitFor(() => expect(phone?.openLabels()).toEqual(['Phone microphone']));
    // the default (the car's route) was never opened for the wake
    expect(heard.heardOn).not.toContain('Default');
    expect(asked().defaults).toBe(0);
    await waitFor(() => expect(logged().some((line) => line.includes('Hands-free') && line.includes('Phone microphone'))).toBe(true));
    // and 'Hey Lampas' is heard
    expect(wake.say()).toBe(true);
  });

  it("listens on the car's hands-free microphone when that is the live one", async () => {
    await turnOnWith([
      { deviceId: 'default', label: 'Default', groupId: 'phone-route', silent: true },
      { deviceId: 'car-hf', label: 'Car kit (hands-free)', groupId: 'car' },
      { deviceId: 'phone-mic', label: 'Phone microphone', groupId: 'phone' },
    ]);
    await waitFor(() => expect(heard.heardOn.at(-1)).toBe('Car kit (hands-free)'));
    expect(phone?.openLabels()).toEqual(['Car kit (hands-free)']);
    expect(heard.heardOn).not.toContain('Default');
    await waitFor(() => expect(logged().some((line) => line.includes('Car kit (hands-free)'))).toBe(true));
  });

  it("does not open the default when it is Android's 'Headset earpiece' route", async () => {
    await turnOnWith([
      { deviceId: 'default', label: 'Headset earpiece', groupId: 'earpiece' },
      { deviceId: 'earpiece', label: 'Headset earpiece', groupId: 'earpiece' },
      { deviceId: 'car-bt', label: 'Bluetooth headset', groupId: 'car' },
    ]);
    await waitFor(() => expect(heard.heardOn.at(-1)).toBe('Bluetooth headset'));
    expect(heard.heardOn).not.toContain('Default');
    expect(asked()).toEqual({ ids: ['car-bt'], defaults: 0 });
  });

  it("does not open the default when it is Android's 'Speakerphone' route", async () => {
    await turnOnWith([
      { deviceId: 'default', label: 'Speakerphone', groupId: 'speaker' },
      { deviceId: 'speaker', label: 'Speakerphone', groupId: 'speaker' },
      { deviceId: 'wired', label: 'Wired headset', groupId: 'wired' },
    ]);
    await waitFor(() => expect(heard.heardOn.at(-1)).toBe('Wired headset'));
    expect(heard.heardOn).not.toContain('Default');
    expect(asked()).toEqual({ ids: ['wired'], defaults: 0 });
  });

  it("with Android's own routes beside the car's silent one, leaves each silent input for the next and listens on the first that hears", async () => {
    await turnOnWith([
      { deviceId: 'default', label: 'Default', silent: true },
      { deviceId: 'speaker', label: 'Speakerphone' },
      { deviceId: 'earpiece', label: 'Headset earpiece' },
      { deviceId: 'car-bt', label: 'Bluetooth headset', silent: true },
    ]);
    // the car's Bluetooth first (the shared chooser's pick), then the default, then the phone's own: each silent one is left
    await waitFor(() => expect(heard.heardOn.at(-1)).toBe('Speakerphone'));
    expect(heard.heardOn).toEqual(['Bluetooth headset', 'Default', 'Speakerphone']);
    expect(phone?.openLabels()).toEqual(['Speakerphone']);
    expect(wake.listening).toBe(true);
  });

  it('with one ordinary input listens on the default as before (audio: true): nothing is opened by id', async () => {
    await turnOnWith([{ deviceId: 'default', label: 'Default - Phone microphone', groupId: 'phone' }]);
    await waitFor(() => expect(heard.heardOn).toEqual(['Default - Phone microphone']));
    expect(asked()).toEqual({ ids: [], defaults: 1 });
    expect(phone?.openLabels()).toEqual(['Default - Phone microphone']);
    expect(wake.say()).toBe(true);
  });

  // mw-5r3p30.1231: a car's route that carries no sound need not give exact zeros. Each of these was taken for a live input before, and the wake stayed on it.
  it("leaves a route whose samples sit off zero and wobble by the least step (an offset and dither, no sound) for the phone's microphone", async () => {
    await turnOnWith([
      { deviceId: 'default', label: 'Default', groupId: 'car', floor: 3 },
      { deviceId: 'car-bt', label: 'Bluetooth headset', groupId: 'car', floor: 3 },
      { deviceId: 'phone-mic', label: 'Phone microphone', groupId: 'phone' },
    ]);
    await waitFor(() => expect(heard.heardOn.at(-1)).toBe('Phone microphone'));
    expect(heard.heardOn).toEqual(['Bluetooth headset', 'Phone microphone']);
    expect(phone?.openLabels()).toEqual(['Phone microphone']);
  });

  it("leaves a route that pops once as it connects and then carries nothing, for the phone's microphone", async () => {
    await turnOnWith([
      { deviceId: 'default', label: 'Default', groupId: 'car', click: true },
      { deviceId: 'car-bt', label: 'Bluetooth headset', groupId: 'car', click: true },
      { deviceId: 'phone-mic', label: 'Phone microphone', groupId: 'phone' },
    ]);
    await waitFor(() => expect(heard.heardOn.at(-1)).toBe('Phone microphone'));
    expect(heard.heardOn).toEqual(['Bluetooth headset', 'Phone microphone']);
  });

  it("tells the log of a route that gives no samples at all, and stays on it: no samples is audio that is not running, which no other input mends", async () => {
    await turnOnWith([
      { deviceId: 'default', label: 'Default', groupId: 'car', stalled: true },
      { deviceId: 'car-bt', label: 'Bluetooth headset', groupId: 'car', stalled: true },
      { deviceId: 'phone-mic', label: 'Phone microphone', groupId: 'phone' },
    ]);
    await waitFor(() => expect(logged().some((line) => line.includes('no samples from "Bluetooth headset"'))).toBe(true));
    expect(heard.heardOn).toEqual(['Bluetooth headset']);
    expect(wake.listening).toBe(true);
  });

  // mw-5r3p30.1242: an input found live was never watched again, so a route that fell silent later (the car's Bluetooth SCO torn down) kept the wake on it
  it("leaves the car's Bluetooth route for the phone's microphone when it carries sound for a second and then only zeros (the route torn down)", async () => {
    await turnOnWith([
      { deviceId: 'default', label: 'Default', groupId: 'car', soundMs: 1000 },
      { deviceId: 'car-bt', label: 'Bluetooth headset', groupId: 'car', soundMs: 1000 },
      { deviceId: 'phone-mic', label: 'Phone microphone', groupId: 'phone' },
    ]);
    // the car's route is live at first: the wake settles there
    await waitFor(() => expect(logged().some((line) => line.includes(`listening for 'Hey Lampas' on "Bluetooth headset"`))).toBe(true));
    // then it gives only zeros, and the wake moves to the phone's microphone
    await waitFor(() => expect(heard.heardOn.at(-1)).toBe('Phone microphone'));
    expect(heard.heardOn).toEqual(['Bluetooth headset', 'Phone microphone']);
    expect(phone?.openLabels()).toEqual(['Phone microphone']);
    expect(wakeFoundSilent('car-bt')).toBe(true);
    expect(wake.listening).toBe(true);
    expect(wake.say()).toBe(true);
  });

  it("stays on the phone's microphone while a call mutes it, never on the car's silent default, and hears there when the call ends", async () => {
    wakeLogSeam.reportMs = 300;
    await turnOnWith([
      { deviceId: 'default', label: 'Default', groupId: 'car', silent: true },
      { deviceId: 'car-bt', label: 'Bluetooth headset', groupId: 'car', silent: true },
      // live for a second, then muted by a call for 1.5 s, then live again
      { deviceId: 'phone-mic', label: 'Phone microphone', groupId: 'phone', soundMs: 1000, soundAgainMs: 1500 },
    ]);
    await waitFor(() => expect(heard.heardOn.at(-1)).toBe('Phone microphone'));
    const reports = (pattern: RegExp): number => logged().findLastIndex((line) => pattern.test(line));
    // the call: what the wake hears on the phone's microphone is silence
    await waitFor(() => expect(reports(/on "Phone microphone", the last [\d.]+ s: peak silence/)).toBeGreaterThanOrEqual(0));
    const muted = reports(/on "Phone microphone", the last [\d.]+ s: peak silence/);
    // the call ends: it hears again, on the phone's microphone
    await waitFor(() => expect(reports(/on "Phone microphone", the last [\d.]+ s: peak -?[\d.]+ dBFS/)).toBeGreaterThan(muted));
    // a report may show the first sound before HEARD_MS of it is heard: the mark is off once it is
    await waitFor(() => expect(wakeFoundSilent('phone-mic')).toBe(false));
    expect(heard.heardOn).not.toContain('Default');
    expect(heard.heardOn.at(-1)).toBe('Phone microphone');
    expect(phone?.openLabels()).toEqual(['Phone microphone']);
    expect(wake.listening).toBe(true);
    expect(wake.say()).toBe(true);
  });

  // mw-5r3p30.1224: the command after the wake is heard on the same kind of live input, not on whatever Android's own recogniser picks
  it("hears the command on the car's hands-free microphone's track when the phone lists one, not on whatever the recogniser picks", async () => {
    await turnOnWith([
      { deviceId: 'default', label: 'Default', groupId: 'phone-route' },
      { deviceId: 'car-hf', label: 'Car kit (hands-free)', groupId: 'car' },
      { deviceId: 'phone-mic', label: 'Phone microphone', groupId: 'phone' },
    ]);
    const before = FakeRecognizer.instances.length;
    await act(async () => {
      expect(wake.say()).toBe(true);
    });
    await waitFor(() => expect(FakeRecognizer.instances.length).toBeGreaterThan(before));
    const recogniser = FakeRecognizer.last();
    await waitFor(() => expect(recogniser.startFn).toHaveBeenCalled());
    const track = recogniser.startFn.mock.calls[0]?.[0] as MediaStreamTrack | undefined;
    // the recogniser was started on a chosen input's track (not with none, which is Android's own pick) and it is the car's
    expect(track?.label).toBe('Car kit (hands-free)');
  });

  // mw-5r3p30.1235: the wake left the car's silent Bluetooth route for the phone's microphone; the command must not choose that route again (it would wait out the
  // silence limit on every command), but start on the input the wake found live
  it("hears the command on the phone microphone's track at once when the car's Bluetooth input is silent and the wake left it, not on the silent route", async () => {
    await turnOnWith([
      { deviceId: 'default', label: 'Default', groupId: 'car', silent: true },
      { deviceId: 'car-bt', label: 'Bluetooth headset', groupId: 'car', silent: true },
      { deviceId: 'phone-mic', label: 'Phone microphone', groupId: 'phone' },
    ]);
    await waitFor(() => expect(heard.heardOn.at(-1)).toBe('Phone microphone'));
    const before = FakeRecognizer.instances.length;
    await act(async () => {
      expect(wake.say()).toBe(true);
    });
    await waitFor(() => expect(FakeRecognizer.instances.length).toBeGreaterThan(before));
    const recogniser = FakeRecognizer.last();
    await waitFor(() => expect(recogniser.startFn).toHaveBeenCalled());
    // the first start is on the phone's microphone: no start on the silent route came first
    const track = recogniser.startFn.mock.calls[0]?.[0] as MediaStreamTrack | undefined;
    expect(track?.label).toBe('Phone microphone');
    expect(FakeRecognizer.instances.length).toBe(before + 1);
    expect(logged().some((line) => line.includes('the command listens on "Phone microphone"'))).toBe(true);
  });

  it('with no Bluetooth or hands-free input the command recogniser starts as before, on the default microphone (no track)', async () => {
    await turnOnWith([{ deviceId: 'default', label: 'Default - Phone microphone', groupId: 'phone' }]);
    const before = FakeRecognizer.instances.length;
    await act(async () => {
      expect(wake.say()).toBe(true);
    });
    await waitFor(() => expect(FakeRecognizer.instances.length).toBeGreaterThan(before));
    await waitFor(() => expect(FakeRecognizer.last().startFn).toHaveBeenCalled());
    expect(FakeRecognizer.last().startFn.mock.calls[0]?.[0]).toBeUndefined();
  });
});

// mw-fnvjof.17.479: Settings > Hands-free > Microphone is Phone to start: the wake and the command listen on the phone's own microphone with the car connected and live
describe("Hands-free's Microphone: Phone, the default", () => {
  // the shared chooser keeps the inputs a command found silent for the life of the page: the tests above marked 'car-bt'
  beforeEach(() => forgetSilentInputs());

  const CAR_LIVE: PhoneInput[] = [
    { deviceId: 'default', label: 'Default', groupId: 'car' },
    { deviceId: 'car-bt', label: 'Bluetooth headset', groupId: 'car' },
    { deviceId: 'phone-mic', label: 'Phone microphone', groupId: 'phone' },
  ];

  it("listens for the wake and hears the command on the phone's microphone, though the car's Bluetooth input is live; a log line names the phone's", async () => {
    await setSetting(handsFreeMicSetting, 'phone');
    await turnOnWith(CAR_LIVE);
    await waitFor(() => expect(heard.heardOn.at(-1)).toBe('Phone microphone'));
    expect(phone?.openLabels()).toEqual(['Phone microphone']);
    expect(heard.heardOn).not.toContain('Bluetooth headset');
    const before = FakeRecognizer.instances.length;
    await act(async () => {
      expect(wake.say()).toBe(true);
    });
    await waitFor(() => expect(FakeRecognizer.instances.length).toBeGreaterThan(before));
    await waitFor(() => expect(FakeRecognizer.last().startFn).toHaveBeenCalled());
    const track = FakeRecognizer.last().startFn.mock.calls[0]?.[0] as MediaStreamTrack | undefined;
    expect(track?.label).toBe('Phone microphone');
    expect(logged().some((line) => line.includes('the command listens on "Phone microphone", the phone\'s microphone'))).toBe(true);
  });

  it("listens on the car's Bluetooth input when Microphone is Car", async () => {
    await setSetting(handsFreeMicSetting, 'car');
    await turnOnWith(CAR_LIVE);
    await waitFor(() => expect(heard.heardOn.at(-1)).toBe('Bluetooth headset'));
  });

  it("falls to the car's Bluetooth input when the phone's own microphone gives only silence", async () => {
    await setSetting(handsFreeMicSetting, 'phone');
    await turnOnWith([
      { deviceId: 'default', label: 'Default', groupId: 'car', silent: true },
      { deviceId: 'car-bt', label: 'Bluetooth headset', groupId: 'car' },
      { deviceId: 'phone-mic', label: 'Phone microphone', groupId: 'phone', silent: true },
    ]);
    await waitFor(() => expect(heard.heardOn.at(-1)).toBe('Bluetooth headset'));
  });
});

