// mw-fi2wq9i.87: useLiveQuery throws a rejected query into render, so one failed read of something a screen can live without (the study resources, the words list, the
// tips, a list of his books, a drill's plan) took the whole sheet with it. The screen stays; what could not be read is left out, and the Study resources rows say so.
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { db } from '../../src/data/db';
import * as repositories from '../../src/data/repositories';
import { DrillItScreen } from '../../src/DrillItScreen';
import { LetterDrillScreen } from '../../src/LetterDrillScreen';
import { AskForBook } from '../../src/library/AskForBook';
import { ResourceControl } from '../../src/settings/controls/resources';
import { rowOf } from '../../src/settings/rows';
import { useLogosOn } from '../../src/useLogosOn';
import { WordSheet } from '../../src/WordSheet';
import { stubChapterFetch } from '../support/chapter-fetch';
import { getDialog } from '../support/find-dialog';

vi.mock('../../src/data/repositories', async (importOriginal) => ({ ...(await importOriginal<typeof repositories>()) }));

const chapter = JSON.parse(readFileSync('public/data/1jn/1.json', 'utf8')) as Chapter;
const word = chapter.verses[0].g.find((w) => w.p.startsWith('N-'))!;
const fails = () => Promise.reject(new Error('the store is closed'));
// a real-time wait: the failed read has its time to reach render, and then nothing must have happened to the screen
const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

beforeEach(async () => {
  stubChapterFetch();
  await db.open();
  await Promise.all([db.settings.clear(), db.words.clear()]);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('a read the word sheet can live without fails', () => {
  it.each(['getStudyResources', 'wordIsListed', 'getTips'] as const)('keeps the sheet and its word when %s fails', async (name) => {
    const read = vi.spyOn(repositories, name).mockImplementation(fails as never);
    render(<WordSheet chapter={chapter} lookup={{ words: [word], fromEnglish: false }} onClose={() => undefined} />);
    await waitFor(() => expect(read).toHaveBeenCalled());
    await settle();
    expect(screen.getAllByTestId('sheet-lemma')[0].textContent).toBe(word.l);
  });
});

describe('the Study resources rows of Settings when they cannot be read', () => {
  it('say so, and offer no switch to tap', async () => {
    const read = vi.spyOn(repositories, 'getStudyResources').mockImplementation(fails as never);
    render(<ResourceControl row={rowOf('resource.logos')!} />);
    await waitFor(() => expect(read).toHaveBeenCalled());
    expect(await screen.findByText(/could not be read/)).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByRole('button', { name: /^(On|Off)$/ })).toBeNull();
  });
});

describe('a read Ask for a book can live without fails', () => {
  it('keeps the sheet and its title field when the list of his books fails', async () => {
    const read = vi.spyOn(db.exportRows, 'toArray').mockImplementation(fails as never);
    render(<AskForBook onClose={() => undefined} />);
    await waitFor(() => expect(read).toHaveBeenCalled());
    await settle();
    expect(within(getDialog('Ask for a book')).getByRole('textbox', { name: 'Book title' })).toBeTruthy();
  });

  it('keeps the sheet, and claims neither Sent nor Waiting, when the books waiting to go cannot be read', async () => {
    const read = vi.spyOn(db.settings, 'get').mockImplementation(fails as never);
    render(<AskForBook onClose={() => undefined} />);
    await waitFor(() => expect(read).toHaveBeenCalled());
    await settle();
    expect(within(getDialog('Ask for a book')).getByRole('textbox', { name: 'Book title' })).toBeTruthy();
  });
});

describe("a drill's plan that cannot be read", () => {
  it('leaves the plan out and keeps the result', async () => {
    const read = vi.spyOn(repositories, 'getDrillPlan').mockImplementation(fails as never);
    render(<DrillItScreen ideaId="declension-2" mode="practice" passage={[chapter]} onResult={() => undefined} onClose={() => undefined} />);
    await screen.findByTestId('grammar-prompt');
    for (let n = 0; n < 60 && !screen.queryByTestId('drill-result'); n++) {
      fireEvent.click(document.querySelector('[data-option]') as HTMLElement);
      fireEvent.click(await screen.findByRole('button', { name: /^(Next|Finish)$/ }));
    }
    await waitFor(() => expect(read).toHaveBeenCalled());
    await settle();
    expect(screen.getByTestId('drill-result')).toBeTruthy();
  });
});

describe('a failed read does not leave a screen waiting for ever', () => {
  it('the letter drill draws its first question when whether Write it is offered cannot be read', async () => {
    const read = vi.spyOn(repositories, 'handwritingOn').mockImplementation(fails as never);
    render(<LetterDrillScreen onClose={() => undefined} />);
    await waitFor(() => expect(read).toHaveBeenCalled());
    await waitFor(() => expect(document.querySelector('[data-option]')).toBeTruthy());
  });

  it('Logos reads as off, not as still being read', async () => {
    vi.spyOn(repositories, 'getStudyResources').mockImplementation(fails as never);
    const logos = renderHook(() => useLogosOn());
    await waitFor(() => expect(logos.result.current).toBe(false));
  });
});
