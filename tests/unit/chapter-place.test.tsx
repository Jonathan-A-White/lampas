// tests/unit/chapter-place.test.tsx — the Reader's own Play (a chapter read aloud) keeps where he stopped across leaving the screen (mw-5r3p30.1239), the way Play all
// does (src/speech/passagePlace.ts, mw-5r3p30.1236): opening the chapter again offers 'Resume · John 1:3' and goes on from that verse. The engine is the honest fake on a manual clock.
import { readFileSync } from 'node:fs';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { clearBus } from '../../src/events/bus';
import { useReadFrom } from '../../src/reader/useReadFrom';
import { chapterKey, getPlace } from '../../src/speech/passagePlace';
import { getReading, stopReading } from '../../src/speech/readAloud';
import { resetRecordedVoice, setBibleVoice } from '../../src/speech/recordedVoice';
import { ResumeOffer } from '../../src/speech/ReadControls';
import { swipeUp } from '../support/swipe-up';
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech, type FakeSynth } from '../support/fake-speech';

const chapter = { ...(JSON.parse(readFileSync('public/data/jhn/1.json', 'utf8')) as Chapter), translation: 'msb', source: 'grc' } as Chapter;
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

const open = (chapterN = 1) => renderHook(() => useReadFrom('jhn', chapterN, chapter, 'english', null, undefined));
/** Lets the voice read on until it is at `verse`. */
function readUntil(verse: number): void {
  for (let i = 0; i < 40 && getReading().verse !== verse; i++) act(() => synth.finish());
  expect(getReading().verse).toBe(verse);
}

describe('the Reader’s Play keeps its place (mw-5r3p30.1239)', () => {
  it('a chapter left mid-way is offered again at the verse it was at', () => {
    const first = open();
    expect(first.result.current.kept).toBeNull();
    act(() => first.result.current.readFrom(1, true, false));
    readUntil(3);
    // leaving the screen: the Reader pauses the reading and the hook goes
    act(() => first.unmount());
    stopReading();
    const again = open();
    expect(again.result.current.kept).toMatchObject({ verse: 3, label: 'John 1:3' });
    act(() => again.result.current.resumeKept());
    expect(getReading()).toMatchObject({ status: 'reading', verse: 3 });
  });

  it('a Stop keeps the place too, and From the start forgets it', () => {
    const screenOne = open();
    act(() => screenOne.result.current.readFrom(1, true, false));
    readUntil(2);
    act(() => stopReading());
    expect(screenOne.result.current.kept).toMatchObject({ verse: 2 });
    act(() => screenOne.result.current.fromTheStart());
    expect(getReading()).toMatchObject({ status: 'reading', verse: 1 });
    expect(getPlace(chapterKey('jhn', 1))).toMatchObject({ verse: 1 });
    expect(screenOne.result.current.kept).toBeNull();
  });

  it('a chapter read to its end keeps nothing', () => {
    const screenOne = open();
    act(() => screenOne.result.current.readFrom(chapter.verses.length - 1, true, false));
    for (let i = 0; i < 10 && getReading().status !== 'idle'; i++) act(() => synth.finish());
    expect(getReading().status).toBe('idle');
    expect(getPlace(chapterKey('jhn', 1))).toBeNull();
  });

  it('one verse’s play button keeps no place', () => {
    const screenOne = open();
    act(() => screenOne.result.current.readFrom(4, false, false));
    act(() => stopReading());
    expect(getPlace(chapterKey('jhn', 1))).toBeNull();
  });

  it('a place of another chapter is not offered here', () => {
    const screenOne = open();
    act(() => screenOne.result.current.readFrom(1, true, false));
    readUntil(3);
    act(() => stopReading());
    expect(open(2).result.current.kept).toBeNull();
  });
});

describe('the offer', () => {
  it('says Resume · <place> and From the start, and each does its own', async () => {
    const resume = vi.fn();
    const start = vi.fn();
    render(<ResumeOffer kept={{ heading: 'John 1', verse: 3, label: 'John 1:3' }} onResume={resume} onStart={start} />);
    await userEvent.click(screen.getByRole('button', { name: /Resume · John 1:3/ }));
    expect(resume).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'From the start' }));
    expect(start).toHaveBeenCalledTimes(1);
  });
});

