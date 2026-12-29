// mw-fi2wq9i.62: the level slider was enabled before the sheet had read the levels, so a slide in that moment set the level without asking
// 'Go to <title> first?'. It waits for the idea's level and the levels it is built on, Greek and Hebrew alike; a read that fails lets him try.
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as repositories from '../../src/data/repositories';
import { db } from '../../src/data/db';
import { IdeaSheet } from '../../src/IdeaSheet';
import { ideaOfAny } from '../../src/data/grammar/ladders';
import { greekInterestSetting } from '../../src/settings/definitions/greekInterest';
import { handwritingSetting } from '../../src/settings/definitions/handwriting';
import { setSetting, useSetting } from '../../src/settings/store';
import { getDialog } from '../support/find-dialog';

vi.mock('../../src/data/repositories', async (importOriginal) => ({ ...(await importOriginal<typeof repositories>()) }));

const sheet = () => getDialog('Idea');
const slider = () => within(sheet()).getByRole<HTMLInputElement>('slider', { name: 'Your level' });
const markKnown = () => within(sheet()).getByText('Mark known without a drill').closest('button')!;
const open = (id: string) => render(<IdeaSheet idea={ideaOfAny(id)} onClose={() => {}} onWord={() => {}} />);

/** A read that answers only when the test lets it: `answer` gives the real function's own answer. */
function late(name: 'listLevels' | 'getLevel'): { answer: () => void } {
  const real = repositories[name] as (...args: string[]) => Promise<unknown>;
  let answer = (): void => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  vi.spyOn(repositories, name).mockImplementation(((...args: string[]) => held.then(() => real(...args))) as never);
  return { answer: () => answer() };
}

beforeEach(async () => {
  await db.open();
  await Promise.all([db.meta.clear(), db.settings.clear(), db.grammarLevels.clear(), db.reviews.clear()]);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// each has an idea under it that is not solid, since no level is stored
describe.each([
  ['Greek', 'case-genitive'],
  ['Hebrew', 'he-final-forms'],
])('the level slider of a %s idea waits for the levels', (_, id) => {
  const need = () => ideaOfAny(ideaOfAny(id).needs[0]!);

  it('a slide as soon as it is enabled is asked about, and writes nothing before he answers', async () => {
    const levels = late('listLevels');
    open(id);
    // the passage is in, so nothing but the levels is left for the slider to wait on; they answer a moment after
    await waitFor(() => expect(within(sheet()).queryByTestId('idea-loading')).toBeNull());
    setTimeout(levels.answer, 300);
    await waitFor(() => expect(slider()).toBeEnabled());
    fireEvent.change(slider(), { target: { value: '1' } });
    const asked = await screen.findByRole('alertdialog');
    expect(asked.textContent).toContain(`first?`);
    expect(need().id).not.toBe(id);
    expect(await db.grammarLevels.get(id)).toBeUndefined();
  });

  it.each(['listLevels', 'getLevel'] as const)('is disabled, shows no stop as his level and offers no Mark known until %s answers', async (name) => {
    const read = late(name);
    open(id);
    await waitFor(() => expect(within(sheet()).queryByTestId('idea-loading')).toBeNull());
    // a real-time wait: the other reads have their time, and the held one must enable nothing
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(slider()).toBeDisabled();
    expect(slider().getAttribute('aria-valuetext')).toBe('');
    expect(within(sheet()).getByTestId('level-stops').querySelector('.text-accent')).toBeNull();
    expect(markKnown()).toBeDisabled();
    read.answer();
    await waitFor(() => expect(slider()).toBeEnabled());
    expect(slider().getAttribute('aria-valuetext')).toBe('Not yet');
    expect(within(sheet()).getByTestId('level-stops').querySelector('.text-accent')?.textContent).toBe('Not yet');
    expect(markKnown()).toBeEnabled();
  });

  it.each(['listLevels', 'getLevel'] as const)('lets him try when %s fails', async (name) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(repositories, name).mockRejectedValue(new Error('the store is closed'));
    open(id);
    await waitFor(() => expect(slider()).toBeEnabled());
    fireEvent.change(slider(), { target: { value: '1' } });
    // the levels that could be read still ask him first
    if (name === 'getLevel') fireEvent.click(await screen.findByRole('button', { name: 'Stay here' }));
    await waitFor(async () => expect((await db.grammarLevels.get(id))?.level).toBe('frontier'));
  });
});

// mw-fi2wq9i.74: useLiveQuery throws a rejected query into render, so a read the sheet can live without that failed took the whole sheet down, lesson and all
describe('a read the idea sheet can live without fails', () => {
  const ID = 'case-genitive';

  beforeEach(async () => {
    // an idea put back to Not yet with its schedule row kept, so the kept line has something to say
    await db.grammarLevels.put({ id: ID, level: 'notYet', since: Date.now(), how: 'sheet' });
    await db.reviews.put({ kind: 'idea', id: ID, step: 0, due: Date.now(), lastWhen: Date.now(), lapses: 1, rights: 0 });
  });

  it.each([
    ['reviewsOf', ['Kept:']],
    ['getGreekPronunciation', []],
    ['getStudyResources', ['Read more', 'Ask for a grammar']],
    ['getGrammarBooks', ['Read more']],
    ['offeredShelfOf', ['Read more']],
  ] as const)('keeps the sheet and its lesson when %s fails', async (name, leftOut) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const read = vi.spyOn(repositories, name).mockRejectedValue(new Error('the store is closed'));
    open(ID);
    await waitFor(() => expect(read).toHaveBeenCalled());
    await waitFor(() => expect(slider()).toBeEnabled());
    // a real-time wait: the failed read has its time to reach render
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(within(sheet()).getByText('What it is')).toBeTruthy();
    expect(within(sheet()).getByTestId('idea-level').textContent).toContain('Not yet');
    for (const text of leftOut) expect(sheet().textContent).not.toContain(text);
  });
});

