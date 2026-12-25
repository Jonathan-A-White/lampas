// tests/support/find-dialog.ts — finds an open sheet by its name from the dialogs' own markup (mw-fi2wq9i.43): a role query on `screen` walks the whole App and reads styles
// to do it. As getByRole does, it skips a hidden dialog and fails on two of one name (open-tutor.ts queryDialog takes the first).
import { waitFor } from '@testing-library/react';
import { isHidden } from './find-button';

const nameOf = (dialog: Element): string => {
  const labelledBy = dialog.getAttribute('aria-labelledby');
  const text = labelledBy ? labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ') : (dialog.getAttribute('aria-label') ?? '');
  return text.replace(/\s+/g, ' ').trim();
};

/** Every open dialog, or with `name` every one of that name, in the order of the page. */
export function allDialogs(name?: string | RegExp): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('[role="dialog"], dialog')].filter(
    (dialog) => !isHidden(dialog) && (name === undefined || (typeof name === 'string' ? nameOf(dialog) === name : name.test(nameOf(dialog)))),
  );
}

export function queryDialog(name: string | RegExp): HTMLElement | null {
  const found = allDialogs(name);
  if (found.length > 1) throw new Error(`${found.length} dialogs are named ${String(name)}`);
  return found[0] ?? null;
}

export function getDialog(name: string | RegExp): HTMLElement {
  const found = queryDialog(name);
  if (!found) throw new Error(`no dialog named ${String(name)}`);
  return found;
}

export const findDialog = (name: string | RegExp): Promise<HTMLElement> => waitFor(() => getDialog(name));
