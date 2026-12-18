// src/handsFree/wakeInput.ts — which microphone 'Hey Lampas' is listened for on (mw-5r3p30.1213). voice-kit/wake's startWake opens the phone's default input
// (audio: true), and with the phone on his car's Bluetooth the default is the car's route, which carries no sound: the wake never heard him.
// Here the wake is given a stream of a LIVE input instead. Settings > Hands-free 'Microphone' says whose (mw-fnvjof.17.479; his words: "can we just use the phone microphone
// I think the issue is it's trying to use the car microphone and it's not hearing anything"):
//  - Phone, the default: the phone's own microphone (an input that is not Bluetooth) first, the default next unless its route is the car's, and the car's Bluetooth last, only
//    when nothing else hears; the sound still plays to the car;
//  - Car: the order below, which is also the order for a hold (voice-kit/composer chooseInput, the shared chooser):
//  1. the Bluetooth or hands-free input the shared chooser picks (the car's hands-free microphone; never Android's 'Headset earpiece' or 'Speakerphone');
//  2. the default (audio: true, as before), unless its route is known silent or is Android's 'Headset earpiece' or 'Speakerphone' (by its name, or a listed
//     input of the same group or name);
//  3. the other real inputs the phone lists (a wired headset, a USB microphone, the phone's own by another name);
//  4. a default that is Android's own route, then Android's own routes by id: only when nothing above is listed or every one is silent.
// An input that carries no sound for QUIET_MS is marked silent and left for the next; the marks are kept until the phone's list of inputs changes (the car connects
// or goes). When every input is silent the wake listens on the default as before. No sound is (mw-5r3p30.1231, a route need not give exact zeros):
//  - a batch of samples that spans less than LEAST_SPAN from its lowest to its highest: exact zeros, a route's constant offset, or the least wobble of dither;
//  - sound that stops before HEARD_MS in all: a pop as the route connects is not a live microphone.
// An input stays watched while the wake listens on it (mw-5r3p30.1242): one found live that then carries no sound for QUIET_MS in a row (the car's Bluetooth SCO torn
// down, or the phone's microphone muted by a call) is marked silent and the inputs are looked at afresh; when none of them hears, the wake listens on that input
// again, not on the default, and its mark is taken off once it hears again (the call ended).
// No samples at all in QUIET_MS is told in the log and the input is kept: a route that carries nothing still gives zeros (a muted track plays silence into the
// audio graph), so no samples means the audio is not running, which no other input mends (and the e2e specs' fake wake is handed no samples at all).
// Everything it does goes to the wake log (wakeLog.ts): the inputs listed, each one tried and what it gave, where it settled, and every REPORT_MS what it hears
// there with the wake model's best score; a line also goes to the console ("Hands-free: listening for 'Hey Lampas' on ...").
import { chooseInput, type InputDevice } from 'voice-kit/composer';
import { openMicInput } from '../audio/recorder';
import { startWake as kitStartWake, type RunningWake, type StartWakeResult, type WakeFailure, type WakeOptions } from 'voice-kit/wake';
import { levelsText, logInputs, logSettled, logUnsettled, logWake, logWakeState, Meter, named, reportMs, scoreText, shortHash, startScorer, timeNow, type WakeScorer } from './wakeLog';

/** How long an input may give no sound before it is left for the next. */
export const QUIET_MS = 3000;

/** How long after no input would open (another app holds the microphone, a call, a route that is down) the inputs are tried again, and again until one opens (mw-rl10piw.79: the wake was
 * left shut for good, 'the wake word is not listened for', with the session believing it waited). */
export const RETRY_MS = 5000;

/** The least span (lowest sample to highest) of a batch that carries sound: four steps of 16-bit sound, about -78 dBFS. A live microphone's own noise spans more;
 * a route that carries nothing spans less, whether it gives exact zeros, a constant offset or the least wobble of dither. */
const LEAST_SPAN = 4 / 32768;

/** How much sound, in all, makes an input live: more than a pop as a route connects. */
export const HEARD_MS = 250;

