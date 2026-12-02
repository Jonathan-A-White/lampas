// The Reader with Verse numbers on Jewish (mw-fnvjof.17.375): an Old Testament verse is numbered as the Hebrew Bible numbers it (src/data/hebrewVerse.ts): Malachi 4:1-6 is 3:19-24, Psalm 51:1 is 3,
// Genesis 1 is the same; with Christian nothing changes; the New Testament is never touched. The chapter's own name stays Lampas's ('Malachi 4').
import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { verseNumbersSetting } from '../../src/settings/definitions/verseNumbers';
import { setSetting } from '../../src/settings/store';
import { stubChapterFetch } from '../support/chapter-fetch';

beforeEach(async () => {
  clearBus();
  window.localStorage.clear();
  stubChapterFetch();
  await db.open();
  await Promise.all(db.tables.map((table) => table.clear()));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** The numbers the Reader draws on its verse buttons, top to bottom, once the chapter is on the page. */
async function shown(book: string, chapter: number, layout: 'verse' | 'paragraph' = 'verse'): Promise<string[]> {
  window.history.replaceState(null, '', `/#/?b=${book}&c=${chapter}&view=english&weave=off&layout=${layout}`);
  render(<App />);
  await screen.findByRole('heading', { level: 1 });
  await waitFor(() => expect(document.querySelectorAll('[data-reader] [data-verse-number]').length).toBeGreaterThan(2));
  return [...document.querySelectorAll('[data-reader] [data-verse-number]')].map((b) => (b.textContent ?? '').trim());
}

describe('Verse numbers: Jewish', () => {
  beforeEach(() => setSetting(verseNumbersSetting, 'jewish'));

  it('Malachi 4 shows its verses as 3:19 to 3:24, and is still called Malachi 4', async () => {
    expect(await shown('mal', 4)).toEqual(['3:19', '3:20', '3:21', '3:22', '3:23', '3:24']);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Malachi 4');
    expect(screen.getAllByRole('button', { name: 'Verse 3:19' }).length).toBeGreaterThan(0);
  });

  it('Malachi 4 in paragraphs numbers its verses the same way', async () => {
    expect(await shown('mal', 4, 'paragraph')).toEqual(['3:19', '3:20', '3:21', '3:22', '3:23', '3:24']);
  });

  it('Psalm 51 shows its first verse as 3', async () => {
    const numbers = await shown('psa', 51);
    expect(numbers[0]).toBe('3');
    expect(numbers[1]).toBe('4');
  });

  it('Genesis 1 is unchanged', async () => {
    const numbers = await shown('gen', 1);
    expect(numbers.slice(0, 3)).toEqual(['1', '2', '3']);
    expect(numbers).toHaveLength(31);
  });

  it('the New Testament is untouched', async () => {
    expect((await shown('mat', 1)).slice(0, 3)).toEqual(['1', '2', '3']);
  });

  it('a chapter with a verse that differs says Hebrew numbers on its place line; Genesis 1 does not', async () => {
    await shown('mal', 4);
    await waitFor(() => expect(document.querySelector('[data-place-line]')).toHaveTextContent('Malachi 4 (Hebrew numbers)'));
    cleanup();
    await shown('gen', 1);
    await waitFor(() => expect(document.querySelector('[data-place-line]')).not.toBeNull());
    expect(document.querySelector('[data-place-line]')).not.toHaveTextContent('Hebrew numbers');
  });
});

describe('Verse numbers: Christian', () => {
  it('Malachi 4 shows 1 to 6, Psalm 51 starts at 1, and no place line says Hebrew numbers', async () => {
    expect(await shown('mal', 4)).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(document.body).not.toHaveTextContent('Hebrew numbers');
    cleanup();
    expect((await shown('psa', 51))[0]).toBe('1');
  });
});
