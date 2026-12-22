// A Septuagint chapter on screen is not turned to the Hebrew by a late settings read (mw-fnvjof.17.525). useChapter knows the Septuagint setting is On (it reads it live), but loadChapter
// asked the settings database again at every call and took an answer later than chapterWait.settingMs as Off: on a loaded host or a slow phone the Reader drew Swete's Genesis 1, a tap on
// 'γῆν.' opened a card, and the chapter then became the Hebrew: the card, drawn on a chapter that is not Swete's, kept the mark in its heading ('γῆν.') and the verse no longer ended with it.
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chapterWait } from '../../src/data/chapterWait';
import { db } from '../../src/data/db';
import { useChapter } from '../../src/reader/useChapter';
import { stubChapterFetch } from '../support/chapter-fetch';

// every read of the Septuagint setting by src/data/chapter.ts after the first is answered this many ms late (src/settings/store.ts's own reads, the live query of useSetting, are in the module and not touched)
const late = vi.hoisted(() => ({ ms: 0, reads: 0 }));
vi.mock('../../src/settings/store', async (importOriginal) => {
  const store = await importOriginal<typeof import('../../src/settings/store')>();
  return {
    ...store,
    getSetting: async (def: Parameters<typeof store.getSetting>[0]) => {
      const value = await store.getSetting(def);
      if (def.key === 'septuagint') {
        late.reads += 1;
        if (late.reads > 1) await new Promise((resolve) => setTimeout(resolve, late.ms)); // a real-time wait: the read is late by the wait it races (chapterWait.settingMs), as a database stalled on a loaded host is
      }
      return value;
    },
  };
});

function Probe() {
  const { chapter } = useChapter('gen', 1);
  return <p data-testid="edition">{chapter ? `${chapter.lang ?? 'grc'}:${chapter.edition ?? 'none'}` : 'loading'}</p>;
}

beforeEach(async () => {
  cleanup();
  stubChapterFetch();
  late.reads = 0;
  late.ms = 150;
  chapterWait.settingMs = 40;
  await db.open();
  await Promise.all([db.meta.clear(), db.settings.clear()]);
  await db.settings.put({ key: 'septuagint', value: 'on' });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  chapterWait.settingMs = 2000;
});

describe('the chapter the Reader holds while the Septuagint is On', () => {
  it('stays Swete’s when a later read of the setting comes after the wait for it', async () => {
    render(<Probe />);
    await waitFor(() => expect(screen.getByTestId('edition')).toHaveTextContent('grc:swete'));
    // the late read (and the Hebrew it would have turned the chapter to) comes now; give it more than its time
    // a real-time wait: a window in which nothing must happen, the late read's time and the wait it races
    await new Promise((resolve) => setTimeout(resolve, late.ms + chapterWait.settingMs + 100));
    expect(screen.getByTestId('edition')).toHaveTextContent('grc:swete');
  });
});