/** The default input, opened with audio: true (src/audio/recorder.ts openMicInput, the one place in src/ that opens the microphone). */
const DEFAULT_ID = 'default';

/** The pseudo-inputs the browser adds for 'whatever the system default is' (composer's micInput PSEUDO_IDS). */
const PSEUDO_IDS = new Set([DEFAULT_ID, 'communications']);

/** Android's own routes, the phone's microphone with the earpiece or the loudspeaker (composer's micInput BUILT_IN_LABEL): never chosen over another input. */
const BUILT_IN_LABEL = /earpiece|speaker/i;

/** Whose microphone Hands-free listens on (Settings > Hands-free 'Microphone', src/settings/definitions/handsFreeMic.ts): the phone's own, or the car's Bluetooth input. */
export type WakeMic = 'phone' | 'car';

/** Whether an input is a Bluetooth or hands-free one, as the shared chooser names it (the car's, or a headset's). */
const isCarInput = (device: InputDevice): boolean => chooseInput([{ ...device, kind: 'audioinput' }]) !== undefined;

/** The inputs that gave only silence, by deviceId ('default' for the default), and the list of inputs they were found among. */
const silentInputs = new Set<string>();
let silentAmong = '';
/** The input the wake last settled on as live (not the default, which is whatever the phone picks), kept with the marks for the command that follows. */
let liveInput: { id: string; label: string } | null = null;
/** The input the wake last opened, live or still on trial (wakeOnCarInput): kept while the wake is let go, forgotten with the marks. */
let openedInput: { id: string; label: string } | null = null;

/** Forgets every silent input (tests; a reload does the same). */
export function forgetWakeInputs(): void {
  silentInputs.clear();
  silentAmong = '';
  liveInput = null;
  openedInput = null;
}

/** Whether the wake found this input (by deviceId) silent: the command's own choice leaves it too (mw-5r3p30.1235). */
export function wakeFoundSilent(deviceId: string | undefined): boolean {
  return deviceId !== undefined && silentInputs.has(deviceId);
}

/** The input the wake listens on or last listened on, when it is a chosen input by id (nothing for the default), for the command to hear on too. */
export function wakeLiveInput(): { id: string; label: string } | null {
  return liveInput;
}

/** Whether the input the wake listens on, or last opened (live, or still on trial: the route is made as it opens), is the car's (or a headset's) Bluetooth or hands-free microphone, as the
 * shared chooser names one, and not found silent since.
 * On Android an open microphone on such an input puts the phone on the call route (Bluetooth SCO): the browser's own sound goes with it to the car, but the phone's voice, which Android's
 * TTS engine speaks as another app, is not carried there (mw-fnvjof.17.437). It stays true while the wake is let go, until the list of inputs changes. */
export function wakeOnCarInput(): boolean {
  const input = openedInput ?? liveInput;
  if (!input || silentInputs.has(input.id)) return false;
  return chooseInput([{ kind: 'audioinput', deviceId: input.id, label: input.label }]) !== undefined;
}

/** The marks hold only for the list they were made among: the car connecting or going changes the list, and every input may be heard again. */
function keepMarksFor(devices: readonly InputDevice[]): void {
  const print = devices
    .map((device) => device.deviceId)
    .sort()
    .join('|');
  if (print === silentAmong) return;
  silentInputs.clear();
  liveInput = null;
  openedInput = null;
  silentAmong = print;
}

/** An input as enumerateDevices gives it: the shared chooser's fields and the group, which the default shares with the input it is. */
interface Input extends InputDevice {
  groupId?: string;
}

const builtIn = (device: InputDevice): boolean => BUILT_IN_LABEL.test(device.label);

/** The real inputs the default may be: the same group, or the same name ('Default - <name>' on Chrome). */
function routeOfDefault(entry: Input, real: readonly Input[]): Input[] {
  return real.filter((device) => (!!entry.groupId && device.groupId === entry.groupId) || (device.label !== '' && (entry.label === device.label || entry.label === `Default - ${device.label}`)));
}