// mw-fi2wq9i.87: useSetting had no catch, so one failed read of a setting went into render of every component that reads one, and took the sheet with it
describe('one failed read of a setting', () => {
  it('keeps the Idea dialog and its lesson, and useSetting gives the default', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await setSetting(greekInterestSetting, '1');
    const read = vi.spyOn(db.settings, 'get').mockRejectedValue(new Error('the store is closed'));
    open('letter-alpha');
    await waitFor(() => expect(read).toHaveBeenCalled());
    const setting = renderHook(() => useSetting(greekInterestSetting));
    await waitFor(() => expect(setting.result.current).toBe(greekInterestSetting.parse(undefined)));
    // a real-time wait: the failed reads have their time to reach render
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(within(sheet()).getByText('What it is')).toBeTruthy();
  });
});

// mw-fi2wq9i.86: the Write it part of a letter's lesson is something the sheet can live without
describe('a read of the Write it part fails', () => {
  beforeEach(async () => {
    await setSetting(handwritingSetting, 'on');
  });

  it.each([
    ['getWriteProgress', false],
    ['getWhySeen', true],
    ['handwritingOn', false],
  ] as const)('keeps the Idea dialog and its lesson when %s fails', async (name, writeIt) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const read = vi.spyOn(repositories, name).mockRejectedValue(new Error('the store is closed'));
    open('letter-alpha');
    await waitFor(() => expect(read).toHaveBeenCalled());
    // a real-time wait: the failed read has its time to reach render
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(within(sheet()).getByText('What it is')).toBeTruthy();
    if (writeIt) {
      // only the Why line is left out: the part itself is drawn
      const part = await within(sheet()).findByTestId('lesson-write-it');
      expect(part.querySelectorAll('p')).toHaveLength(1);
    } else expect(within(sheet()).queryByTestId('lesson-write-it')).toBeNull();
  });
});
