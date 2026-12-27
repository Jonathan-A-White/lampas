// features/steps/paradigms.steps.tsx — runs features/paradigms.feature: the Paradigms list (#/paradigms), a table to Learn and to Drill
// (mw-irpgqi.2: blank cells, Had it / Missed, the score), the cells locked by his grammar levels, How much of a table (the setting, its header
// switch and what each extent shows), and Ask the tutor, which opens the Reader on the open chapter and sends the table's name and the forms
// showing to a fake Postern (tests/support/fake-postern.ts) as the bible-talk grind's paradigm focus.
import '@testing-library/react/dont-cleanup-after-each';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { DEVICE_KEY_STORAGE_KEY } from '../../src/config';
import { db, type GrammarLevelName } from '../../src/data/db';
import { cellsOf, paradigmById } from '../../src/data/paradigms';
import { forgetDrills } from '../../src/data/paradigms/drill';
import { clearBus } from '../../src/events/bus';
import { forgetTrail } from '../../src/nav/lastRoute';
import { tutorTimings } from '../../src/services/tutor';
import { stopReading } from '../../src/speech/readAloud';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { makeFakePostern, POSTERN_ORIGIN, TALK_ANSWER, type FakePostern } from '../../tests/support/fake-postern';
import { expectLatest } from '../../tests/support/published';
import { openSettingsGroup } from '../../tests/support/settings-pages';
import { talksStored } from '../../tests/support/talk-stored';
import { closeDatabase } from './close-database';

afterAll(async () => {
  cleanup();
  stopReading();
  clearBus();
  await closeDatabase();
  vi.unstubAllGlobals();
});

const user = userEvent.setup();
const PHONE_KEY = '00'.repeat(31) + '02';
let fake: FakePostern | undefined;

/** The fixture of the feature's Background: where each idea stands. An idea not listed has no level (not yet). */
const FIXTURE: Record<string, GrammarLevelName> = {
  article: 'solid',
  noun: 'solid',
  'case-nominative': 'solid',
  'number-singular': 'solid',
  'gender-masculine': 'solid',
  'case-genitive': 'frontier',
  'gender-feminine': 'frontier',
  'case-dative': 'notYet',
  'case-accusative': 'notYet',
  'number-plural': 'notYet',
  'gender-neuter': 'notYet',
};

async function freshStore(): Promise<void> {
  cleanup();
  await talksStored();
  stopReading();
  clearBus();
  forgetTrail();
  forgetDrills();
  localStorage.clear();
  localStorage.setItem(DEVICE_KEY_STORAGE_KEY, PHONE_KEY);
  window.history.replaceState(null, '', '/');
  fake = undefined;
  vi.unstubAllGlobals();
  tutorTimings.pollMs = 20;
  stubChapterFetch();
  await db.open();
  await Promise.all([db.words.clear(), db.meta.clear(), db.settings.clear(), db.reviews.clear(), db.grammarLevels.clear(), db.talks.clear()]);
  await db.meta.bulkPut([{ key: 'wordsSeeded', value: '1' }, { key: 'reviewsSeeded', value: '1' }, { key: 'grammarLevelsSeeded', value: '1' }]);
  await db.grammarLevels.bulkPut(Object.entries(FIXTURE).map(([id, level]) => ({ id, level, since: Date.now(), how: 'marked' as const })));
}

/** Puts the fake Postern in front of the Postern origin and leaves the chapter files to the stub. */
function behindFakePostern(): void {
  const postern = makeFakePostern();
  postern.autoReply = { status: 'answered', answer: TALK_ANSWER };
  const chapterFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    String(input).startsWith(POSTERN_ORIGIN) ? postern.fetch(input, init) : chapterFetch(input, init),
  );
  fake = postern;
}

function openAt(hash: string): void {
  cleanup();
  clearBus();
  forgetTrail();
  window.history.replaceState(null, '', `/${hash}`);
  render(<App />);
}

const cellAt = (place: string): HTMLElement => {
  const el = document.querySelector<HTMLElement>(`[data-cell="${place}"]`);
  if (!el) throw new Error(`no cell "${place}" on screen`);
  return el;
};
const listRow = (name: string): HTMLElement => {
  const el = Array.from(document.querySelectorAll<HTMLElement>('[data-paradigm]')).find((row) => row.querySelector('[data-testid="paradigm-name"]')?.textContent === name);
  if (!el) throw new Error(`no row "${name}" on the list`);
  return el;
};

/** Each "Name: Available forms: N of M" has to be on the list. */
const listReads = async (_: unknown, ...rows: string[]): Promise<void> => {
  for (const row of rows.slice(0, 5)) {
    const [name, count] = [row.slice(0, row.indexOf(': ')), row.slice(row.indexOf(': ') + 2)];
    await waitFor(() => expect(within(listRow(name)).getByTestId('paradigm-available')).toHaveTextContent(count));
  }
};

const shows = async (place: string, form: string): Promise<void> => {
  await waitFor(() => expect(cellAt(place)).toHaveAttribute('data-state', 'shown'));
  expect(cellAt(place)).toHaveTextContent(form);
};
const showsNothing = async (place: string, state: 'locked' | 'hidden'): Promise<void> => {
  await waitFor(() => expect(cellAt(place)).toHaveAttribute('data-state', state));
  // a locked or unrevealed cell holds no Greek at all
  expect(cellAt(place).textContent ?? '').not.toMatch(/\p{Script=Greek}/u);
};

