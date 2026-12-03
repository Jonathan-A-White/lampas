// The setting Book order (Settings > Reading, beside Verse numbers, mw-fnvjof.17.385): Christian | Jewish, Christian until he chooses, kept on this phone where Choose a book reads it (localStorage `lampas.otOrder`).
// Its (i) blurb gives the two orders a paragraph each, about as long as one another.
import '@testing-library/react/dont-cleanup-after-each';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getOtOrder, SEAMS } from '../../src/data/canonOrder';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { CHRISTIAN_ORDER_PARAGRAPH, JEWISH_ORDER_PARAGRAPH } from '../../src/OtOrderInfo';
import { DEFINITIONS } from '../../src/settings/definitions';
import { bookOrderSetting } from '../../src/settings/definitions/bookOrder';
import { verseNumbersSetting } from '../../src/settings/definitions/verseNumbers';
import { getSetting, setSetting } from '../../src/settings/store';
import { CONTROLS, ROWS, rowOf, SETTINGS, settingOf } from '../support/settings';

beforeEach(async () => {
  window.localStorage.clear();
  await db.open();
  await db.settings.clear();
});
afterEach(() => {
  cleanup();
  clearBus();
});

describe('the Book order setting', () => {
  it('has Christian and Jewish, Christian until he chooses, in Settings > Reading', () => {
    expect(bookOrderSetting.key).toBe('bookOrder');
    expect(bookOrderSetting.label).toBe('Book order');
    expect(bookOrderSetting.allowed).toMatchObject({ kind: 'choice', values: [{ value: 'christian', label: 'Christian' }, { value: 'jewish', label: 'Jewish' }] });
    expect(bookOrderSetting.default).toBe('christian');
    expect(bookOrderSetting.section).toBe('reading');
    expect(bookOrderSetting.parse('jewish')).toBe('jewish');
    expect(bookOrderSetting.parse('nonsense')).toBe('christian');
    expect(bookOrderSetting.parse(undefined)).toBe('christian');
  });

  it('sits in the same section as Verse numbers, the row next to it, and a fresh install shows Christian for both', async () => {
    expect(DEFINITIONS.map((d) => d.key)).toContain('bookOrder');
    expect(SETTINGS.map((s) => s.key)).toContain('bookOrder');
    expect(CONTROLS.bookOrder).toBeDefined();
    const rows = ROWS.map((r) => r.key);
    expect(rowOf('bookOrder')?.section).toBe(rowOf('verseNumbers')?.section);
    expect(Math.abs(rows.indexOf('bookOrder') - rows.indexOf('verseNumbers'))).toBe(1);
    expect(await getSetting(bookOrderSetting)).toBe('christian');
    expect(await getSetting(verseNumbersSetting)).toBe('christian');
    expect(await settingOf('bookOrder')?.read()).toBe('christian');
    expect(await settingOf('verseNumbers')?.read()).toBe('christian');
    expect(getOtOrder()).toBe('christian');
  });

  it('is kept where Choose a book reads it, and read back as the setting', async () => {
    await setSetting(bookOrderSetting, 'jewish');
    expect(window.localStorage.getItem('lampas.otOrder')).toBe('jewish');
    expect(getOtOrder()).toBe('jewish');
    expect(await settingOf('bookOrder')?.read()).toBe('jewish');
    window.localStorage.setItem('lampas.otOrder', 'christian');
    expect(await getSetting(bookOrderSetting)).toBe('christian');
  });

  it('is drawn as a Christian | Jewish chip row; a chip writes the setting and the order it keeps; Verse numbers stay', async () => {
    const row = rowOf('bookOrder');
    if (!row) throw new Error('no bookOrder row');
    const Control = CONTROLS.bookOrder;
    render(<Control row={row} />);
    const group = await screen.findByRole('group', { name: 'Book order' });
    expect(within(group).getByRole('button', { name: 'Christian' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(group).getByRole('button', { name: 'Jewish' }));
    await waitFor(() => expect(getOtOrder()).toBe('jewish'));
    await waitFor(() => expect(within(group).getByRole('button', { name: 'Jewish' })).toHaveAttribute('aria-pressed', 'true'));
    expect(await getSetting(verseNumbersSetting)).toBe('christian');
  });

  it('follows a change made elsewhere, as a long press on the Reader\'s title makes it', async () => {
    const row = rowOf('bookOrder');
    if (!row) throw new Error('no bookOrder row');
    const Control = CONTROLS.bookOrder;
    render(<Control row={row} />);
    const group = await screen.findByRole('group', { name: 'Book order' });
    await act(() => setSetting(bookOrderSetting, 'jewish'));
    expect(within(group).getByRole('button', { name: 'Jewish' })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('the (i) blurb beside Book order', () => {
  async function openBlurb() {
    const row = rowOf('bookOrder');
    if (!row) throw new Error('no bookOrder row');
    const Control = CONTROLS.bookOrder;
    render(<Control row={row} />);
    fireEvent.click(await screen.findByRole('button', { name: /About the two orders/ }));
    return screen.getByRole('dialog', { name: /two orders/ });
  }

  it('gives each order its paragraph, the Tanakh\'s ending with Chronicles and the Christian one with Malachi before the Gospels', async () => {
    const blurb = await openBlurb();
    expect(blurb).toHaveTextContent(JEWISH_ORDER_PARAGRAPH);
    expect(blurb).toHaveTextContent(CHRISTIAN_ORDER_PARAGRAPH);
    for (const word of ['Torah', "Nevi'im", 'Ketuvim', 'TaNaKh', 'Chronicles', 'Luke 11:51']) expect(JEWISH_ORDER_PARAGRAPH).toContain(word);
    for (const word of ['Septuagint', 'Law', 'history', 'poetry', 'wisdom', 'prophets', 'Malachi', 'Gospels']) expect(CHRISTIAN_ORDER_PARAGRAPH).toContain(word);
    expect(blurb.querySelector('[data-ot-order-why="jewish"]')).not.toBeNull();
    expect(blurb.querySelector('[data-ot-order-why="christian"]')).not.toBeNull();
  });

  it('keeps the two paragraphs within 20% of each other in length', () => {
    const [a, b] = [JEWISH_ORDER_PARAGRAPH.length, CHRISTIAN_ORDER_PARAGRAPH.length];
    expect(Math.abs(a - b) / Math.max(a, b)).toBeLessThanOrEqual(0.2);
  });

  it('lists every seam\'s note, and says where the order is chosen', async () => {
    const blurb = await openBlurb();
    for (const s of SEAMS) expect(blurb).toHaveTextContent(s.note);
    expect(blurb).toHaveTextContent('Settings');
  });

  it('closes with Done and with Escape', async () => {
    await openBlurb();
    fireEvent.click(within(screen.getByRole('dialog', { name: /two orders/ })).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog', { name: /two orders/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /About the two orders/ }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: /two orders/ })).toBeNull();
  });
});
