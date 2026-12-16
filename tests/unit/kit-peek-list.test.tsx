// PeekList (src/kit/peek/PeekList.tsx, mw-fnvjof.17.430): groups, one open at a time, each a wrap of items with a fold. Held over rows of a table, as the folder's README shows it, not verses:
// the app draws an item (`renderItem`) and a group's header (`renderHeader`), and says which group is open (`open`, `onOpen`).
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { PeekList, type PeekGroup } from '../../src/kit/peek/PeekList';

interface Row {
  name: string;
}
const row = (name: string): Row => ({ name });

const groups: PeekGroup<Row>[] = [
  { key: 'trees', label: 'Trees', items: [row('Ash'), row('Birch'), row('Cedar')] },
  { key: 'shrubs', label: 'Shrubs', items: [row('Box'), row('Broom')] },
  { key: 'many', label: 'Many', items: [row('m1'), row('m2')], folded: [row('m3'), row('m4'), row('m5')] },
];

function Harness({ start = 'trees', list = groups }: { start?: string | null; list?: readonly PeekGroup<Row>[] }) {
  const [open, setOpen] = useState<string | null>(start);
  return (
    <PeekList
      groups={list}
      open={open}
      onOpen={setOpen}
      keyOf={(r) => r.name}
      renderItem={(r) => <button type="button">{r.name}</button>}
      moreLabel={(n) => `+ ${n} more`}
    />
  );
}

const header = (name: string): HTMLElement => screen.getByRole('button', { name: new RegExp(`^${name}`) });
const user = userEvent.setup();

afterEach(cleanup);

describe('PeekList over rows of a table', () => {
  it('opens one group at a time: its items stand, the others are one header each, and aria-expanded says which', () => {
    render(<Harness />);
    expect(header('Trees')).toHaveAttribute('aria-expanded', 'true');
    expect(header('Shrubs')).toHaveAttribute('aria-expanded', 'false');
    expect(header('Many')).toHaveAttribute('aria-expanded', 'false');
    const panel = document.getElementById(header('Trees').getAttribute('aria-controls') ?? '') as HTMLElement;
    expect(within(panel).getAllByRole('button').map((b) => b.textContent)).toEqual(['Ash', 'Birch', 'Cedar']);
    expect(screen.queryByRole('button', { name: 'Box' })).toBeNull();
  });

  it('a tap on a closed group opens it and closes the open one', async () => {
    render(<Harness />);
    await user.click(header('Shrubs'));
    expect(header('Shrubs')).toHaveAttribute('aria-expanded', 'true');
    expect(header('Trees')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('button', { name: 'Broom' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cedar' })).toBeNull();
    expect(document.querySelectorAll('[aria-expanded="true"]').length).toBe(1);
  });

  it('a tap on the open group keeps it open', async () => {
    render(<Harness />);
    await user.click(header('Trees'));
    expect(header('Trees')).toHaveAttribute('aria-expanded', 'true');
  });

  it('a group with folded items ends with a button reading moreLabel(n) that shows them in place, after the items', async () => {
    render(<Harness start="many" />);
    const panel = document.getElementById(header('Many').getAttribute('aria-controls') ?? '') as HTMLElement;
    expect(within(panel).getAllByRole('button').map((b) => b.textContent)).toEqual(['m1', 'm2', '+ 3 more']);
    await user.click(screen.getByRole('button', { name: '+ 3 more' }));
    expect(within(panel).getAllByRole('button').map((b) => b.textContent)).toEqual(['m1', 'm2', 'm3', 'm4', 'm5']);
    expect(screen.queryByRole('button', { name: /more$/ })).toBeNull();
  });

  it('a group that gives `whole` shows every item in that order once its fold is opened', async () => {
    const list: PeekGroup<Row>[] = [{ key: 'w', label: 'Whole', items: [row('a'), row('c')], folded: [row('b'), row('d')], whole: [row('a'), row('b'), row('c'), row('d')] }];
    render(<Harness start="w" list={list} />);
    await user.click(screen.getByRole('button', { name: '+ 2 more' }));
    const panel = document.getElementById(header('Whole').getAttribute('aria-controls') ?? '') as HTMLElement;
    expect(within(panel).getAllByRole('button').map((b) => b.textContent)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('shows no fold button for a group with nothing folded', () => {
    render(<Harness />);
    expect(screen.queryByRole('button', { name: /more$/ })).toBeNull();
  });

  it('the arrow keys move between the groups’ headers, and Home and End go to the first and last', async () => {
    render(<Harness />);
    header('Trees').focus();
    await user.keyboard('{ArrowDown}');
    expect(header('Shrubs')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(header('Many')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(header('Trees')).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(header('Many')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(header('Trees')).toHaveFocus();
    await user.keyboard('{End}');
    expect(header('Many')).toHaveFocus();
  });

  it('draws a header the app gives, told whether its group is open', () => {
    render(
      <PeekList
        groups={groups}
        open="shrubs"
        onOpen={() => undefined}
        keyOf={(r) => r.name}
        renderItem={(r) => <span>{r.name}</span>}
        renderHeader={(g, open) => `${g.label}:${open ? 'open' : 'closed'}:${g.items.length + (g.folded?.length ?? 0)}`}
      />,
    );
    expect(screen.getByRole('button', { name: 'Shrubs:open:2' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Many:closed:5' })).toBeInTheDocument();
  });

  it('with no group open every group is a header alone', () => {
    render(<Harness start={null} />);
    expect(document.querySelectorAll('[aria-expanded="true"]').length).toBe(0);
    expect(screen.queryByRole('button', { name: 'Ash' })).toBeNull();
  });
});
