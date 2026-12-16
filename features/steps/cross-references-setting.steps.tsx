// features/steps/cross-references-setting.steps.tsx — runs features/cross-references-setting.feature: Settings > Reading > Cross-references (Off | On, src/settings/definitions/crossRefs.ts) and the
// 'Refs' chip it puts in the Reader's chips row after the variants chip (src/reader/XrefChip.tsx): a tap hides or shows the letters (kept), On in Settings shows them, a hold opens Settings at the
// section, and a chapter read aloud hides the chip. No letter is drawn yet (the next story).
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { db } from '../../src/data/db';
import { clearBus } from '../../src/events/bus';
import { forgetTrail } from '../../src/nav/lastRoute';
import { stopReading } from '../../src/speech/readAloud';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { stayDownPastLongPress } from '../../tests/support/finger-down';
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech } from '../../tests/support/fake-speech';
import { closeDatabase } from './close-database';

// jsdom has no scrollIntoView: a section a link opens Settings at scrolls to itself
Element.prototype.scrollIntoView = function scrollIntoView() {};

afterAll(async () => {
  cleanup();
  stopReading();
  clearBus();
  vi.unstubAllGlobals();
  await closeDatabase();
});

const user = userEvent.setup();
const NAME = 'Refs, cross-references';

async function fresh(saved: Record<string, string> = {}): Promise<void> {
  cleanup();
  stopReading();
  clearBus();
  forgetTrail();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  stubChapterFetch();
  stubSpeech([ENGLISH_VOICE, GREEK_VOICE]);
  await db.open();
  await Promise.all([db.meta.clear(), db.settings.clear(), db.words.clear()]);
  for (const [key, value] of Object.entries(saved)) await db.settings.put({ key, value });
}

async function openSettingsAtReading(): Promise<void> {
  window.history.replaceState(null, '', '/#/settings?group=reading');
  render(<App />);
  await screen.findByRole('group', { name: 'Variants' });
}

async function openRevelation3(): Promise<void> {
  window.history.replaceState(null, '', '/#/?b=rev&c=3');
  render(<App />);
  await screen.findByRole('heading', { name: 'Revelation 3', level: 1 });
  await waitFor(() => expect(document.querySelectorAll('[data-verse]').length).toBeGreaterThan(0));
  // the row's own chip of this chapter, which is there once the settings are read
  await screen.findByRole('button', { name: /^Variants,/ });
}

/** Goes to a place by the address, as a link does, with the App already drawn. */
const goTo = (hash: string): void => {
  window.location.hash = hash;
};

const chip = (): HTMLElement => screen.getByRole('button', { name: NAME });
const noChip = () => expect(screen.queryByRole('button', { name: NAME })).toBeNull();
const pressed = (value: 'true' | 'false') => waitFor(() => expect(chip()).toHaveAttribute('aria-pressed', value));

/** Taps `choice` in the group `group` of Settings and waits for it to be kept. */
async function choose(_: unknown, choice: string, group: string): Promise<void> {
  await user.click(within(await screen.findByRole('group', { name: group })).getByRole('button', { name: choice }));
  await waitFor(async () => expect((await db.settings.get('crossRefs'))?.value).toBe(choice.toLowerCase()));
}

const feature = await loadFeature('features/cross-references-setting.feature');

