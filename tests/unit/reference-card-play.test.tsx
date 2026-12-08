// tests/unit/reference-card-play.test.tsx — the pop-up a Bible reference opens has Play (mw-9q8wp1.4): it reads the passage aloud through the passage player,
// turns into Pause and Stop, on an Old Testament card as on a New Testament one (a book with no data says 'no Old Testament present', tests/unit/passage-player.test.ts); closing the card stops the reading.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { ReferenceLink } from '../../src/markdown/ReferenceCard';
import { getPassagePlayer, stopPassage } from '../../src/speech/passagePlayer';
import { getPlace, refKey, savePlace } from '../../src/speech/passagePlace';
import { stopReading } from '../../src/speech/readAloud';
import { stubChapterFetch } from '../support/chapter-fetch';
import { ASYNC_WAIT_MS } from '../support/timeouts';

const timeout = ASYNC_WAIT_MS;
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech, type FakeSynth } from '../support/fake-speech';
import { spokenReference } from '../../src/speech/spokenReference';
import { swipeUp } from '../support/swipe-up';

const flat = (text: string): string => text.replace(/\s+/g, ' ').trim();

let synth: FakeSynth;
beforeEach(async () => {
  clearBus();
  localStorage.clear();
  stubChapterFetch();
  window.history.replaceState(null, '', '/');
  await Promise.all(db.tables.map((table) => table.clear()));
  synth = stubSpeech([ENGLISH_VOICE, GREEK_VOICE]);
});
afterEach(() => {
  cleanup();
  stopPassage();
  stopReading();
  vi.unstubAllGlobals();
});

async function openCard(written: string, name: string, heading: string): Promise<HTMLElement> {
  render(<ReferenceLink written={written}>{name}</ReferenceLink>);
  await userEvent.click(screen.getByRole('link', { name }));
  return screen.findByRole('dialog', { name: heading });
}

describe('Play on a New Testament card', () => {
  it('shows Play beside Close and Open', async () => {
    const card = await openCard('Heb 7:2', 'Heb 7:2', 'Hebrews 7:2');
    await waitFor(() => expect(card.querySelector('[data-reference-text]')).not.toBeNull());
    expect(within(card).getByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Open' })).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Pause' })).toBeNull();
  });

  it('Play reads the passage and turns into Pause and Stop', async () => {
    const card = await openCard('Heb 7:2', 'Heb 7:2', 'Hebrews 7:2');
    await userEvent.click(within(card).getByRole('button', { name: 'Play' }));
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    // the pop-up's Play says the reference first (mw-9q8wp1.9), then the verse
    expect(synth.spoken[0]).toMatchObject({ text: spokenReference('Hebrews 7:2'), lang: 'en-US' });
    synth.finish();
    await vi.waitFor(() => expect(synth.spoken.length).toBeGreaterThan(1), { timeout });
    expect(synth.spoken[1].text).toContain('Abraham apportioned');
    expect(getPassagePlayer()).toMatchObject({ state: 'playing', current: { heading: 'Hebrews 7:2' } });
    expect(getPassagePlayer()).toMatchObject({ state: 'playing' });
    expect(within(card).queryByRole('button', { name: 'Play' })).toBeNull();
    expect(within(card).getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Stop' })).toBeInTheDocument();
  });

  it('Pause turns into Play again to go on; Stop ends it and gives Play back', async () => {
    const card = await openCard('Heb 7:2', 'Heb 7:2', 'Hebrews 7:2');
    await userEvent.click(within(card).getByRole('button', { name: 'Play' }));
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    await userEvent.click(within(card).getByRole('button', { name: 'Pause' }));
    await within(card).findByRole('button', { name: 'Resume' });
    expect(getPassagePlayer().state).toBe('paused');
    await userEvent.click(within(card).getByRole('button', { name: 'Resume' }));
    await within(card).findByRole('button', { name: 'Pause' });
    await userEvent.click(within(card).getByRole('button', { name: 'Stop' }));
    await within(card).findByRole('button', { name: 'Play' });
    expect(getPassagePlayer().state).toBe('idle');
    expect(synth.speaking).toBe(false);
  });

  it('goes back to Play by itself when the passage has been read', async () => {
    const card = await openCard('Heb 7:2', 'Heb 7:2', 'Hebrews 7:2');
    await userEvent.click(within(card).getByRole('button', { name: 'Play' }));
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    synth.finishAll();
    await within(card).findByRole('button', { name: 'Play' });
  });
});

