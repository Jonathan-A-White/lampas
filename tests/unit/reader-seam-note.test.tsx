// The Reader's seam note (mw-fnvjof.17.376): a seam chapter carries the seam's one-line note at the top of its text when the Jewish order is on, and nothing otherwise.
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../src/App';
import { SEAMS } from '../../src/data/canonOrder';
import { db } from '../../src/data/db';
import { stubChapterFetch } from '../support/chapter-fetch';

async function readChapter(book: string, chapter: number, order?: 'jewish' | 'christian') {
  if (order) localStorage.setItem('lampas.otOrder', order);
  window.location.hash = `#/?b=${book}&c=${chapter}`;
  render(<App />);
  await waitFor(() => expect(document.querySelectorAll('[data-verse]').length).toBeGreaterThan(0));
}

beforeEach(async () => {
  cleanup();
  stubChapterFetch();
  localStorage.clear();
  await db.open();
  await Promise.all([db.words.clear(), db.meta.clear(), db.settings.clear()]);
});
afterEach(() => cleanup());

describe('the seam note in the Reader', () => {
  it.each([
    ['jos', 1, 'torah-neviim'],
    ['deu', 34, 'torah-neviim'],
    ['mal', 4, 'neviim-ketuvim'],
    ['psa', 1, 'neviim-ketuvim'],
    ['psa', 2, 'neviim-ketuvim'],
    ['2ch', 36, 'ketuvim-new-testament'],
    ['mat', 1, 'ketuvim-new-testament'],
  ] as const)('%s %i carries its seam\'s note at the top of the text in Jewish order', async (book, chapter, id) => {
    await readChapter(book, chapter, 'jewish');
    const note = document.querySelector('[data-seam-note]') as HTMLElement;
    expect(note).not.toBeNull();
    expect(note).toHaveTextContent(SEAMS.find((s) => s.id === id)!.note);
    // above the first verse, inside the reading text
    const text = document.querySelector('[data-reader-text]') as HTMLElement;
    expect(text.contains(note)).toBe(true);
    expect(note.compareDocumentPosition(document.querySelector('[data-verse="1"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows nothing in Christian order', async () => {
    await readChapter('jos', 1);
    expect(document.querySelector('[data-seam-note]')).toBeNull();
    cleanup();
    await readChapter('mat', 1, 'christian');
    expect(document.querySelector('[data-seam-note]')).toBeNull();
  });

  it('shows nothing on a chapter that is no seam, in Jewish order', async () => {
    await readChapter('jos', 2, 'jewish');
    expect(document.querySelector('[data-seam-note]')).toBeNull();
    expect(screen.queryByRole('note', { name: /seam/i })).toBeNull();
  });
});
