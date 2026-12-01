// The rows of Settings (rows.ts of src/settings): one list says what every row is called, its one-line hint, its longer help and what it
// depends on; the screen draws exactly those rows, the search filters them and show-when-on reads their dependencies.
import '@testing-library/react/dont-cleanup-after-each';
import { render, cleanup, waitFor } from '@testing-library/react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { SettingsScreen } from '../../src/SettingsScreen';
import { SETTINGS, GROUPS, ROWS, SECTIONS, foldText, groupOf, isHomeRow, rowOf, visibleRows, type Values, isSermonSourceRow } from '../support/settings';
import { showSettingsGroup } from '../support/settings-pages';
import { forgetImport, keepImport } from '../support/logos-import';
import { OWNS_PREFIX, ownsKey } from '../../src/sermons/enabled';
import { SOURCES as SERMON_SOURCES } from '../../src/sermons/sources';

afterAll(() => {
  cleanup();
  vi.unstubAllGlobals();
  db.close();
});

beforeEach(async () => {
  clearBus();
  await db.open();
  await db.settings.clear();
  await forgetImport();
});

const keys = (rows: readonly { key: string }[]) => rows.map((r) => r.key);
/** Every Logos sermon collection is in his import (readValues reads each as owns.<id>). */
const OWNED_ALL = Object.fromEntries(SERMON_SOURCES.filter((s) => s.resources).map((s) => [ownsKey(s), 'on']));
/** Midday and Evening On, as Random: every row of each slot is drawn (their switch, the draw, the order and the backup are values readValues derives from the slot's record). */
const SLOTS_ON = Object.fromEntries(['midday', 'evening'].flatMap((id) => ['on', 'drawShown', 'orderShown', 'backupShown'].map((part) => [`slot.${id}.${part}`, 'on'])));
const ALL_ON: Values = { languages: 'both', greekInterest: '5', hebrewInterest: '5', septuagint: 'on', depth: '5', weave: 'solid', variants: 'all', immersiveReader: 'on', newWordsADay: '3', 'resource.logos': 'on', ...OWNED_ALL, devotional: 'random', 'devotional.logosRandom': 'on', 'devotional.logosRephil': 'on', 'devotional.order': 'on', dailyDevotional: 'on', ...SLOTS_ON, developerMode: 'on', pronunciationSeparate: 'on', 'pronunciationSeparate.grc': 'on', 'pronunciationSeparate.he': 'on' };
/** Every row ALL_ON shows: all but the Pronunciation family, which gives way to the Greek and the Hebrew row while Set each language on its own is On (the one pair of rows that exclude each other). */
const ALL_SHOWN = (): string[] => keys(ROWS).filter((k) => k !== 'pronunciation');
/** Values a row may read that are not rows of their own: Developer mode is found on About, and `depth` is the higher of the two dials (readValues); neither is a setting of the list; the last two say Set each language on its own is On and that language's dial is at Curious or above (readValues). */
const NOT_ROWS = ['developerMode', 'depth', 'devotional.logosRandom', 'devotional.logosRephil', 'devotional.order', ...Object.keys(SLOTS_ON).filter((k) => k !== 'slot.midday.on' && k !== 'slot.evening.on'), 'pronunciationSeparate.grc', 'pronunciationSeparate.he'];
const BOTH = { languages: 'both', greekInterest: '5', hebrewInterest: '5', depth: '5', pronunciationSeparate: 'off' };