/** Whether the default's route is known silent, and whether it is Android's own. */
function defaultRoute(inputs: readonly Input[]): { silent: boolean; builtIn: boolean; car: boolean } {
  const entry = inputs.find((device) => device.deviceId === DEFAULT_ID);
  if (!entry) return { silent: silentInputs.has(DEFAULT_ID), builtIn: false, car: false };
  const route = routeOfDefault(
    entry,
    inputs.filter((device) => !PSEUDO_IDS.has(device.deviceId)),
  );
  return {
    silent: silentInputs.has(DEFAULT_ID) || route.some((device) => silentInputs.has(device.deviceId)),
    builtIn: builtIn(entry) || route.some(builtIn),
    car: isCarInput(entry) || route.some(isCarInput),
  };
}

/** The inputs to try for the wake, best first, by deviceId ('default' is the default, audio: true); silent ones are left out. `mic` says whose microphone comes first
 * (the phone's, unless he chose the car's). */
export function wakeInputs(devices: readonly Input[], mic: WakeMic = 'phone'): string[] {
  const inputs = devices.filter((device) => device.kind === 'audioinput');
  keepMarksFor(inputs);
  const real = inputs.filter((device) => !PSEUDO_IDS.has(device.deviceId) && !silentInputs.has(device.deviceId));
  const order: string[] = [];
  const add = (id: string): void => {
    if (!order.includes(id)) order.push(id);
  };
  const route = defaultRoute(inputs);
  if (mic === 'phone' && chooseInput(real)) {
    // the car's input is listed, so the default may be the car's route: the phone's own microphone is an input that is not the car's, then the default unless its route is the car's,
    // and only then the car's input (with no car input listed the order is the old one: the default first)
    real.filter((device) => !builtIn(device) && !isCarInput(device)).forEach((device) => add(device.deviceId));
    if (!route.silent && !route.builtIn && !route.car) add(DEFAULT_ID);
    real.filter((device) => builtIn(device) && !isCarInput(device)).forEach((device) => add(device.deviceId));
    if (!route.silent) add(DEFAULT_ID);
  }
  const bluetooth = chooseInput(real);
  if (bluetooth) add(bluetooth.deviceId);
  if (!route.silent && !route.builtIn) add(DEFAULT_ID);
  real.filter((device) => !builtIn(device)).forEach((device) => add(device.deviceId));
  if (!route.silent && route.builtIn) add(DEFAULT_ID);
  real.filter(builtIn).forEach((device) => add(device.deviceId));
  return order;
}

async function listInputs(media: MediaDevices): Promise<Input[]> {
  try {
    return (await media.enumerateDevices()).filter((device) => device.kind === 'audioinput');
  } catch {
    return [];
  }
}

const closeStream = (stream: MediaStream): void => stream.getTracks().forEach((track) => track.stop());

const refusedByThePhone = (err: unknown): boolean => {
  const name = typeof err === 'object' && err !== null && 'name' in err ? String((err as { name: unknown }).name) : '';
  return name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError';
};

/** What an input gave while it was watched: 'live' once it has carried sound, 'silent' when it carried none first, 'dropped' when it stopped after it was live. */
type Verdict = 'live' | 'silent' | 'dropped';

/** How an input is listened on: 'trial', watched and left when silent; 'regain', the input last heard, listened on until it hears again and watched from then;
 * 'off', the default as before, without the check. */
type Watch = 'trial' | 'regain' | 'off';

/**
 * Calls `onVerdict` with 'live' when HEARD_MS of samples have carried sound; before that, on a trial, 'silent' when `quietMs` of samples have come that carried
 * none. Once live it watches on, and calls 'dropped' when `quietMs` of samples in a row carry none (mw-5r3p30.1242); nothing is called after 'silent' or 'dropped'.
 */
