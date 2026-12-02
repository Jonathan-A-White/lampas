// The setting Verse numbers (Settings > Reading, mw-fnvjof.17.375): Christian | Jewish, Christian until he chooses. Jewish shows an Old Testament verse by its Hebrew number (src/data/hebrewVerse.ts).
import '@testing-library/react/dont-cleanup-after-each';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { DEFINITIONS } from '../../src/settings/definitions';
import { verseNumbersSetting } from '../../src/settings/definitions/verseNumbers';
import { CONTROLS, ROWS, rowOf, SETTINGS, settingOf } from '../support/settings';
import { setSetting } from '../../src/settings/store';

beforeEach(async () => {
  window.localStorage.clear();
  await db.open();
  await db.settings.clear();
});
afterEach(() => {
  cleanup();
  clearBus();
});

describe('the Verse numbers setting', () => {
  it('has Christian and Jewish, Christian until he chooses, in Settings > Reading', () => {
    expect(verseNumbersSetting.key).toBe('verseNumbers');
    expect(verseNumbersSetting.label).toBe('Verse numbers');
    expect(verseNumbersSetting.allowed).toMatchObject({ kind: 'choice', values: [{ value: 'christian', label: 'Christian' }, { value: 'jewish', label: 'Jewish' }] });
    expect(verseNumbersSetting.default).toBe('christian');
    expect(verseNumbersSetting.section).toBe('reading');
    expect(verseNumbersSetting.parse('jewish')).toBe('jewish');
    expect(verseNumbersSetting.parse('nonsense')).toBe('christian');
    expect(verseNumbersSetting.parse(undefined)).toBe('christian');
  });

  it('is in the registry, the definitions and the rows of Settings', () => {
    expect(DEFINITIONS.map((d) => d.key)).toContain('verseNumbers');
    expect(SETTINGS.map((s) => s.key)).toContain('verseNumbers');
    expect(ROWS.map((r) => r.key)).toContain('verseNumbers');
    expect(CONTROLS.verseNumbers).toBeDefined();
  });

  it('is read as Christian when nothing is saved, Jewish once chosen', async () => {
    expect(await settingOf('verseNumbers')?.read()).toBe('christian');
    await setSetting(verseNumbersSetting, 'jewish');
    expect(await settingOf('verseNumbers')?.read()).toBe('jewish');
  });

  it('is drawn as a Christian | Jewish chip row; a chip writes the setting', async () => {
    const row = rowOf('verseNumbers');
    if (!row) throw new Error('no verseNumbers row');
    const Control = CONTROLS.verseNumbers;
    render(<Control row={row} />);
    const group = await screen.findByRole('group', { name: 'Verse numbers' });
    expect(within(group).getByRole('button', { name: 'Christian' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(group).getByRole('button', { name: 'Jewish' }));
    await waitFor(async () => expect(await db.settings.get('verseNumbers')).toMatchObject({ value: 'jewish' }));
    await act(async () => undefined);
    await waitFor(() => expect(within(group).getByRole('button', { name: 'Jewish' })).toHaveAttribute('aria-pressed', 'true'));
  });
});
