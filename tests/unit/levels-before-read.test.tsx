// mw-fi2wq9i.72: before his levels are read every idea looks Not yet. The Hebrew Goal told the tutor so (its body already waited), and the whole path
// counted it in its legend and facts, and drew it if he tapped Where I am. Until the levels are read no idea has a state: none is drawn, counted or told.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as repositories from '../../src/data/repositories';
import { db } from '../../src/data/db';
import { GoalScreen } from '../../src/GoalScreen';
import { LadderGraph } from '../../src/LadderGraph';
import { screenContextNow } from '../../src/tutor/screenContext';

vi.mock('../../src/data/repositories', async (importOriginal) => ({ ...(await importOriginal<typeof repositories>()) }));

/** listLevels answers only when the test lets it, with the real function's own answer. */
function holdLevels(): { answer: () => void } {
  const real = repositories.listLevels;
  let answer = (): void => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  vi.spyOn(repositories, 'listLevels').mockImplementation(() => held.then(() => real()));
  return { answer: () => answer() };
}

const facts = () => screenContextNow()?.facts ?? [];
const fact = (label: string) => facts().find((f) => f.label === label)?.value;

beforeEach(async () => {
  window.localStorage.clear();
  await db.open();
  await Promise.all([db.meta.clear(), db.settings.clear(), db.grammarLevels.clear(), db.reviews.clear()]);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the Hebrew Goal screen before his levels are read', () => {
  it('tells the tutor the Goal and nothing about his ideas until they are read', async () => {
    await repositories.setLanguages('hebrew');
    await repositories.setLevel('he-alphabet', 'solid', 'marked');
    const levels = holdLevels();
    render(<GoalScreen />);
    await waitFor(() => expect(fact('Goal')).toBe('Read the Old Testament in Hebrew'));
    expect(fact('Language')).toBe('Hebrew');
    expect(fact('Grammar ideas')).toBeUndefined();
    expect(fact('Learning now')).toBeUndefined();
    expect(fact('Learn next')).toBeUndefined();

    levels.answer();
    await waitFor(() => expect(fact('Grammar ideas')).toBe('Solid 1 · Frontier 0 · Not yet 69'));
    expect(fact('Learning now')).toBe('Nothing yet');
    // the next one is not the alphabet, which he knows
    expect(fact('Learn next')).toBeDefined();
    expect(fact('Learn next')).not.toContain('The Hebrew alphabet');
  });
});

describe('the whole path before his levels are read', () => {
  it('gives no node a state and shows and tells no count until they are read', async () => {
    await repositories.setLevel('alphabet', 'solid', 'marked');
    const levels = holdLevels();
    const { container } = render(<LadderGraph />);
    await waitFor(() => expect(fact('Shows')).toBeDefined());
    // the one control that could draw the picture before the first view is made
    fireEvent.click(screen.getByRole('button', { name: 'Where I am' }));
    expect(container.querySelectorAll('[aria-label$=": Not yet"]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-state]')).toHaveLength(0);
    const legend = screen.getByTestId('graph-legend');
    expect([...legend.querySelectorAll('li')].map((li) => li.textContent?.trim())).toEqual(['Solid', 'Learning', 'Next', 'Not yet']);
    expect(fact('Ideas')).toBeUndefined();
    expect(screen.getByTestId('ladder-graph')).toHaveAttribute('aria-busy', 'true');

    levels.answer();
    await waitFor(() => expect(container.querySelector('[data-idea="alphabet"]')).toHaveAttribute('data-state', 'solid'));
    // the alphabet solid carries its 24 letters with it
    expect(legend.querySelector('li')?.textContent).toBe('Solid 25');
    expect(fact('Ideas')).toMatch(/^Solid 25 · Learning 0 · Next \d+ · Not yet \d+$/);
    expect(screen.getByTestId('ladder-graph')).not.toHaveAttribute('aria-busy');
    expect(screen.getByRole('button', { name: 'Where I am' })).toBeEnabled();
  });
});
