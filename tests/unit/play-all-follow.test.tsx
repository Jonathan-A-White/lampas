// tests/unit/play-all-follow.test.tsx — Play all's 'Follow along' (mw-zbgo4ep.72, src/lists/PlayAllBar.tsx, src/speech/followAlong.ts, passagePlayer.ts): on, the list's reading is the Reader's own (its highlight, its speaking bar,
// verse-reading) and the Reader is taken to the reference being read, then to the next one, across books, by itself; off (the default) it is the list's as before. The choice is kept across sittings.
// The engine is the honest fake on a manual clock; the Reader is not drawn here (its highlight and bar are proved by tests/e2e/play-all-follow.spec.ts), so the address is what shows where he was taken.
import 'fake-indexeddb/auto';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetChapters } from '../../src/data/chapter';
import { db } from '../../src/data/db';
import { createVerseList } from '../../src/data/repositories';
import { clearBus } from '../../src/events/bus';
import { VerseListScreen } from '../../src/lists/VerseListScreen';
import { getPassagePlayer, stopPassage } from '../../src/speech/passagePlayer';
import { getPlace, listKey } from '../../src/speech/passagePlace';
import { getReading, pauseReading, resumeReading, stopReading } from '../../src/speech/readAloud';
import { stubChapterFetch } from '../support/chapter-fetch';
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech, type FakeSynth } from '../support/fake-speech';
import { ASYNC_WAIT_MS } from '../support/timeouts';

const timeout = ASYNC_WAIT_MS;
let synth: FakeSynth;

beforeEach(async () => {
  clearBus();
  localStorage.clear();
  stubChapterFetch();
  forgetChapters();
  window.history.replaceState(null, '', '/#/lists');
  await db.open();
  await Promise.all(db.tables.map((table) => table.clear()));
  synth = stubSpeech([ENGLISH_VOICE, GREEK_VOICE]);
});
afterEach(() => {
  cleanup();
  stopPassage();
  stopReading();
  vi.unstubAllGlobals();
});

const reading = (text: string) => waitFor(() => expect(screen.getByRole('status', { name: 'Playing the list' })).toHaveTextContent(text), { timeout });
const follow = () => screen.getByRole('checkbox', { name: 'Follow along' });

