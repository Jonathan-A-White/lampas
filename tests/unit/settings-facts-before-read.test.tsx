// mw-fi2wq9i.92: before the settings have settled, Settings told the tutor an empty list of them. It reports itself with no settings field until then.
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../src/data/db';
import { SettingsScreen } from '../../src/SettingsScreen';
import * as tutorSettings from '../../src/settings/tutorSettings';
import { screenContextNow } from '../../src/tutor/screenContext';

vi.mock('../../src/settings/tutorSettings', async (importOriginal) => ({ ...(await importOriginal<typeof tutorSettings>()) }));

/** settingsForTutor answers only when the test lets it, with the real function's own answer. */
function holdSettings(): { answer: () => void } {
  const real = tutorSettings.settingsForTutor;
  let answer = (): void => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  vi.spyOn(tutorSettings, 'settingsForTutor').mockImplementation(() => held.then(() => real()));
  return { answer: () => answer() };
}

beforeEach(async () => {
  window.localStorage.clear();
  window.location.hash = '#/settings';
  await db.open();
  await db.settings.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the Settings screen before the settings have settled', () => {
  it('tells the tutor of no settings field, not an empty list, until they answer', async () => {
    const settings = holdSettings();
    render(<SettingsScreen />);
    await waitFor(() => expect(screenContextNow()?.name).toBe('Settings'));
    expect(screenContextNow()).not.toHaveProperty('settings');

    settings.answer();
    await waitFor(() => expect(screenContextNow()?.settings?.map((s) => s.name)).toContain('Logos'));
  });
});
