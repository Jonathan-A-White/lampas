// tests/unit/play-all.test.tsx — Play all (src/lists/PlayAllBar.tsx, mw-9q8wp1.5): a verse list, and the Share sheet's Bible references, read every reference aloud in order through the
// passage player; an Old Testament one is read in English like the rest; the bar says 'Reading <reference> · k of N' and has Pause/Play and Stop; leaving the screen stops it.
// The engine is the honest fake on a manual clock.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetChapters } from '../../src/data/chapter';
import { db } from '../../src/data/db';
import { createVerseList } from '../../src/data/repositories';
import { clearBus } from '../../src/events/bus';
import { VerseListScreen } from '../../src/lists/VerseListScreen';
import { ShareReferences } from '../../src/share/ShareReferences';
import { getPassagePlayer, stopPassage } from '../../src/speech/passagePlayer';
import { getPlace, listKey, savePlace } from '../../src/speech/passagePlace';
import { getReading, stopReading } from '../../src/speech/readAloud';
import { forgetTimings, type BookTimings } from '../../src/data/audioTimings';
import { setConnectionForTests } from '../../src/speech/connection';
import { resetRecordedVoice, setBibleVoice } from '../../src/speech/recordedVoice';
import { forgetVoiceNotices } from '../../src/speech/voiceDecision';
import { stubAudio, type FakeAudio } from '../support/fake-audio';
import { stubChapterFetch } from '../support/chapter-fetch';
import { swipeUp } from '../support/swipe-up';
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech, type FakeSynth } from '../support/fake-speech';
import { ASYNC_WAIT_MS } from '../support/timeouts';
import { spokenReference } from '../../src/speech/spokenReference';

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

const englishOfJudges = (chapter: number, verse: number): string =>
  (JSON.parse(readFileSync(`public/data/jdg/${chapter}.json`, 'utf8')) as { verses: { n: number; e: { t: string }[] }[] }).verses
    .find((v) => v.n === verse)!
    .e.map((c) => c.t)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);

const bar = () => screen.findByRole('status', { name: 'Playing the list' });
const reading = (text: string) => waitFor(() => expect(screen.getByRole('status', { name: 'Playing the list' })).toHaveTextContent(text), { timeout });

/** Lets the voice run on until the bar says `text`. */
async function listenUntil(text: string): Promise<void> {
  for (let i = 0; i < 50; i++) {
    if (screen.queryByRole('status', { name: 'Playing the list' })?.textContent?.includes(text)) return;
    await vi.waitFor(() => expect(synth.speaking || screen.queryByRole('status', { name: 'Playing the list' })?.textContent?.includes(text)).toBeTruthy(), { timeout });
    if (synth.speaking) act(() => synth.finishAll());
    await act(async () => {
      await Promise.resolve();
    });
  }
  await reading(text);
}