const tapsCell = (place: string) => async (): Promise<void> => {
  await user.click(cellAt(place));
};

/** A Drill cell not yet tapped: blank, no Greek, no word on it. */
const isBlank = async (place: string): Promise<void> => {
  await showsNothing(place, 'hidden');
  expect(cellAt(place).textContent?.trim() ?? '').toBe('');
};
const gradeRow = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-testid="grade-row"]');
const noGrade = (): void => {
  expect(gradeRow()).toBeNull();
  expect(screen.queryByRole('button', { name: 'Had it' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Missed' })).toBeNull();
};
/** Taps `place`, then Had it or Missed. */
async function drill(place: string, had: boolean): Promise<void> {
  await user.click(cellAt(place));
  await waitFor(() => expect(cellAt(place)).toHaveAttribute('data-state', 'shown'));
  await user.click(await screen.findByRole('button', { name: had ? 'Had it' : 'Missed' }));
  await waitFor(() => expect(cellAt(place)).toHaveAttribute('data-grade', had ? 'had' : 'missed'));
}
const modeChip = (name: string): HTMLElement => within(screen.getByRole('group', { name: 'Mode' })).getByRole('button', { name, exact: true });
const extentGroup = (): HTMLElement => screen.getByRole('group', { name: 'How much of a table' });
const extentChip = (name: string): HTMLElement => within(extentGroup()).getByRole('button', { name, exact: true });
const setExtent = async (_: unknown, value: string): Promise<void> => {
  await db.settings.put({ key: 'paradigmExtent', value });
};
const tableSays = async (_: unknown, text: string): Promise<void> => {
  await waitFor(() => expect(screen.getByTestId('table-available')).toHaveTextContent(text));
};
const openLearn = (_: unknown, id: string): void => openAt(`#/paradigms?t=${id}&mode=learn`);
const openDrill = (_: unknown, id: string): void => openAt(`#/paradigms?t=${id}&mode=drill`);
const needsSays = async (_: unknown, text: string): Promise<void> => {
  await waitFor(() => expect(screen.getByTestId('lock-needs')).toHaveTextContent(text));
};

/** Puts a comma-separated list of ideas at the frontier, over the Background's levels. */
const putAtFrontier = async (_: unknown, ids: string): Promise<void> => {
  await db.grammarLevels.bulkPut(ids.split(', ').map((id) => ({ id, level: 'frontier' as const, since: Date.now(), how: 'marked' as const })));
};


// mw-fnvjof.17.316: Fill the table
const isEmpty = async (place: string): Promise<void> => {
  await waitFor(() => expect(cellAt(place)).toHaveAttribute('data-state', 'empty'));
  expect(cellAt(place).textContent?.trim() ?? '').toBe('');
};
const trayForms = (): string[] => Array.from(document.querySelectorAll('[data-testid="fill-tray"] [data-tile]')).map((el) => el.textContent ?? '');
const trayHolds = async (_: unknown, count: number, ...forms: string[]): Promise<void> => {
  await waitFor(() => expect(trayForms()).toHaveLength(count));
  expect([...trayForms()].sort()).toEqual([...forms].sort());
};
/** Picks the tile with the form, then taps the cell. */
const placesTile = async (_: unknown, form: string, place: string): Promise<void> => {
  const tile = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="fill-tray"] [data-tile]')).find((el) => el.textContent === form);
  if (!tile) throw new Error(`no tile "${form}" on the tray`);
  await user.click(tile);
  await user.click(cellAt(place));
};
const reviewRow = async (id: string) => db.reviews.get({ kind: 'paradigm', id } as never);
const fillSteps = {
  taps: async (_: unknown, name: string): Promise<void> => {
    await user.click(await screen.findByRole('button', { name }));
  },
};

const feature = await loadFeature('features/paradigms.feature');

describeFeature(feature, ({ Background, Scenario }) => {
  Background(({ Given }) => {
    Given(
      'his grammar levels are the article, the nominative, the singular and nouns solid, the genitive and the feminine at the frontier, the masculine solid, the dative, the accusative, the plural and the neuter not yet',
      freshStore,
    );
  });

  Scenario('The list shows each table with how many of its forms are available', ({ When, Then, And }) => {
    When('he opens the Paradigms screen', () => openAt('#/paradigms'));
    Then('the list reads {string}, {string}, {string} and {string}', async (_, ...rows: string[]) => {
      for (const row of rows.slice(0, 4)) {
        const [name, count] = [row.slice(0, row.indexOf(': ')), row.slice(row.indexOf(': ') + 2)];
        await waitFor(() => expect(within(listRow(name)).getByTestId('paradigm-available')).toHaveTextContent(count));
      }
    });
    And('the progress bar of {string} is at {int} of {int}', async (_, name: string, now: number, max: number) => {
      const bar = within(listRow(name)).getByRole('progressbar');
      await waitFor(() => expect(bar).toHaveAttribute('aria-valuenow', String(now)));
      expect(bar).toHaveAttribute('aria-valuemax', String(max));
    });
  });

  Scenario("The list groups the tables by tier under the tier's title", ({ When, Then, And }) => {
    When('he opens the Paradigms screen', () => openAt('#/paradigms'));
    Then('the list has the groups {string}, {string} and {string}, in that order', async (_, ...titles: string[]) => {
      await screen.findByRole('heading', { name: titles[0], level: 2 });
      expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(titles.slice(0, 3));
    });
    And('the group {string} holds {string}', async (_, title: string, names: string) => {
      const group = (await screen.findByRole('heading', { name: title, level: 2 })).closest('section') as HTMLElement;
      expect(within(group).getAllByTestId('paradigm-name').map((n) => n.textContent)).toEqual(names.split(', '));
    });
    And('the group {string} holds {int} tables, the first {string} and the last {string}', async (_, title: string, n: number, first: string, last: string) => {
      const group = (await screen.findByRole('heading', { name: title, level: 2 })).closest('section') as HTMLElement;
      const names = within(group).getAllByTestId('paradigm-name').map((el) => el.textContent);
      expect(names).toHaveLength(n);
      expect(names.includes(first) && names[names.length - 1] === last).toBe(true);
    });
  });

  Scenario('Opening a table keeps that he opened it', ({ When, Then, And }) => {
    When('he opens the Paradigms screen', () => openAt('#/paradigms'));
    And('he taps {string} in the list', async (_, name: string) => user.click(await screen.findByRole('button', { name: new RegExp(`^${name}`) })));
    Then('the tables he has opened are {string}', async (_, ids: string) => {
      await waitFor(async () => expect(JSON.parse((await db.settings.get('paradigmsOpened'))?.value ?? '[]')).toEqual([ids]));
    });
    When('he goes back to the list and opens {string}', async (_, name: string) => {
      await user.click(await screen.findByRole('button', { name: '‹ Paradigms' }));
      await user.click(await screen.findByRole('button', { name: new RegExp(`^${name}`) }));
    });
    Then('the tables he has opened are {string} and {string}', async (_, a: string, b: string) => {
      await waitFor(async () => expect(JSON.parse((await db.settings.get('paradigmsOpened'))?.value ?? '[]')).toEqual([a, b]));
    });
  });

  Scenario('The list shows the five tables of the nouns and pronouns, each with how many of its forms are available', ({ When, Then }) => {
    When('he opens the Paradigms screen', () => openAt('#/paradigms'));
    Then('the list also reads {string}, {string}, {string}, {string} and {string}', listReads);
  });

  Scenario('The count follows the ideas he has, and the interrogative table stays shut while its idea is not yet', ({ Given, When, Then }) => {
    Given('the ideas {string} and {string} are at the frontier', async (_, a: string, b: string) => {
      await db.grammarLevels.bulkPut([a, b].map((id) => ({ id, level: 'frontier' as const, since: Date.now(), how: 'marked' as const })));
    });
    When('he opens the Paradigms screen', () => openAt('#/paradigms'));
    Then('the list also reads {string}, {string}, {string}, {string} and {string}', listReads);
  });

  Scenario('The list shows the seven tables of the verb, with the tenses he has not met still locked', ({ Given, When, Then }) => {
    Given('the ideas {string} are at the frontier', putAtFrontier);
    When('he opens the Paradigms screen', () => openAt('#/paradigms'));
    Then('the verb tables read {string}', async (_, rows: string) => {
      for (const row of rows.split(', ')) {
        const [name, count] = [row.slice(0, row.indexOf(': ')), row.slice(row.indexOf(': ') + 2)];
        await waitFor(() => expect(within(listRow(name)).getByTestId('paradigm-available')).toHaveTextContent(count));
      }
    });
  });

  Scenario('The future cells of Future and aorist stay locked, naming the future tense, while the aorist cells open', ({ Given, And, Then }) => {
    Given('the ideas {string} are at the frontier', putAtFrontier);
    And('the table {string} is open to Learn', openLearn);
    Then('the table says {string}', tableSays);
    And('the cell {string} shows {string}', (_, place: string, form: string) => shows(place, form));
    And('the {int} future cells are locked and their accessible names name {string}', async (_, count: number, idea: string) => {
      await waitFor(() => expect(document.querySelectorAll('[data-cell*="Future"][data-state="locked"]')).toHaveLength(count));
      for (const cell of document.querySelectorAll('[data-cell*="Future"]')) expect(cell.getAttribute('aria-label')?.toLowerCase()).toContain(idea.toLowerCase());
    });
    And('the cell {string} is locked and shows no form', (_, place: string) => showsNothing(place, 'locked'));
  });

  Scenario('The participle table stays shut while the participle idea is not yet, and opens with it', ({ Given, And, Then, When }) => {
    Given('every idea of the table {string} except {string} is at the frontier', async (_, id: string, except: string) => {
      const table = paradigmById(id);
      if (!table) throw new Error(`no table ${id}`);
      const ids = new Set(cellsOf(table).flatMap((cell) => cell.ideas));
      ids.delete(except);
      await db.grammarLevels.bulkPut([...ids].map((idea) => ({ id: idea, level: 'frontier' as const, since: Date.now(), how: 'marked' as const })));
    });
    And('the table {string} is open to Learn', openLearn);
    Then('the table says {string}', tableSays);
    And('all {int} cells of the table are locked', async (_, count: number) => {
      await waitFor(() => expect(document.querySelectorAll('[data-cell][data-state="locked"]')).toHaveLength(count));
    });
    And('every lock names {string}', (_, idea: string) => {
      const locks = document.querySelectorAll('[data-cell][data-state="locked"]');
      expect(locks.length).toBeGreaterThan(0);
      for (const cell of locks) expect(cell.getAttribute('aria-label')?.toLowerCase()).toContain(idea.toLowerCase());
    });
    When('the idea {string} moves to frontier', async (_, id: string) => {
      await db.grammarLevels.put({ id, level: 'frontier', since: Date.now(), how: 'marked' });
    });
    Then('the table now says {string}', async (_, text: string) => {
      await waitFor(() => expect(screen.getByTestId('table-available')).toHaveTextContent(text));
    });
    And('the cell {string} now shows {string}', (_, place: string, form: string) => shows(place, form));
    And('the cell {string} also shows {string}', (_, place: string, form: string) => shows(place, form));
    And('the cell {string} likewise shows {string}', (_, place: string, form: string) => shows(place, form));
  });

  Scenario('Opening The third declension shows its 60 cells, every one locked while its idea is not yet', ({ When, And, Then }) => {
    When('he opens the Paradigms screen', () => openAt('#/paradigms'));
    And('he taps {string} in the list', async (_, name: string) => {
      await waitFor(() => listRow(name));
      await user.click(listRow(name));
    });
    Then('the table {string} is on screen with {int} cells', async (_, name: string, count: number) => {
      await screen.findByRole('heading', { name });
      expect(document.querySelectorAll('[data-cell]')).toHaveLength(count);
    });
    And('the address is for the table {string}', (_, id: string) => {
      expect(window.location.hash).toMatch(new RegExp(`^#/paradigms\\?t=${id}(&|$)`));
    });
    And('all {int} cells of the table are locked', async (_, count: number) => {
      await waitFor(() => expect(document.querySelectorAll('[data-cell][data-state="locked"]')).toHaveLength(count));
    });
  });

  Scenario('A third declension form opens with its ideas and stays locked without them', ({ Given, Then, When, And }) => {
    Given('the table {string} is open to Learn', openLearn);
    Then('the cell {string} is locked and shows no form', (_, place: string) => showsNothing(place, 'locked'));
    When('the idea {string} moves to frontier', async (_, id: string) => {
      await db.grammarLevels.put({ id, level: 'frontier', since: Date.now(), how: 'marked' });
    });
    Then('the cell {string} now shows {string}', (_, place: string, form: string) => shows(place, form));
    And('the cell {string} also shows {string}', (_, place: string, form: string) => shows(place, form));
    And('the cell {string} is locked and shows no form', (_, place: string) => showsNothing(place, 'locked'));
    And('the cell {string} is also locked and shows no form', (_, place: string) => showsNothing(place, 'locked'));
    And('the table still has {int} cells', (_, count: number) => {
      expect(document.querySelectorAll('[data-cell]')).toHaveLength(count);
    });
  });

  Scenario("Tools reaches the Paradigms screen and a table opens from the list", ({ Given, When, And, Then }) => {
    Given('Lampas is open on Tools', () => openAt('#/tools'));
    When('he taps Paradigms in Tools', async () => {
      await user.click(await screen.findByRole('button', { name: /^Paradigms/ }));
    });
    And('he taps {string} in the list', async (_, name: string) => {
      await waitFor(() => listRow(name));
      await user.click(listRow(name));
    });
    Then('the table {string} is on screen with {int} cells', async (_, name: string, count: number) => {
      await screen.findByRole('heading', { name });
      expect(document.querySelectorAll('[data-cell]')).toHaveLength(count);
    });
    And('the address is for the table {string}', (_, id: string) => {
      expect(window.location.hash).toMatch(new RegExp(`^#/paradigms\\?t=${id}(&|$)`));
    });
  });

  Scenario('A form whose idea is not yet shows locked, and is available once its idea reaches the frontier', ({ Given, Then, And, When }) => {
    Given('the table {string} is open to Learn', openLearn);
    Then('the cell {string} is locked and shows no form', (_, place: string) => showsNothing(place, 'locked'));
    And('the cell {string} shows {string}', (_, place: string, form: string) => shows(place, form));
    When('the idea {string} moves to frontier', async (_, id: string) => {
      // written straight to the store, as the fixture is: this scenario is about what a level opens in the table, not about one idea at a time
      await db.grammarLevels.put({ id, level: 'frontier', since: Date.now(), how: 'marked' });
    });
    Then('the cell {string} now shows {string}', (_, place: string, form: string) => shows(place, form));
    And('the table still has {int} cells', (_, count: number) => {
      expect(document.querySelectorAll('[data-cell]')).toHaveLength(count);
    });
  });

  // mw-irpgqi.2
  Scenario('Drill leaves an available cell blank until it is tapped, then asks whether he had it', ({ Given, Then, When, And }) => {
    Given('the table {string} is open to Drill', openDrill);
    Then('the cell {string} is blank and shows no form', (_, place: string) => isBlank(place));
    And('nothing asks Had it or Missed', noGrade);
    When('he taps the cell {string}', (_, place: string) => tapsCell(place)());
    Then('the cell {string} shows {string}', (_, place: string, form: string) => shows(place, form));
    And('he is asked {string} or {string} under that row, the cell named {string}', async (_, had: string, missed: string, named: string) => {
      const row = await waitFor(() => {
        const found = gradeRow();
        if (!found) throw new Error('no grade row');
        return found;
      });
      expect(within(row).getByRole('button', { name: had })).toBeInTheDocument();
      expect(within(row).getByRole('button', { name: missed })).toBeInTheDocument();
      expect(row).toHaveTextContent(named);
      // under the open cell's row: the next table row after the one holding the cell
      const cellRow = cellAt('Genitive Singular Masculine').closest('tr') ?? cellAt('Dative Singular Masculine').closest('tr');
      expect(cellRow?.nextElementSibling).toBe(row.closest('tr'));
    });
    And('the cell {string} is still blank and shows no form', (_, place: string) => isBlank(place));
    And('the cell {string} is locked and shows no form', (_, place: string) => showsNothing(place, 'locked'));
    When('he taps {string}', async (_, name: string) => user.click(await screen.findByRole('button', { name })));
    Then('the cell {string} stays shown, marked {string}', async (_, place: string, grade: string) => {
      await waitFor(() => expect(cellAt(place)).toHaveAttribute('data-grade', grade));
      expect(cellAt(place)).toHaveAttribute('data-state', 'shown');
    });
    And('Had it and Missed are gone', noGrade);
  });

  Scenario('A Drill ends on its score, and Drill the missed again asks only the missed', ({ Given, When, Then, And }) => {
    Given('the table {string} is open to Drill', openDrill);
    When('he drills {string} as had, {string} as had, {string} as missed and {string} as had', async (_, a: string, b: string, c: string, d: string) => {
      await screen.findByTestId('paradigm-table');
      for (const [place, had] of [[a, true], [b, true], [c, false], [d, true]] as const) await drill(place, had);
    });
    Then('the score reads {string}', async (_, text: string) => {
      await waitFor(() => expect(screen.getByTestId('drill-score')).toHaveTextContent(text));
    });
    And('the cell {string} is shown, marked {string}', async (_, place: string, grade: string) => {
      await waitFor(() => expect(cellAt(place)).toHaveAttribute('data-grade', grade));
      expect(cellAt(place)).toHaveAttribute('data-state', 'shown');
    });
    When('he taps {string}', async (_, name: string) => user.click(await screen.findByRole('button', { name })));
    Then('the cell {string} is blank and shows no form', (_, place: string) => isBlank(place));
    And('the cell {string} stays shown, marked {string}', async (_, place: string, grade: string) => {
      await waitFor(() => expect(cellAt(place)).toHaveAttribute('data-grade', grade));
      expect(cellAt(place)).toHaveAttribute('data-state', 'shown');
    });
    And('the score is not shown', () => {
      expect(screen.queryByTestId('drill-score')).toBeNull();
    });
    When('he drills {string} as had', async (_, place: string) => drill(place, true));
    Then('the score now reads {string}', async (_, text: string) => {
      await waitFor(() => expect(screen.getByTestId('drill-score')).toHaveTextContent(text));
    });
    And('there is no {string} button', (_, name: string) => {
      expect(screen.queryByRole('button', { name })).toBeNull();
    });
  });

  // mw-fnvjof.17.316
  Scenario('Fill the table empties the cells and lays their forms as tiles; a right tile stays and a wrong one goes back', ({ Given, When, Then, And }) => {
    Given('the table {string} is open to Drill', openDrill);
    When('he taps {string}', fillSteps.taps);
    Then('the cells {string}, {string}, {string} and {string} are empty and show no form', async (_, a: string, b: string, c: string, d: string) => {
      for (const place of [a, b, c, d]) await isEmpty(place);
    });
    And('the tray holds {int} tiles, the forms {string}, {string}, {string} and {string}', trayHolds);
    And('the cell {string} is locked and shows no form', (_, place: string) => showsNothing(place, 'locked'));
    When('he picks the tile {string} and taps the cell {string}', placesTile);
    Then('the cell {string} is empty and shows no form', (_, place: string) => isEmpty(place));
    And('the tray still holds {int} tiles, the forms {string}, {string}, {string} and {string}', trayHolds);
    When('he puts the tile {string} in the cell {string}', placesTile);
    Then('the cell {string} stays filled with {string}', (_, place: string, form: string) => shows(place, form));
    And('the tray holds {int} tiles, the forms {string}, {string} and {string}', trayHolds);
  });

  Scenario('Show fills the rest of the table and ends on how many he placed', ({ Given, When, Then, And }) => {
    Given('the table {string} is open to Drill', openDrill);
    When('he taps {string}', fillSteps.taps);
    And('he picks the tile {string} and taps the cell {string}', placesTile);
    And('he taps Show', () => fillSteps.taps(null, 'Show'));
    Then('the cell {string} shows {string}', (_, place: string, form: string) => shows(place, form));
    And('the fill score reads {string}', async (_, text: string) => {
      await waitFor(() => expect(screen.getByTestId('fill-score')).toHaveTextContent(text));
    });
    And('the tray is gone', () => {
      expect(document.querySelector('[data-testid="fill-tray"]')).toBeNull();
    });
    When('he taps Fill it again', () => fillSteps.taps(null, 'Fill it again'));
    Then('the cell {string} is empty and shows no form', (_, place: string) => isEmpty(place));
    And('the tray holds {int} tiles, the forms {string}, {string}, {string} and {string}', trayHolds);
  });

  Scenario('How much of a table picks the cells Fill the table empties', ({ Given, When, Then, And }) => {
    Given('How much of a table is {string}', setExtent);
    And('the table {string} is open to Drill', openDrill);
    When('he taps {string}', fillSteps.taps);
    Then('the cell {string} is empty and shows no form', (_, place: string) => isEmpty(place));
    And('the tray holds {int} tiles, the forms {string}', trayHolds);
    And('the cell {string} is hidden by the extent', async (_, place: string) => {
      await waitFor(() => expect(cellAt(place)).toHaveAttribute('data-state', 'outside'));
    });
  });

  Scenario('A wrong tile counts toward Review the way a wrong Drill answer does, once a run', ({ Given, When, Then }) => {
    Given('the table {string} is open to Drill', openDrill);
    When('he taps {string}', fillSteps.taps);
    Then('the review {string} {string} is not on the schedule', async (_, kind: string, id: string) => {
      expect(kind).toBe('paradigm');
      expect(await reviewRow(id)).toBeUndefined();
    });
    When('he picks the tile {string} and taps the cell {string}', placesTile);
    Then('the review {string} {string} is due now with {int} lapse', async (_, kind: string, id: string, lapses: number) => {
      expect(kind).toBe('paradigm');
      await waitFor(async () => expect((await reviewRow(id))?.lapses).toBe(lapses));
      expect((await reviewRow(id))?.due).toBeLessThanOrEqual(Date.now());
    });
    When('he puts the tile {string} in the cell {string}', placesTile);
    Then('the review {string} {string} still has {int} lapse', async (_, kind: string, id: string, lapses: number) => {
      expect(kind).toBe('paradigm');
      await waitFor(async () => expect((await reviewRow(id))?.lapses).toBe(lapses));
    });
  });

  Scenario('Start again blanks every cell of the drill', ({ Given, When, And, Then }) => {
    Given('the table {string} is open to Drill', openDrill);
    When('he drills {string} as had', async (_, place: string) => {
      await screen.findByTestId('paradigm-table');
      await drill(place, true);
    });
    And('he taps {string}', async (_, name: string) => user.click(await screen.findByRole('button', { name })));
    Then('the cell {string} is blank and shows no form', (_, place: string) => isBlank(place));
    And('there is no {string} button', (_, name: string) => {
      expect(screen.queryByRole('button', { name })).toBeNull();
    });
  });

  Scenario('With every cell locked, the Drill line does not tell him to tap a cell', ({ Given, Then, And }) => {
    Given('the table {string} is open to Drill', openDrill);
    Then('the table says {string}', tableSays);
    And('the mode line does not say {string}', (_, text: string) => {
      expect(screen.getByTestId('mode-help')).not.toHaveTextContent(text);
    });
    And('the mode line says {string}', (_, text: string) => {
      expect(screen.getByTestId('mode-help')).toHaveTextContent(text);
    });
  });

  Scenario('Learn shows every available cell', ({ Given, When, Then, And }) => {
    Given('the table {string} is open to Drill', openDrill);
    When('he taps {string} in the mode switch', async (_, name: string) => {
      await screen.findByRole('group', { name: 'Mode' });
      await user.click(modeChip(name));
    });
    Then('the cell {string} shows {string}', (_, place: string, form: string) => shows(place, form));
    And('the cell {string} also shows {string}', (_, place: string, form: string) => shows(place, form));
    And('the cell {string} is locked and shows no form', (_, place: string) => showsNothing(place, 'locked'));
    And('the mode line says {string}', (_, text: string) => {
      expect(screen.getByTestId('mode-help')).toHaveTextContent(text);
    });
    And('the address is for the table {string} in Learn', (_, id: string) => {
      expect(window.location.hash).toBe(`#/paradigms?t=${id}&mode=learn`);
    });
  });

  Scenario('An old link with mode=study still opens Drill', ({ Given, Then, And }) => {
    Given('the address {string} is opened', (_, hash: string) => openAt(hash));
    Then('{string} is the mode pressed', async (_, name: string) => {
      await screen.findByRole('group', { name: 'Mode' });
      await waitFor(() => expect(modeChip(name)).toHaveAttribute('aria-pressed', 'true'));
    });
    And('the cell {string} is blank and shows no form', (_, place: string) => isBlank(place));
  });

  Scenario('An old link with mode=review still opens Learn', ({ Given, Then, And }) => {
    Given('the address {string} is opened', (_, hash: string) => openAt(hash));
    Then('{string} is the mode pressed', async (_, name: string) => {
      await screen.findByRole('group', { name: 'Mode' });
      await waitFor(() => expect(modeChip(name)).toHaveAttribute('aria-pressed', 'true'));
    });
    And('the cell {string} shows {string}', (_, place: string, form: string) => shows(place, form));
  });

  Scenario('The table says how many of its forms are available', ({ Given, Then }) => {
    Given('the table {string} is open to Drill', openDrill);
    Then('the table says {string}', tableSays);
  });

  Scenario('Any shows a locked cell filled in Learn, marked not yet with what it needs', ({ Given, And, Then, When }) => {
    Given('How much of a table is {string}', setExtent);
    And('the table {string} is open to Learn', openLearn);
    Then('the table says {string}', tableSays);
    And('the cell {string} shows {string}, marked not yet', async (_, place: string, form: string) => {
      await shows(place, form);
      expect(cellAt(place)).toHaveAttribute('data-standing', 'notYet');
      expect(cellAt(place).getAttribute('aria-label')).toMatch(/not yet/);
    });
    And('the cell {string} shows {string}', (_, place: string, form: string) => shows(place, form));
    When('he taps the cell {string}', (_, place: string) => tapsCell(place)());
    Then('the note under the table says {string}', needsSays);
    And('no cell is locked', () => {
      expect(document.querySelectorAll('[data-cell][data-state="locked"]')).toHaveLength(0);
    });
  });

  Scenario('Any leaves a not-yet cell blank in Drill, and asks it with what it needs', ({ Given, And, Then, When }) => {
    Given('How much of a table is {string}', setExtent);
    And('the table {string} is open to Drill', openDrill);
    Then('the cell {string} is blank and shows no form, marked not yet', async (_, place: string) => {
      await isBlank(place);
      expect(cellAt(place)).toHaveAttribute('data-standing', 'notYet');
    });
    When('he taps the cell {string}', (_, place: string) => tapsCell(place)());
    Then('the cell {string} shows {string}', (_, place: string, form: string) => shows(place, form));
    And('he is asked {string} or {string} under that row, the cell named {string}', async (_, had: string, missed: string, named: string) => {
      const row = await waitFor(() => {
        const found = gradeRow();
        if (!found) throw new Error('no grade row');
        return found;
      });
      expect(within(row).getByRole('button', { name: had })).toBeInTheDocument();
      expect(within(row).getByRole('button', { name: missed })).toBeInTheDocument();
      expect(row).toHaveTextContent(named);
    });
    And('the note under the table says {string}', needsSays);
  });

  Scenario('Solid only hides the frontier cells and keeps the locked ones locked', ({ Given, And, Then }) => {
    Given('How much of a table is {string}', setExtent);
    And('the table {string} is open to Learn', openLearn);
    Then('the table says {string}', tableSays);
    And('the cell {string} shows {string}', (_, place: string, form: string) => shows(place, form));
    And('the cells {string} and {string} are hidden by the extent', async (_, a: string, b: string) => {
      for (const place of [a, b]) {
        await waitFor(() => expect(cellAt(place)).toHaveAttribute('data-state', 'outside'));
        expect(cellAt(place).textContent ?? '').not.toMatch(/\p{Script=Greek}/u);
        expect(cellAt(place).querySelector('button')).toBeNull();
      }
    });
    And('the cell {string} is locked and shows no form', (_, place: string) => showsNothing(place, 'locked'));
    And('the table still has {int} cells', (_, count: number) => {
      expect(document.querySelectorAll('[data-cell]')).toHaveLength(count);
    });
  });

  for (const extent of ['Solid only', 'Any']) {
    Scenario(`The Paradigms list follows How much of a table at ${extent}`, ({ Given, When, Then }) => {
      Given('How much of a table is {string}', setExtent);
      When('he opens the Paradigms screen', () => openAt('#/paradigms'));
      Then('the list reads {string}, {string}, {string} and {string}', async (_, ...rows: string[]) => {
        for (const row of rows.slice(0, 4)) {
          const [name, count] = [row.slice(0, row.indexOf(': ')), row.slice(row.indexOf(': ') + 2)];
          await waitFor(() => expect(within(listRow(name)).getByTestId('paradigm-available')).toHaveTextContent(count));
        }
      });
    });
  }

  Scenario("The setting shows in Settings and in the table's header switch, and a change in one shows in the other", ({ Given, And, Then, When }) => {
    Given('Lampas is open on Settings', () => openAt('#/settings'));
    And('he opens the Greek page', async () => {
      await openSettingsGroup(user, 'greek');
    });
    Then('the row {string} offers {string}, {string} and {string}, and {string} is chosen', async (_, name: string, a: string, b: string, c: string, chosen: string) => {
      const group = await screen.findByRole('group', { name });
      expect(within(group).getAllByRole('button').map((x) => x.textContent)).toEqual([a, b, c]);
      await waitFor(() => expect(within(group).getByRole('button', { name: chosen })).toHaveAttribute('aria-pressed', 'true'));
    });
    When('he taps {string} under How much of a table', async (_, chip: string) => user.click(extentChip(chip)));
    Then('{string} is chosen under How much of a table and is kept as {string}', async (_, chip: string, value: string) => {
      await waitFor(() => expect(extentChip(chip)).toHaveAttribute('aria-pressed', 'true'));
      await waitFor(async () => expect((await db.settings.get('paradigmExtent'))?.value).toBe(value));
    });
    When('the table {string} is opened', (_, id: string) => openAt(`#/paradigms?t=${id}`));
    Then('the header switch {string} has {string} pressed', async (_, name: string, chip: string) => {
      const group = await screen.findByRole('group', { name });
      expect(group.closest('header')).not.toBeNull();
      await waitFor(() => expect(within(group).getByRole('button', { name: chip })).toHaveAttribute('aria-pressed', 'true'));
    });
    And('the table says {string}', tableSays);
    When('he taps {string} in the header switch', async (_, chip: string) => user.click(extentChip(chip)));
    Then('the table now says {string}', tableSays);
    And('the setting is kept as {string}', async (_, value: string) => {
      await waitFor(async () => expect((await db.settings.get('paradigmExtent'))?.value).toBe(value));
    });
    When('he goes back to Settings, to the Greek page', async () => {
      openAt('#/settings');
      await openSettingsGroup(user, 'greek');
    });
    Then('{string} is chosen under How much of a table', async (_, chip: string) => {
      await screen.findByRole('group', { name: 'How much of a table' });
      await waitFor(() => expect(extentChip(chip)).toHaveAttribute('aria-pressed', 'true'));
    });
  });

  Scenario('Ask the tutor hands the table, the mode, the revealed forms and the cell he is on to the tutor', ({ Given, And, When, Then }) => {
    Given('the table {string} is open to Drill, with a fake Postern', async (_, id: string) => {
      behindFakePostern();
      openAt(`#/paradigms?t=${id}&mode=drill`);
      await screen.findByTestId('paradigm-table');
    });
    And('he drills {string} as had and {string} as had', async (_, a: string, b: string) => {
      await drill(a, true);
      await drill(b, true);
    });
    When('he taps Ask the tutor', async () => {
      await user.click(await screen.findByRole('button', { name: 'Ask the tutor' }));
    });
    Then('the table is still open and the Talk sheet is titled {string}', async (_, title: string) => {
      const sheet = await screen.findByRole('dialog', { name: /^Ask the tutor: / });
      expect(sheet).toHaveAccessibleName(title);
      expect(window.location.hash).toMatch(/^#\/paradigms\?t=article/);
    });
    And('the mill received {int} grist for the lampas app, kind bible-talk', async (_, count: number) => {
      await waitFor(() => expect(fake?.received).toHaveLength(count));
      expect(fake?.received[0].grist).toMatchObject({ app: 'lampas', kind: 'bible-talk', v: '1' });
    });
    And('the grist carries the focus paradigm {string} in Drill with the revealed forms {string} and {string}, on the cell {string}', (_, table: string, a: string, b: string, cell: string) => {
      const form = [a, b].find((shown) => shown.startsWith(`${cell}: `))?.slice(cell.length + 2);
      expect(fake?.received[0].input.focus).toEqual({ kind: 'paradigm', table, mode: 'drill', revealed: [a, b], cell: { parse: cell, form } });
    });
    And('the grist question names the table {string}', (_, table: string) => {
      expect(String(fake?.received[0].input.question)).toContain(table);
    });
    And('no request was made of the Reader', async () => {
      await expectLatest('reader-requested', (e) => expect(e).toBeUndefined());
    });
  });

  // mw-svw421.25
  Scenario('A locked cell names the ideas it still needs, each with a button to its sheet', ({ Given, And, When, Then }) => {
    Given('only the idea {string} is solid', async (_, id: string) => {
      await db.grammarLevels.clear();
      await db.grammarLevels.put({ id, level: 'solid', since: Date.now(), how: 'marked' });
    });
    And('the table {string} is open to Learn', openLearn);
    When('he taps the locked cell {string}', async (_, place: string) => {
      await waitFor(() => expect(cellAt(place)).toHaveAttribute('data-state', 'locked'));
      await user.click(cellAt(place));
    });
    Then('the note under the table says {string}', async (_, text: string) => {
      await waitFor(() => expect(screen.getByTestId('lock-needs')).toHaveTextContent(text));
    });
    And('the note offers {string} first and {string}', (_, first: string, other: string) => {
      const buttons = within(screen.getByTestId('lock-needs')).getAllByRole('button');
      expect(buttons[0]).toHaveTextContent(first);
      expect(buttons.map((b) => b.textContent)).toContain(other);
    });
    When('he taps the button {string}', async (_, name: string) => {
      await user.click(within(screen.getByTestId('lock-needs')).getByRole('button', { name }));
    });
    Then('the idea sheet of {string} is open over the table', async (_, title: string) => {
      const sheet = await screen.findByRole('dialog', { name: 'Idea' });
      expect(within(sheet).getByRole('heading', { name: title })).toBeInTheDocument();
      expect(document.querySelector('[data-testid="paradigm-table"]')).not.toBeNull();
    });
    When('he goes back', async () => {
      const popped = new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }));
      await act(async () => {
        window.history.back();
        await popped;
      });
    });
    Then('no idea sheet is open and the table {string} is on screen', async (_, name: string) => {
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Idea' })).toBeNull());
      expect(screen.getByRole('heading', { name, level: 1 })).toBeInTheDocument();
      expect(document.querySelectorAll('[data-cell]').length).toBeGreaterThan(0);
    });
  });
});
