// Choose a book lists the Old Testament in the order Settings > Reading > Book order holds (mw-fnvjof.17.373, the toggle moved to Settings by mw-fnvjof.17.385): the Tanakh's three parts as headings in Jewish order.
import '@testing-library/react/dont-cleanup-after-each';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChapterPicker } from '../../src/ChapterPicker';
import { BOOKS } from '../../src/data/books';
import { setOtOrder } from '../../src/data/canonOrder';
import { bookOrderSetting } from '../../src/settings/definitions/bookOrder';
import { setSetting } from '../../src/settings/store';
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
  it('opens in Christian order with no part headings, and has no Christian | Jewish toggle of its own', () => {
    open();
    expect(screen.queryByRole('button', { name: 'Christian' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Jewish' })).toBeNull();
    expect(screen.queryByRole('button', { name: /About the two orders/ })).toBeNull();
    expect(document.querySelector('[data-ot-order]')).toBeNull();
    expect(listed()).toEqual(BOOKS.map((b) => b.name));
    expect(screen.queryByRole('heading', { name: /Torah|Nevi|Ketuvim/ })).toBeNull();
  });

  it("lists the Law, the Prophets and the Writings under their headings in Jewish order, then the New Testament as before", () => {
    setOtOrder('jewish');
    open();
    const nt = BOOKS.filter((b) => b.lang === 'grc').map((b) => b.name);
    expect(listed()).toEqual([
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

  it('follows the setting: an order set while the sheet is open is the order it lists, and Christian brings the old order back', async () => {
    open();
    await act(() => setSetting(bookOrderSetting, 'jewish'));
    expect(listed()[0]).toBe('Torah (Law)');
    await act(() => setSetting(bookOrderSetting, 'christian'));
    expect(listed()).toEqual(BOOKS.map((b) => b.name));
  });

  it('a search finds the same books in either order', async () => {
    const user = userEvent.setup();
    open();
    const search = async (typed: string) => {
      const box = screen.getByRole('searchbox', { name: 'Search books' });
      await user.clear(box);
      if (typed !== '') await user.type(box, typed);
      return listed();
    };
    const christian = { jo: await search('jo'), ch: await search('ch'), none: await search('') };
    await act(() => setSetting(bookOrderSetting, 'jewish'));
    const jewish = { jo: await search('jo'), ch: await search('ch'), none: await search('') };
    expect(jewish.jo.filter((n) => !/\(/.test(n)).sort()).toEqual([...christian.jo].sort());
    expect(jewish.ch.sort()).toEqual([...christian.ch].sort());
    expect(christian.jo.length).toBeGreaterThan(3);
    // a search shows its matches alone, without the Tanakh's headings between them
    expect(jewish.jo.some((n) => /\(/.test(n))).toBe(false);
    expect(jewish.none[0]).toBe('Torah (Law)');
  });
});
