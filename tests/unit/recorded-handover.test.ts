// tests/unit/recorded-handover.test.ts — his report (mw-fnvjof.17.437, Postern 2026-12-12 21:35Z): "I had started with Nehemiah 7 and that was reading with David and then when it switched to
// eight it switched off David ... I was on my Bluetooth on the car it read a little bit of the phone voice with [Nehemiah] 8 and then it was silent I think it kept reading but it wouldn't
// come through the Bluetooth anymore". At the hand-over from David to the phone voice David's audio element was only paused: it kept its src, its player and the media session and audio
// focus the browser gives a player, while the phone's voice (on Android another app's sound, the TTS engine's) started. Now, at every hand-over from David to the phone voice, the element is let go
// before the voice is handed its first utterance: paused, its src taken off and emptied (load()), and the lock screen's session at 'none'. And the other way, the phone's voice has stopped
// before David's element plays. What the voice is given at the crossing is a clean line, then the chapter's first verse: nothing else (no chapter mark).
// The speech engine, the audio element and the media session are tests/support's honest fakes.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetTimings, loadBookTimings } from '../../src/data/audioTimings';
import { forgetChapters, loadChapter, type Chapter } from '../../src/data/chapter';
import { clearBus } from '../../src/events/bus';
import { setConnectionForTests } from '../../src/speech/connection';
import { continueInto } from '../../src/speech/crossing';
import { resetMediaSession } from '../../src/speech/mediaSession';
import { getReading, planOf, startReading, stopReading, updatePlan, type PlanVerse } from '../../src/speech/readAloud';
import { recordingElement, resetRecordedVoice, setBibleVoice } from '../../src/speech/recordedVoice';
import { decideVoice, forgetVoiceNotices, notRecordedNotice } from '../../src/speech/voiceDecision';
import { stubAudio, type FakeAudio } from '../support/fake-audio';
import { stubChapterFetch } from '../support/chapter-fetch';
import { stubMediaSession, unstubMediaSession, type FakeMediaSession } from '../support/fake-media-session';
import { ENGLISH_VOICE, GREEK_VOICE, HEBREW_VOICE, stubSpeech, type FakeSynth } from '../support/fake-speech';
import { ASYNC_WAIT_MS } from '../support/timeouts';

const timeout = ASYNC_WAIT_MS;
const EACH = 10;
const stamps = (verses: Chapter['verses']): [number, number, number][] => verses.map((v, i) => [v.n, 5 + i * EACH, 5 + (i + 1) * EACH]);
const timings = (chapters: Record<string, Chapter>, listed: number[]) => ({
  index: { v: 1, edition: 'msb-david', voice: 'David', books: { neh: listed } },
  book: {
    v: 1,
    edition: 'msb-david',
    book: 'neh',
    chapters: Object.fromEntries(Object.entries(chapters).map(([n, c]) => [n, { audio: `https://example.test/neh-${n}.mp3`, duration: 5 + c.verses.length * EACH, verses: stamps(c.verses) }])),
  },
});

let audio: FakeAudio;
let synth: FakeSynth;
let session: FakeMediaSession;
let neh7: Chapter;
let neh8: Chapter;

/** David's element as each utterance was handed to the engine: playing or not, its src, and the lock screen's session then. */
interface AtSpeak {
  text: string;
  elementPlaying: boolean;
  src: string | null;
  session: string;
  metadata: boolean;
}
let atSpeak: AtSpeak[] = [];
/** Whether the phone's voice was speaking as David's element was asked to play, at each play(). */
let speakingAtPlay: boolean[] = [];

function stubFiles(files: ReturnType<typeof timings>): void {
  const chapters = globalThis.fetch;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/msb-david/index.json')) return Promise.resolve(Response.json(files.index));
    if (url.endsWith('/msb-david/neh.json')) return Promise.resolve(Response.json(files.book));
    return chapters(input, init);
  });
}

