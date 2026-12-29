// mw-fi2wq9i.92: before his word list is read it looks empty, so Import counted every pasted word 'to add', one he has included. Until the list is read
// Import shows how the lines read, with no count, no 'already in your list', and Add off.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as repositories from '../../src/data/repositories';
import { db } from '../../src/data/db';
import { parseImport, type ImportWord } from '../../src/data/importWords';
import { ImportScreen } from '../../src/ImportScreen';

vi.mock('../../src/data/repositories', async (importOriginal) => ({ ...(await importOriginal<typeof repositories>()) }));

/** listWords answers only when the test lets it, with the real function's own answer. */
function holdWords(): { answer: () => void } {
  const real = repositories.listWords;
  let answer = (): void => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  vi.spyOn(repositories, 'listWords').mockImplementation(() => held.then(() => real()));
  return { answer: () => answer() };
}

beforeEach(async () => {
  window.localStorage.clear();
  await db.open();
  await db.words.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Import before his word list is read', () => {
  it('shows how the lines read but counts and marks nothing, with Add off, until it is read', async () => {
    await repositories.addImportedWords(parseImport('λόγος — word').filter((l): l is ImportWord => l.ok));
    const words = holdWords();
    const { container } = render(<ImportScreen />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'λόγος — word\nἀγάπη — love' } });

    expect(container.querySelectorAll('li')).toHaveLength(2);
    const summary = screen.getByTestId('import-summary');
    expect(summary).not.toHaveTextContent('to add');
    // the line keeps its space, so nothing moves when the count comes
    expect(summary.textContent).toBe('\u00a0');
    expect(container).not.toHaveTextContent('already in your list');
    expect(screen.getByRole('button', { name: /^Add/ })).toBeDisabled();

    words.answer();
    await waitFor(() => expect(summary).toHaveTextContent('1 word to add, 1 already in your list'));
    expect(container.querySelectorAll('li')[0]).toHaveTextContent('already in your list');
    expect(screen.getByRole('button', { name: 'Add 1 word' })).toBeEnabled();
  });
});
