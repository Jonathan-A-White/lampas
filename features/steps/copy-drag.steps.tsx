// features/steps/copy-drag.steps.tsx — runs features/copy-drag.feature (mw-fnvjof.17.418): drag to copy (src/copy/useCopyDrag.ts over src/kit/drag-select), the mark on the held range
// and the tap that sets the other end without a drag. The clipboard is a fake that keeps what was written; Romans 8 is the chapter.
// jsdom has no layout, so "the verse under his finger" is said to the page: document.elementsFromPoint, which the kit asks, answers with the verse the step drags to. The real
// hit-testing, the scroll at the edge and the next chapter are tests/e2e/copy-drag.spec.ts's.
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { FLOATING_TUTOR_LABEL } from '../../src/AskTutor';
import { DEVICE_KEY_STORAGE_KEY } from '../../src/config';
import { db } from '../../src/data/db';
import { setGreekInterest, setReaderView, setWeave } from '../../src/data/repositories';
import { ROW_MS } from '../../src/copy/useCopyHold';
import { clearBus } from '../../src/events/bus';
import { stopReading } from '../../src/speech/readAloud';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { seedHisWords } from '../../tests/support/his-words';
import { stayDownPastLongPress } from '../../tests/support/finger-down';
import { closeDatabase } from './close-database';

const hadElementsFromPoint = Object.getOwnPropertyDescriptor(document, 'elementsFromPoint');
const forgetFinger = () => {
  if (hadElementsFromPoint) Object.defineProperty(document, 'elementsFromPoint', hadElementsFromPoint);
  else delete (document as { elementsFromPoint?: unknown }).elementsFromPoint;
};

// The row stays ROW_MS (3 s) from its last touch, on the real clock, and a loaded host takes longer than that between two steps (features/steps/copy-hold.steps.tsx met it,
// mw-indx1x6.25). No scenario here waits for the row to go by itself, so its timer is held back for good: a timer set for ROW_MS never fires. Every other timer is the real one.
let rowTimers: { mockRestore: () => void } | null = null;
const holdRowOpen = () => {
  rowTimers?.mockRestore();
  const realSet = globalThis.setTimeout; // clock: the row's timer alone is held back; every other delay is the real timer
  rowTimers = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: TimerHandler, ms?: number, ...args: unknown[]) => { // clock: a timer set for ROW_MS is never started
    if (ms !== ROW_MS) return realSet(fn, ms, ...args);
    return realSet(() => undefined, 0);
  }) as unknown as typeof setTimeout); // clock: the type of the held-back setTimeout
};

afterAll(async () => {
  rowTimers?.mockRestore();
  rowTimers = null;
  forgetFinger();
  cleanup();
  stopReading();
  vi.unstubAllGlobals();
  await closeDatabase();
});

const user = userEvent.setup();
const PHONE_KEY = '00'.repeat(31) + '02';
let copied: string[] = [];

const squash = (s: string | null | undefined): string => (s ?? '').replace(/\s+/g, ' ').trim();
const lastCopied = (): string => {
  expect(copied.length).toBeGreaterThan(0);
  return copied[copied.length - 1];
};
const row = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-copy-row]');
const label = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-copy-live]');
const verseOf = (n: number) => document.querySelector<HTMLElement>(`[data-reader] [data-verse="${n}"]`)!;
const numberOf = (n: number) => verseOf(n).querySelector<HTMLElement>('[data-verse-number]')!;
const markedVerses = (): number[] => Array.from(document.querySelectorAll<HTMLElement>('[data-reader] [data-verse][data-held]')).map((el) => Number(el.dataset.verse));

async function open(): Promise<void> {
  forgetFinger();
  cleanup();
  stopReading();
  clearBus();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  window.localStorage.setItem(DEVICE_KEY_STORAGE_KEY, PHONE_KEY);
  window.history.replaceState(null, '', '/');
  stubChapterFetch();
  copied = [];
  Object.defineProperty(window.navigator, 'share', { configurable: true, value: undefined });
  Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { writeText: (text: string) => (copied.push(text), Promise.resolve()) } });
  Object.defineProperty(document, 'execCommand', { configurable: true, value: undefined });
  await db.open();
  await Promise.all([db.words.clear(), db.meta.clear(), db.settings.clear(), db.answers.clear(), db.readings.clear()]);
  await db.settings.put({ key: 'layout', value: 'paragraph' });
  await setGreekInterest(5);
  await setReaderView('english');
  await seedHisWords();
  await setWeave('off');
  holdRowOpen();
  render(<App />);
  await waitFor(() => expect(document.querySelectorAll('[data-verse]').length).toBeGreaterThan(0));
}

