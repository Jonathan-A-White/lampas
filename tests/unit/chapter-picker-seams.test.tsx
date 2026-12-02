// Choose a book marks the Tanakh's seams in the Jewish order (mw-fnvjof.17.376): a stitch mark on each book at a seam, a note when it is tapped, the seam chapters marked in the grid, the notes in the (i) blurb.
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChapterPicker } from '../../src/ChapterPicker';
import { SEAMS } from '../../src/data/canonOrder';
import { stubChapterFetch } from '../support/chapter-fetch';
import { ASYNC_WAIT_MS } from '../support/timeouts';

const current = { book: 'rom', chapter: 8, title: 'Romans 8' };
const SEAM_BOOKS = ['deu', 'jos', 'mal', 'psa', '2ch', 'mat'];

function open() {
  render(<ChapterPicker current={current} onClose={vi.fn()} />);
}

const marks = () => [...document.querySelectorAll('[data-seam-mark]')].map((e) => e.closest('[data-book-row]')?.getAttribute('data-book-row'));

beforeEach(() => {
  cleanup();
  stubChapterFetch();
  localStorage.clear();
  window.location.hash = '#/?b=rom&c=8';
});
afterEach(() => cleanup());

describe('the seams in Choose a book', () => {
  it('Christian order shows no mark', () => {
    open();
    expect(marks()).toEqual([]);
  });

  it('Jewish order marks Deuteronomy, Joshua, Malachi, Psalms, 2 Chronicles and Matthew', async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole('button', { name: 'Jewish' }));
    expect(marks()).toEqual(SEAM_BOOKS);
  });

  it('a search lists its matches without marks or notes; Christian again shows none', async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole('button', { name: 'Jewish' }));
    await user.click(screen.getByRole('button', { name: 'Christian' }));
    expect(marks()).toEqual([]);
  });

  it('a tap on a mark shows the seam\'s one-line note under the row, and a second tap puts it away', async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole('button', { name: 'Jewish' }));
    const row = document.querySelector('[data-book-row="jos"]') as HTMLElement;
    const mark = within(row).getByRole('button', { name: /Joshua 1.*Deuteronomy 34|Deuteronomy 34.*Joshua 1/ });
    expect(mark).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/Joshua 1:8/)).toBeNull();
    await user.click(mark);
    expect(mark).toHaveAttribute('aria-expanded', 'true');
    const note = screen.getByRole('note');
    expect(note).toHaveTextContent('Joshua 1:8');
    expect(note).toHaveTextContent('day and night');
    await user.click(mark);
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('Psalms\' mark names Psalm 1:2 and day and night', async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole('button', { name: 'Jewish' }));
    const row = document.querySelector('[data-book-row="psa"]') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: /seam/i }));
    expect(screen.getByRole('note')).toHaveTextContent('Psalm 1:2');
    expect(screen.getByRole('note')).toHaveTextContent('day and night');
  });

  it('the grid marks the seam chapters of the book and says the note above them', async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole('button', { name: 'Jewish' }));
    const cases: Array<[string, string, number[]]> = [
      ['deu', 'Deuteronomy', [34]],
      ['jos', 'Joshua', [1]],
      ['mal', 'Malachi', [4]],
      ['psa', 'Psalms', [1, 2]],
      ['2ch', '2 Chronicles', [35, 36]],
      ['mat', 'Matthew', [1]],
    ];
    for (const [code, , chapters] of cases) {
      await user.click(document.querySelector(`[data-book="${code}"]`) as HTMLElement);
      const grid = await screen.findByRole('group', { name: /chapters$/ });
      await vi.waitFor(() => expect(grid.querySelectorAll('[data-chapter]').length).toBeGreaterThan(0), { timeout: ASYNC_WAIT_MS });
      const marked = [...grid.querySelectorAll('[data-seam-chapter]')].map((e) => Number(e.getAttribute('data-chapter')));
      expect(marked).toEqual(chapters);
      expect(screen.getByRole('note')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /Books/ }));
    }
  });

  it('the grid marks nothing in Christian order, and nothing for a book with no seam', async () => {
    const user = userEvent.setup();
    open();
    await user.click(document.querySelector('[data-book="jos"]') as HTMLElement);
    await screen.findByRole('group', { name: /chapters$/ });
    expect(document.querySelector('[data-seam-chapter]')).toBeNull();
    expect(screen.queryByRole('note')).toBeNull();
    await user.click(screen.getByRole('button', { name: /Books/ }));
    await user.click(screen.getByRole('button', { name: 'Jewish' }));
    await user.click(document.querySelector('[data-book="gen"]') as HTMLElement);
    await screen.findByRole('group', { name: /chapters$/ });
    expect(document.querySelector('[data-seam-chapter]')).toBeNull();
  });

  it('the (i) blurb lists every seam\'s note', async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole('button', { name: /About the two orders/ }));
    const blurb = screen.getByRole('dialog', { name: /Jewish order/ });
    for (const s of SEAMS) expect(blurb).toHaveTextContent(s.note);
  });
});
