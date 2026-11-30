// Every row of Settings draws its own name (mw-5r3p30.465): a control that names its group only with aria-label leaves the screen without the
// words, so the row's visible text, or the title of the section it stands alone in, must hold the row's label.
import '@testing-library/react/dont-cleanup-after-each';
import { render, cleanup, waitFor } from '@testing-library/react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { SettingsScreen } from '../../src/SettingsScreen';
import { GROUPS, ROWS, SECTIONS, groupOf, isHomeRow } from '../support/settings';
import { showSettingsGroup } from '../support/settings-pages';
import { keepImport } from '../support/logos-import';

afterAll(() => {
  cleanup();
  vi.unstubAllGlobals();
  db.close();
});

beforeEach(async () => {
  clearBus();
  await db.open();
  await db.settings.clear();
});

describe('the names Settings draws', () => {
  it('draws every row\'s name as visible text, in the row or in the title of the section it fills', async () => {
    cleanup();
    window.location.hash = '#/settings';
    await db.settings.bulkPut([
      { key: 'hebrewInterest', value: '5' },
      { key: 'weave', value: 'solid' },
      { key: 'variants', value: 'all' },
      { key: 'immersiveReader', value: 'on' },
      { key: 'resource.logos', value: 'on' },
      { key: 'devotional', value: 'random' },
      // Midday and Evening On, so every row of each is drawn (mw-r9xo1pj.21)
      { key: 'devotionalSlots', value: JSON.stringify({ midday: { on: true, choice: 'random' }, evening: { on: true, choice: 'random' } }) },
      { key: 'developerMode', value: 'on' },
      { key: 'pronunciationSeparate', value: 'on' },
    ]);
    await keepImport(); // his Logos sermon collections are in his import, so their rows are drawn (mw-qtu3zvz.94)
    render(<SettingsScreen />);
    // a row is named by its own text, or by the heading of its section when it carries the section's name or stands alone in it
    const nameless: string[] = [];
    for (const group of GROUPS) {
      await showSettingsGroup(group.id);
      // Set each language on its own is On, so the two languages' rows are drawn and the Pronunciation family is not
      // a sermon source's own switch is drawn on the page of sermon sources, not on a group's page (mw-qtu3zvz.92)
      const mine = ROWS.filter((row) => !isHomeRow(row) && row.key !== 'pronunciation' && !row.key.startsWith('sermons.') && groupOf(row.section).id === group.id);
      await waitFor(() => expect([...document.querySelectorAll('[data-setting]')].map((el) => el.getAttribute('data-setting'))).toEqual(mine.map((r) => r.key)));
      for (const row of mine) {
        const section = SECTIONS.find((s) => s.id === row.section);
        const alone = ROWS.filter((r) => r.section === row.section).length === 1;
        // a control fills in its text once its saved value (or the phone's voices) is read, which a loaded host can make later than the row's box
        const named = () => (document.querySelector(`[data-setting="${row.key}"]`)?.textContent ?? '').includes(row.label) || alone || section?.title === row.label;
        try {
          await waitFor(() => expect(named()).toBe(true));
        } catch {
          nameless.push(row.key);
        }
      }
    }
    expect(nameless).toEqual([]);
    cleanup();
  });
});