beforeEach(async () => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
  clearBus();
  forgetVoiceNotices();
  forgetTimings();
  forgetChapters();
  resetRecordedVoice();
  resetMediaSession();
  stubChapterFetch();
  synth = stubSpeech([ENGLISH_VOICE, GREEK_VOICE, HEBREW_VOICE]);
  audio = stubAudio();
  session = stubMediaSession();
  setConnectionForTests({ type: 'wifi' });
  atSpeak = [];
  speakingAtPlay = [];
  const speak = synth.honest.synth.speak.bind(synth.honest.synth);
  synth.honest.synth.speak = (u) => {
    const el = recordingElement();
    atSpeak.push({ text: u.text, elementPlaying: el !== null && audio.playing() === el, src: el?.getAttribute('src') ?? null, session: session.playbackState, metadata: session.metadata !== null });
    speak(u);
  };
  audio.onPlay = () => speakingAtPlay.push(synth.speaking);
  neh7 = await loadChapter('neh', 7);
  neh8 = await loadChapter('neh', 8);
});
afterEach(() => {
  stopReading();
  setConnectionForTests(undefined);
  resetRecordedVoice();
  resetMediaSession();
  unstubMediaSession();
  forgetTimings();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const plain = (chapter: Chapter): PlanVerse[] => planOf(chapter.verses, 'english', null, 'hbo');

/** David reads Nehemiah 7 to its end, and the reading is at the door of chapter 8. */
async function readNeh7ThroughToTheDoor(): Promise<void> {
  await loadBookTimings('neh');
  const say = decideVoice('neh', neh7, plain(neh7), true);
  expect(say.recorded).toBeDefined();
  startReading({ chapter: 7, plan: plain(neh7), from: 1, continuous: true, book: 'neh', span: 'book', recorded: say.recorded });
  expect(audio.sources).toEqual(['https://example.test/neh-7.mp3']);
  expect(session.playbackState).toBe('playing');
  audio.advanceTo(5 + neh7.verses.length * EACH);
  await vi.waitFor(() => expect(getReading().crossing).toEqual({ book: 'neh', chapter: 8 }), { timeout });
}

/** Every utterance found David's element let go and the lock screen cleared: not playing, no src, the session 'none' with no metadata. */
function expectLetGoAtEverySpeak(): void {
  expect(atSpeak.length).toBeGreaterThan(0);
  for (const at of atSpeak) {
    expect(at, `at "${at.text.slice(0, 40)}"`).toMatchObject({ elementPlaying: false, src: null, session: 'none', metadata: false });
  }
  expect(audio.loads.at(-1)).toBe('');
}

describe("his report: Nehemiah 7 in David, Nehemiah 8 in the phone voice on the car's Bluetooth", () => {
  it("lets go of David's element and the lock screen's session before the phone voice says its first word at the turn into Nehemiah 8", async () => {
    stubFiles(timings({ 7: neh7 }, [7]));
    setBibleVoice('msb-david');
    await readNeh7ThroughToTheDoor();
    continueInto('neh', 8, neh8, plain(neh8));
    expect(getReading().recorded).toBe(false);
    await vi.waitFor(() => expect(atSpeak.length).toBeGreaterThan(0), { timeout });
    expectLetGoAtEverySpeak();
    expect(recordingElement()?.getAttribute('src')).toBeNull();
  });

  it('gives the voice a clean line at the crossing, then the chapter\'s first verse: no chapter mark or number of its own', async () => {
    stubFiles(timings({ 7: neh7 }, [7]));
    setBibleVoice('msb-david');
    await readNeh7ThroughToTheDoor();
    continueInto('neh', 8, neh8, plain(neh8));
    await vi.waitFor(() => expect(synth.spoken.length).toBeGreaterThan(0), { timeout });
    const line = notRecordedNotice('Nehemiah');
    const first = plain(neh8)[0].runs.map((r) => r.text).join(' ');
    // every sentence of the first verse is handed over as the voice reaches it: read it through
    for (let i = 0; i < 50 && synth.speaking && getReading().verse === 1; i++) synth.finish();
    const said = synth.spoken
      .map((s) => s.text.replace(/\s+/g, ' ').trim())
      .join(' ')
      .slice(0, line.length + 1 + first.length);
    expect(said).toBe(`${line} ${first}`.replace(/\s+/g, ' ').trim().slice(0, said.length));
    expect(said.length).toBe(`${line} ${first}`.replace(/\s+/g, ' ').trim().length);
    for (const { text } of synth.spoken.slice(0, 3)) expect(text).not.toMatch(/^\s*(?:\d+|[IVX]+\s*\d+)\s*[.:]?\s*$/);
  });
});

describe('every hand-over from David to the phone voice lets go of his element first', () => {
  it('when his recording fails mid-chapter', async () => {
    stubFiles(timings({ 7: neh7 }, [7]));
    setBibleVoice('msb-david');
    await loadBookTimings('neh');
    const say = decideVoice('neh', neh7, plain(neh7), true);
    startReading({ chapter: 7, plan: plain(neh7), from: 1, continuous: true, book: 'neh', span: 'book', recorded: say.recorded });
    audio.advanceTo(5 + EACH + 1);
    audio.fail();
    await vi.waitFor(() => expect(atSpeak.length).toBeGreaterThan(0), { timeout });
    expect(getReading().recorded).toBe(false);
    expectLetGoAtEverySpeak();
  });

  it('when Weave puts Hebrew into the verses still to come of a reading David began from a tap', async () => {
    stubFiles(timings({ 7: neh7 }, [7]));
    setBibleVoice('msb-david');
    await loadBookTimings('neh');
    const say = decideVoice('neh', neh7, plain(neh7), true);
    startReading({ chapter: 7, plan: plain(neh7), from: 1, continuous: true, book: 'neh', span: 'chapter', recorded: say.recorded });
    updatePlan(plain(neh7).map((v) => (v.n === 2 ? { ...v, runs: [{ text: 'וַיְהִי', language: 'hebrew' as const }, ...v.runs] } : v)));
    audio.advanceTo(5 + EACH + 1);
    await vi.waitFor(() => expect(atSpeak.length).toBeGreaterThan(0), { timeout });
    expect(getReading().verse).toBe(2);
    expectLetGoAtEverySpeak();
  });

  it('when he starts a new reading in the phone voice while David plays', async () => {
    stubFiles(timings({ 7: neh7 }, [7]));
    setBibleVoice('msb-david');
    await loadBookTimings('neh');
    const say = decideVoice('neh', neh7, plain(neh7), true);
    startReading({ chapter: 7, plan: plain(neh7), from: 1, continuous: true, book: 'neh', span: 'chapter', recorded: say.recorded });
    audio.advanceTo(5 + 1);
    startReading({ chapter: 8, plan: plain(neh8), from: 1, continuous: true, book: 'neh', span: 'chapter' });
    await vi.waitFor(() => expect(atSpeak.length).toBeGreaterThan(0), { timeout });
    expectLetGoAtEverySpeak();
  });
});

describe('every hand-over from the phone voice to David starts his element with the phone voice silent', () => {
  it('at the turn from a chapter he has not recorded into one he has', async () => {
    stubFiles(timings({ 8: neh8 }, [8]));
    setBibleVoice('msb-david');
    await loadBookTimings('neh');
    startReading({ chapter: 7, plan: plain(neh7).slice(-1), from: plain(neh7).at(-1)!.n, continuous: true, book: 'neh', span: 'book' });
    for (let i = 0; i < 50 && !getReading().crossing; i++) {
      await vi.waitFor(() => expect(synth.speaking || getReading().crossing !== null).toBe(true), { timeout });
      if (synth.speaking) synth.finishAll();
      await Promise.resolve();
    }
    continueInto('neh', 8, neh8, plain(neh8));
    expect(audio.sources).toEqual(['https://example.test/neh-8.mp3']);
    expect(speakingAtPlay).toEqual([false]);
  });

  it('when he starts David while the phone voice reads', async () => {
    stubFiles(timings({ 7: neh7 }, [7]));
    setBibleVoice('msb-david');
    await loadBookTimings('neh');
    startReading({ chapter: 7, plan: plain(neh7), from: 1, continuous: true, book: 'neh', span: 'chapter' });
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    const say = decideVoice('neh', neh7, plain(neh7), true);
    startReading({ chapter: 7, plan: plain(neh7), from: 2, continuous: true, book: 'neh', span: 'chapter', recorded: say.recorded });
    expect(audio.sources).toEqual([`https://example.test/neh-7.mp3#t=${5 + EACH}`]);
    expect(speakingAtPlay).toEqual([false]);
  });
});
