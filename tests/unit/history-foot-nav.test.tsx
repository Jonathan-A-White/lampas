// tests/unit/history-foot-nav.test.tsx — the two arrows of the Reader's foot row (mw-fi2wq9i.4, src/history/FootNav.tsx): labels and callbacks only. Where they stand is tests/e2e/history-foot.spec.ts.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { FootNav } from '../../src/history/FootNav';

afterEach(cleanup);

it('goes back and forward, by a tap and by the keyboard, and says where', async () => {
  const back = vi.fn();
  const forward = vi.fn();
  render(<FootNav back={{ label: 'Genesis 1', go: back }} forward={{ label: 'Hebrews 11:3', go: forward }} hand="right" />);
  const user = userEvent.setup();
  const left = screen.getByRole('button', { name: 'Back to Genesis 1' });
  expect(left).toHaveAttribute('data-where', '‹ Genesis 1');
  await user.click(left);
  expect(back).toHaveBeenCalledTimes(1);
  await user.tab();
  const right = screen.getByRole('button', { name: 'Forward to Hebrews 11:3' });
  expect(right).toHaveFocus();
  expect(right).toHaveAttribute('data-where', 'Hebrews 11:3 ›');
  await user.keyboard('{Enter}');
  expect(forward).toHaveBeenCalledTimes(1);
});

it('with nowhere to go an arrow stays, says so, shows no place and does nothing', async () => {
  render(<FootNav back={null} forward={null} hand="left" />);
  const user = userEvent.setup();
  for (const name of ['Back, nowhere to go', 'Forward, nowhere to go']) {
    const arrow = screen.getByRole('button', { name });
    expect(arrow).toHaveAttribute('aria-disabled', 'true');
    expect(arrow).not.toHaveAttribute('data-where');
    await user.click(arrow);
  }
});

it('imports nothing of the app', () => {
  expect(readFileSync('src/history/FootNav.tsx', 'utf8')).not.toMatch(/from '\.|from "\./);
});