describe('the rows', () => {
  it('gives every row a distinct key, a name, a one-line hint and a section', () => {
    expect(new Set(keys(ROWS)).size).toBe(ROWS.length);
    const sections = SECTIONS.map((s) => s.id);
    for (const row of ROWS) {
      expect(row.label, row.key).not.toBe('');
      expect(row.hint, row.key).not.toBe('');
      expect(row.hint.length, `${row.key}'s hint is one line`).toBeLessThanOrEqual(90);
      expect(sections, row.key).toContain(row.section);
    }
  });

  it('holds every talkable setting, under its own key and name, and every dependency names a row', () => {
    for (const s of SETTINGS) {
      const row = rowOf(s.key);
      expect(row, s.key).toBeDefined();
      expect(row?.label).toBe(s.label);
    }
    for (const row of ROWS) if (row.dependsOn && !NOT_ROWS.includes(row.dependsOn.key) && !row.dependsOn.key.startsWith(OWNS_PREFIX)) expect(rowOf(row.dependsOn.key), row.key).toBeDefined();
  });

  it('lists the study resources and the links as rows too, so nothing on the screen is outside the list', () => {
    expect(keys(ROWS)).toEqual(
      expect.arrayContaining(['resource.strongs', 'resource.logos', 'link.aboutyou', 'link.memory', 'link.studyway', 'link.goal', 'link.askmore', 'link.conversations', 'link.about']),
    );
  });

  it('marks the settings that only matter to the tutor as AI, and no other row', () => {
    expect(keys(ROWS.filter((r) => r.ai))).toEqual(['readTutor', 'hebrewDepth', 'tips', 'quizGoal']);
  });

  it('marks Hand as drawn only with a licence, not greyed (mw-5r3p30.880); the Tutor door row is gone with its choice, the floating ? being the one door (mw-5r3p30.882)', () => {
    expect(keys(ROWS.filter((r) => r.licenceOnly))).toEqual(['hand']);
  });

  it('hides every Greek row by the dial: the settings that depend on it, or on a setting that does', () => {
    expect(rowOf('greekVoice')?.dependsOn?.key).toBe('greekInterest');
    expect(rowOf('hebrewDepth')?.dependsOn?.key).toBe('hebrewInterest');
    // a row both languages share follows the higher of the two dials
    expect(rowOf('weave')?.dependsOn?.key).toBe('depth');
    expect(rowOf('newWordsADay')?.dependsOn?.key).toBe('depth');
  });

  it('takes its details from the setting they depend on', () => {
    const dependsOn = (key: string) => rowOf(key)?.dependsOn?.key;
    expect(dependsOn('weaveGrammar')).toBe('weave');
    expect(dependsOn('pickerGrammar')).toBe('newWordsADay');
    expect(dependsOn('grammarMove')).toBe('newWordsADay');
    expect(dependsOn('logosBible')).toBe('resource.logos');
    expect(dependsOn('immersiveHint')).toBe('immersiveReader');
    expect(dependsOn('theme')).toBeUndefined();
  });
});

describe('visibleRows', () => {
  it('hides a row whose setting is off and shows it when that is on', () => {
    expect(keys(visibleRows({}, ''))).not.toContain('weaveGrammar');
    expect(keys(visibleRows({ ...BOTH, weave: 'off', newWordsADay: '0' }, ''))).not.toEqual(expect.arrayContaining(['weaveGrammar', 'pickerGrammar', 'grammarMove', 'logosBible']));
    expect(keys(visibleRows(ALL_ON, ''))).toEqual(ALL_SHOWN());
  });

  it('matches the name or the hint, ignoring capitals and accents; clearing shows every row', () => {
    expect(keys(visibleRows(ALL_ON, 'THEME'))).toContain('theme');
    expect(keys(visibleRows(ALL_ON, 'wéave'))).toContain('weave');
    expect(keys(visibleRows(ALL_ON, ''))).toEqual(ALL_SHOWN());
    expect(keys(visibleRows(ALL_ON, '   '))).toEqual(ALL_SHOWN());
    const byHint = rowOf('theme')?.hint.split(' ').find((w) => w.length > 4 && !rowOf('theme')?.label.includes(w)) ?? '';
    expect(keys(visibleRows(ALL_ON, byHint.toUpperCase()))).toContain('theme');
  });

  it('shows the Logos settings for "logos", and the rows whose help names Logos after them in the list\'s order', () => {
    expect(keys(visibleRows(ALL_ON, 'logos')).slice(0, 2)).toEqual(['resource.logos', 'logosBible']);
    expect(keys(visibleRows(ALL_ON, 'logos'))).toContain('dailyDevotional');
  });

  it("does not say the Plan chapter is read in Logos: the plan piece reads in Lampas and listens in Audible (mw-r9xo1pj.32)", () => {
    expect(rowOf('dailyPlan')?.help).not.toMatch(/logos/i);
    expect(keys(visibleRows(ALL_ON, 'logos'))).not.toContain('dailyPlan');
  });

  it('reaches a hidden detail through the setting that turns it on', () => {
    expect(keys(visibleRows({}, 'bible in logos'))).toEqual(['resource.logos']);
  });

  it('finds nothing for words no row has', () => {
    expect(visibleRows(ALL_ON, 'zzzz')).toEqual([]);
  });

  it('folds accents and capitals the same way for Greek', () => {
    expect(foldText('Ἀγάπη')).toBe(foldText('αγαπη'));
  });
});