function watchForSilence(quietMs: number, trial: boolean, onVerdict: (verdict: Verdict) => void): (samples: Float32Array, inputRate: number) => void {
  let quiet = 0;
  let sound = 0;
  let live = false;
  let done = false;
  return (samples, inputRate) => {
    if (done || samples.length === 0) return;
    let low = Infinity;
    let high = -Infinity;
    for (let i = 0; i < samples.length; i++) {
      if (samples[i] < low) low = samples[i];
      if (samples[i] > high) high = samples[i];
    }
    if (high - low >= LEAST_SPAN) {
      if (live) {
        quiet = 0;
        return;
      }
      sound += samples.length;
      if (sound >= (inputRate * HEARD_MS) / 1000) {
        live = true;
        quiet = 0;
        onVerdict('live');
      }
      return;
    }
    quiet += samples.length;
    if (quiet < (inputRate * quietMs) / 1000) return;
    if (live || trial) {
      done = true;
      onVerdict(live ? 'dropped' : 'silent');
    }
  };
}

/** The track's settings the log tells: its rate and channels, and the browser's processing of it. */
function trackText(track: MediaStreamTrack | undefined, inputRate: number): string {
  const settings = (track?.getSettings?.() ?? {}) as MediaTrackSettings;
  const said = (value: unknown): string => (value === undefined ? '-' : String(value));
  return `track ${said(settings.sampleRate)} Hz, muted ${said(track?.muted)}, ${said(settings.channelCount)} ch, echoCancellation ${said(settings.echoCancellation)}, noiseSuppression ${said(settings.noiseSuppression)}, autoGainControl ${said(settings.autoGainControl)}; the wake hears it at ${inputRate} Hz`;
}

const errorText = (err: unknown): string => {
  const name = typeof err === 'object' && err !== null && 'name' in err ? String((err as { name: unknown }).name) : '';
  const message = err instanceof Error ? err.message : String(err);
  return name && name !== 'Error' ? `${name}: ${message}` : message;
};

export interface LiveInputOptions {
  /** Whose microphone comes first, read each time the inputs are listed (the Settings row, src/handsFree/session.ts): the phone's, as before it is set. */
  mic?: () => WakeMic;
  /** The silence that leaves an input, in ms (QUIET_MS; a test's shorter one). */
  quietMs?: number;
  /** How long after no input would open they are tried again (RETRY_MS; a test's shorter one). */
  retryMs?: number;
  /** The startWake to call (voice-kit/wake's). */
  startWake?: (options: WakeOptions) => Promise<StartWakeResult>;
}

/**
 * startWake on a live input: the wake listens on the first input of wakeInputs that opens, and moves on to the next when that one gives no sound. Resolves
 * as startWake does; its stop() ends whichever input it is on. When no input opens it is startWake's own open of the default, so a refused microphone fails as
 * before ('permission-denied'). What it does is written to the wake log (wakeLog.ts).
 */
