// tests/unit/play-all-move.test.tsx — a reference sheet's Play while its list's Play all is going moves Play all there (mw-zbgo4ep.73, src/lists/PlayAllBar.tsx, src/lists/playAllHandle.ts,
// src/markdown/ReferenceCard.tsx): the bar's 'k of N' and the list's place follow, one reading runs (one Listen key), and with no Play all going the sheet's Play is what it always was.
// The engine is the honest fake on a manual clock.
import 'fake-indexeddb/auto';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetChapters } from '../../src/data/chapter';
import { db } from '../../src/data/db';
import { createVerseList } from '../../src/data/repositories';
import { clearBus } from '../../src/events/bus';
import { movePlayAllTo } from '../../src/lists/playAllHandle';
import { VerseListScreen } from '../../src/lists/VerseListScreen';
import { ShareReferences } from '../../src/share/ShareReferences';
import { getPassagePlayer, stopPassage } from '../../src/speech/passagePlayer';
import { getPlace, listKey } from '../../src/speech/passagePlace';
import { getReading, PASSAGE_LISTEN, stopReading } from '../../src/speech/readAloud';
import { spokenReference } from '../../src/speech/spokenReference';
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

/** The sheet of the list's reference called `name`. */
async function openSheet(name: RegExp, heading: string): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole('link', { name }));
  return screen.findByRole('dialog', { name: heading });
}

describe("a sheet's Play while Play all is going", () => {
  it('moves Play all to that reference: the bar says 3 of 3, one reading runs, and the sheet says what its button does', async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1', 'Isa.30.21', 'Heb.7.24-25'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await reading('Reading Romans 8:1 · 1 of 3');
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });

    const sheet = await openSheet(/Hebrews 7:24-25/, 'Hebrews 7:24-25');
    // it does not say 'Play' or 'Resume' as if it were a reading of its own
    expect(within(sheet).queryByRole('button', { name: 'Resume' })).toBeNull();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Play all from here' }));

    await reading('Reading Hebrews 7:24-25 · 3 of 3');
    await vi.waitFor(() => expect(synth.spoken.map((s) => s.text)).toContain(spokenReference('Hebrews 7:24-25')), { timeout });
    // one reading, the passage player's one Listen key; Play all's own bar is still the one reading, and closing the sheet leaves it going
    expect(getReading().listen).toBe(PASSAGE_LISTEN);
    expect(getPassagePlayer()).toMatchObject({ state: 'playing', current: { heading: 'Hebrews 7:24-25' } });
    // the sheet's reference is now the one being read: its controls are Pause and Stop
    expect(await within(sheet).findByRole('button', { name: 'Pause' })).toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(getPassagePlayer().state).toBe('playing');
    expect(screen.getByRole('status', { name: 'Playing the list' })).toHaveTextContent('Reading Hebrews 7:24-25 · 3 of 3');
    await vi.waitFor(() => expect(getPlace(listKey(list.id))?.heading).toBe('Hebrews 7:24-25'), { timeout });

    // the end of the last reference ends Play all as it always did
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    act(() => synth.finishAll());
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Playing the list' })).toBeNull(), { timeout });
  });

  it("with Play all paused, the sheet's button moves the list's place there, and Play all goes on from it", async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1', 'Isa.30.21', 'Heb.7.24-25'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await reading('Reading Romans 8:1 · 1 of 3');
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await waitFor(() => expect(getPassagePlayer().state).toBe('paused'), { timeout });

    const sheet = await openSheet(/Isaiah 30:21/, 'Isaiah 30:21');
    expect(within(sheet).queryByRole('button', { name: 'Resume' })).toBeNull();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Play all from here' }));

    await reading('Reading Isaiah 30:21 · 2 of 3');
    expect(getPassagePlayer().state).toBe('playing');
    await vi.waitFor(() => expect(getPlace(listKey(list.id))?.heading).toBe('Isaiah 30:21'), { timeout });
    expect(getReading().listen).toBe(PASSAGE_LISTEN);
    // Play all goes on to the next reference after it
    await userEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    for (let i = 0; i < 50 && !screen.getByRole('status', { name: 'Playing the list' }).textContent?.includes('3 of 3'); i++) {
      await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
      act(() => synth.finishAll());
      await act(async () => {
        await Promise.resolve();
      });
    }
    await reading('Reading Hebrews 7:24-25 · 3 of 3');
    // stopped, the list's row says where it is
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(await screen.findByRole('button', { name: /^Resume · Hebrews 7:2/ })).toBeInTheDocument();
  }, 60_000);

  it('a verse chosen in the reference starts Play all at that verse of it', async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1', 'Heb.7.24-25'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await reading('Reading Romans 8:1 · 1 of 2');
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    expect(movePlayAllTo('Hebrews 7:24-25', 25)).toBe(true);
    await reading('Reading Hebrews 7:24-25 · 2 of 2');
    await vi.waitFor(() => expect(synth.spoken.length).toBeGreaterThan(1), { timeout });
    // it went straight to the verse: the heading is not said again, verse 25 is
    expect(synth.spoken.at(-1)!.text).toContain('able to save');
    await vi.waitFor(() => expect(getPlace(listKey(list.id))).toMatchObject({ heading: 'Hebrews 7:24-25', verse: 25 }), { timeout });
  });

  it('a reference that is not in the list, or no Play all going, is not moved', async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1', 'Heb.7.24-25'], 1);
    render(<VerseListScreen id={list.id} />);
    await screen.findByRole('button', { name: 'Play all' });
    expect(movePlayAllTo('Hebrews 7:24-25')).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Play all' }));
    await reading('Reading Romans 8:1 · 1 of 2');
    expect(movePlayAllTo('Isaiah 30:21')).toBe(false);
    expect(screen.getByRole('status', { name: 'Playing the list' })).toHaveTextContent('Reading Romans 8:1 · 1 of 2');
  });

  it("with no Play all going, the sheet's Play reads the reference by itself as it always did", async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1', 'Heb.7.24-25'], 1);
    render(<VerseListScreen id={list.id} />);
    const sheet = await openSheet(/Hebrews 7:24-25/, 'Hebrews 7:24-25');
    expect(within(sheet).queryByRole('button', { name: 'Play all from here' })).toBeNull();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Play' }));
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    expect(screen.queryByRole('status', { name: 'Playing the list' })).toBeNull();
    expect(getPassagePlayer()).toMatchObject({ state: 'playing', current: { heading: 'Hebrews 7:24-25' } });
  });

  it("the Share sheet's references behave the same", async () => {
    render(<ShareReferences text="See Romans 8:1, then Isaiah 30:21 and Hebrews 7:24-25." />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await reading('Reading Romans 8:1 · 1 of 3');
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    const sheet = await openSheet(/Hebrews 7:24-25/, 'Hebrews 7:24-25');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Play all from here' }));
    await reading('Reading Hebrews 7:24-25 · 3 of 3');
    expect(getReading().listen).toBe(PASSAGE_LISTEN);
  });
});