describe('Play on an Old Testament card Lampas holds (mw-5r3p30.840)', () => {
  it('reads the reference, then the verse, and the card has Open', async () => {
    const card = await openCard('Isa 30:21', 'Isa 30:21', 'Isaiah 30:21');
    await userEvent.click(within(card).getByRole('button', { name: 'Play' }));
    await vi.waitFor(() => expect(synth.spoken.length).toBe(1), { timeout });
    expect(synth.spoken[0].text).toBe(spokenReference('Isaiah 30:21'));
    synth.finish();
    await vi.waitFor(() => expect(synth.spoken.length).toBeGreaterThan(1), { timeout });
    expect(synth.spoken[1].text).not.toContain('skipping');
    expect(within(card).getByRole('button', { name: 'Open' })).toBeInTheDocument();
  });
});

describe('a chapter with no verse (mw-fnvjof.17.372)', () => {
  it("'Micah 5' opens a card headed 'Micah 5' holding every verse of the chapter, and its Play reads them all", async () => {
    const card = await openCard('Micah 5', 'Micah 5', 'Micah 5');
    await vi.waitFor(() => expect(card.querySelector('[data-reference-text]')).not.toBeNull(), { timeout });
    const text = card.querySelector('[data-reference-text]') as HTMLElement;
    const chapter = JSON.parse(readFileSync('public/data/mic/5.json', 'utf8')) as Chapter;
    const english = (n: number): string => flat(chapter.verses.find((v) => v.n === n)!.e.map((c) => c.t).join(' '));
    // the verses are numbered in the text, the first through the last, and the last verse's words are there
    expect(chapter.verses).toHaveLength(15);
    expect(flat(text.textContent ?? '')).toContain(english(15).slice(0, 30));
    expect([...text.querySelectorAll('sup')].map((s) => s.textContent)).toEqual(Array.from({ length: 15 }, (_, i) => String(i + 1)));
    await userEvent.click(within(card).getByRole('button', { name: 'Play' }));
    for (let i = 0; i < 2000 && getPassagePlayer().state !== 'idle'; i++) {
      await vi.waitFor(() => expect(synth.speaking || getPassagePlayer().state === 'idle').toBe(true), { timeout });
      if (synth.speaking) synth.finishAll();
      await Promise.resolve();
    }
    const spoken = synth.spoken.map((s) => flat(s.text));
    expect(spoken[0]).toBe(spokenReference('Micah 5'));
    expect(spoken.some((line) => line.includes(english(15).slice(0, 30)))).toBe(true);
  }, 60_000);
});

describe('closing the card', () => {
  it('stops the reading', async () => {
    const card = await openCard('Heb 7:2', 'Heb 7:2', 'Hebrews 7:2');
    await userEvent.click(within(card).getByRole('button', { name: 'Play' }));
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    await userEvent.click(within(card).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getPassagePlayer().state).toBe('idle');
    expect(synth.speaking).toBe(false);
    expect(synth.calls).toContain('cancel');
  });

  it('leaves a reading that is not its own alone', async () => {
    const card = await openCard('Heb 7:2', 'Heb 7:2', 'Hebrews 7:2');
    await userEvent.click(within(card).getByRole('button', { name: 'Close' }));
    expect(getPassagePlayer().state).toBe('idle');
  });
});

