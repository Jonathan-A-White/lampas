import { expect, test } from '@playwright/test';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

// mw-fnvjof.17.394: a verse a seam note names (Choose a book, Jewish order) is a tap that opens the tutor's verse card; Close puts it away and the note stays as it was.
test.use({ viewport: { width: 390, height: 844 } });

test('Deuteronomy 34:10 in the Law-to-Prophets seam note opens its verse card, and Close returns to the sheet with the note unchanged', async ({ page }) => {
  await openUnlocked(page);
  await page.addInitScript(() => window.localStorage.setItem('lampas.otOrder', 'jewish'));
  await page.goto('/');
  const title = page.getByRole('heading', { name: 'Romans 8', level: 1 });
  await expect(title).toBeVisible();
  await title.getByRole('button').click();
  const picker = page.getByRole('dialog', { name: 'Choose a chapter' });
  await expect(picker).toBeVisible();
  await picker.getByRole('button', { name: /Joshua 1.*Deuteronomy 34|Deuteronomy 34.*Joshua 1/ }).first().click();
  const note = picker.getByRole('note');
  await expect(note).toBeVisible();
  const words = await note.innerText();

  await note.getByRole('link', { name: 'Deuteronomy 34:10' }).click();
  const card = page.getByRole('dialog', { name: 'Deuteronomy 34:10' });
  await expect(card).toBeVisible();
  await expect(card.locator('[data-reference-text]')).toContainText(/\S/);
  await shot(page, 'seam-note-verse-card');

  await card.getByRole('button', { name: 'Close' }).click();
  await expect(card).toHaveCount(0);
  await expect(picker).toBeVisible();
  await expect(note).toBeVisible();
  expect(await note.innerText()).toBe(words);
});
