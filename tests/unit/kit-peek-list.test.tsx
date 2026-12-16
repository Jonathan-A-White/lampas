// src/kit/peek/PeekList.tsx over rows of a table (mw-fnvjof.17.430; docs/design/cross-references.md 'Lego pieces'): groups, one open at a time, each a wrap of items with a fold; nothing here is a verse.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { PeekList, type PeekGroup } from '../../src/kit/peek/PeekList';

interface Row {
  name: string;
}

const rows = (...names: string[]): Row[] => names.map((name) => ({ name }));
const trees = rows('Ash', 'Birch', 'Cedar', 'Elm', 'Fir', 'Oak');

const groups: readonly PeekGroup<Row>[] = [
  { key: 'north', mark: 'a', label: 'North field', items: rows('Alder', 'Willow') },
  { key: 'south', mark: 'b', label: 'South field', items: trees, folded: [trees[0], trees[2], trees[4]] },
  { key: 'west', mark: 'c', label: 'West field', items: rows('Yew') },
];

function Table({ start = 'south', moreLabel }: { start?: string | null; moreLabel?: (n: number) => string }) {
  const [open, setOpen] = useState<string | null>(start);
  return <PeekList groups={groups} open={open} onOpen={setOpen} keyOf={(row) => row.name} renderItem={(row) => <span data-row>{row.name}</span>} moreLabel={moreLabel} />;
}

afterEach(cleanup);

const header = (name: RegExp): HTMLElement => screen.getByRole('button', { name });
const shownRows = (): string[] => Array.from(document.querySelectorAll('[data-row]'), (el) => el.textContent ?? '');
const openHeaders = (): number => screen.getAllByRole('button', { expanded: true }).length;

describe('PeekList', () => {
  it('opens one group and draws the others as a line with their label and count', () => {
    render(<Table />);
    expect(header(/South field/)).toHaveAttribute('aria-expanded', 'true');
    expect(header(/North field/)).toHaveAttribute('aria-expanded', 'false');
    expect(header(/West field/)).toHaveAttribute('aria-expanded', 'false');
    expect(header(/North field/)).toHaveTextContent(/^a\s*North field\s*2$/);
    expect(header(/West field/)).toHaveTextContent(/^c\s*West field\s*1$/);
    expect(header(/South field/)).toHaveTextContent(/^b\s*South field$/);
    expect(openHeaders()).toBe(1);
  });

  it('a tap on a closed group opens it and closes the open one', () => {
    render(<Table />);
    fireEvent.click(header(/North field/));
    expect(header(/North field/)).toHaveAttribute('aria-expanded', 'true');
    expect(header(/South field/)).toHaveAttribute('aria-expanded', 'false');
    expect(shownRows()).toEqual(['Alder', 'Willow']);
    expect(openHeaders()).toBe(1);
  });

  it('a tap on the open group leaves it open', () => {
    render(<Table />);
    fireEvent.click(header(/South field/));
    expect(header(/South field/)).toHaveAttribute('aria-expanded', 'true');
  });

  it('draws only the open group’s items, with none when no group is open', () => {
    render(<Table start={null} />);
    expect(shownRows()).toEqual([]);
  });

  it('a group with folded items ends with a button reading moreLabel(n), which shows them in place, in the list’s order', () => {
    render(<Table moreLabel={(n) => `and ${n} more rows`} />);
    expect(shownRows()).toEqual(['Birch', 'Elm', 'Oak']);
    const more = screen.getByRole('button', { name: 'and 3 more rows' });
    expect(more.previousElementSibling).toHaveTextContent('Oak');
    fireEvent.click(more);
    expect(shownRows()).toEqual(['Ash', 'Birch', 'Cedar', 'Elm', 'Fir', 'Oak']);
    expect(screen.queryByRole('button', { name: 'and 3 more rows' })).toBeNull();
  });

  it('the fold reads "+ n more" when the app gives no words for it', () => {
    render(<Table />);
    expect(screen.getByRole('button', { name: '+ 3 more' })).toBeInTheDocument();
  });

  it('a group with nothing folded has no fold button', () => {
    render(<Table start="north" />);
    expect(screen.queryByRole('button', { name: /more/ })).toBeNull();
  });

  it('the arrow keys move between the groups’ headers, round both ends, and Home and End go to the first and last', () => {
    render(<Table />);
    header(/South field/).focus();
    fireEvent.keyDown(header(/South field/), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(header(/West field/));
    fireEvent.keyDown(header(/West field/), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(header(/North field/));
    fireEvent.keyDown(header(/North field/), { key: 'ArrowUp' });
    expect(document.activeElement).toBe(header(/West field/));
    fireEvent.keyDown(header(/West field/), { key: 'Home' });
    expect(document.activeElement).toBe(header(/North field/));
    fireEvent.keyDown(header(/North field/), { key: 'End' });
    expect(document.activeElement).toBe(header(/West field/));
    // moving is not opening
    expect(header(/South field/)).toHaveAttribute('aria-expanded', 'true');
  });
});