describe('Play resumes where he stopped (mw-5r3p30.1236)', () => {
  const HEB = { heading: 'Hebrews 7:1-3', verse: 2, label: 'Hebrews 7:2' };

  it('with a kept place the button reads Resume with where, and reads from that verse', async () => {
    savePlace(refKey('Hebrews 7:1-3'), HEB);
    const card = await openCard('Heb 7:1-3', 'Heb 7:1-3', 'Hebrews 7:1-3');
    expect(within(card).queryByRole('button', { name: 'Play' })).toBeNull();
    await userEvent.click(await within(card).findByRole('button', { name: 'Resume · Hebrews 7:2' }));
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    expect(synth.spoken[0].text).toContain('Abraham apportioned');
    expect(synth.spoken.some((s) => s.text === spokenReference('Hebrews 7:1-3'))).toBe(false);
  });

  it('a swipe up on the Resume pair forgets the place for good: Play is left, and a reopened card offers no Resume (mw-fnvjof.17.402)', async () => {
    savePlace(refKey('Hebrews 7:1-3'), HEB);
    const card = await openCard('Heb 7:1-3', 'Heb 7:1-3', 'Hebrews 7:1-3');
    swipeUp(await within(card).findByRole('button', { name: 'Resume · Hebrews 7:2' }));
    expect(await within(card).findByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: /Resume/ })).toBeNull();
    expect(within(card).queryByRole('button', { name: 'From the start' })).toBeNull();
    await waitFor(() => expect(getPlace(refKey('Hebrews 7:1-3'))).toBeNull(), { timeout });
    await userEvent.click(within(card).getByRole('button', { name: 'Close' }));
    cleanup();
    const again = await openCard('Heb 7:1-3', 'Heb 7:1-3', 'Hebrews 7:1-3');
    expect(await within(again).findByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(within(again).queryByRole('button', { name: /Resume/ })).toBeNull();
  });

  it('listening again after the swipe saves a new place, and Resume returns (mw-fnvjof.17.402)', async () => {
    savePlace(refKey('Hebrews 7:1-3'), HEB);
    const card = await openCard('Heb 7:1-3', 'Heb 7:1-3', 'Hebrews 7:1-3');
    swipeUp(await within(card).findByRole('button', { name: 'Resume · Hebrews 7:2' }));
    await waitFor(() => expect(getPlace(refKey('Hebrews 7:1-3'))).toBeNull(), { timeout });
    await userEvent.click(await within(card).findByRole('button', { name: 'Play' }));
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    synth.finish();
    const atTwo = () => {
      if (getPlace(refKey('Hebrews 7:1-3'))?.verse !== 2 && synth.speaking) synth.finish();
      expect(getPlace(refKey('Hebrews 7:1-3'))?.verse).toBe(2);
    };
    await vi.waitFor(atTwo, { timeout });
    await userEvent.click(within(card).getByRole('button', { name: 'Close' }));
    cleanup();
    const again = await openCard('Heb 7:1-3', 'Heb 7:1-3', 'Hebrews 7:1-3');
    expect(await within(again).findByRole('button', { name: 'Resume · Hebrews 7:2' })).toBeInTheDocument();
  });

  it("'From the start' reads from the heading and clears the place", async () => {
    savePlace(refKey('Hebrews 7:1-3'), HEB);
    const card = await openCard('Heb 7:1-3', 'Heb 7:1-3', 'Hebrews 7:1-3');
    await userEvent.click(await within(card).findByRole('button', { name: 'From the start' }));
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    expect(synth.spoken[0].text).toBe(spokenReference('Hebrews 7:1-3'));
    expect(getPlace(refKey('Hebrews 7:1-3'))?.verse ?? 0).toBeLessThan(2);
  });

  it('with none it reads Play, and a card left partway offers Resume at that verse when it is opened again', async () => {
    const card = await openCard('Heb 7:1-3', 'Heb 7:1-3', 'Hebrews 7:1-3');
    expect(within(card).queryByRole('button', { name: 'From the start' })).toBeNull();
    await userEvent.click(within(card).getByRole('button', { name: 'Play' }));
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    synth.finish();
    await vi.waitFor(() => expect(getPlace(refKey('Hebrews 7:1-3'))?.verse).toBe(1), { timeout });
    // the voice goes on until verse 2 is the one being read
    const atTwo = () => {
      if (getPlace(refKey('Hebrews 7:1-3'))?.verse !== 2 && synth.speaking) synth.finish();
      expect(getPlace(refKey('Hebrews 7:1-3'))?.verse).toBe(2);
    };
    await vi.waitFor(atTwo, { timeout });
    await userEvent.click(within(card).getByRole('button', { name: 'Close' }));
    expect(getPassagePlayer().state).toBe('idle');
    cleanup();
    const again = await openCard('Heb 7:1-3', 'Heb 7:1-3', 'Hebrews 7:1-3');
    expect(await within(again).findByRole('button', { name: 'Resume · Hebrews 7:2' })).toBeInTheDocument();
  });

  it('reading a card to its end clears the place', async () => {
    const card = await openCard('Heb 7:2', 'Heb 7:2', 'Hebrews 7:2');
    await userEvent.click(within(card).getByRole('button', { name: 'Play' }));
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    synth.finishAll();
    await within(card).findByRole('button', { name: 'Play' });
    expect(getPlace(refKey('Hebrews 7:2'))).toBeNull();
  });
});