/** The finger goes down on verse `n`'s number and stays past the long press: the hold has taken and the finger is still down. */
const pressAndHold = async (n: number) => {
  const before = copied.length;
  await stayDownPastLongPress(() => user.pointer({ keys: '[MouseLeft>]', target: numberOf(n), coords: { clientX: 20, clientY: 100 } }));
  await waitFor(() => expect(copied.length).toBeGreaterThan(before));
};
/** The finger, still down, moves until verse `n` is under it. */
const dragTo = async (n: number) => {
  const under = verseOf(n);
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [under] });
  await user.pointer({ target: under, coords: { clientX: 20, clientY: 100 + 40 * n } });
};
const letGo = async () => {
  const before = copied.length;
  await user.pointer({ keys: '[/MouseLeft]' });
  await waitFor(() => expect(copied.length).toBeGreaterThan(before));
};
const holdNumber = async (_: unknown, n: number) => {
  await pressAndHold(n);
  await user.pointer({ keys: '[/MouseLeft]', target: numberOf(n) });
};
const holdAndDrag = async (_: unknown, from: number, to: number) => {
  await pressAndHold(from);
  await dragTo(to);
};
const tapOnRow = async (_: unknown, name: string) => {
  const before = copied.length;
  const button = await waitFor(() => within(row()!).getByRole('button', { name, exact: true }));
  await user.click(button);
  await waitFor(() => expect(copied.length).toBeGreaterThan(before));
};
const tapNumber = async (_: unknown, n: number) => {
  fireEvent.click(numberOf(n));
};
const rowSays = async (_: unknown, words: string) => {
  await waitFor(() => expect(squash(row()?.querySelector('[role="status"]')?.textContent)).toBe(words));
};
const clipboardHoldsLine = async (_: unknown, line: string) => {
  await waitFor(() => expect(lastCopied().split('\n')).toContain(line));
};
const markedAre = async (_: unknown, first: number, last: number) => {
  const wanted = Array.from({ length: last - first + 1 }, (_x, i) => first + i);
  await waitFor(() => expect(markedVerses()).toEqual(wanted));
};
const noVerseView = () => {
  expect(screen.queryByRole('region', { name: 'Verse view' })).toBeNull();
};

const feature = await loadFeature('features/copy-drag.feature');

