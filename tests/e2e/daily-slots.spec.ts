import { expect, test } from '@playwright/test';
import { turnLogosOn } from './settings-group';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

// Settings > Daily's three devotional slots (mw-r9xo1pj.21, slice 2 of 3 of mw-r9xo1pj.12): Morning, Midday and Evening, each On | Off and, while On, its own Which devotional and settings.
test.use({ viewport: { width: 390, height: 844 } });

test('Settings > Daily: Midday On as Random and Evening On as Morning RePhil, Newest first; Morning is unchanged and each slot keeps its own after a reload', async ({ page }) => {
  await openUnlocked(page);
  await turnLogosOn(page);
  await page.goto('/#/settings?group=daily');
  const daily = page.locator('section[data-section="daily"]');
  const group = (name: string) => daily.getByRole('group', { name, exact: true });
  const pressed = (name: string, button: 'On' | 'Off') => group(name).getByRole('button', { name: button, exact: true });

  // three slots; Morning is On as before, Midday and Evening start Off with none of their controls drawn
  await expect(pressed('Morning devotional', 'On')).toHaveAttribute('aria-pressed', 'true');
  await expect(pressed('Midday devotional', 'Off')).toHaveAttribute('aria-pressed', 'true');
  await expect(pressed('Evening devotional', 'Off')).toHaveAttribute('aria-pressed', 'true');
  expect((await pressed('Midday devotional', 'Off').boundingBox())?.height).toBeGreaterThanOrEqual(43.5);
  await expect(group('Midday: Which devotional')).toHaveCount(0);
  await expect(group('Evening: Which devotional')).toHaveCount(0);
  const morning = group('Which devotional');
  await expect(morning.getByRole('radio', { name: 'Morning and Evening', exact: true })).toHaveAttribute('aria-checked', 'true');

  // Midday On as Random: its draw is its own, Morning's is not drawn (Morning is a named devotional)
  await pressed('Midday devotional', 'On').click();
  const midday = group('Midday: Which devotional');
  await midday.getByRole('radio', { name: 'Random', exact: true }).click();
  await expect(midday.getByRole('radio', { name: 'Random', exact: true })).toHaveAttribute('aria-checked', 'true');
  await expect(group('Midday: In the draw')).toBeVisible();
  await expect(group('Midday: Morning RePhil order')).toBeVisible();

  // Evening On as Morning RePhil, Newest first
  await pressed('Evening devotional', 'On').click();
  const evening = group('Evening: Which devotional');
  await evening.getByRole('radio', { name: 'Morning RePhil (Brookfield First)', exact: true }).click();
  await expect(evening.getByRole('radio', { name: 'Morning RePhil (Brookfield First)', exact: true })).toHaveAttribute('aria-checked', 'true');
  await group('Evening: Morning RePhil order').getByRole('button', { name: 'Newest first', exact: true }).click();
  await expect(group('Evening: In the draw')).toHaveCount(0);
  // Midday's order is its own: still Oldest first
  await expect(group('Midday: Morning RePhil order').getByRole('button', { name: 'Oldest first', exact: true })).toHaveAttribute('aria-pressed', 'true');

  // Morning's choice is unchanged
  await expect(morning.getByRole('radio', { name: 'Morning and Evening', exact: true })).toHaveAttribute('aria-checked', 'true');
  await expect(group('Morning RePhil order')).toHaveCount(0);
  await daily.scrollIntoViewIfNeeded();
  await shot(page, 'settings-daily-slots');

  // each slot keeps its own after a reload
  await page.reload();
  await expect(pressed('Morning devotional', 'On')).toHaveAttribute('aria-pressed', 'true');
  await expect(pressed('Midday devotional', 'On')).toHaveAttribute('aria-pressed', 'true');
  await expect(pressed('Evening devotional', 'On')).toHaveAttribute('aria-pressed', 'true');
  await expect(group('Midday: Which devotional').getByRole('radio', { name: 'Random', exact: true })).toHaveAttribute('aria-checked', 'true');
  await expect(group('Evening: Which devotional').getByRole('radio', { name: 'Morning RePhil (Brookfield First)', exact: true })).toHaveAttribute('aria-checked', 'true');
  await expect(group('Evening: Morning RePhil order').getByRole('button', { name: 'Newest first', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(group('Midday: Morning RePhil order').getByRole('button', { name: 'Oldest first', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(group('Which devotional').getByRole('radio', { name: 'Morning and Evening', exact: true })).toHaveAttribute('aria-checked', 'true');

  // the Midday devotional's own tick list: unticking one leaves Evening's and Morning's alone
  const draw = group('Midday: In the draw');
  const first = (await draw.getByRole('checkbox').first().innerText()).replace('✓', '').trim();
  await draw.getByRole('checkbox', { name: first, exact: true }).click();
  await expect(draw.getByRole('checkbox', { name: first, exact: true })).toHaveAttribute('aria-checked', 'false');
  await page.reload();
  await expect(group('Midday: In the draw').getByRole('checkbox', { name: first, exact: true })).toHaveAttribute('aria-checked', 'false');
});

test('the Settings search for "devotional" lists Morning, Midday and Evening, each with its group', async ({ page }) => {
  await openUnlocked(page);
  await page.goto('/#/settings');
  await page.getByRole('searchbox', { name: 'Search settings' }).fill('devotional');
  const found = page.getByRole('list', { name: 'Matching settings' });
  for (const key of ['dailyDevotional', 'slot.midday.on', 'slot.evening.on']) await expect(found.locator(`[data-found="${key}"]`)).toContainText('in Daily');
  await expect(found.locator('[data-found="slot.midday.on"]')).toContainText('Midday devotional');
  await expect(found.locator('[data-found="slot.evening.on"]')).toContainText('Evening devotional');
  await shot(page, 'settings-search-devotional');
});
