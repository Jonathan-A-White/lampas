// tests/unit/listen-pericope-across.test.tsx — Listen on a pericope that runs into the next chapter (Isaiah 3:16-4:1, mw-fnvjof.17.383): the Reader hands useReadFrom's listenTo the chapter's part of the
// pericope (3:16-26), and the reading goes on into chapter 4 (the speech engine's own crossing) to verse 1 and stops before the heading at 4:2. A pericope that ends with its chapter at a heading, and the
// place line's whole chapter, stop at the chapter's end as before. The speech engine is the honest fake on a manual clock; the phone's voice reads (no recording).
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetChapters, type Chapter } from '../../src/data/chapter';
import { passagesOf, rangeOf } from '../../src/data/passage';
import { clearBus } from '../../src/events/bus';
import { useReadFrom } from '../../src/reader/useReadFrom';
import { getReading, stopReading } from '../../src/speech/readAloud';
import { forgetVoiceNotices } from '../../src/speech/voiceDecision';
import { stubChapterFetch } from '../support/chapter-fetch';
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech, type FakeSynth } from '../support/fake-speech';
import { ASYNC_WAIT_MS } from '../support/timeouts';

const timeout = ASYNC_WAIT_MS;
const chapterOf = (book: string, n: number) => ({ ...(JSON.parse(readFileSync(`public/data/${book}/${n}.json`, 'utf8')) as Chapter), translation: 'msb' }) as Chapter;
const isaiah3 = chapterOf('isa', 3);
const romans8 = chapterOf('rom', 8);

let synth: FakeSynth;
beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
  clearBus();
  forgetVoiceNotices();
  forgetChapters();
  stubChapterFetch();
  synth = stubSpeech([ENGLISH_VOICE, GREEK_VOICE]);
});
afterEach(() => {
  stopReading();
  vi.unstubAllGlobals();
});

const hook = (book: string, n: number, chapter: Chapter) => renderHook(() => useReadFrom(book, n, chapter, 'english', null, undefined)).result.current;

/** Lets the voice read on until the reading is over or has gone on into another chapter. */
async function readUntilDone(): Promise<void> {
  // the start is decided first (voiceDecision), so the reading is going a moment after the tap
  await vi.waitFor(() => expect(getReading().status).not.toBe('idle'), { timeout });
  for (let i = 0; i < 400; i++) {
    const now = getReading();
    if (now.status === 'idle' || now.crossing) return;
    await vi.waitFor(() => expect(synth.speaking || getReading().status === 'idle' || getReading().crossing !== null).toBe(true), { timeout });
    if (synth.speaking) synth.finishAll();
    await Promise.resolve();
  }
}

describe('Listen on a pericope across a chapter end', () => {
  it('Isaiah 3:16-26 goes on into chapter 4 (its verse 1 ends the pericope)', async () => {
    const passage = passagesOf(isaiah3.verses).find((p) => p.first === 16)!;
    expect(passage.last).toBe(26);
    hook('isa', 3, isaiah3).listenTo(passage);
    await readUntilDone();
    expect(synth.spoken.length).toBe(11);
    expect(getReading().crossing).toEqual({ book: 'isa', chapter: 4 });
  });

  it('a pericope that ends before the chapter does ends there', async () => {
    const passage = passagesOf(isaiah3.verses).find((p) => p.first === 1)!;
    expect(passage.last).toBe(15);
    hook('isa', 3, isaiah3).listenTo(passage);
    await readUntilDone();
    expect(synth.spoken.length).toBeGreaterThan(5);
    expect(getReading().crossing).toBeNull();
    expect(getReading().status).toBe('idle');
  });

  it('the last pericope of a chapter whose next chapter opens with a heading ends with the chapter (Romans 8:31-39)', async () => {
    const passage = passagesOf(romans8.verses).at(-1)!;
    expect(passage.last).toBe(39);
    hook('rom', 8, romans8).listenTo(passage);
    await readUntilDone();
    expect(synth.spoken.length).toBeGreaterThan(5);
    expect(getReading().crossing).toBeNull();
    expect(getReading().status).toBe('idle');
  });

  it('the place line’s whole chapter ends with the chapter, whatever the next chapter opens with', async () => {
    const whole = rangeOf(isaiah3.verses, 1, 26, 'Isaiah 3')!;
    hook('isa', 3, isaiah3).listenTo(whole);
    await readUntilDone();
    expect(synth.spoken.length).toBeGreaterThan(5);
    expect(getReading().crossing).toBeNull();
  });
});
