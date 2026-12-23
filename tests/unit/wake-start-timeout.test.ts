// tests/unit/wake-start-timeout.test.ts — a wake start that times out (mw-06ggew.30, voice-kit mw-rl10piw.14): startWake no longer hangs when the audio context never
// runs or the model never loads, it resolves { ok: false, kind: 'other' }. startOnLiveInput takes that as an input that would not open: the next one is tried, and when
// none starts they are all tried again after retryMs, so 'Hey Lampas' comes back by itself. The phone is voice-kit's honest microphone with named inputs
// (tests/support/fake-mic.ts stubPhoneInputs); startWake is the seam startOnLiveInput has for it, answering as the kit does.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StartWakeResult, WakeOptions } from 'voice-kit/wake';
import { forgetWakeInputs, startOnLiveInput } from '../../src/handsFree/wakeInput';
import { stubPhoneInputs, type PhoneInputs } from '../support/fake-mic';
import { ASYNC_WAIT_MS } from '../support/timeouts';

const timeout = ASYNC_WAIT_MS;
const RATE = 16_000;
/** 100 ms of sound, and of exact silence. */
const SOUND = Float32Array.from({ length: RATE / 10 }, (_, i) => (i % 2 === 0 ? 0.1 : -0.1));
const SILENCE = new Float32Array(RATE / 10);

/** What the kit resolves when a start times out (packages/wake/src/capture.ts). */
const TIMED_OUT: StartWakeResult = { ok: false, kind: 'other', message: 'The audio did not start: the page may need a touch or a click first.' };

interface Started {
  label: string;
  options: WakeOptions;
}

let phone: PhoneInputs;
/** Every wake that started and every start that timed out, by the input's name. */
let running: Started[];
let timedOut: string[];
/** Whether a start on this input times out now. */
let timesOut: (label: string) => boolean;

async function startWake(options: WakeOptions): Promise<StartWakeResult> {
  const track = options.stream?.getAudioTracks()[0];
  const label = track?.label ?? '';
  if (timesOut(label)) {
    timedOut.push(label);
    return TIMED_OUT;
  }
  running.push({ label, options });
  return { ok: true, stop: () => undefined, track, stream: options.stream, inputRate: RATE } as unknown as StartWakeResult;
}

/** Hands the wake 500 ms of samples. */
const hand = (started: Started, samples: Float32Array): void => {
  for (let i = 0; i < 5; i++) started.options.onInput?.(samples, RATE);
};

beforeEach(() => {
  forgetWakeInputs();
  running = [];
  timedOut = [];
  timesOut = () => false;
  phone = stubPhoneInputs([
    { deviceId: 'default', label: 'Default', groupId: 'phone' },
    { deviceId: 'usb', label: 'USB microphone', groupId: 'usb' },
  ]);
});

afterEach(() => {
  forgetWakeInputs();
  phone.uninstall();
});

describe('a wake start that times out', () => {
  it('goes on to the next input, which is the one listened on', async () => {
    timesOut = (label) => label === 'Default';
    const wake = await startOnLiveInput({ onWake: () => undefined }, { startWake, quietMs: 300 });
    expect(wake.ok).toBe(true);
    expect(timedOut).toEqual(['Default']);
    expect(running.map((each) => each.label)).toEqual(['USB microphone']);
    if (wake.ok) wake.stop();
  });

  it("is tried again after RETRY_MS when no input would start, and 'Hey Lampas' comes back by itself", async () => {
    const onWake = vi.fn();
    const wake = await startOnLiveInput({ onWake }, { startWake, quietMs: 300, retryMs: 100 });
    expect(wake.ok).toBe(true);
    const first = running[0];
    hand(first, SOUND);

    // the input falls silent (a call) and every start from now times out
    timesOut = () => true;
    hand(first, SILENCE);
    // the other input, the one last heard and the default without the check have each timed out, and it is tried again after retryMs
    await vi.waitFor(() => expect(timedOut.length).toBeGreaterThanOrEqual(3), { timeout });
    expect(running).toHaveLength(1);

    timesOut = () => false;
    await vi.waitFor(() => expect(running.length).toBeGreaterThan(1), { timeout });
    const back = running[running.length - 1];
    hand(back, SOUND);
    back.options.onWake({ score: 0.9 } as never);
    expect(onWake).toHaveBeenCalledOnce();
    if (wake.ok) wake.stop();
  });
});
