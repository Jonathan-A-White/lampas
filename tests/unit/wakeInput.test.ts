// tests/unit/wakeInput.test.ts — which microphone Hands-free listens on (mw-fnvjof.17.479). His words: "for the hands-free mode in Lampas can we just use the phone microphone I think
// the issue is it's trying to use the car microphone and it's not hearing anything". The chooser (wakeInputs) puts the phone's own microphone first by default, even with the car's
// Bluetooth connected, and the car's first only when Settings > Hands-free 'Microphone' is Car; the car's stays the last resort when the phone's is silent.
import { afterEach, describe, expect, it } from 'vitest';
import { forgetWakeInputs, wakeInputs } from '../../src/handsFree/wakeInput';

afterEach(() => forgetWakeInputs());

const input = (deviceId: string, label: string, groupId = deviceId) => ({ kind: 'audioinput' as const, deviceId, label, groupId });

/** The phone with his car connected: the default is the car's route, the car's Bluetooth input is listed, and so is the phone's own. */
const WITH_CAR = [input('default', 'Default - Bluetooth headset', 'car'), input('car-bt', 'Bluetooth headset', 'car'), input('phone-mic', 'Phone microphone', 'phone')];

describe('the microphone Hands-free listens on', () => {
  it("picks the phone's own microphone by default, with the car's Bluetooth connected, and leaves the car's for last", () => {
    expect(wakeInputs(WITH_CAR)).toEqual(['phone-mic', 'default', 'car-bt']);
  });

  it("picks the phone's microphone when it is the one Android lists as 'Speakerphone', not the car's", () => {
    const devices = [input('default', 'Default', 'car'), input('car-bt', 'Bluetooth headset', 'car'), input('speaker', 'Speakerphone', 'speaker')];
    expect(wakeInputs(devices)[0]).toBe('speaker');
    expect(wakeInputs(devices).indexOf('car-bt')).toBe(wakeInputs(devices).length - 1);
  });

  it("picks the car's Bluetooth input first only when Microphone is Car", () => {
    expect(wakeInputs(WITH_CAR, 'car')).toEqual(['car-bt', 'default', 'phone-mic']);
    expect(wakeInputs(WITH_CAR, 'phone')[0]).toBe('phone-mic');
  });

  it("with Microphone Phone and the phone's own input listed as the default only, opens the default (nothing by id)", () => {
    expect(wakeInputs([input('default', 'Default - Phone microphone', 'phone')])).toEqual(['default']);
  });
});
