// How many reads of the settings store one run of settingsForTutor makes (mw-qtu3zvz.296): it was one db.settings.get per sermon source and per setting.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { readValues } from '../../src/settings/rows';
import { setResourceOn } from '../../src/data/repositories';
import { settingsForTutor } from '../../src/settings/tutorSettings';

afterAll(() => db.close());
beforeEach(async () => {
  clearBus();
  await db.open();
  await db.settings.clear();
});

describe('settingsForTutor reads', () => {
  it('reads the settings store in a few calls, not one for each setting', async () => {
    const get = vi.spyOn(db.settings, 'get');
    await settingsForTutor();
    const keys = get.mock.calls.map((c) => String(c[0]));
    get.mockRestore();
    expect(keys.length, keys.join(' ')).toBeLessThanOrEqual(20);
  });

  it('reads the whole settings table in at most 3 calls, not once for each study resource (mw-qtu3zvz.298)', async () => {
    const all = vi.spyOn(db.settings, 'toArray');
    await settingsForTutor();
    const calls = all.mock.calls.length;
    all.mockRestore();
    expect(calls).toBeLessThanOrEqual(3);
  });

  it('reads the values Settings depends on in a few calls too', async () => {
    const get = vi.spyOn(db.settings, 'get');
    await readValues();
    const keys = get.mock.calls.map((c) => String(c[0]));
    get.mockRestore();
    expect(keys.length, keys.join(' ')).toBeLessThanOrEqual(20);
  });

  it('still reads what was saved just before, and after, a run', async () => {
    await setResourceOn('logos', true);
    expect((await settingsForTutor()).find((s) => s.name === 'Logos')?.value).toBe('On');
    await setResourceOn('logos', false);
    expect((await settingsForTutor()).find((s) => s.name === 'Logos')?.value).toBe('Off');
  });
});