describeFeature(feature, ({ Scenario }) => {
  Scenario('A fresh phone has the row at Off and no chip', ({ Given, Then, And, When }) => {
    Given('a fresh phone with Settings open at Reading', async () => {
      await fresh();
      await openSettingsAtReading();
    });
    Then('Settings has the section {string} with the row {string} at {string}', async (_, section: string, row: string, chosen: string) => {
      const group = await screen.findByRole('group', { name: row });
      expect(group.closest('section')?.querySelector('h2')?.textContent).toBe(section);
      await waitFor(() => {
        const on = within(screen.getByRole('group', { name: row })).getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true');
        expect(on.map((b) => b.textContent)).toEqual([chosen]);
      });
      expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual(['Off', 'On']);
    });
    And('the row says {string}', (_, hint: string) => {
      expect(screen.getByText(hint, { exact: false })).toBeVisible();
    });
    When('he opens the Reader at Revelation 3', async () => {
      cleanup();
      await openRevelation3();
    });
    Then('the chips row has no button named {string}', noChip);
  });

  Scenario('Choosing On puts the chip in the row after the variants chip, pressed', ({ Given, When, Then, And }) => {
    Given('a fresh phone with Settings open at Reading', async () => {
      await fresh();
      await openSettingsAtReading();
    });
    When('he chooses {string} in the group {string}', choose);
    And('he opens the Reader at Revelation 3', async () => {
      cleanup();
      await openRevelation3();
    });
    Then('the chips row has the chip {string} after the variants chip, pressed', async () => {
      await screen.findByRole('button', { name: NAME });
      const variants = screen.getByRole('button', { name: /^Variants,/ });
      expect(variants.compareDocumentPosition(chip()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(chip().parentElement).toBe(variants.parentElement);
      expect(chip()).toHaveAttribute('aria-pressed', 'true');
    });
  });

  Scenario('A tap unpresses the chip, it stays so when the App is made again, and a second tap presses it', ({ Given, When, Then }) => {
    Given('Lampas is opened on Revelation 3 with Cross-references On', async () => {
      await fresh({ crossRefs: 'on' });
      await openRevelation3();
    });
    When('he taps the chip {string}', async () => {
      await user.click(await screen.findByRole('button', { name: NAME }));
    });
    Then('the chip {string} is not pressed', () => pressed('false'));
    When('the App is made again', async () => {
      cleanup();
      clearBus();
      await openRevelation3();
    });
    Then('the chip {string} is still not pressed', () => pressed('false'));
    When('he taps the chip {string} a second time', async () => {
      await user.click(await screen.findByRole('button', { name: NAME }));
    });
    Then('the chip {string} is pressed', () => pressed('true'));
  });

  Scenario('Off and On in Settings show the letters again', ({ Given, When, Then, And }) => {
    Given('Lampas is opened on Revelation 3 with Cross-references On', async () => {
      await fresh({ crossRefs: 'on' });
      await openRevelation3();
    });
    When('he taps the chip {string}', async () => {
      await user.click(await screen.findByRole('button', { name: NAME }));
      await pressed('false');
    });
    And('he opens Settings at Reading', async () => {
      goTo('#/settings?group=reading');
      await screen.findByRole('group', { name: 'Variants' });
    });
    And('he chooses {string} in the group {string}', choose);
    And('he then chooses {string} in the group {string}', choose);
    And('he opens the Reader at Revelation 3', async () => {
      goTo('#/?b=rev&c=3');
      await screen.findByRole('heading', { name: 'Revelation 3', level: 1 });
    });
    Then('the chip {string} is pressed', async () => {
      await screen.findByRole('button', { name: NAME });
      await pressed('true');
    });
  });

  Scenario('A hold on the chip opens Settings at the section', ({ Given, When, Then }) => {
    Given('Lampas is opened on Revelation 3 with Cross-references On', async () => {
      await fresh({ crossRefs: 'on' });
      await openRevelation3();
    });
    When('he holds the chip {string}', async () => {
      const target = await screen.findByRole('button', { name: NAME });
      await stayDownPastLongPress(() => user.pointer({ keys: '[MouseLeft>]', target }));
      await user.pointer({ keys: '[/MouseLeft]', target });
    });
    Then('Settings is open at the section {string}', async (_, title: string) => {
      await waitFor(() => expect(window.location.hash).toBe('#/settings?section=crossRefs'));
      const section = await waitFor(() => {
        const found = document.querySelector('[data-section="crossRefs"]');
        expect(found).not.toBeNull();
        return found as HTMLElement;
      });
      expect(within(section).getByRole('heading', { name: title, level: 2 })).toBeVisible();
    });
  });

  Scenario('While a chapter is read aloud the chip is not drawn', ({ Given, When, Then }) => {
    Given('Lampas is opened on Revelation 3 with Cross-references On', async () => {
      await fresh({ crossRefs: 'on' });
      await openRevelation3();
    });
    When('he taps Read from the top', async () => {
      await screen.findByRole('button', { name: NAME });
      await user.click(screen.getByRole('button', { name: 'Read from the top' }));
    });
    Then('the chips row has no button named {string}', async () => {
      await waitFor(noChip);
    });
    When('he taps Stop', async () => {
      await user.click(await screen.findByRole('button', { name: 'Stop' }));
    });
    Then('the chip {string} is pressed', async () => {
      await screen.findByRole('button', { name: NAME });
      await pressed('true');
    });
  });
});
