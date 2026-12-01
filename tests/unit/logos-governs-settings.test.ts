// The Logos switch governs everything Logos (mw-rfjjzd.23): Bible in Logos (three parts) sits under the Logos switch in Study resources, the Logos-only Daily rows hang from it, and Your Logos library (a door of Tools
// since mw-5r3p30.754) is drawn there only while it is On; no licence gates any of them.
import { describe, expect, it } from 'vitest';
import type { GreekLevel } from '../../src/settings/definitions/greekInterest';
import { db } from '../../src/data/db';
import { readValues } from '../support/settings';
import { GROUPS, ROWS, SECTIONS, TOOL_ROWS, orderResourceRows, rowOf, visibleRows, visibleToolRows, type SettingsRow } from '../support/settings';

const study = (values: Record<string, string>): string[] =>
  visibleRows({ languages: 'both', greekInterest: '5', hebrewInterest: '5', depth: '5', ...values }, '')
    .filter((r) => r.section === 'resources')
    .map((r) => r.key)
    // the Audio Bible and the Reading plan are the section's other rows: no Logos in them
    .filter((key) => key !== 'audioBible' && key !== 'readingPlan');
const keysOf = (values: Record<string, string>): string[] => visibleRows({ dailyDevotional: 'on', 'devotional.logosRandom': values['resource.logos'] === 'on' && values.devotional === 'random' ? 'on' : 'off', languages: 'both', greekInterest: '5', hebrewInterest: '5', depth: '5', ...values }, '').map((r) => r.key);

const UNDER_LOGOS = ['logosBible', 'logosBibleOt', 'logosBibleApocrypha', 'logosBibleSeptuagint'];

describe('Study resources with Logos Off', () => {
  it('draws the two switches and nothing of Logos under them', () => {
    expect(study({ 'resource.logos': 'off' })).toEqual(['resource.strongs', 'resource.logos']);
    expect(study({})).toEqual(['resource.strongs', 'resource.logos']);
  });
});

describe('Study resources with Logos On', () => {
  it('draws the four Bibles in Logos directly beneath the Logos switch, in that order, and the library among the Tools', () => {
    expect(study({ 'resource.logos': 'on' })).toEqual(['resource.strongs', 'resource.logos', ...UNDER_LOGOS]);
    const values = { languages: 'both', greekInterest: '5', hebrewInterest: '5', depth: '5' };
    expect(visibleToolRows({ ...values, 'resource.logos': 'on' }, '').map((r) => r.key)).toContain('library');
    expect(visibleToolRows({ ...values, 'resource.logos': 'off' }, '').map((r) => r.key)).not.toContain('library');
  });

  it('has no section of its own for Bible in Logos any more', () => {
    expect(SECTIONS.map((s) => s.id)).not.toContain('logos');
    expect(GROUPS.flatMap((g) => g.sections)).not.toContain('logos');
  });

  it('each row beneath the switch depends on it and none needs a licence', () => {
    for (const key of UNDER_LOGOS) {
      const row = (rowOf(key) ?? TOOL_ROWS.find((r) => r.key === key)) as SettingsRow;
      expect(row.dependsOn?.key).toBe('resource.logos');
      expect(row.ai).toBeUndefined();
    }
  });
});