describe('the Settings screen', () => {
  const drawn = () => [...document.querySelectorAll('[data-setting]')].map((el) => el.getAttribute('data-setting'));

  it('draws exactly the rows of the list, each with its hint, when every detail is on', async () => {
    cleanup();
    window.location.hash = '#/settings';
    await db.settings.bulkPut([
      { key: 'hebrewInterest', value: '5' },
      { key: 'weave', value: 'solid' },
      { key: 'variants', value: 'all' },
      { key: 'immersiveReader', value: 'on' },
      { key: 'resource.logos', value: 'on' },
      { key: 'devotional', value: 'random' },
      { key: 'devotionalSlots', value: JSON.stringify({ midday: { on: true, choice: 'random' }, evening: { on: true, choice: 'random' } }) },
      { key: 'developerMode', value: 'on' },
      { key: 'pronunciationSeparate', value: 'on' },
    ]);
    await keepImport(); // his Logos sermon collections are in his import, so their rows are drawn (mw-qtu3zvz.94)
    render(<SettingsScreen />);
    // each group's page draws exactly its rows, in the order of the list (the Pronunciation family gives way to the two languages' rows while Set each language on its own is On)
    const seen: string[] = [];
    for (const group of GROUPS) {
      await showSettingsGroup(group.id);
      // a sermon source's own switch is drawn on the page of sermon sources, not on a group's page (mw-qtu3zvz.92)
      const mine = ROWS.filter((row) => !isHomeRow(row) && row.key !== 'pronunciation' && !isSermonSourceRow(row) && groupOf(row.section).id === group.id);
      await waitFor(() => expect(drawn()).toEqual(keys(mine)));
      for (const row of mine) {
        expect(document.querySelector(`[data-setting="${row.key}"]`)?.textContent, row.key).toContain(row.hint);
        seen.push(row.key);
      }
    }
    // 'Which languages?' and the dials are drawn on the home above the groups, not on a page
    expect(seen.sort()).toEqual(keys(ROWS.filter((row) => !isHomeRow(row) && row.key !== 'pronunciation' && !isSermonSourceRow(row))).sort());
    expect(seen).toContain('sermonSources');
    cleanup();
  });

  it('draws only the rows that are visible while the Weave, New words a day and Logos are off', async () => {
    cleanup();
    window.location.hash = '#/settings';
    await db.settings.bulkPut([
      { key: 'hebrewInterest', value: '5' },
      { key: 'weave', value: 'off' },
      { key: 'newWordsADay', value: '0' },
    ]);
    render(<SettingsScreen />);
    const visible = visibleRows({ ...BOTH, weave: 'off', newWordsADay: '0', dailyDevotional: 'on' }, '').filter((row) => !isHomeRow(row) && !isSermonSourceRow(row)); // Morning devotional is On to start, so its Which devotional is drawn once the values are read
    const shown: string[] = [];
    for (const group of GROUPS) {
      await showSettingsGroup(group.id);
      const mine = visible.filter((row) => groupOf(row.section).id === group.id);
      // the screen draws with no values until they are read (SettingsScreen's `values ?? {}`), where Which devotional is hidden: wait for it, so the list is compared with the rows drawn from the values
      if (group.id === groupOf('daily').id) await waitFor(() => expect(drawn()).toContain('devotional'));
      await waitFor(() => expect(drawn()).toEqual(keys(mine)));
      shown.push(...drawn().map(String));
    }
    expect([...shown].sort()).toEqual(keys(visible).sort());
    expect(shown).not.toContain('weaveGrammar');
    cleanup();
  });
});