describe('Play all on a verse list', () => {
  it('reads the references in the list order, an Old Testament one in English too, and the bar says where it is', async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1', 'Isa.30.21', 'Heb.7.24-25'], 1);
    render(<VerseListScreen id={list.id} />);
    expect(screen.queryByRole('status', { name: 'Playing the list' })).toBeNull();
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await reading('Reading Romans 8:1 · 1 of 3');
    await vi.waitFor(() => expect(synth.spoken.length).toBeGreaterThan(0), { timeout });
    expect(synth.spoken[0]).toMatchObject({ text: spokenReference('Romans 8:1'), lang: 'en-US' });

    // the Old Testament reference is read in English like the rest (mw-uqlxea.3), its heading first, and nothing is skipped
    await listenUntil('Reading Isaiah 30:21 · 2 of 3');
    await vi.waitFor(() => expect(synth.spoken.map((s) => s.text)).toContain(spokenReference('Isaiah 30:21')), { timeout });
    const isaiahAt = synth.spoken.findIndex((s) => s.text === spokenReference('Isaiah 30:21'));
    expect(isaiahAt).toBeGreaterThan(0);
    expect(synth.spoken.every((s) => !s.text.includes('skipping'))).toBe(true);
    await listenUntil('Reading Hebrews 7:24-25 · 3 of 3');
    await vi.waitFor(() => expect(synth.spoken.map((s) => s.text)).toContain(spokenReference('Hebrews 7:24-25')), { timeout });
    expect(synth.spoken[isaiahAt + 1]).toMatchObject({ lang: 'en-US', text: expect.stringContaining('This is the way') });
    expect(synth.spoken.every((s) => s.text !== '' && !s.text.includes('skipping'))).toBe(true);

    // the end of the list takes the bar away
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    act(() => synth.finishAll());
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Playing the list' })).toBeNull(), { timeout });
    expect(screen.getByRole('button', { name: 'Play all' })).toBeInTheDocument();
  });

  it('Pause pauses and the button reads Play, which resumes from the same place; Stop ends it and the bar leaves', async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1', 'Heb.7.24-25'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await reading('Reading Romans 8:1 · 1 of 2');
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });

    await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await waitFor(() => expect(getPassagePlayer().state).toBe('paused'), { timeout });
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    expect(screen.getByRole('status', { name: 'Playing the list' })).toHaveTextContent('Reading Romans 8:1 · 1 of 2');

    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    await waitFor(() => expect(getPassagePlayer().state).toBe('playing'), { timeout });
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Playing the list' })).toHaveTextContent('Reading Romans 8:1 · 1 of 2');

    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Playing the list' })).toBeNull(), { timeout });
    expect(getPassagePlayer().state).toBe('idle');
    expect(synth.speaking).toBe(false);
    expect(screen.getByRole('button', { name: 'Play all' })).toBeInTheDocument();
  });

  it('stops when he leaves the screen', async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1', 'Heb.7.24-25'], 1);
    const view = render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await reading('Reading Romans 8:1 · 1 of 2');
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    view.unmount();
    expect(getPassagePlayer().state).toBe('idle');
    expect(synth.speaking).toBe(false);
  });

  it("a saved range of chapters ('Judges 1-5') and a whole chapter are read whole, not as their first verse (mw-fnvjof.18)", async () => {
    const list = await createVerseList('Judges', ['Judg.1-5', '1Sam.8'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await reading('Reading Judges 1-5 · 1 of 2');
    await listenUntil('Reading 1 Samuel 8 · 2 of 2');
    // the first chapter's first verse and the last chapter's last verse were both read before the second reference began
    const said = synth.spoken.map((s) => s.text.replace(/\s+/g, ' ')).join(' ');
    expect(said).toContain(spokenReference('Judges 1-5'));
    expect(said).toContain(englishOfJudges(1, 1));
    expect(said).toContain(englishOfJudges(5, 31));
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
  }, 60_000);

  it("says a range's heading as 'through', never as a hyphen read 'minus' (mw-fnvjof.17.199)", async () => {
    const list = await createVerseList("God's kingdom through God's covenants", ['Acts.2.29-36', '2Pet.1.11'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await reading('Reading Acts 2:29-36 · 1 of 2');
    await vi.waitFor(() => expect(synth.spoken.length).toBeGreaterThan(0), { timeout });
    expect(synth.spoken[0].text).toBe('Acts 2, verses 29 through 36');
    await listenUntil('Reading 2 Peter 1:11 · 2 of 2');
    await vi.waitFor(() => expect(synth.spoken.map((s) => s.text)).toContain('2 Peter 1, verse 11'), { timeout });
    expect(synth.spoken.some((s) => /\d\s*[-\u2013]\s*\d/.test(s.text.slice(0, 40)) && s.text.includes('Acts'))).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
  }, 60_000);

  it('offers no Play all on a list with no references', async () => {
    const list = await createVerseList('Empty', [], 1);
    render(<VerseListScreen id={list.id} />);
    await screen.findByText('This list holds no references yet.');
    expect(screen.queryByRole('button', { name: 'Play all' })).toBeNull();
  });
});

describe('Play all resumes where he stopped (mw-5r3p30.1236)', () => {
  const HEB = { heading: 'Hebrews 7:24-25', verse: 25, label: 'Hebrews 7:25' };

  it('says Play all when no place is kept, and no From the start', async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1', 'Heb.7.24-25'], 1);
    render(<VerseListScreen id={list.id} />);
    expect(await screen.findByRole('button', { name: 'Play all' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'From the start' })).toBeNull();
  });

  it('with a kept place the button reads Resume with where, and starts the rest of the list at that verse', async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1', 'Heb.7.24-25'], 1);
    savePlace(listKey(list.id), HEB);
    render(<VerseListScreen id={list.id} />);
    expect(screen.queryByRole('button', { name: 'Play all' })).toBeNull();
    await userEvent.click(await screen.findByRole('button', { name: 'Resume · Hebrews 7:25' }));
    await reading('Reading Hebrews 7:24-25 · 2 of 2');
    await vi.waitFor(() => expect(synth.spoken.length).toBeGreaterThan(0), { timeout });
    // it goes straight to the verse: neither Romans nor the heading is said first
    expect(synth.spoken[0].text).toContain('able to save');
    expect(synth.spoken.some((s) => s.text.includes('Romans'))).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
  });

  it('a swipe up on the Resume row forgets the list’s place for good: the row slides up, then Play all is left (mw-fnvjof.17.399)', async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1', 'Heb.7.24-25'], 1);
    savePlace(listKey(list.id), HEB);
    render(<VerseListScreen id={list.id} />);
    const resume = await screen.findByRole('button', { name: 'Resume · Hebrews 7:25' });
    // the hint that it can be swiped away
    expect(resume.parentElement!.querySelector('[data-swipe-hint]')).not.toBeNull();
    swipeUp(resume.parentElement!);
    // the exit: a class and a state while it goes, the place still kept until it has
    expect(resume.parentElement).toHaveAttribute('data-leaving');
    expect(resume.parentElement!.className).toContain('opacity-0');
    expect(getPlace(listKey(list.id))).toMatchObject({ verse: 25 });
    expect(await screen.findByRole('button', { name: 'Play all' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Resume/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'From the start' })).toBeNull();
    expect(getPlace(listKey(list.id))).toBeNull();
  });

  it('under prefers-reduced-motion the Resume row goes at once, with no motion (mw-fnvjof.17.399)', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce'), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const list = await createVerseList('Refuge', ['Rom.8.1', 'Heb.7.24-25'], 1);
    savePlace(listKey(list.id), HEB);
    render(<VerseListScreen id={list.id} />);
    swipeUp((await screen.findByRole('button', { name: 'Resume · Hebrews 7:25' })).parentElement!);
    expect(screen.queryByRole('button', { name: /Resume/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Play all' })).toBeInTheDocument();
    expect(getPlace(listKey(list.id))).toBeNull();
    vi.unstubAllGlobals();
  });

  it('listening to the list again after a swipe away saves a new place, and Resume returns (mw-fnvjof.17.399)', async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1', 'Heb.7.24-25'], 1);
    savePlace(listKey(list.id), HEB);
    const view = render(<VerseListScreen id={list.id} />);
    swipeUp((await screen.findByRole('button', { name: 'Resume · Hebrews 7:25' })).parentElement!);
    await screen.findByRole('button', { name: 'Play all' });
    await userEvent.click(screen.getByRole('button', { name: 'Play all' }));
    await listenUntil('Reading Hebrews 7:24-25 · 2 of 2');
    await vi.waitFor(() => expect(getPlace(listKey(list.id))?.heading).toBe('Hebrews 7:24-25'), { timeout });
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    act(() => synth.finish());
    await vi.waitFor(() => expect(getPlace(listKey(list.id))?.verse).toBe(24), { timeout });
    view.unmount();
    render(<VerseListScreen id={list.id} />);
    expect(await screen.findByRole('button', { name: 'Resume · Hebrews 7:24' })).toBeInTheDocument();
  });

  it("'From the start' starts at the first reference and clears the place", async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1', 'Heb.7.24-25'], 1);
    savePlace(listKey(list.id), HEB);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'From the start' }));
    await reading('Reading Romans 8:1 · 1 of 2');
    await vi.waitFor(() => expect(synth.spoken.length).toBeGreaterThan(0), { timeout });
    expect(synth.spoken[0].text).toBe(spokenReference('Romans 8:1'));
    expect(getPlace(listKey(list.id))?.heading).not.toBe('Hebrews 7:24-25');
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
  });

  it('a place for a reference the list no longer holds is not offered', async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1'], 1);
    savePlace(listKey(list.id), HEB);
    render(<VerseListScreen id={list.id} />);
    expect(await screen.findByRole('button', { name: 'Play all' })).toBeInTheDocument();
  });

  it('play, stop partway by leaving the screen, come back: Resume at the verse where it stopped', async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1', 'Heb.7.24-25'], 1);
    const view = render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await listenUntil('Reading Hebrews 7:24-25 · 2 of 2');
    // the heading is said, then verse 24 is being read
    await vi.waitFor(() => expect(getPlace(listKey(list.id))?.heading).toBe('Hebrews 7:24-25'), { timeout });
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    act(() => synth.finish());
    await vi.waitFor(() => expect(getPlace(listKey(list.id))?.verse).toBe(24), { timeout });
    view.unmount();
    expect(getPassagePlayer().state).toBe('idle');
    expect(getPlace(listKey(list.id))).toMatchObject({ heading: 'Hebrews 7:24-25', verse: 24, label: 'Hebrews 7:24' });
    render(<VerseListScreen id={list.id} />);
    expect(await screen.findByRole('button', { name: 'Resume · Hebrews 7:24' })).toBeInTheDocument();
  }, 60_000);

  it('reaching the end of the list clears the place', async () => {
    const list = await createVerseList('Refuge', ['Rom.8.1'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await reading('Reading Romans 8:1 · 1 of 1');
    await vi.waitFor(() => expect(getPlace(listKey(list.id))).not.toBeNull(), { timeout });
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    act(() => synth.finishAll());
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Playing the list' })).toBeNull(), { timeout });
    expect(getPlace(listKey(list.id))).toBeNull();
    expect(screen.getByRole('button', { name: 'Play all' })).toBeInTheDocument();
  });
});