describe('a swipe up forgets the Resume bar’s place for good (mw-fnvjof.17.399)', () => {
  const KEPT = { heading: 'John 1', verse: 3, label: 'John 1:3' };
  const offer = (onForget?: () => void) => <ResumeOffer kept={KEPT} onResume={vi.fn()} onStart={vi.fn()} onForget={onForget} />;
  const bar = () => screen.getByRole('group', { name: 'Where you left off' });
  const gone = () => waitFor(() => expect(screen.queryByRole('group', { name: 'Where you left off' })).toBeNull());

  /** Leaves the chapter at verse 3 and returns the hook of its next opening. */
  function leftAtThree() {
    const first = open();
    act(() => first.result.current.readFrom(1, true, false));
    readUntil(3);
    act(() => first.unmount());
    stopReading();
    return open();
  }

  it('the bar goes and the chapter’s place is cleared; reopening the chapter shows no Resume bar (AC 1)', async () => {
    const again = leftAtThree();
    expect(again.result.current.kept).toMatchObject({ verse: 3 });
    const shown = render(<ResumeOffer kept={again.result.current.kept!} onResume={vi.fn()} onStart={vi.fn()} onForget={again.result.current.forgetKept} />);
    swipeUp(bar());
    await gone();
    expect(getPlace(chapterKey('jhn', 1))).toBeNull();
    shown.unmount();
    // the next opening of the chapter: nothing kept, so the Reader draws no bar
    expect(open().result.current.kept).toBeNull();
  });

  it('listening in the chapter again saves a new place, and the bar returns (AC 2)', async () => {
    const again = leftAtThree();
    const shown = render(<ResumeOffer kept={again.result.current.kept!} onResume={vi.fn()} onStart={vi.fn()} onForget={again.result.current.forgetKept} />);
    swipeUp(bar());
    await gone();
    shown.unmount();
    expect(getPlace(chapterKey('jhn', 1))).toBeNull();
    const next = open();
    act(() => next.result.current.readFrom(1, true, false));
    readUntil(4);
    act(() => next.unmount());
    stopReading();
    const kept = open().result.current.kept;
    expect(kept).toMatchObject({ verse: 4, label: 'John 1:4' });
    render(<ResumeOffer kept={kept!} onResume={vi.fn()} onStart={vi.fn()} />);
    expect(screen.getByRole('button', { name: /Resume · John 1:4/ })).toBeInTheDocument();
  });

  it('the place is forgotten once the bar has gone, not before: the bar slides up and fades first (AC 8)', async () => {
    const forget = vi.fn();
    render(offer(forget));
    expect(bar()).not.toHaveAttribute('data-leaving');
    swipeUp(bar());
    expect(bar()).toHaveAttribute('data-leaving');
    expect(bar().className).toContain('opacity-0');
    expect(bar().className).toContain('-translate-y-4');
    expect(forget).not.toHaveBeenCalled();
    await gone();
    expect(forget).toHaveBeenCalledTimes(1);
  });

  it('under prefers-reduced-motion the bar goes at once, with no motion class (AC 8)', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce'), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const forget = vi.fn();
    render(offer(forget));
    swipeUp(bar());
    expect(screen.queryByRole('group', { name: 'Where you left off' })).toBeNull();
    expect(forget).toHaveBeenCalledTimes(1);
  });

  it('the bar carries a grab handle, the hint that it can be swiped away (AC 7)', () => {
    render(offer());
    const hint = bar().querySelector('[data-swipe-hint]');
    expect(hint).not.toBeNull();
    expect(hint).toHaveAttribute('aria-hidden', 'true');
  });

  it('a swipe that is short, sideways, down or too slow does not put it away', () => {
    render(offer());
    const bar = () => screen.getByRole('group', { name: 'Where you left off' });
    swipeUp(bar(), { dy: -20 });
    swipeUp(bar(), { dy: -90, dx: 120 });
    swipeUp(bar(), { dy: 90 });
    // a drag that takes 5 s is a rest, not a swipe: the press and the lift are told apart by the page's clock
    vi.useFakeTimers({ toFake: ['Date'] });
    const at = { pointerId: 1, pointerType: 'touch' };
    fireEvent.pointerDown(bar(), { ...at, clientX: 200, clientY: 300 });
    vi.setSystemTime(Date.now() + 5000);
    fireEvent.pointerUp(window, { ...at, clientX: 200, clientY: 200 });
    vi.useRealTimers();
    expect(bar()).toBeInTheDocument();
  });

  it('a tap on Resume and on From the start still does its own', () => {
    const resume = vi.fn();
    const start = vi.fn();
    render(<ResumeOffer kept={KEPT} onResume={resume} onStart={start} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: /Resume/ }), { pointerId: 1, pointerType: 'touch', clientX: 20, clientY: 20 });
    fireEvent.pointerUp(window, { pointerId: 1, pointerType: 'touch', clientX: 20, clientY: 20 });
    fireEvent.click(screen.getByRole('button', { name: /Resume/ }));
    expect(resume).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('group', { name: 'Where you left off' })).toBeInTheDocument();
  });
});