describeFeature(feature, ({ Scenario }) => {
  Scenario('The held verse is marked in the text while the row is up', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8 in Paragraph layout', open);
    When('he holds the number of verse {int}', holdNumber);
    Then('the row says {string}', rowSays);
    And('the verses marked in the text are {int} to {int}', markedAre);
  });

  Scenario('An end of the row moves the mark with the copy', ({ Given, When, And, Then }) => {
    Given('Lampas is opened on Romans 8 in Paragraph layout', open);
    When('he holds the number of verse {int}', holdNumber);
    And('he taps {string} on the row', tapOnRow);
    Then('the row says {string}', rowSays);
    And('the verses marked in the text are {int} to {int}', markedAre);
  });

  Scenario('A drag down from the held verse names and marks the range while his finger is down', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8 in Paragraph layout', open);
    When('he holds the number of verse {int} and, without lifting, drags to verse {int}', holdAndDrag);
    Then('the label of the drag reads {string}', async (_, words: string) => {
      await waitFor(() => expect(squash(label()?.textContent)).toBe(words));
    });
    And('the verses marked in the text are {int} to {int}', markedAre);
    And('the row is not drawn while he drags', async () => {
      expect(row()).toBeNull();
      // the finger lifts, so the next scenario begins with none down
      await letGo();
    });
  });

  Scenario('Letting go copies the range and the row says so', ({ Given, When, And, Then }) => {
    Given('Lampas is opened on Romans 8 in Paragraph layout', open);
    When('he holds the number of verse {int} and, without lifting, drags to verse {int}', holdAndDrag);
    And('he lets go', letGo);
    Then("the phone's clipboard holds the line {string}", clipboardHoldsLine);
    And("the phone's clipboard holds the passage text numbered {string}, {string} and {string}", (_, a: string, b: string, c: string) => {
      const text = lastCopied().split('\n')[0];
      expect(text.startsWith(a)).toBe(true);
      expect(text).toContain(` ${b}`);
      expect(text).toContain(` ${c}`);
      expect(text).not.toMatch(/(^| )(12|16) /);
    });
    And('the row says {string}', rowSays);
    And('the row marks no end', () => {
      expect(row()!.querySelectorAll('button[aria-pressed="true"]')).toHaveLength(0);
      expect(row()!.querySelectorAll('button[aria-pressed="false"]').length).toBeGreaterThan(1);
    });
    And('the verses marked in the text are {int} to {int}', markedAre);
    And('the label of the drag is gone', () => {
      expect(label()).toBeNull();
    });
    And('the Verse view is not open', noVerseView);
  });

  Scenario('A drag up copies the range that ends at the held verse', ({ Given, When, And, Then }) => {
    Given('Lampas is opened on Romans 8 in Paragraph layout', open);
    When('he holds the number of verse {int} and, without lifting, drags to verse {int}', holdAndDrag);
    And('he lets go', letGo);
    Then("the phone's clipboard holds the line {string}", clipboardHoldsLine);
    And('the row says {string}', rowSays);
    And('the verses marked in the text are {int} to {int}', markedAre);
  });

  Scenario('A drag that comes back to the held verse copies the verse alone', ({ Given, When, And, Then }) => {
    Given('Lampas is opened on Romans 8 in Paragraph layout', open);
    When('he holds the number of verse {int} and, without lifting, drags to verse {int}', holdAndDrag);
    And('he drags on to verse {int}', (_, n: number) => dragTo(n));
    And('he lets go', letGo);
    Then("the phone's clipboard holds the line {string}", clipboardHoldsLine);
    And('the row says {string}', rowSays);
  });

  Scenario('An end of the row after a drag copies from the held verse again', ({ Given, When, And, Then }) => {
    Given('Lampas is opened on Romans 8 in Paragraph layout', open);
    When('he holds the number of verse {int} and, without lifting, drags to verse {int}', holdAndDrag);
    And('he lets go', letGo);
    And('he taps {string} on the row', tapOnRow);
    Then("the phone's clipboard holds the line {string}", clipboardHoldsLine);
    And('the row says {string}', rowSays);
  });

  Scenario("Without dragging, a tap on a later verse's number while the row is up copies as far as that verse", ({ Given, When, And, Then }) => {
    Given('Lampas is opened on Romans 8 in Paragraph layout', open);
    When('he holds the number of verse {int}', holdNumber);
    And('he taps the number of verse {int}', tapNumber);
    Then("the phone's clipboard holds the line {string}", clipboardHoldsLine);
    And('the row says {string}', rowSays);
    And('the verses marked in the text are {int} to {int}', markedAre);
    And('the Verse view is not open', noVerseView);
  });

  Scenario("Without dragging, a tap on an earlier verse's number copies from that verse to the held one", ({ Given, When, And, Then }) => {
    Given('Lampas is opened on Romans 8 in Paragraph layout', open);
    When('he holds the number of verse {int}', holdNumber);
    And('he taps the number of verse {int}', tapNumber);
    Then("the phone's clipboard holds the line {string}", clipboardHoldsLine);
    And('the row says {string}', rowSays);
  });

  Scenario('With no row up a tap on a verse number opens the Verse view, as before', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Romans 8 in Paragraph layout', open);
    When('he taps the number of verse {int}', tapNumber);
    Then('the Verse view is open', async () => {
      expect(await screen.findByRole('region', { name: 'Verse view' })).toBeInTheDocument();
    });
    And('nothing was copied', () => {
      expect(copied).toEqual([]);
    });
  });

  Scenario('The mark goes with the row', ({ Given, When, And, Then }) => {
    Given('Lampas is opened on Romans 8 in Paragraph layout', open);
    When('he holds the number of verse {int}', holdNumber);
    And('the row is closed by the question mark', async () => {
      await waitFor(() => expect(markedVerses()).toEqual([13]));
      fireEvent.click(await screen.findByRole('button', { name: FLOATING_TUTOR_LABEL }));
      await waitFor(() => expect(row()).toBeNull());
    });
    Then('no verse is marked in the text', async () => {
      await waitFor(() => expect(markedVerses()).toEqual([]));
    });
  });
});
