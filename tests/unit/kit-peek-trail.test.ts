// createTrail and TrailChip (src/kit/peek/trail.ts, src/kit/peek/react.tsx; docs/design/cross-references.md 'Lego pieces', mw-fnvjof.17.431): the places left behind, each at the number of the history entry it was
// left from, and how many steps back the nearest one is from the entry he is on now; the chip '‹ label' over them, whose tap goes that many steps back and never pushes. Places are plain strings here: the
// pieces know nothing of verses.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TrailChip } from '../../src/kit/peek/react';
import { createTrail } from '../../src/kit/peek/trail';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('createTrail', () => {
  it('names the nearest place left behind and how many steps back it is, and forgets what is no longer behind', () => {
    const trail = createTrail<string>();
    expect(trail.nearest(1)).toBeNull();
    trail.leave('A', 3);
    expect(trail.nearest(5)).toEqual({ place: 'A', steps: 2 });
    trail.leave('B', 5);
    expect(trail.nearest(6)).toEqual({ place: 'B', steps: 1 });
    trail.arrive(5);
    expect(trail.nearest(5)).toEqual({ place: 'A', steps: 2 });
    trail.arrive(3);
    expect(trail.nearest(3)).toBeNull();
    expect(trail.nearest(9)).toBeNull();
  });

  it('never names a place left at a number at or above now', () => {
    const trail = createTrail<string>();
    trail.leave('A', 4);
    expect(trail.nearest(4)).toBeNull();
    expect(trail.nearest(2)).toBeNull();
    expect(trail.nearest(5)).toEqual({ place: 'A', steps: 1 });
    trail.leave('B', 7);
    // he went back below B without arriving: A is still the nearest behind him
    expect(trail.nearest(6)).toEqual({ place: 'A', steps: 2 });
  });

  it('a place left again at a number already held takes its place', () => {
    const trail = createTrail<string>();
    trail.leave('A', 3);
    trail.leave('C', 3);
    expect(trail.nearest(4)).toEqual({ place: 'C', steps: 1 });
    trail.arrive(4);
    expect(trail.nearest(4)).toEqual({ place: 'C', steps: 1 });
  });

  it('two trails share nothing', () => {
    const one = createTrail<string>();
    const two = createTrail<string>();
    one.leave('A', 1);
    expect(two.nearest(5)).toBeNull();
  });
});

describe('TrailChip', () => {
  it('draws nothing with no place behind', () => {
    const { container } = render(createElement(TrailChip<string>, { trail: createTrail<string>(), now: 3, label: (p: string) => p }));
    expect(container).toBeEmptyDOMElement();
  });

  it('draws ‹ and the nearest place, named Back to it, and a tap goes back that many steps without pushing', async () => {
    const trail = createTrail<string>();
    trail.leave('Row 4 of Trees', 2);
    trail.leave('Row 9 of Trees', 5);
    const go = vi.spyOn(window.history, 'go').mockImplementation(() => {});
    const push = vi.spyOn(window.history, 'pushState');
    render(createElement(TrailChip<string>, { trail, now: 7, label: (p: string) => p }));
    const chip = screen.getByRole('button', { name: 'Back to Row 9 of Trees' });
    expect(chip).toHaveTextContent('‹ Row 9 of Trees');
    await userEvent.click(chip);
    expect(go).toHaveBeenCalledWith(-2);
    expect(push).not.toHaveBeenCalled();
  });

  it('gives the tap to the app when it says how to go, with the steps and the place', async () => {
    const trail = createTrail<string>();
    trail.leave('Oak', 4);
    const onGo = vi.fn();
    const go = vi.spyOn(window.history, 'go').mockImplementation(() => {});
    render(createElement(TrailChip<string>, { trail, now: 5, label: (p: string) => p, onGo, className: 'chip' }));
    const chip = screen.getByRole('button', { name: 'Back to Oak' });
    expect(chip).toHaveClass('chip');
    await userEvent.click(chip);
    expect(onGo).toHaveBeenCalledWith(1, 'Oak');
    expect(go).not.toHaveBeenCalled();
  });
});
