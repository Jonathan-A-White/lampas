// Choose a book with Verse numbers on Jewish (mw-fnvjof.17.375): a place he types is read in the Hebrew numbers, so 'Malachi 3:19' opens Malachi 4 at its first verse and 'Joel 4:1' opens Joel 3:1.
// With Christian numbers a typed place is as it always was.
import 'fake-indexeddb/auto';
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChapterPicker } from '../../src/ChapterPicker';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { pendingRequest } from '../../src/nav/readerRequest';
import { readerOf } from '../../src/nav/route';
import { verseNumbersSetting } from '../../src/settings/definitions/verseNumbers';
import { setSetting } from '../../src/settings/store';
import { stubChapterFetch } from '../support/chapter-fetch';

const current = { book: 'rom', chapter: 8, title: 'Romans 8' };

beforeEach(async () => {
  cleanup();
  clearBus();
  stubChapterFetch();
  localStorage.clear();
  window.location.hash = '#/?b=rom&c=8';
  await db.open();
  await db.settings.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function typeAndGo(text: string): Promise<string> {
  const user = userEvent.setup();
  render(<ChapterPicker current={current} onClose={() => undefined} />);
  await user.type(screen.getByRole('searchbox', { name: 'Search books' }), text);
  const go = await screen.findByRole('button', { name: /^Go to / });
  const name = go.textContent ?? '';
  await user.click(go);
  return name;
}

describe('a typed place with Jewish verse numbers', () => {
  beforeEach(() => setSetting(verseNumbersSetting, 'jewish'));

  it("'Malachi 3:19' opens Malachi 4 at its first verse, and the Go to row names it as he typed it", async () => {
    const name = await typeAndGo('Malachi 3:19');
    expect(name).toBe('Go to Malachi 3:19');
    await waitFor(() => expect(readerOf(window.location.hash)).toMatchObject({ book: 'mal', chapter: 4 }));
    expect(pendingRequest()).toMatchObject({ action: 'verse', book: 'mal', chapter: 4, verse: 1 });
  });

  it("'Joel 4:1' opens Joel 3:1", async () => {
    expect(await typeAndGo('Joel 4:1')).toBe('Go to Joel 4:1');
    await waitFor(() => expect(readerOf(window.location.hash)).toMatchObject({ book: 'jol', chapter: 3 }));
    expect(pendingRequest()).toMatchObject({ action: 'verse', book: 'jol', chapter: 3, verse: 1 });
  });

  it('the New Testament is as typed', async () => {
    await typeAndGo('John 18:36');
    await waitFor(() => expect(readerOf(window.location.hash)).toMatchObject({ book: 'jhn', chapter: 18 }));
    expect(pendingRequest()).toMatchObject({ verse: 36 });
  });
});

describe('a typed place with Christian verse numbers', () => {
  it("'Malachi 3:19' is a place in Malachi 3, and Joel 4 is not a chapter", async () => {
    await typeAndGo('Malachi 3:19');
    await waitFor(() => expect(readerOf(window.location.hash)).toMatchObject({ book: 'mal', chapter: 3 }));
    cleanup();
    const user = userEvent.setup();
    render(<ChapterPicker current={current} onClose={() => undefined} />);
    await user.type(screen.getByRole('searchbox', { name: 'Search books' }), 'Joel 4:1');
    expect(await screen.findByText('Joel has 3 chapters')).toBeInTheDocument();
    expect(within(document.body).queryByRole('button', { name: /^Go to / })).toBeNull();
  });
});
