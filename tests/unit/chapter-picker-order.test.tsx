// Choose a book's Old Testament order toggle (mw-fnvjof.17.373): Christian | Jewish, the Tanakh's three parts as headings in Jewish order, an (i) blurb for a Christian.
import '@testing-library/react/dont-cleanup-after-each';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChapterPicker } from '../../src/ChapterPicker';
import { BOOKS } from '../../src/data/books';
import { stubChapterFetch } from '../support/chapter-fetch';

const current = { book: 'rom', chapter: 8, title: 'Romans 8' };

function open() {
  const onClose = vi.fn();
  render(<ChapterPicker current={current} onClose={onClose} />);
  return onClose;
}

/** What the Books list shows, top to bottom: a book's name or a part's heading. */
function listed(): string[] {
  const group = screen.getByRole('group', { name: 'Books' });
  return [...group.querySelectorAll('[data-book-name], [data-part-heading]')].map((e) => e.getAttribute('data-part-heading') ?? e.textContent ?? '');
}

const names = (codes: string[]) => codes.map((c) => BOOKS.find((b) => b.code === c)!.name);

beforeEach(() => {
  cleanup();
  stubChapterFetch();
  localStorage.clear();
  window.location.hash = '#/?b=rom&c=8';
});
afterEach(() => cleanup());

describe('the Old Testament order in Choose a book', () => {
  it('opens in Christian order with no part headings', () => {
    open();
    expect(screen.getByRole('button', { name: 'Christian' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Jewish' })).toHaveAttribute('aria-pressed', 'false');
    const rows = listed();
    expect(rows).toEqual(BOOKS.map((b) => b.name));
    expect(screen.queryByRole('heading', { name: /Torah|Nevi|Ketuvim/ })).toBeNull();
  });

  it("Jewish puts the Law, the Prophets and the Writings under their headings, then the New Testament as before", async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole('button', { name: 'Jewish' }));
    const rows = listed();
    const nt = BOOKS.filter((b) => b.lang === 'grc').map((b) => b.name);
    expect(rows).toEqual([
      'Torah (Law)',
      ...names(['gen', 'exo', 'lev', 'num', 'deu']),
      "Nevi'im (Prophets)",
      ...names(['jos', 'jdg', '1sa', '2sa', '1ki', '2ki', 'isa', 'jer', 'ezk', 'hos', 'jol', 'amo', 'oba', 'jon', 'mic', 'nam', 'hab', 'zep', 'hag', 'zec', 'mal']),
      'Ketuvim (Writings)',
      ...names(['psa', 'pro', 'job', 'sng', 'rut', 'lam', 'ecc', 'est', 'dan', 'ezr', 'neh', '1ch', '2ch']),
      'New Testament',
      ...nt,
    ]);
    expect(screen.getByRole('heading', { name: "Nevi'im (Prophets)" })).toBeInTheDocument();
    // each heading carries its letter of TaNaKh
    expect(within(screen.getByRole('heading', { name: 'Torah (Law)' })).getByText('Ta')).toBeInTheDocument();
    expect(within(screen.getByRole('heading', { name: "Nevi'im (Prophets)" })).getByText('Na')).toBeInTheDocument();
    expect(within(screen.getByRole('heading', { name: 'Ketuvim (Writings)' })).getByText('Kh')).toBeInTheDocument();
  });

  it('keeps the choice when the sheet is opened again, and Christian brings the old order back', async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole('button', { name: 'Jewish' }));
    cleanup();
    open();
    expect(screen.getByRole('button', { name: 'Jewish' })).toHaveAttribute('aria-pressed', 'true');
    expect(listed()[0]).toBe('Torah (Law)');
    await user.click(screen.getByRole('button', { name: 'Christian' }));
    expect(listed()).toEqual(BOOKS.map((b) => b.name));
    cleanup();
    open();
    expect(screen.getByRole('button', { name: 'Christian' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('a search finds the same books in either order', async () => {
    const user = userEvent.setup();
    open();
    const box = screen.getByRole('searchbox', { name: 'Search books' });
    const found = async (typed: string) => {
      await user.clear(box);
      if (typed !== '') await user.type(box, typed);
      return listed();
    };
    const christian = { jo: await found('jo'), ch: await found('ch'), none: await found('') };
    await user.click(screen.getByRole('button', { name: 'Jewish' }));
    const jewish = { jo: await found('jo'), ch: await found('ch'), none: await found('') };
    expect(jewish.jo.filter((n) => !/\(/.test(n)).sort()).toEqual([...christian.jo].sort());
    expect(jewish.ch.sort()).toEqual([...christian.ch].sort());
    expect(christian.jo.length).toBeGreaterThan(3);
    // a search shows its matches alone, without the Tanakh's headings between them
    expect(jewish.jo.some((n) => /\(/.test(n))).toBe(false);
    expect(jewish.none[0]).toBe('Torah (Law)');
  });
});

describe('the (i) blurb for a Christian', () => {
  it('opens a plain note naming the three parts and what TaNaKh spells, and Escape closes it, not the picker', async () => {
    const user = userEvent.setup();
    const onClose = open();
    await user.click(screen.getByRole('button', { name: /About the two orders/ }));
    const blurb = screen.getByRole('dialog', { name: /Jewish order/ });
    for (const word of ['Torah', "Nevi'im", 'Ketuvim', 'TaNaKh', 'Chronicles', 'Luke 11:51']) expect(blurb).toHaveTextContent(word);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: /Jewish order/ })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Choose a chapter' })).toBeInTheDocument();
  });

  it('closes with the phone\'s Back and with Done', async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole('button', { name: /About the two orders/ }));
    expect(screen.getByRole('dialog', { name: /Jewish order/ })).toBeInTheDocument();
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /Jewish order/ })).toBeNull());
    await user.click(screen.getByRole('button', { name: /About the two orders/ }));
    await user.click(within(screen.getByRole('dialog', { name: /Jewish order/ })).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog', { name: /Jewish order/ })).toBeNull();
  });
});