export async function startOnLiveInput(options: WakeOptions, live: LiveInputOptions = {}): Promise<StartWakeResult> {
  const start = live.startWake ?? kitStartWake;
  const quietMs = live.quietMs ?? QUIET_MS;
  const retryMs = live.retryMs ?? RETRY_MS;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  const media = navigator.mediaDevices;
  const tried = new Set<string>();
  let stopped = false;
  let refused = false;
  let current: RunningWake | null = null;
  /** The name of the input listened on now, for the line of a wake. */
  let currentName = '';
  /** The input that was heard and then fell silent: listened on again when no other input hears, rather than the default without the check. */
  let lastHeard: { id: string; name: string } | null = null;

  /** Opens `id` and starts the wake on it, watched as `watch` says. Null when it would not open or start. */
  const listenOn = async (id: string, name: string, watch: Watch): Promise<RunningWake | WakeFailure | null> => {
    const how = watch === 'off' ? ', without the silence check' : watch === 'regain' ? ', until it hears again' : '';
    logWake(`trying ${named(name)} (id ${id === DEFAULT_ID ? id : shortHash(id)})${how}`);
    let stream: MediaStream;
    try {
      stream = await openMicInput(id);
    } catch (err) {
      logWake(`${named(name)} would not open: ${errorText(err)}`);
      // a refusal is the page's, not one input's: no other input is tried, and startWake's own open of the default says it (permission-denied), or, where the
      // kit's fake stands in for the wake (the e2e specs' honestWake), opens nothing and listens
      if (refusedByThePhone(err)) {
        refused = true;
        logWakeState('mic refused', `${named(name)}: ${errorText(err)}`);
      }
      return null;
    }
    if (stopped) {
      closeStream(stream);
      return null;
    }
    const track = stream.getAudioTracks()[0];
    const label = track?.label || name;
    // the phone's route is made as the input opens, live or not yet judged (wakeOnCarInput)
    openedInput = { id, label };
    let running: RunningWake | null = null;
    let verdict: Verdict | null = watch === 'off' ? 'live' : null;
    const openedAt = Date.now();
    const trial = new Meter();
    const report = new Meter();
    let reportedAt = openedAt;
    let scorer: WakeScorer | null | undefined;
    let timers: ReturnType<typeof setTimeout>[] = [];
    let settled = false;
    /** The input is where the wake is heard: the command that follows is heard there too. */
    const markLive = (): void => {
      liveInput = id === DEFAULT_ID ? null : { id, label };
    };
    /** Says where it listens, once the input is known live (or is listened on without the check). */
    const settle = (): void => {
      if (settled || stopped || !running || current !== running) return;
      settled = true;
      currentName = label;
      markLive();
      logSettled(`listening for 'Hey Lampas' on ${named(label)} since ${timeNow()}; ${trackText(running.track, running.inputRate)}`);
      logWakeState('running', `the wake hears ${named(label)}`);
    };
    /** The input gave no sound: it is marked and left for the next (once it is the one listened on). */
    const leave = (): void => {
      if (stopped || !running || current !== running) return;
      silentInputs.add(id);
      const seconds = ((Date.now() - openedAt) / 1000).toFixed(1);
      logWake(`${named(label)} gave only silence in ${seconds} s: ${levelsText(trial.take())}; trying the next input`);
      logWakeState('restarting', `${named(label)} gave only silence; trying the next input`);
      void moveOn(running);
    };
    /** The input was heard and has stopped (a route torn down, or a call muting it): it is marked and the inputs are looked at afresh (mw-5r3p30.1242). */
    const drop = (): void => {
      if (stopped || !running || current !== running) return;
      silentInputs.add(id);
      lastHeard = { id, name };
      logWake(`${named(label)} went silent: no sound for ${(quietMs / 1000).toFixed(1)} s after it was heard; trying the other inputs`);
      logWakeState('restarting', `${named(label)} went silent after it was heard; trying the other inputs`);
      void moveOn(running, true);
    };
    const judged = (next: Verdict): void => {
      if (next === 'dropped') {
        drop();
        return;
      }
      if (verdict !== null) return;
      verdict = next;
      if (next === 'silent') leave();
      else if (watch === 'regain') {
        silentInputs.delete(id);
        logWake(`${named(label)} hears again: ${levelsText(trial.take())}`);
        if (!stopped && running && current === running) markLive();
      } else {
        logWake(`${named(label)} hears: ${levelsText(trial.take())}`);
        settle();
      }
    };
    const silence = watchForSilence(quietMs, watch === 'trial', judged);
    let samplesSeen = 0;
    const result = await start({
      ...options,
      stream,
      onWake: (wake) => {
        if (!stopped && current === running) markLive();
        logWake(`heard 'Hey Lampas' on ${named(currentName || label)}${typeof wake?.score === 'number' ? ` (score ${wake.score.toFixed(3)})` : ''}`);
        options.onWake(wake);
      },
      onInput: (samples, inputRate) => {
        options.onInput?.(samples, inputRate);
        samplesSeen += samples.length;
        if (verdict === null) trial.add(samples);
        report.add(samples);
        if (scorer === undefined) scorer = options.model ? startScorer(options.model, inputRate) : null;
        scorer?.push(samples);
        if (watch !== 'off') silence(samples, inputRate);
      },
    });
    if (!result.ok) {
      closeStream(stream);
      logWake(`the wake would not start on ${named(label)}: ${result.kind}, ${result.message}`);
      return result.kind === 'not-supported' ? result : null;
    }
    const ended = (): void => {
      timers.forEach((timer) => clearTimeout(timer));
      timers = [];
      scorer?.stop();
      if (settled && current === wake) logUnsettled(`stopped listening on ${named(label)}`);
    };
    const wake: RunningWake = {
      ...result,
      stop: () => {
        ended();
        result.stop();
        closeStream(stream);
      },
    };
    if (stopped) {
      wake.stop();
      return null;
    }
    running = wake;
    current = wake;
    // every REPORT_MS: what the input heard, and the model's best score
    const every = reportMs();
    timers.push(
      setInterval(() => {
        const levels = report.take();
        const seconds = ((Date.now() - reportedAt) / 1000).toFixed(1);
        reportedAt = Date.now();
        void (scorer ? scorer.best() : Promise.resolve(null)).then((best) => {
          if (current === wake && !stopped) logWake(`on ${named(label)}, the last ${seconds} s: ${levelsText(levels)}, ${scoreText(best)}`);
        });
      }, every),
    );
    // no samples at all: the audio is not running (told, not left: every other input would give none either)
    timers.push(
      setTimeout(() => {
        if (samplesSeen === 0 && current === wake && !stopped) logWake(`no samples from ${named(label)} in ${(quietMs / 1000).toFixed(1)} s: the audio is not running`);
      }, quietMs),
    );
    if (verdict === 'live' || watch === 'regain') settle();
    else if (verdict !== null) queueMicrotask(leave);
    return wake;
  };

  /** The next input that opens, in the order of wakeInputs (read afresh: a silent input has just been marked, or the list has changed). */
  const next = async (): Promise<RunningWake | WakeFailure | null> => {
    for (;;) {
      if (stopped || refused) return null;
      const devices = await listInputs(media);
      logInputs(devices);
      const id = wakeInputs(devices, live.mic?.() ?? 'phone').find((each) => !tried.has(each));
      if (id === undefined) return null;
      tried.add(id);
      const name = devices.find((device) => device.deviceId === id)?.label || (id === DEFAULT_ID ? 'the default microphone' : id);
      const opened = await listenOn(id, name, 'trial');
      if (opened) return opened;
    }
  };

  /** The silent `from` is ended and the next input taken (every input not marked silent, when `afresh`: `from` fell silent after it was heard); when none
   * is left, the input that was heard last until it hears again, or, when none was, the default without the check, as before. */
  const moveOn = async (from: RunningWake | null, afresh = false): Promise<void> => {
    from?.stop();
    if (afresh) tried.clear();
    let opened = await next();
    if (!stopped && !(opened && opened.ok) && lastHeard) {
      logWake(`no other input hears anything; listening on ${named(lastHeard.name)} again, the input heard last`);
      opened = await listenOn(lastHeard.id, lastHeard.name, 'regain');
    }
    if (!stopped && !(opened && opened.ok)) {
      logWake('no input heard anything; listening on the default microphone');
      opened = await listenOn(DEFAULT_ID, 'the default microphone', 'off');
    }
    if (!stopped && !(opened && opened.ok)) {
      logWake(`the wake word is not listened for: no input would open; trying the inputs again in ${(retryMs / 1000).toFixed(1)} s`);
      logWakeState('stopped', `no input would open; trying again in ${(retryMs / 1000).toFixed(1)} s`);
      retryTimer = setTimeout(() => {
        retryTimer = null;
        if (stopped) return;
        logWakeState('restarting', 'trying the inputs again');
        void moveOn(null, true);
      }, retryMs);
    }
  };

  const first = await next();
  if (first && !first.ok) return first;
  if (!first) {
    logWake('no input would open; the wake opens the default microphone itself');
    return start(options);
  }
  return {
    ...first,
    stop: () => {
      if (stopped) return;
      if (retryTimer !== null) clearTimeout(retryTimer);
      current?.stop();
      stopped = true;
    },
  };
}