describe('the Daily rows that exist only to open Logos', () => {
  const DAILY = ['dailyDevotional', 'devotional', 'devotionalDraw', 'todaysDevotional', 'request.devotional'];
  // Morning RePhil is a web page, so the devotional switch and the picker stay while Logos is Off (mw-r9xo1pj.2); only the ask for another Logos devotional goes
  const ONLY_LOGOS = ['request.devotional'];

  it('are hidden while Logos is Off, the rest of Daily is not, and the devotional switch and picker stay for Morning RePhil', () => {
    const off = keysOf({ 'resource.logos': 'off', devotional: 'random' });
    for (const key of ONLY_LOGOS) expect(off).not.toContain(key);
    expect(off).toEqual(expect.arrayContaining(['dailyReview', 'dailyMemorize', 'dailyPlan', 'dailyPsalms', 'dailyTicks', 'dailyDevotional', 'devotional']));
  });

  it('hide the Logos draw (In the draw, Todays devotional) with Logos Off and Random chosen, though Random is still picked', async () => {
    const LOGOS_RANDOM = 'devotional.logosRandom';
    // the values as the screen reads them (readValues), not as a test writes them
    const read = async (logos: 'on' | 'off', devotional: string): Promise<Record<string, string>> => {
      await db.settings.bulkPut([{ key: 'resource.logos', value: logos }, { key: 'devotional', value: devotional }]);
      return { ...(await readValues()), languages: 'both', greekInterest: '5', hebrewInterest: '5', depth: '5' };
    };
    const drawn = (values: Record<string, string>) => visibleRows(values, '').map((r) => r.key);
    const off = await read('off', 'random');
    expect(off[LOGOS_RANDOM]).toBe('off');
    expect(drawn(off)).not.toContain('devotionalDraw');
    expect(drawn(off)).not.toContain('todaysDevotional');
    const on = await read('on', 'random');
    expect(drawn(on)).toEqual(expect.arrayContaining(['devotionalDraw', 'todaysDevotional']));
    // a picked devotional hides them with Logos On
    const picked = await read('on', 'rephil:morning');
    expect(drawn(picked)).not.toContain('devotionalDraw');
    expect(drawn(picked)).not.toContain('todaysDevotional');
  });

  it('hides When all Morning RePhil are seen with Logos Off, whichever devotional is chosen: Today shows no backup then (mw-r9xo1pj.11)', async () => {
    const read = async (logos: 'on' | 'off', devotional: string): Promise<Record<string, string>> => {
      await db.settings.bulkPut([{ key: 'resource.logos', value: logos }, { key: 'devotional', value: devotional }]);
      return { ...(await readValues()), languages: 'both', greekInterest: '5', hebrewInterest: '5', depth: '5' };
    };
    const drawn = (values: Record<string, string>) => visibleRows(values, '').map((r) => r.key);
    expect(drawn(await read('off', 'rephil:morning'))).not.toContain('morningRephilBackup');
    expect(drawn(await read('off', 'random'))).not.toContain('morningRephilBackup');
    // Logos On: drawn while Random or Morning RePhil is chosen, as before
    expect(drawn(await read('on', 'rephil:morning'))).toContain('morningRephilBackup');
    expect(drawn(await read('on', 'random'))).toContain('morningRephilBackup');
    // the order row is a Morning RePhil row with no Logos in it: it stays
    expect(drawn(await read('off', 'rephil:morning'))).toContain('morningRephilOrder');
  });

  it('are drawn while Logos is On', () => {
    const on = keysOf({ 'resource.logos': 'on', devotional: 'random' });
    for (const key of DAILY) expect(on).toContain(key);
  });

  it('are in the order they were', () => {
    expect(ROWS.filter((r) => r.section === 'daily').map((r) => r.key)).toEqual(expect.arrayContaining(DAILY));
  });
});

describe('the order the screen draws (orderResourceRows)', () => {
  const drawn = (values: Record<string, string>, level: 0 | 1 | 5): string[] =>
    orderResourceRows(visibleRows({ languages: 'both', greekInterest: String(level), hebrewInterest: '5', depth: '5', ...values }, ''), level as GreekLevel)
      .filter((r) => r.section === 'resources')
      .map((r) => r.key);

  it('keeps the Bibles directly under the Logos switch at every step of the dial', () => {
    for (const level of [1, 5] as const) {
      const keys = drawn({ 'resource.logos': 'on' }, level);
      const at = keys.indexOf('resource.logos');
      expect(keys.slice(at + 1, at + 1 + UNDER_LOGOS.length)).toEqual(UNDER_LOGOS);
    }
  });

  it('draws nothing under Logos while it is Off', () => {
    expect(drawn({ 'resource.logos': 'off' }, 1).filter((k) => UNDER_LOGOS.includes(k))).toEqual([]);
  });
});
