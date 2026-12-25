// The switch for what the tutor may see of History (mw-fi2wq9i.11): Settings > The tutor > History has 'Tutor may see History', On to start, each button a fingertip, named and worked by keyboard,
// and its choice kept over a reload. That no request then carries anything of History is read in features/history.feature. Shot: shots/history-tutor.png.
import { expect, test } from '@playwright/test';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test('the switch is On to start, turns Off by touch and On by keyboard, and is kept', async ({ page }) => {
  await openUnlocked(page);
  await page.goto('/#/settings?group=tutor');
  const row = page.getByRole('group', { name: 'Tutor may see History' });
  const on = row.getByRole('button', { name: 'On', exact: true });
  const off = row.getByRole('button', { name: 'Off', exact: true });
  await row.scrollIntoViewIfNeeded();
  await expect(on).toHaveAttribute('aria-pressed', 'true');
  for (const button of [on, off]) {
    const box = await button.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  await expect(page.getByText('When you ask, it can look up where you read, when and how long.')).toBeVisible();
  await off.tap();
  await expect(off).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(off).toHaveAttribute('aria-pressed', 'true');
  await on.focus();
  await page.keyboard.press('Enter');
  await expect(on).toHaveAttribute('aria-pressed', 'true');
  await off.focus();
  await page.keyboard.press('Space');
  await expect(off).toHaveAttribute('aria-pressed', 'true');
  await row.scrollIntoViewIfNeeded();
  await shot(page, 'history-tutor');
});