describe("Play all on the Share sheet's Bible references", () => {
  const TEXT = 'See Romans 8:1, then Isaiah 30:21 and Hebrews 7:24-25.';

  it('reads the references in the order showing, the Old Testament in English', async () => {
    render(<ShareReferences text={TEXT} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await reading('Reading Romans 8:1 · 1 of 3');
    await listenUntil('Reading Isaiah 30:21 · 2 of 3');
    await vi.waitFor(() => expect(synth.spoken.map((s) => s.text)).toContain(spokenReference('Isaiah 30:21')), { timeout });
    await listenUntil('Reading Hebrews 7:24-25 · 3 of 3');
    expect(synth.spoken.every((s) => !s.text.includes('skipping'))).toBe(true);
    // the Share sheet's Play all says each reference's heading first too
    expect(synth.spoken.map((s) => s.text)).toContain(spokenReference('Romans 8:1'));
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Playing the list' })).toBeNull(), { timeout });
  });

  it('follows Bible order when that is what is showing', async () => {
    render(<ShareReferences text="Hebrews 7:24-25, then Romans 8:1" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Bible order' }));
    await userEvent.click(screen.getByRole('button', { name: 'Play all' }));
    await reading('Reading Romans 8:1 · 1 of 2');
    await bar();
  });

  it('stops when the sheet goes', async () => {
    const view = render(<ShareReferences text={TEXT} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await reading('Reading Romans 8:1 · 1 of 3');
    await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
    view.unmount();
    expect(getPassagePlayer().state).toBe('idle');
  });
});

// A list's Play all reads in David's recording where his Bible voice setting and the chapter's timings allow, as the Reader does (mw-9q8wp1.10, src/speech/voiceDecision.ts decideVoice).
describe("Play all in David's recording", () => {
  const timed = (book: string): BookTimings => JSON.parse(readFileSync(`public/data/audio/msb-david/${book}.json`, 'utf8')) as BookTimings;
  let audio: FakeAudio;
  /** the recordings asked for, without the media fragment that says where each starts */
  const files = (): string[] => audio.sources.map((src) => src.split('#')[0]);
  beforeEach(() => {
    forgetTimings();
    forgetVoiceNotices();
    resetRecordedVoice();
    audio = stubAudio();
    const chapters = globalThis.fetch;
    // the timings index is built at ship time: this one lists the two books of the lists below; Hebrews is not timed
    vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/data/audio/msb-david/index.json') return Response.json({ v: 1, edition: 'msb-david', voice: 'David', books: { '1sa': [31], rom: [8], ezr: [1, 2, 4] } });
      const book = /^\/data\/audio\/msb-david\/(1sa|rom|ezr)\.json$/.exec(url)?.[1];
      if (book) return Response.json(timed(book));
      return chapters(input);
    });
  });
  afterEach(() => {
    setConnectionForTests(undefined);
    resetRecordedVoice();
    forgetTimings();
  });

  it('plays the recording verse by verse across the references, the bar and the place as with the phone voice', async () => {
    setBibleVoice('msb-david');
    const list = await createVerseList('Refuge', ['Rom.8.1', '1Sam.31.4'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await reading('Reading Romans 8:1 · 1 of 2');
    const rom = timed('rom').chapters['8'];
    await vi.waitFor(() => expect(files()).toEqual([rom.audio]), { timeout });
    expect(getReading().recorded).toBe(true);
    expect(synth.spoken).toEqual([]);
    act(() => audio.advanceTo(rom.verses.find((v) => v[0] === 1)![2]));
    // the end of the reference goes on to the next, which David reads too
    const sa = timed('1sa').chapters['31'];
    await reading('Reading 1 Samuel 31:4 · 2 of 2');
    await vi.waitFor(() => expect(files()).toEqual([rom.audio, sa.audio]), { timeout });
    expect(audio.playedAt[1]).toBe(sa.verses.find((v) => v[0] === 4)![1]);
    expect(getReading().recorded).toBe(true);
    expect(synth.spoken).toEqual([]);
    act(() => audio.advanceTo(sa.verses.find((v) => v[0] === 4)![2]));
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Playing the list' })).toBeNull(), { timeout });
  });

  // a range of chapters ('Ezra 1-10') is read a chapter at a time, each decided as the Reader decides it (mw-zbgo4ep.71)
  describe('a range of chapters in a list', () => {
    const ezr = () => timed('ezr').chapters;
    const ezraEnglish = (chapter: number, verse: number): string =>
      (JSON.parse(readFileSync(`public/data/ezr/${chapter}.json`, 'utf8')) as { verses: { n: number; e: { t: string }[] }[] }).verses
        .find((v) => v.n === verse)!
        .e.map((c) => c.t)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 40);
    const lastEnd = (chapter: string): number => ezr()[chapter].verses.at(-1)![2];

    it("reads 'Ezra 1-2' chapter by chapter in David's recording, then the list's next reference, the bar counting references", async () => {
      setBibleVoice('msb-david');
      const list = await createVerseList('Institute', ['Ezra.1-2', 'Rom.8.1'], 1);
      render(<VerseListScreen id={list.id} />);
      await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
      await reading('Reading Ezra 1-2 · 1 of 2');
      await vi.waitFor(() => expect(files()).toEqual([ezr()['1'].audio]), { timeout });
      expect(getReading().recorded).toBe(true);
      expect(audio.playedAt[0]).toBe(ezr()['1'].verses[0][1]);
      expect(synth.spoken).toEqual([]);
      act(() => audio.advanceTo(lastEnd('1')));
      // chapter 1's natural end goes on to chapter 2, still the same reference
      await vi.waitFor(() => expect(files()).toEqual([ezr()['1'].audio, ezr()['2'].audio]), { timeout });
      expect(getReading().recorded).toBe(true);
      expect(audio.playedAt[1]).toBe(ezr()['2'].verses[0][1]);
      expect(screen.getByRole('status', { name: 'Playing the list' })).toHaveTextContent('Reading Ezra 1-2 · 1 of 2');
      act(() => audio.advanceTo(lastEnd('2')));
      // after the last chapter, the list's next reference
      await reading('Reading Romans 8:1 · 2 of 2');
      await vi.waitFor(() => expect(files()).toHaveLength(3), { timeout });
      expect(files()[2]).toBe(timed('rom').chapters['8'].audio);
      expect(synth.spoken).toEqual([]);
    });

    it('reads a chapter David has not timed in the phone voice, the chapters beside it in his, and says the heading once, at the start', async () => {
      setBibleVoice('msb-david');
      const list = await createVerseList('Institute', ['Ezra.1-4'], 1);
      render(<VerseListScreen id={list.id} />);
      await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
      await vi.waitFor(() => expect(files()).toEqual([ezr()['1'].audio]), { timeout });
      act(() => audio.advanceTo(lastEnd('1')));
      await vi.waitFor(() => expect(files()).toEqual([ezr()['1'].audio, ezr()['2'].audio]), { timeout });
      expect(synth.spoken).toEqual([]);
      act(() => audio.advanceTo(lastEnd('2')));
      // chapter 3 has no timings: the phone's voice reads it, with no heading before it
      await vi.waitFor(() => expect(synth.spoken.length).toBeGreaterThan(0), { timeout });
      expect(getReading().recorded).toBe(false);
      expect(files()).toHaveLength(2);
      expect(synth.spoken.map((s) => s.text).join(' ')).toContain(ezraEnglish(3, 1));
      expect(synth.spoken.every((s) => s.text !== spokenReference('Ezra 1-4'))).toBe(true);
      await vi.waitFor(() => expect(synth.speaking).toBe(true), { timeout });
      for (let i = 0; i < 200 && getReading().recorded === false; i++) {
        act(() => synth.finishAll());
        await Promise.resolve();
      }
      // chapter 4 is David's again
      await vi.waitFor(() => expect(files()).toEqual([ezr()['1'].audio, ezr()['2'].audio, ezr()['4'].audio]), { timeout });
      expect(getReading().recorded).toBe(true);
    }, 60_000);

    it('says the heading where the phone voice starts the reference, and not before its later chapters', async () => {
      setBibleVoice('phone');
      const list = await createVerseList('Institute', ['Ezra.1-2'], 1);
      render(<VerseListScreen id={list.id} />);
      await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
      await vi.waitFor(() => expect(synth.spoken.length).toBeGreaterThan(0), { timeout });
      expect(synth.spoken[0].text).toBe(spokenReference('Ezra 1-2'));
      for (let i = 0; i < 400 && getPassagePlayer().state !== 'idle'; i++) {
        act(() => synth.finishAll());
        await Promise.resolve();
      }
      expect(synth.spoken.filter((s) => s.text === spokenReference('Ezra 1-2'))).toHaveLength(1);
      expect(files()).toEqual([]);
    }, 60_000);

    it("Pause, Resume at the verse of the same chapter, Stop, and From the start, in the middle of a range", async () => {
      setBibleVoice('msb-david');
      const list = await createVerseList('Institute', ['Ezra.1-2'], 1);
      render(<VerseListScreen id={list.id} />);
      await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
      await vi.waitFor(() => expect(files()).toEqual([ezr()['1'].audio]), { timeout });
      act(() => audio.advanceTo(lastEnd('1')));
      await vi.waitFor(() => expect(files()).toHaveLength(2), { timeout });
      // into chapter 2, a few verses in
      const v3 = ezr()['2'].verses.find((v) => v[0] === 3)!;
      act(() => audio.advanceTo(v3[1] + 0.5));
      await vi.waitFor(() => expect(getReading().verse).toBe(3), { timeout });
      await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
      expect(getPassagePlayer().state).toBe('paused');
      expect(getReading()).toMatchObject({ status: 'paused', recorded: true, verse: 3 });
      await userEvent.click(screen.getByRole('button', { name: 'Play' }));
      expect(getPassagePlayer().state).toBe('playing');
      expect(getReading()).toMatchObject({ recorded: true, verse: 3 });
      // the same chapter's recording goes on (Resume plays the element again), not another chapter's
      expect(new Set(files())).toEqual(new Set([ezr()['1'].audio, ezr()['2'].audio]));
      expect(files().at(-1)).toBe(ezr()['2'].audio);
      // the place kept is chapter 2's verse 3
      expect(getPlace(listKey(list.id))).toMatchObject({ heading: 'Ezra 1-2', verse: 1000 + 3, label: 'Ezra 2:3' });
      // Stop keeps the place; Resume starts in chapter 2 at verse 3
      await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
      await waitFor(() => expect(getPassagePlayer().state).toBe('idle'), { timeout });
      const before = files().length;
      await userEvent.click(await screen.findByRole('button', { name: 'Resume · Ezra 2:3' }));
      await vi.waitFor(() => expect(files()).toHaveLength(before + 1), { timeout });
      expect(files().at(-1)).toBe(ezr()['2'].audio);
      expect(audio.playedAt.at(-1)).toBe(v3[1]);
      // From the start: Ezra 1:1 again
      await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
      await userEvent.click(await screen.findByRole('button', { name: 'From the start' }));
      await vi.waitFor(() => expect(files()).toHaveLength(before + 2), { timeout });
      expect(files().at(-1)).toBe(ezr()['1'].audio);
      expect(audio.playedAt.at(-1)).toBe(ezr()['1'].verses[0][1]);
      await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
      await waitFor(() => expect(getPassagePlayer().state).toBe('idle'), { timeout });
    }, 60_000);
  });

  it('reads a whole chapter of the list in the recording too', async () => {
    setBibleVoice('msb-david');
    const list = await createVerseList('Saul', ['1Sam.31'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await vi.waitFor(() => expect(files()).toEqual([timed('1sa').chapters['31'].audio]), { timeout });
    expect(getReading().recorded).toBe(true);
  });

  it('reads in the phone voice a reference David has not timed, with David on', async () => {
    setBibleVoice('msb-david');
    const list = await createVerseList('Refuge', ['Heb.7.24-25'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await vi.waitFor(() => expect(synth.spoken.length).toBeGreaterThan(0), { timeout });
    expect(files()).toEqual([]);
    expect(getReading().recorded).toBe(false);
  });

  it('reads in the phone voice when the setting is the phone voice', async () => {
    setBibleVoice('phone');
    const list = await createVerseList('Saul', ['1Sam.31.4'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await vi.waitFor(() => expect(synth.spoken.length).toBeGreaterThan(0), { timeout });
    expect(files()).toEqual([]);
    expect(getReading().recorded).toBe(false);
  });

  it('reads in the phone voice with Recording on Wi-Fi only off Wi-Fi, and asks no question', async () => {
    setBibleVoice('msb-david-wifi');
    setConnectionForTests({ type: 'cellular' });
    const list = await createVerseList('Saul', ['1Sam.31.4'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await vi.waitFor(() => expect(synth.spoken.length).toBeGreaterThan(0), { timeout });
    expect(files()).toEqual([]);
    expect(getReading().recorded).toBe(false);
    expect(screen.queryByRole('button', { name: 'Play David on data' })).toBeNull();
  });

  it('plays David on Wi-Fi with Recording on Wi-Fi only', async () => {
    setBibleVoice('msb-david-wifi');
    setConnectionForTests({ type: 'wifi' });
    const list = await createVerseList('Saul', ['1Sam.31.4'], 1);
    render(<VerseListScreen id={list.id} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Play all' }));
    await vi.waitFor(() => expect(files()).toEqual([timed('1sa').chapters['31'].audio]), { timeout });
    expect(synth.spoken).toEqual([]);
  });
});
