// tests/unit/psalm-reference-names.test.tsx — one psalm's verse is named 'Psalm 23:5' where a reference is built from the book's name: the Reader's saved place (mw-fnvjof.17.485)
// and the tutor's verse link (mw-fnvjof.17.486). A whole chapter keeps 'Psalms 23'.
import { readFileSync } from 'node:fs';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { clearBus } from '../../src/events/bus';
import { useReadFrom } from '../../src/reader/useReadFrom';
import { placeOf } from '../../src/resources/tutorLinks';
import { chapterKey, getPlace } from '../../src/speech/passagePlace';
import { getReading, stopReading } from '../../src/speech/readAloud';
import { resetRecordedVoice, setBibleVoice } from '../../src/speech/recordedVoice';
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech, type FakeSynth } from '../support/fake-speech';

const chapter = { ...(JSON.parse(readFileSync('public/data/psa/23.json', 'utf8')) as Chapter), translation: 'msb' } as Chapter;
let synth: FakeSynth;

beforeEach(() => {
  window.localStorage.clear();
  clearBus();
  resetRecordedVoice();
  setBibleVoice('phone');
  synth = stubSpeech([ENGLISH_VOICE, GREEK_VOICE]);
});
afterEach(() => {
  cleanup();
  stopReading();
  resetRecordedVoice();
  vi.unstubAllGlobals();
});

describe('the Reader’s saved place (mw-fnvjof.17.485)', () => {
  it('is labelled "Psalm 23:5" for psalm 23 verse 5', () => {
    // start the header's Play and let the voice read on to verse 5
    const hook = renderHook(() => useReadFrom('psa', 23, chapter, 'english', null, undefined));
    act(() => hook.result.current.readFrom(1, true, false));
    for (let i = 0; i < 40 && getReading().verse !== 5; i++) act(() => synth.finish());
    expect(getReading().verse).toBe(5);
    expect(getPlace(chapterKey('psa', 23))).toMatchObject({ verse: 5, heading: 'Psalms 23', label: 'Psalm 23:5' });
  });
});

describe('the tutor’s verse link (mw-fnvjof.17.486)', () => {
  it('names the link for Ps.23.1 "Psalm 23:1" and a whole chapter "Psalms 23"', () => {
    expect(placeOf('Ps.23.1')).toMatchObject({ book: 'psa', chapter: 23, verse: 1, name: 'Psalm 23:1' });
    expect(placeOf('Psalm 23')).toMatchObject({ name: 'Psalms 23' });
    expect(placeOf('Isaiah 53:5')).toMatchObject({ name: 'Isaiah 53:5' });
  });
});
