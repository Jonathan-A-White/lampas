// tests/unit/seam-note-verses.test.tsx — every Bible verse a seam note names is a tap that opens the tutor's verse card (mw-fnvjof.17.394), found by the app's own parser, the note's words unchanged.
import 'fake-indexeddb/auto';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OtOrderInfo } from '../../src/OtOrderInfo';
import { SeamNote } from '../../src/SeamNote';
import { SEAMS } from '../../src/data/canonOrder';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { referencesIn } from '../../src/markdown/verseLinks';
import { stubChapterFetch } from '../support/chapter-fetch';

beforeEach(async () => {
  clearBus();
  stubChapterFetch();
  window.history.replaceState(null, '', '/');
  await Promise.all(db.tables.map((table) => table.clear()));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('a seam note\'s verses', () => {
  it.each(SEAMS.map((s) => [s.id, s] as const))('%s: each reference the parser finds is a link, and the note reads as before', (_id, seam) => {
    render(<SeamNote seam={seam} />);
    const note = screen.getByRole('note');
    expect(note).toHaveTextContent(seam.note);
    const found = referencesIn(seam.note);
    expect(found.length).toBeGreaterThan(0);
    const links = within(note).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual(found.map((f) => f.written));
  });

  it('the third seam\'s note: Matthew 1:11-12 and Matthew 1:17 are found and are links (mw-fnvjof.17.395)', () => {
    const seam = SEAMS.find((s) => s.id === 'ketuvim-new-testament')!;
    const found = referencesIn(seam.note);
    const named = found.map((f) => f.card.heading);
    expect(named).toContain('Matthew 1:11-12');
    expect(named).toContain('Matthew 1:17');
    render(<SeamNote seam={seam} />);
    const links = within(screen.getByRole('note')).getAllByRole('link').map((a) => a.textContent);
    expect(links).toContain('Matthew 1:11-12');
    expect(links).toContain('17');
  });

  it('the sweep: no note or blurb leaves a bare chapter:verse unlinked after a reference', () => {
    const texts = SEAMS.map((s) => s.note);
    render(<OtOrderInfo onClose={() => undefined} />);
    const paragraphs = Array.from(document.querySelectorAll('[data-ot-order-why]')).map((e) => e.textContent ?? '');
    for (const text of [...texts, ...paragraphs]) {
      const covered = referencesIn(text).map((f) => [f.start, f.end] as const);
      for (const m of text.matchAll(/(?<!\d)\d{1,3}:\d{1,3}/g)) {
        expect(covered.some(([a, b]) => m.index >= a && m.index < b), `${m[0]} in "${text}"`).toBe(true);
      }
    }
  });

  it('a tap on Deuteronomy 34:10 opens the verse card, and Close puts it away', async () => {
    const seam = SEAMS.find((s) => s.id === 'torah-neviim')!;
    render(<SeamNote seam={seam} />);
    await userEvent.click(screen.getByRole('link', { name: 'Deuteronomy 34:10' }));
    const card = await screen.findByRole('dialog', { name: 'Deuteronomy 34:10' });
    await waitFor(() => expect(card.querySelector('[data-reference-text]')?.textContent?.trim()).toBeTruthy());
    await userEvent.click(within(card).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('note')).toHaveTextContent(seam.note);
  });

  it('the Hebrew order\'s blurb (the sweep): its Luke 11:51 is a tap that opens the card too', async () => {
    render(<OtOrderInfo onClose={() => undefined} />);
    const why = document.querySelector('[data-ot-order-why="jewish"]') as HTMLElement;
    await userEvent.click(within(why).getByRole('link', { name: 'Luke 11:51' }));
    expect(await screen.findByRole('dialog', { name: 'Luke 11:51' })).toBeInTheDocument();
  });
});
