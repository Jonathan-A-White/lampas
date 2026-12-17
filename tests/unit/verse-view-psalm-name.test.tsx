// tests/unit/verse-view-psalm-name.test.tsx — mw-fnvjof.17.463: the Verse view names one psalm in the singular, as the cross-reference list and Copy do (mw-fnvjof.17.461):
// its heading reads 'Psalm 23:1' and its In Logos door 'Psalm 23:1 in Logos', though the book (the picker's and the Reader's title) stays 'Psalms'.
import 'fake-indexeddb/auto';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { DEVICE_KEY_STORAGE_KEY } from '../../src/config';
import { db } from '../../src/data/db';
import { setGreekInterest, setReaderView, setResourceOn } from '../../src/data/repositories';
import { clearBus } from '../../src/events/bus';
import { forgetTrail } from '../../src/nav/lastRoute';
import { setVerseAction } from '../../src/verse/action';
import { stubChapterFetch } from '../support/chapter-fetch';
import { keepImport } from '../support/logos-import';
import { DEFAULT_LOGOS_BIBLE } from '../../src/resources/logosBible';

beforeEach(async () => {
  cleanup();
  clearBus();
  forgetTrail();
  window.localStorage.clear();
  window.localStorage.setItem(DEVICE_KEY_STORAGE_KEY, '00'.repeat(31) + '02');
  window.localStorage.setItem('lampas.welcome', 'done');
  stubChapterFetch();
  await db.open();
  await Promise.all([db.words.clear(), db.meta.clear(), db.settings.clear()]);
  await setGreekInterest(3);
  await setReaderView('english');
  await db.exportRows.clear();
  await setResourceOn('logos', true);
  await keepImport([DEFAULT_LOGOS_BIBLE]);
  setVerseAction('listen');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const open = async (hash: string): Promise<HTMLElement> => {
  window.history.replaceState(null, '', hash);
  render(<App />);
  return screen.findByRole('region', { name: 'Verse view' });
};

describe('the Verse view names one psalm in the singular', () => {
  it('Psalm 23:1 heads the view of verse 1', async () => {
    const region = await open('/#/?b=psa&c=23&v=1');
    expect(within(region).getByRole('heading', { level: 2 })).toHaveTextContent(/^Psalm 23:1$/);
  });

  it('Psalm 23:1-3 heads a passage', async () => {
    const region = await open('/#/?b=psa&c=23&p=1&pt=3');
    // the heading is the passage's title with its reference under it
    const heading = within(region).getByRole('heading', { level: 2 });
    expect(heading).toHaveTextContent('Psalm 23:1-3');
    expect(heading).not.toHaveTextContent('Psalms');
  });

  it('the In Logos door is named Psalm 23:1 in Logos', async () => {
    const region = await open('/#/?b=psa&c=23&v=1');
    expect(await within(region).findByRole('group', { name: 'Psalm 23:1 in Logos' })).toBeInTheDocument();
  });

  it('another book keeps its name: Romans 8:1', async () => {
    const region = await open('/#/?b=rom&c=8&v=1');
    expect(within(region).getByRole('heading', { level: 2 })).toHaveTextContent(/^Romans 8:1$/);
  });
});
