// tests/unit/recorded-crossing.test.ts — a reading David began goes on in David into the next chapter (mw-fnvjof.17.436, src/speech/crossing.ts): Nehemiah 7 (no woven words) into Nehemiah 8
// (woven Hebrew words, Weave on) plays from David's timings, the woven words stay on screen and are not spoken; where David cannot go on (Wi-Fi only and the phone on mobile data, or the chapter
// not recorded) the reading says so aloud, in one short line, before the phone voice reads, and shows it too. A reading that began in the phone's voice stays in it, with no line.
// The speech engine and the audio element are tests/support's honest fakes.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetTimings, loadBookTimings } from '../../src/data/audioTimings';
import { forgetChapters, loadChapter, type Chapter } from '../../src/data/chapter';
import { clearBus } from '../../src/events/bus';
import { setConnectionForTests } from '../../src/speech/connection';
import { continueInto } from '../../src/speech/crossing';
import { getReading, planOf, startReading, stopReading, type PlanVerse } from '../../src/speech/readAloud';
import { resetRecordedVoice, setBibleVoice } from '../../src/speech/recordedVoice';
import { DATA_NOTICE, decideVoice, forgetVoiceNotices } from '../../src/speech/voiceDecision';
import { stubAudio, type FakeAudio } from '../support/fake-audio';
import { stubChapterFetch } from '../support/chapter-fetch';
import { ENGLISH_VOICE, GREEK_VOICE, HEBREW_VOICE, stubSpeech, type FakeSynth } from '../support/fake-speech';
import { ASYNC_WAIT_MS } from '../support/timeouts';

const timeout = ASYNC_WAIT_MS;
const EACH = 10;
/** David's timings of a chapter: each verse of the file ten seconds, after five seconds of title. */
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
let neh7: Chapter;
let neh8: Chapter;