describe("Play all's Follow along", () => {
  it('is off by default: the list stays on screen and its reading is the list’s own (an answer reading, the Reader’s highlight stays out)', async () => {
    const list = await createVerseList('Two books', ['Ps.79', 'Ezra.1'], 1);
    render(<VerseListScreen id={list.id} />);
    expect(await screen.findByRole('checkbox', { name: 'Follow along' })).not.toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Play all' }));
    await reading('Reading Psalm 79 · 1 of 2');
    await vi.waitFor(() => expect(getReading().status).toBe('reading'), { timeout });
    expect(getReading().answer).not.toBeNull();
    expect(window.location.hash).toBe('#/lists');
  });

  it('turned on while Play all reads, the Reader is taken to the reference being read, and the reading becomes the Reader’s own', async () => {
    const list = await createVerseList('Two books', ['Ps.79', 'Ezra.1'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await reading('Reading Psalm 79 · 1 of 2');
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    await userEvent.click(follow());
    await waitFor(() => expect(window.location.hash).toBe('#/?b=psa&c=79'), { timeout });
    // the reading is the chapter's own: the Reader's highlight, its bar and 'verse-reading' belong to it, and it is still the list's player's
    await waitFor(() => expect(getReading()).toMatchObject({ status: 'reading', answer: null, listen: 'passage-player' }), { timeout });
    expect(getPassagePlayer()).toMatchObject({ state: 'playing', current: { heading: 'Psalm 79' } });
  });

  it('goes on to the next reference, in the next book, by itself', async () => {
    const list = await createVerseList('Two books', ['Ps.79', 'Ezra.1'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await reading('Reading Psalm 79 · 1 of 2');
    await userEvent.click(follow());
    await waitFor(() => expect(window.location.hash).toBe('#/?b=psa&c=79'), { timeout });
    // the list screen is gone (the Reader replaced it); the player is not the list's to stop
    for (let i = 0; i < 80 && getPassagePlayer().current?.heading !== 'Ezra 1'; i++) {
      await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
      act(() => synth.finishAll());
      await act(async () => {
        await Promise.resolve();
      });
    }
    expect(getPassagePlayer().current?.heading).toBe('Ezra 1');
    await waitFor(() => expect(window.location.hash).toBe('#/?b=ezr&c=1'), { timeout });
    await waitFor(() => expect(getReading()).toMatchObject({ status: 'reading', answer: null }), { timeout });
  }, 60_000);

  it('the choice is kept: a new sitting finds it on', async () => {
    const list = await createVerseList('Two books', ['Ps.79', 'Ezra.1'], 1);
    const first = render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Follow along' }));
    expect(follow()).toBeChecked();
    first.unmount();
    cleanup();
    render(<VerseListScreen id={list.id} />);
    expect(await screen.findByRole('checkbox', { name: 'Follow along' })).toBeChecked();
  });

  it('Follow along on before Play all: Play all takes him to the Reader at the first reference, and leaving the list does not stop the reading', async () => {
    const list = await createVerseList('Two books', ['Ps.79', 'Ezra.1'], 1);
    const view = render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Follow along' }));
    await userEvent.click(screen.getByRole('button', { name: 'Play all' }));
    await waitFor(() => expect(window.location.hash).toBe('#/?b=psa&c=79'), { timeout });
    view.unmount();
    expect(getPassagePlayer().state).toBe('playing');
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
  });

  it('Pause, Resume and Stop of the Reader’s bar act on the list’s reading; after Stop the list offers Resume where it stopped', async () => {
    const list = await createVerseList('Two books', ['Ps.79', 'Ezra.1'], 1);
    const view = render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Follow along' }));
    await userEvent.click(screen.getByRole('button', { name: 'Play all' }));
    await waitFor(() => expect(getReading()).toMatchObject({ status: 'reading', answer: null }), { timeout });
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    view.unmount();
    // the Reader's bar calls these
    act(() => pauseReading());
    expect(getPassagePlayer().state).toBe('paused');
    act(() => resumeReading());
    expect(getPassagePlayer().state).toBe('playing');
    // the heading is said and verse 1 is begun: a place past the start is kept
    act(() => synth.finish());
    await vi.waitFor(() => expect(getReading().verse).toBe(1), { timeout });
    act(() => stopReading());
    expect(getPassagePlayer().state).toBe('idle');
    window.history.replaceState(null, '', '/#/lists');
    render(<VerseListScreen id={list.id} />);
    expect(await screen.findByRole('button', { name: /Resume · Psalm 79/ })).toBeInTheDocument();
    expect(getPlace(listKey(list.id))?.heading).toBe('Psalm 79');
  });

  it('does not take him back: after he opens another chapter by hand, the reading goes on and the Reader is not moved again', async () => {
    const list = await createVerseList('Two books', ['Ps.79', 'Ezra.1'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Follow along' }));
    await userEvent.click(screen.getByRole('button', { name: 'Play all' }));
    await waitFor(() => expect(window.location.hash).toBe('#/?b=psa&c=79'), { timeout });
    // he opens John 3 by hand
    act(() => {
      window.history.pushState(null, '', '/#/?b=jhn&c=3');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    for (let i = 0; i < 80 && getPassagePlayer().current?.heading !== 'Ezra 1'; i++) {
      await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
      act(() => synth.finishAll());
      await act(async () => {
        await Promise.resolve();
      });
    }
    expect(getPassagePlayer().current?.heading).toBe('Ezra 1');
    expect(window.location.hash).toBe('#/?b=jhn&c=3');
  }, 60_000);
});
