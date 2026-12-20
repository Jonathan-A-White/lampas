// tests/support/settings-pages.ts — Settings is a home of groups and a page per group (mw-3ased2.1): a jsdom step opens a group from the home and leaves for the Reader
// from wherever it is. The group's button is named by its title (its hint follows in the same button).
import { act, screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import type { GroupId } from '../../src/settings/rows';
import { groupById } from '../../src/settings/rows';

/** The address of a group's page, to set as `window.location.hash` before a render of the Settings screen. */
export const groupHash = (id: GroupId): string => `#/settings?group=${id}`;

/** Moves a rendered Settings screen to the page of the group `id` and waits for its title (the screen follows the address). */
export async function showSettingsGroup(id: GroupId): Promise<void> {
  const title = groupById(id)?.title ?? id;
  await act(async () => {
    window.location.hash = groupHash(id);
  });
  await screen.findByRole('heading', { name: title, level: 1 });
}

/** The Settings home's list of groups, found by its own label and not by a role query over the whole page (which computes the name of every element on it). */
const groupList = (): HTMLElement | null => document.querySelector<HTMLElement>('ul[aria-label="Settings groups"]');

/**
 * On the Settings home, opens the page of the group `id` and waits for its title. The home lists its groups from values it reads after a tap that changes which groups it lists, later
 * than the dials show the tap: the list may be the one before, so the step waits for the group's button to be listed (not asks for it the moment the list is drawn), and it asks
 * only within the Settings screen's own list and header, not over a page that another screen also draws (mw-ar5k42b.53, mw-u2w5klk.349.194).
 */
export async function openSettingsGroup(user: UserEvent, id: GroupId): Promise<void> {
  const title = groupById(id)?.title ?? id;
  const named = new RegExp(`^${title}`);
  // inside the list of groups: the dials above it have buttons of their own ('Reading in Greek')
  const button = await waitFor(() => {
    const list = groupList();
    if (!list) throw new Error(`the Settings home draws no list of groups, to open ${title} from`);
    const found = within(list).queryAllByRole('button').find((b) => named.test(b.textContent ?? ''));
    if (!found) throw new Error(`the Settings home lists no group ${title}: ${within(list).queryAllByRole('button').map((b) => b.textContent).join(' | ')}`);
    return found;
  });
  await user.click(button);
  // the page's title is in the header of the screen that draws the group's page
  const page = await waitFor(() => {
    const drawn = document.querySelector(`[data-settings-group="${id}"]`);
    if (!drawn) throw new Error(`the page of ${title} is not drawn`);
    return drawn;
  });
  const screenOf = page.closest('main')?.parentElement ?? document.body;
  await within(screenOf).findByRole('heading', { name: title, level: 1 });
}

/** Whether a group's page is the Settings screen on show. */
export const onSettingsPage = (): boolean => document.querySelector('[data-settings-group]') !== null;

/** Leaves Settings for the Reader: from a group's page by ‹ Settings first, then ‹ Reader. */
export async function leaveSettings(user: UserEvent): Promise<void> {
  if (onSettingsPage()) await user.click(await screen.findByRole('button', { name: '‹ Settings' }));
  await user.click(await screen.findByRole('button', { name: '‹ Reader' }));
}

/** Brings the page of the group `id` onto the screen from wherever Settings is (a step that sets things on two pages): nothing when it is already there. */
export async function ensureSettingsGroup(id: GroupId): Promise<void> {
  if (document.querySelector(`[data-settings-group="${id}"]`) !== null) return;
  await showSettingsGroup(id);
}

/** On the Listening page (brought up if it is not), turns 'Set each language on its own' On or Off with its own buttons, and waits for the row it shows or hides. */
export async function setEachOnItsOwn(user: UserEvent, on: boolean): Promise<void> {
  await ensureSettingsGroup('listening');
  const group = await screen.findByRole('group', { name: 'Set each language on its own' });
  await user.click(within(group).getByRole('button', { name: on ? 'On' : 'Off' }));
  if (on) await screen.findByRole('radiogroup', { name: 'Greek pronunciation' });
  else await screen.findByRole('radiogroup', { name: 'Pronunciation' });
}

