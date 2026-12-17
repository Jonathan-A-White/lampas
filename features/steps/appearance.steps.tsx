// features/steps/appearance.steps.tsx — runs features/appearance.feature: Theme, Text size and the two speech speeds in
// Settings. matchMedia is a fake phone colour scheme and speech synthesis the honest fake of tests/support/fake-speech.ts; what the pixels look like
// (dark palette, 44 px at every size) is proven at phone width in tests/e2e/appearance.spec.ts.
import '@testing-library/react/dont-cleanup-after-each';
import { act, render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import Dexie from 'dexie';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { THEME_COLORS } from '../../src/appearance/themes';
import { db } from '../../src/data/db';
import { clearBus, latest } from '../../src/events/bus';
import { forgetTrail } from '../../src/nav/lastRoute';
import { setSpeechRate, speak, stopSpeaking } from '../../src/speech/greek';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { stubSpeech, type FakeSynth, type FakeVoice } from '../../tests/support/fake-speech';
import { ensureSettingsGroup, openSettingsGroup, leaveSettings } from '../../tests/support/settings-pages';
import { openSettings } from '../../tests/unit/openSettings';
import { closeDatabase } from './close-database';
import { afterTurns } from '../../tests/support/turns';

const GREEK: FakeVoice = { lang: 'el-GR', name: 'Greek (Greece)' };
const ENGLISH: FakeVoice = { lang: 'en-US', name: 'English (US)' };
let synth: FakeSynth;

/** The phone's colour scheme: matchMedia answers for it and tells its listeners when it switches. */
let phoneIsDark = true;
const schemeListeners = new Set<(e: { matches: boolean }) => void>();
const fakeMatchMedia = (query: string) => ({
  media: query,
  get matches() {
    return query.includes('dark') ? phoneIsDark : query.includes('light') ? !phoneIsDark : false;
  },
  addEventListener: (_: string, l: (e: { matches: boolean }) => void) => schemeListeners.add(l),
  removeEventListener: (_: string, l: (e: { matches: boolean }) => void) => schemeListeners.delete(l),
});

const user = userEvent.setup();

const barColour = (): string | null | undefined => document.querySelector('meta[name="theme-color"]')?.getAttribute('content');
const pageTheme = (): string | undefined => document.documentElement.dataset.theme;
const textScale = (): number => Number.parseFloat(document.documentElement.style.getPropertyValue('--lp-scale'));

async function waitForReader(): Promise<void> {
  await screen.findByRole('heading', { name: 'Romans 8', level: 1 });
  await waitFor(() => expect(document.querySelectorAll('[data-verse]').length).toBeGreaterThan(0));
}

/** Nothing saved, the phone in `dark` or light, the reader open. With `slowMs` the settings store answers that many ms late
 * once the reader is up, as a loaded host does: Settings draws its heading before its controls (they wait for their saved values). */
async function openOnPhone(dark: boolean, slowMs = 0): Promise<void> {
  vi.restoreAllMocks();
  cleanup();
  clearBus();
  forgetTrail();
  localStorage.clear();
  vi.unstubAllGlobals();
  stubChapterFetch();
  phoneIsDark = dark;
  schemeListeners.clear();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.style.removeProperty('--lp-scale');
  document.head.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
  synth = stubSpeech([GREEK, ENGLISH]);
  vi.stubGlobal('matchMedia', fakeMatchMedia);
  setSpeechRate('english', 1);
  setSpeechRate('greek', 1);
  await db.open();
  await Promise.all([db.words.clear(), db.meta.clear(), db.settings.clear()]);
  window.history.replaceState(null, '', '/');
  render(<App />);
  await waitForReader();
  if (slowMs > 0) slowSettingsReads(slowMs);
  await openSettingsPage();
}

/** Every read of the settings table answers `ms` late until the next openOnPhone. */
function slowSettingsReads(ms: number): void {
  // the real read is made at once, so a live query still watches the table; only its answer is late
  const get = db.settings.get.bind(db.settings) as (key: string) => Promise<unknown>;
  vi.spyOn(db.settings, 'get').mockImplementation(((key: string) =>
    get(key).then((row) => new Dexie.Promise((resolve) => setTimeout(() => resolve(row), ms)))) as unknown as typeof db.settings.get);
}

// every run of the App's startup writes (src/data/startupWrites.ts, started with nobody waiting) is kept, so the file waits for them: one still running when the database is closed
// logs a closed-database trace, and one that lands late writes into the next scenario (mw-ar5k42b.31)
const startupRuns = vi.hoisted((): Promise<void>[] => []);
vi.mock('../../src/data/startupWrites', async (original) => {
  const real = await original<typeof import('../../src/data/startupWrites')>();
  return { ...real, startBackgroundWrites: () => { const run = real.startBackgroundWrites(); startupRuns.push(run); return run; } };
});

afterAll(async () => {
  await Promise.allSettled(startupRuns);
  vi.restoreAllMocks();
  cleanup();
  clearBus();
  vi.unstubAllGlobals();
  await afterTurns(); // a read the last screen began is answered before the database closes
  await closeDatabase();
});

async function openSettingsPage(): Promise<void> {
  // the Menu in the Reader's header, not through the whole chapter: a role query on `screen` for buttons walks every word of it (3 s, mw-5r3p30.555)
  const header = await waitFor(() => {
    const found = document.querySelector<HTMLElement>('[data-reader-top]');
    if (!found) throw new Error('the Reader header is not drawn yet');
    return found;
  });
  await openSettings(user, within(header));
  await openSettingsGroup(user, 'reading');
}
async function backToReader(): Promise<void> {
  await leaveSettings(user);
  await waitForReader();
}

/** A Settings control draws once its saved value is read, which can be after the heading: wait for the group, then the button. */
const choiceIn = async (group: string, label: string) => {
  await ensureSettingsGroup('reading');
  return within(await screen.findByRole('group', { name: group })).findByRole('button', { name: label });
};
const pickChoice = async (group: string, label: string) => user.click(await choiceIn(group, label));
const expectPressed = async (group: string, label: string) => {
  await ensureSettingsGroup('reading');
  await screen.findByRole('group', { name: group });
  await waitFor(() =>
    expect(within(screen.getByRole('group', { name: group })).getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true'),
  );
};
const slider = (name: string) => screen.getByRole('slider', { name });
const setSpeed = async (name: 'English speed' | 'Greek speed', value: string) => {
  await ensureSettingsGroup('listening');
  await screen.findByRole('slider', { name });
  fireEvent.change(slider(name), { target: { value } });
  // the start-up sync has already published the saved speeds: wait for this one
  await waitFor(() => expect(latest('rates-changed')?.rates[name === 'English speed' ? 'english' : 'greek']).toBe(Number(value)));
};
/** A finger on a speed slider: Chrome moves the thumb at touch-down (pointerdown, then input), then either lifts (pointerup) or starts a scroll (pointercancel). */
const touchSlider = async (name: 'English speed' | 'Greek speed', value: number, ends: 'lifts' | 'scrolls') => {
  await ensureSettingsGroup('listening');
  const input = slider(name);
  fireEvent.pointerDown(input);
  fireEvent.change(input, { target: { value: String(value) } });
  if (ends === 'lifts') fireEvent.pointerUp(input);
  else fireEvent.pointerCancel(input);
};
const greekSpeedIs = async (shown: number, kept: number) => {
  await ensureSettingsGroup('listening');
  await waitFor(() => expect(Number((slider('Greek speed') as HTMLInputElement).value)).toBe(shown));
  await waitFor(async () => expect(Number((await db.settings.get('rate.greek'))?.value)).toBe(kept));
};
const speedsAre = async (english: number, greek: number) => {
  await ensureSettingsGroup('listening');
  await waitFor(() => {
    expect(Number((slider('English speed') as HTMLInputElement).value)).toBe(english);
    expect(Number((slider('Greek speed') as HTMLInputElement).value)).toBe(greek);
    // and the speaker has been told: a button tapped next speaks at these
    expect(latest('rates-changed')?.rates).toEqual({ english, greek, hebrew: 1 });
  });
};

/** Back in the reader showing Greek (a verse's play button reads what is shown), taps the play button of verse 1 and
 * reads the rate the phone was told. */
async function greekRateOfAButton(): Promise<number> {
  await backToReader();
  if (document.querySelector('[data-reader]')?.getAttribute('data-view') !== 'greek') {
    // beside the view choice in the Reader's header, not through the whole chapter: a role query on `screen` for buttons walks every word of it (mw-5r3p30.555)
    const header = document.querySelector<HTMLElement>('[data-reader-top]') as HTMLElement;
    await user.click(await within(header).findByRole('button', { name: 'Greek' }));
    await waitFor(() => expect(document.querySelector('[data-reader]')?.getAttribute('data-view')).toBe('greek'));
  }
  const play = within(document.querySelector<HTMLElement>('[data-verse="1"]')!).getByRole('button', { name: 'Hear the verse' });
  const before = synth.spoken.length;
  await user.click(play);
  await waitFor(() => expect(synth.spoken.length).toBe(before + 1));
  const rate = synth.spoken[before].rate;
  expect(synth.spoken[before].lang).toBe('el-GR');
  stopSpeaking();
  await openSettingsPage();
  return rate;
}
function englishRate(): number {
  const before = synth.spoken.length;
  speak('Hello', 'test:english', 'english');
  expect(synth.spoken.length).toBe(before + 1);
  expect(synth.spoken[before].lang).toMatch(/^en/);
  stopSpeaking();
  return synth.spoken[before].rate;
}

const feature = await loadFeature('features/appearance.feature');

describeFeature(feature, ({ Scenario }) => {
  Scenario('Theme Phone follows a dark colour scheme and a light one', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on a phone whose colour scheme is dark, with nothing saved', () => openOnPhone(true));
    Then('the Theme in Settings is Phone', () => expectPressed('Theme', 'Phone'));
    And("the page follows the phone's colour scheme", () => waitFor(() => expect(pageTheme()).toBe('phone')));
    And('the browser bar colour is the dark one', () => waitFor(() => expect(barColour()).toBe(THEME_COLORS.dark)));
    When('the phone switches to a light colour scheme', () => {
      phoneIsDark = false;
      schemeListeners.forEach((l) => l({ matches: false }));
    });
    Then('the browser bar colour is the light one', () => waitFor(() => expect(barColour()).toBe(THEME_COLORS.light)));
    And("the page still follows the phone's colour scheme", () => waitFor(() => expect(pageTheme()).toBe('phone')));
  });

  Scenario('Theme Dark makes the reader dark whatever the phone says', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on a phone whose colour scheme is light, with nothing saved', () => openOnPhone(false));
    Then('the browser bar colour is the light one', () => waitFor(() => expect(barColour()).toBe(THEME_COLORS.light)));
    When('he sets Theme to Dark in Settings', () => pickChoice('Theme', 'Dark'));
    Then('the bus has heard the theme is dark', () => waitFor(() => expect(latest('theme-changed')?.theme).toBe('dark')));
    And('the page is dark', () => waitFor(() => expect(pageTheme()).toBe('dark')));
    And('the browser bar colour is the dark one', () => waitFor(() => expect(barColour()).toBe(THEME_COLORS.dark)));
    When('he sets Theme to Light in Settings', () => pickChoice('Theme', 'Light'));
    Then('the page is light', () => waitFor(() => expect(pageTheme()).toBe('light')));
    And('the browser bar colour is the light one', () => waitFor(() => expect(barColour()).toBe(THEME_COLORS.light)));
  });

  Scenario('Theme Sepia gives warm paper whatever the phone says, and Light and Dark still come back', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on a phone whose colour scheme is dark, with nothing saved', () => openOnPhone(true));
    When('he sets Theme to Sepia in Settings', () => pickChoice('Theme', 'Sepia'));
    Then('the bus has heard the theme is sepia', () => waitFor(() => expect(latest('theme-changed')?.theme).toBe('sepia')));
    And('the page is sepia', () => waitFor(() => expect(pageTheme()).toBe('sepia')));
    And('the browser bar colour is the sepia one', () => waitFor(() => expect(barColour()).toBe(THEME_COLORS.sepia)));
    When('he sets Theme to Light in Settings', () => pickChoice('Theme', 'Light'));
    Then('the page is light', () => waitFor(() => expect(pageTheme()).toBe('light')));
    And('the browser bar colour is the light one', () => waitFor(() => expect(barColour()).toBe(THEME_COLORS.light)));
    When('he sets Theme to Dark in Settings', () => pickChoice('Theme', 'Dark'));
    Then('the page is dark', () => waitFor(() => expect(pageTheme()).toBe('dark')));
    And('the browser bar colour is the dark one', () => waitFor(() => expect(barColour()).toBe(THEME_COLORS.dark)));
  });

  Scenario('Theme High contrast gives pure white on black whatever the phone says, and Light still comes back', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on a phone whose colour scheme is light, with nothing saved', () => openOnPhone(false));
    When('he sets Theme to High contrast in Settings', () => pickChoice('Theme', 'High contrast'));
    Then('the bus has heard the theme is contrast', () => waitFor(() => expect(latest('theme-changed')?.theme).toBe('contrast')));
    And('the page is high contrast', () => waitFor(() => expect(pageTheme()).toBe('contrast')));
    And('the browser bar colour is the high contrast one', () => waitFor(() => expect(barColour()).toBe(THEME_COLORS.contrast)));
    When('he sets Theme to Light in Settings', () => pickChoice('Theme', 'Light'));
    Then('the page is light', () => waitFor(() => expect(pageTheme()).toBe('light')));
    And('the browser bar colour is the light one', () => waitFor(() => expect(barColour()).toBe(THEME_COLORS.light)));
  });

  Scenario('Theme and Text size can be set on a loaded phone whose Settings draws its controls late', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on a phone whose colour scheme is light, with nothing saved, and Settings is slow to draw its controls', () =>
      openOnPhone(false, 400),
    );
    When('he sets Theme to Dark in Settings', () => pickChoice('Theme', 'Dark'));
    And('he sets Text size to Largest in Settings', () => pickChoice('Text size', 'Largest'));
    Then('the page is dark', () => waitFor(() => expect(pageTheme()).toBe('dark')));
    And('the Text size in Settings is Largest', () => expectPressed('Text size', 'Largest'));
  });

  Scenario('Text size Large makes the verse text larger and every tap target stays at least 44 px tall', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on a phone whose colour scheme is dark, with nothing saved', () => openOnPhone(true));
    Then('the Text size in Settings is Normal', () => expectPressed('Text size', 'Normal'));
    And("the page text is at 100% of the phone's size", () => waitFor(() => expect(textScale()).toBe(1)));
    When('he sets Text size to Large in Settings', () => pickChoice('Text size', 'Large'));
    Then('the bus has heard the text size is {int}', (_, percent: number) =>
      waitFor(() => expect(latest('text-size-changed')?.percent).toBe(percent)),
    );
    And("the page text has become {int}% of the phone's size", (_, percent: number) =>
      waitFor(() => expect(Math.round(textScale() * 100)).toBe(percent)),
    );
  });

  Scenario(
    'a slower Greek rate slows a Greek speaker button and leaves English at its own rate, and a slower English rate slows English only',
    ({ Given, When, Then, And }) => {
      Given('Lampas is opened on a phone whose colour scheme is dark, with nothing saved', () => openOnPhone(true));
      Then('the English speed in Settings is {number} and the Greek speed is {number}', (_, english: number, greek: number) => speedsAre(english, greek));
      When('he sets the Greek speed to {number} in Settings', (_, value: number) => setSpeed('Greek speed', String(value)));
      Then('the bus has heard the speeds are English {number} and Greek {number}', (_, english: number, greek: number) =>
        waitFor(() => expect(latest('rates-changed')?.rates).toEqual({ english, greek, hebrew: 1 })),
      );
      And('a Greek speaker button speaks at {number}', async (_, rate: number) => expect(await greekRateOfAButton()).toBe(rate));
      And('English is spoken at {number}', (_, rate: number) => waitFor(() => expect(englishRate()).toBe(rate)));
      When('he sets the English speed to {number} in Settings', (_, value: number) => setSpeed('English speed', String(value)));
      Then('English is spoken at {number}', (_, rate: number) => waitFor(() => expect(englishRate()).toBe(rate)));
      And('a Greek speaker button still speaks at {number}', async (_, rate: number) => expect(await greekRateOfAButton()).toBe(rate));
    },
  );

  Scenario('the English speed slider reaches 2.0× and a speed past it is held at 2 (mw-fnvjof.21)', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on a phone whose colour scheme is dark, with nothing saved', () => openOnPhone(true));
    When('he sets the English speed to {number} in Settings', (_, value: number) => setSpeed('English speed', String(value)));
    Then("the English speed slider's top is {number} and it shows 2.0×, and says David plays at it too", async (_, top: number) => {
      expect(Number((slider('English speed') as HTMLInputElement).max)).toBe(top);
      expect(slider('English speed').closest('label')).toHaveTextContent('2.0×');
      expect(screen.getByText('David, the recorded Bible, plays at this speed too.')).toBeInTheDocument();
    });
    And('the English speed in Settings is {number} and the Greek speed is {number}', (_, english: number, greek: number) => speedsAre(english, greek));
  });

  Scenario('a touch that turns into a scroll leaves a speed where it was, and a touch that lifts sets it', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on a phone whose colour scheme is dark, with nothing saved', () => openOnPhone(true));
    When('he sets the Greek speed to {number} in Settings', (_, value: number) => setSpeed('Greek speed', String(value)));
    And('a finger goes down at {number} on the Greek speed slider and the page scrolls instead', async (_, value: number) => {
      await touchSlider('Greek speed', value, 'scrolls');
      // give a wrong save the turns it would take: the slider's own write is a chain of reads over the store
      await act(async () => { await afterTurns(); });
    });
    Then('the Greek speed in Settings stays {number} and is saved as {number}', (_, shown: number, kept: number) => greekSpeedIs(shown, kept));
    When('a finger goes down at {number} on the Greek speed slider and lifts', (_, value: number) => touchSlider('Greek speed', value, 'lifts'));
    Then('the Greek speed in Settings becomes {number} and is saved as {number}', (_, shown: number, kept: number) => greekSpeedIs(shown, kept));
  });

  Scenario('Theme, Text size and both rates survive a reload', ({ Given, When, And, Then }) => {
    Given('Lampas is opened on a phone whose colour scheme is light, with nothing saved', () => openOnPhone(false));
    When('he sets Theme to Dark in Settings', () => pickChoice('Theme', 'Dark'));
    And('he sets Text size to Largest in Settings', () => pickChoice('Text size', 'Largest'));
    And('he sets the English speed to {number} in Settings', (_, value: number) => setSpeed('English speed', String(value)));
    And('he sets the Greek speed to {number} in Settings', (_, value: number) => setSpeed('Greek speed', String(value)));
    And('Lampas is reopened at the Settings address', async () => {
      // what a fresh start has: no attributes on the page, the speaker at its defaults, the bus empty
      await waitFor(async () => expect((await db.settings.get('rate.greek'))?.value).toBe('1.3'));
      cleanup();
      clearBus();
      document.documentElement.removeAttribute('data-theme');
      document.documentElement.style.removeProperty('--lp-scale');
      setSpeechRate('english', 1);
      setSpeechRate('greek', 1);
      render(<App />);
      // the address is the page he left Settings on (a group's page, mw-3ased2.1)
      await waitFor(() => expect(document.querySelector('[data-settings-group]')).not.toBeNull());
    });
    Then('the Theme in Settings is Dark', () => expectPressed('Theme', 'Dark'));
    And('the Text size in Settings is Largest', () => expectPressed('Text size', 'Largest'));
    And('the English speed in Settings is {number} and the Greek speed is {number}', (_, english: number, greek: number) => speedsAre(english, greek));
    And('the page is dark', async () => waitFor(() => expect(pageTheme()).toBe('dark')));
    And("the page text is at {int}% of the phone's size", async (_, percent: number) =>
      waitFor(() => expect(Math.round(textScale() * 100)).toBe(percent)),
    );
    And('a Greek speaker button speaks at {number}', async (_, rate: number) => expect(await greekRateOfAButton()).toBe(rate));
    And('English is spoken at {number}', (_, rate: number) => waitFor(() => expect(englishRate()).toBe(rate)));
  });
});
