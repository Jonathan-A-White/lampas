// tests/unit/openSettings.tsx — the one place a jsdom test or feature step names the Reader header's Menu, the doors in it (Settings, Tools) and the headings of the screens they open
// (mw-5r3p30.839, mw-5r3p30.754). The Menu (three lines) stood where the gear was: Tools and Settings are its two rows. When a door moves again, this file changes and the steps do not. The Playwright twin is tests/e2e/openSettings.ts.
import { screen, waitFor, within, type BoundFunctions, type queries } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

/** Where to look: the whole screen (the default), or a box on it (the Reader's header, from `within`). */
type Scope = Pick<BoundFunctions<typeof queries>, 'findByRole' | 'getByRole' | 'findByLabelText'>;

/** The Reader's header, once it is drawn: a role query inside it is small, on `screen` it works out the name of every word of the open chapter (seconds a call under load, mw-5r3p30.555). */
export const findReaderHeader = (): Promise<HTMLElement> =>
  waitFor(() => {
    const found = document.querySelector<HTMLElement>('[data-reader-top]');
    if (!found) throw new Error('the Reader header is not drawn yet');
    return found;
  });

/** The Menu button, waiting for it to be drawn. By its aria-label, not by role and name: the first role query with a name after the Reader changes works out the name of each of its ~100 buttons through
 * jsdom's getComputedStyle against the whole stylesheet, 2 to 4 s on a calm host (mw-indx1x6.39); the label query reads attributes only. */
export const findMenuButton = (where: Scope = screen): Promise<HTMLElement> => where.findByLabelText('Menu', { selector: 'button' });

/** The Menu button, drawn already. */
export const getMenuButton = (where: Scope = screen): HTMLElement => where.getByRole('button', { name: 'Menu' });

/** The Settings screen's heading, waiting for it to be drawn. */
export const findSettingsHeading = (): Promise<HTMLElement> => screen.findByRole('heading', { name: 'Settings', level: 1 });

/** The Settings screen's heading if it is drawn now, else null: for a check that Settings is (or is not) open. */
export const querySettingsHeading = (): HTMLElement | null => screen.queryByRole('heading', { name: 'Settings', level: 1 });

/** The Menu button if it is drawn now, else null: for a check that the Reader's header shows it (or does not). */
export const queryMenuButton = (): HTMLElement | null => screen.queryByRole('button', { name: 'Menu' });

/** The Tools screen's heading, waiting for it to be drawn. */
export const findToolsHeading = (): Promise<HTMLElement> => screen.findByRole('heading', { name: 'Tools', level: 1 });

/** Taps the Menu (waiting for it) and then its row `name`. */
async function chooseFromMenu(user: UserEvent, name: 'Split' | 'Settings' | 'Tools', where: Scope): Promise<void> {
  await user.click(await findMenuButton(where));
  // inside `where`: given the Reader's header the menu panel is looked for there alone, not through the chapter behind it (mw-indx1x6.38)
  await user.click(await where.findByRole('menuitem', { name }));
}

/** Opens Settings through the Menu and waits for the Settings heading, which it returns. */
export async function openSettings(user: UserEvent, where: Scope = screen): Promise<HTMLElement> {
  await chooseFromMenu(user, 'Settings', where);
  return findSettingsHeading();
}

/** Taps the Menu's Split row: the menu closes and the sheet 'Beside <chapter>' opens (the caller waits for it). */
export const openSplit = (user: UserEvent, where: Scope = screen): Promise<void> => chooseFromMenu(user, 'Split', where);

/** Opens Tools through the Menu and waits for the Tools heading, which it returns. */
export async function openTools(user: UserEvent, where: Scope = screen): Promise<HTMLElement> {
  await chooseFromMenu(user, 'Tools', where);
  const heading = await findToolsHeading();
  // the doors are drawn once the settings are read, a moment after the screen: the Menu's row opens Tools when the Menu's history entry has gone (leaveSheetsThen), so a step that
  // looks at a door the moment the heading is there would find none
  await within(await screen.findByRole('list', { name: 'Tools' })).findAllByRole('button');
  return heading;
}

/** Opens Tools through the Menu and taps its door `name` ('Words', 'Review', 'Paradigms', 'Verse lists', 'Memorize', 'Your Logos library'); the screen's own heading is for the step to wait for. */
export async function openTool(user: UserEvent, name: string, where: Scope = screen): Promise<void> {
  await openTools(user, where);
  await user.click(await within(await screen.findByRole('list', { name: 'Tools' })).findByRole('button', { name: new RegExp(`^${name}`) }));
}

/** Opens Settings from the Reader through the Menu in its header, without a role query over the chapter, and waits for the Settings heading. */
export async function openSettingsFromReader(user: UserEvent): Promise<HTMLElement> {
  return openSettings(user, within(await findReaderHeader()));
}