/** The files /data/audio/msb-david/ answers, over the chapter fetch of the rest. */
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
  stubChapterFetch();
  synth = stubSpeech([ENGLISH_VOICE, GREEK_VOICE, HEBREW_VOICE]);
  audio = stubAudio();
  setConnectionForTests({ type: 'wifi' });
  neh7 = await loadChapter('neh', 7);
  neh8 = await loadChapter('neh', 8);
});
afterEach(() => {
  stopReading();
  setConnectionForTests(undefined);
  resetRecordedVoice();
  forgetTimings();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** What the voice said first, as one line (the speech package cuts a line at each sentence). */
const saidFirst = (words: string): string => {
  let said = '';
  for (const { text } of synth.spoken) {
    said = said === '' ? text : `${said} ${text}`;
    if (said.length >= words.length) break;
  }
  return said.slice(0, words.length);
};

/** Nehemiah 8 as Weave shows it: verse 1's first words in Hebrew, the rest English; the plan the Reader hands over. */
const woven = (): PlanVerse[] =>
  planOf(neh8.verses, 'english', null, 'hbo').map((v, i) => (i === 0 ? { ...v, runs: [{ text: 'וַיֵּאָסְפ֤וּ כָל־', language: 'hebrew' as const }, ...v.runs] } : v));

/** David reads Nehemiah 7 to its end, and the reading is at the door of chapter 8. */
async function readNeh7ThroughToTheDoor(): Promise<void> {
  await loadBookTimings('neh');
  const say = decideVoice('neh', neh7, planOf(neh7.verses, 'english', null, 'hbo'), true);
  expect(say.recorded).toBeDefined();
  startReading({ chapter: 7, plan: planOf(neh7.verses, 'english', null, 'hbo'), from: 1, continuous: true, book: 'neh', span: 'book', recorded: say.recorded });
  expect(audio.sources).toEqual(['https://example.test/neh-7.mp3']);
  audio.advanceTo(5 + neh7.verses.length * EACH);
  await vi.waitFor(() => expect(getReading().crossing).toEqual({ book: 'neh', chapter: 8 }), { timeout });
}

describe('a reading David began, at the turn into the next chapter', () => {
  it('goes on in David into a chapter with woven Hebrew words: Nehemiah 7 into 8 plays from the timings of 8', async () => {
    stubFiles(timings({ 7: neh7, 8: neh8 }, [7, 8]));
    setBibleVoice('msb-david');
    await readNeh7ThroughToTheDoor();
    continueInto('neh', 8, neh8, woven());
    expect(audio.sources).toEqual(['https://example.test/neh-7.mp3', 'https://example.test/neh-8.mp3']);
    expect(getReading().recorded).toBe(true);
    expect(getReading().status).toBe('reading');
    expect(getReading().verse).toBe(1);
    expect(synth.spoken).toEqual([]);
  });

  it('keeps going in David when the woven words arrive after the chapter began (the Reader hands its plan again)', async () => {
    stubFiles(timings({ 7: neh7, 8: neh8 }, [7, 8]));
    setBibleVoice('msb-david');
    await readNeh7ThroughToTheDoor();
    continueInto('neh', 8, neh8, planOf(neh8.verses, 'english', null, 'hbo'));
    const { updatePlan } = await import('../../src/speech/readAloud');
    updatePlan(woven());
    audio.advanceTo(5 + EACH + 1);
    expect(getReading().verse).toBe(2);
    expect(getReading().recorded).toBe(true);
    expect(synth.spoken).toEqual([]);
  });

  it('with Wi-Fi only and the phone now on mobile data, the phone voice reads, the line is said aloud first and shown', async () => {
    stubFiles(timings({ 7: neh7, 8: neh8 }, [7, 8]));
    setBibleVoice('msb-david-wifi');
    await readNeh7ThroughToTheDoor();
    setConnectionForTests({ type: 'cellular' });
    continueInto('neh', 8, neh8, planOf(neh8.verses, 'english', null, 'hbo'));
    expect(audio.sources).toEqual(['https://example.test/neh-7.mp3']);
    expect(getReading().recorded).toBe(false);
    expect(getReading().notice).toBe(DATA_NOTICE);
    expect(saidFirst(DATA_NOTICE)).toBe(DATA_NOTICE);
    expect(synth.spoken.length).toBeGreaterThan(0);
  });

  it('says the line even when the one-time notice about mobile data was already given', async () => {
    stubFiles(timings({ 7: neh7, 8: neh8 }, [7, 8]));
    setBibleVoice('msb-david-wifi');
    window.localStorage.setItem('lampas.dataVoiceNoticed', '1');
    await readNeh7ThroughToTheDoor();
    setConnectionForTests({ type: 'cellular' });
    continueInto('neh', 8, neh8, planOf(neh8.verses, 'english', null, 'hbo'));
    expect(getReading().notice).toBe(DATA_NOTICE);
    expect(saidFirst(DATA_NOTICE)).toBe(DATA_NOTICE);
  });

  it('into a chapter David has not recorded, the phone voice reads and says so aloud first', async () => {
    stubFiles(timings({ 7: neh7 }, [7]));
    setBibleVoice('msb-david');
    await readNeh7ThroughToTheDoor();
    continueInto('neh', 8, neh8, planOf(neh8.verses, 'english', null, 'hbo'));
    expect(getReading().recorded).toBe(false);
    expect(getReading().notice).toBe("David hasn't recorded Nehemiah here yet: the phone voice reads it.");
    expect(saidFirst("David hasn't recorded Nehemiah here yet: the phone voice reads it.")).toBe("David hasn't recorded Nehemiah here yet: the phone voice reads it.");
  });

  it('a reading that began in the phone voice stays in it, with no line said', async () => {
    stubFiles(timings({ 7: neh7, 8: neh8 }, [7, 8]));
    setBibleVoice('phone');
    await loadBookTimings('neh');
    startReading({ chapter: 7, plan: planOf(neh7.verses, 'english', null, 'hbo'), from: 1, continuous: true, book: 'neh', span: 'book' });
    for (let i = 0; i < 400 && !getReading().crossing; i++) {
      await vi.waitFor(() => expect(synth.speaking || getReading().crossing !== null).toBe(true), { timeout });
      if (synth.speaking) synth.finishAll();
      await Promise.resolve();
    }
    const spokenBefore = synth.spoken.length;
    continueInto('neh', 8, neh8, planOf(neh8.verses, 'english', null, 'hbo'));
    expect(audio.sources).toEqual([]);
    expect(getReading().notice).toBeNull();
    expect(synth.spoken[spokenBefore]?.text).not.toMatch(/phone voice/);
  });
});
