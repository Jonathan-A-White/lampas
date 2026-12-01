// tests/e2e/sermons-mlj.spec.ts — the Martyn Lloyd-Jones row of the Sermons sheet (mw-qtu3zvz.280.17, docs/sermons.md 'The MLJ Trust row') at 390x844: one 44 px row in the chapter's list that names the
// MLJ Trust, and a tap opens the Trust's own sermon search for the chapter in a new page. The Trust's site is stubbed with page.route: nothing is fetched from it, only the address is held.
import { expect, test } from '@playwright/test';
import { shot } from './shot';
import { openUnlocked } from './unlocked';
import { keepSettings } from './keep-settings';
import { openVerseView } from './verse-view';

test.use({ viewport: { width: 390, height: 844 } });

const SERVICE = 'https://sermons.allmymind.org'; // the sermon index service: refused, as in sermons.spec.ts, so a live one never changes what the sheet lists

test('Romans 8: the Sermons sheet has one Martyn Lloyd-Jones (MLJ Trust) row, and a tap opens the Trust\'s search for Romans 8 in a new page', async ({ page, context }) => {
  await page.route(`${SERVICE}/**`, (route) => route.abort());
  const asked: string[] = [];
  await context.route(/^https:\/\/(www\.)?mljtrust\.org\//, (route) => {
    asked.push(route.request().url());
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>MLJ Trust</title>' });
  });
  await openUnlocked(page);
  await page.goto('/');
  // under This browser: the default, Lampas, read aloud, is for a text sermon of the index; the row is a web link either way
  await keepSettings(page, { sermonsOpenWeb: 'browser' });
  await page.goto('/#/?b=rom&c=8');
  await expect(page.locator('[data-verse="1"]')).toBeVisible();

  const view = await openVerseView(page, 1);
  await view.getByRole('button', { name: /^Sermons · \d+$/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Sermons for Romans 8:1' });
  await expect(sheet).toBeVisible();

  const mlj = sheet.locator('a[data-mlj-row]');
  await expect(mlj).toHaveCount(1);
  await expect(mlj).toContainText('Martyn Lloyd-Jones (MLJ Trust)');
  await expect(mlj).toContainText('Opens on the web');
  await expect(mlj).toContainText('Likely: his series');
  await expect(mlj).not.toContainText('Possibly');
  await expect(mlj).toContainText('Romans 7:1–8:4: The Law: Its Functions and Limits');
  expect((await mlj.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(43.5);
  await expect(mlj).toHaveAttribute('href', 'https://www.mljtrust.org/search/?q=Romans%208');
  expect(asked, 'nothing is fetched from the Trust until the row is tapped').toEqual([]);
  await mlj.scrollIntoViewIfNeeded();
  await shot(page, 'sermons-mlj');

  const opened = context.waitForEvent('page');
  await mlj.click();
  const popup = await opened;
  await popup.waitForLoadState('domcontentloaded');
  expect(popup.url()).toBe('https://www.mljtrust.org/search/?q=Romans%208');
  await popup.close();
});

test('1 Samuel 17: the row still shows, reads as a search on the Trust and says neither "Likely" nor "Possibly"', async ({ page, context }) => {
  await page.route(`${SERVICE}/**`, (route) => route.abort());
  const asked: string[] = [];
  await context.route(/^https:\/\/(www\.)?mljtrust\.org\//, (route) => {
    asked.push(route.request().url());
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>MLJ Trust</title>' });
  });
  await openUnlocked(page);
  await page.goto('/');
  await keepSettings(page, { sermonsOpenWeb: 'browser' });
  await page.goto('/#/?b=1sa&c=17');
  await expect(page.locator('[data-verse="1"]')).toBeVisible();

  const view = await openVerseView(page, 1);
  await view.getByRole('button', { name: /^Sermons/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Sermons for 1 Samuel 17:1' });
  await expect(sheet).toBeVisible();

  const mlj = sheet.locator('a[data-mlj-row]');
  await expect(mlj).toHaveCount(1);
  await expect(mlj).toContainText('Martyn Lloyd-Jones (MLJ Trust)');
  await expect(mlj).toContainText("The Trust's sermons on 1 Samuel 17");
  await expect(mlj).not.toContainText('Likely');
  await expect(mlj).not.toContainText('Possibly');
  await expect(mlj).toHaveAttribute('href', 'https://www.mljtrust.org/search/?q=1%20Samuel%2017');
  expect(asked, 'nothing is fetched from the Trust').toEqual([]);
  await mlj.scrollIntoViewIfNeeded();
  await shot(page, 'sermons-mlj-none');
});

// mw-qtu3zvz.280.25 (docs/sermons.md 'The MLJ possible list'): John 3 is in no published series of the table, but the model's own list has it (his Sunday morning series on John)
test('John 3: on a chapter only the model judges he preached the row reads "Possibly:" with its basis, never "Likely", and a tap opens the Trust\'s search for John 3', async ({ page, context }) => {
  await page.route(`${SERVICE}/**`, (route) => route.abort());
  const asked: string[] = [];
  await context.route(/^https:\/\/(www\.)?mljtrust\.org\//, (route) => {
    asked.push(route.request().url());
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>MLJ Trust</title>' });
  });
  await openUnlocked(page);
  await page.goto('/');
  await keepSettings(page, { sermonsOpenWeb: 'browser' });
  await page.goto('/#/?b=jhn&c=3');
  await expect(page.locator('[data-verse="1"]')).toBeVisible();

  const view = await openVerseView(page, 1);
  await view.getByRole('button', { name: /^Sermons/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Sermons for John 3:1' });
  await expect(sheet).toBeVisible();

  const mlj = sheet.locator('a[data-mlj-row]');
  await expect(mlj).toHaveCount(1);
  await expect(mlj).toContainText('Martyn Lloyd-Jones (MLJ Trust)');
  await expect(mlj.locator('[data-sermon-meta]')).toHaveText(/^Possibly: \S.* · Opens on the web$/);
  await expect(mlj).not.toContainText('Likely');
  await expect(mlj).not.toContainText("The Trust's sermons on");
  expect((await mlj.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(43.5);
  await expect(mlj).toHaveAttribute('href', 'https://www.mljtrust.org/search/?q=John%203');
  expect(asked, 'nothing is fetched from the Trust until the row is tapped').toEqual([]);
  await mlj.scrollIntoViewIfNeeded();
  await shot(page, 'sermons-mlj-possible');

  const opened = context.waitForEvent('page');
  await mlj.click();
  const popup = await opened;
  await popup.waitForLoadState('domcontentloaded');
  expect(popup.url()).toBe('https://www.mljtrust.org/search/?q=John%203');
  await popup.close();
});
