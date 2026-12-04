// tests/e2e/passage-view.spec.ts — a section heading opens the Verse view for its passage (mw-5r3p30.73), at phone width: the heading and range at
// the top, the passage big, the same row of actions, the one hold bar at the foot, a heading that is one 44 px target and still looks
// as it did. jsdom has no layout, so every size and place is proven here.
import { expect, test, type Page } from '@playwright/test';
import { makeFakePostern, SYNERGEI_ANSWER } from '../support/fake-postern';
import { routePostern } from '../support/playwright-postern';
import { honestMic, honestSpeech, spoken } from '../support/honest-fakes';
import { untilSettled } from '../support/settled';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

const VIEWPORT = { width: 390, height: 844 };
const BAR_HEIGHT = 96;
const HEADING = 'Walking by the Spirit';

async function start(page: Page, hash = '/#/?c=8&view=english&weave=solid'): Promise<void> {
  await page.setViewportSize(VIEWPORT);
  const fake = makeFakePostern();
  fake.autoReply = { status: 'answered', answer: SYNERGEI_ANSWER };
  await routePostern(page, fake);
  // the composer shows its Hold to ask bar on a phone that can recognise speech
  await honestMic(page);
  await openUnlocked(page);
  await page.goto(hash);
}

test('the heading is one 44 px button over its whole width and sits where the heading sat', async ({ page }) => {
  await start(page);
  const heading = page.locator('[data-heading]', { hasText: HEADING });
  await expect(heading).toBeVisible();
  const h = await heading.boundingBox();
  const b = await heading.getByRole('button').boundingBox();
  if (!h || !b) throw new Error('no boxes');
  // the button covers the heading's whole width and is a thumb tall; the heading itself keeps the height of its text (about one line)
  expect(b.width).toBeGreaterThanOrEqual(h.width - 0.5);
  expect(b.height).toBeGreaterThanOrEqual(43.5);
  expect(h.height).toBeLessThan(40);
  expect(await heading.evaluate((el) => getComputedStyle(el).fontSize)).toBe('18px');
});

test('Listen: the heading and range at the top, the passage big, the row of actions in one row of three, the one bar', async ({ page }) => {
  await start(page);
  await page.locator('[data-heading]', { hasText: HEADING }).getByRole('button').click();
  const view = page.getByRole('region', { name: 'Verse view' });
  await expect(view).toBeVisible();
  const title = view.getByRole('heading', { name: `${HEADING}, Romans 8:1-11` });
  await expect(title).toBeVisible();
  // the title keeps to the header: inside the phone, at most two lines
  const t = await title.boundingBox();
  if (!t) throw new Error('no title box');
  expect(t.x).toBeGreaterThanOrEqual(0);
  expect(t.x + t.width).toBeLessThanOrEqual(VIEWPORT.width);
  expect(t.height).toBeLessThanOrEqual(90);
  // the range is never cut: its own line shows whole
  const range = title.getByText('Romans 8:1-11', { exact: true });
  expect(await range.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

  const text = view.locator('[data-sheet-verse] [data-passage-text]').first();
  expect(await text.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
  await expect(view.locator('[data-passage-verse]')).toHaveCount(11);

  const row = view.getByRole('group', { name: 'Actions', exact: true });
  const tops = new Set<number>();
  for (const button of await row.getByRole('button').all()) {
    const b = await button.boundingBox();
    if (!b) throw new Error('no button box');
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(VIEWPORT.width);
    expect(b.height).toBeGreaterThanOrEqual(43.5);
    tops.add(Math.round(b.y));
  }
  expect(tops.size).toBe(1);

  // the passage is longer than the screen: it scrolls in a box of its own, which takes what the tools, the row and the foot leave (mw-5r3p30.896), and the row of actions is in sight under it
  const box = view.locator('[data-passage-box]');
  const boxSize = await box.evaluate((el) => ({ client: el.clientHeight, scroll: el.scrollHeight }));
  expect(boxSize.scroll).toBeGreaterThan(boxSize.client);
  const rowBox = await row.boundingBox();
  if (!rowBox) throw new Error('no row box');
  expect(rowBox.y + rowBox.height).toBeLessThanOrEqual(VIEWPORT.height - BAR_HEIGHT);

  const bars = page.locator('.lp-bar');
  await expect(bars).toHaveCount(0);
  const play = view.locator('[data-verse-bar]').getByRole('button', { name: 'Play verses 1-11', exact: true });
  await expect(play).toHaveCount(1);
  const bar = await play.boundingBox();
  if (!bar) throw new Error('no Play button');
  expect(bar.height).toBeGreaterThanOrEqual(BAR_HEIGHT - 0.5);
  expect(bar.y + bar.height).toBeLessThanOrEqual(VIEWPORT.height);
  await expect(page.locator('[data-talk-bar]')).toHaveCount(0);

  const { scrollWidth, clientWidth, scrollTop } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollTop: document.documentElement.scrollTop,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  expect(scrollTop).toBe(0);
  await shot(page, 'passage-view-listen');

  // the passage scrolls inside the view, the bar stays; Back returns to the Reader
  await expect(view.getByRole('button', { name: 'Ask the tutor', exact: true })).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Verse view' })).toHaveCount(0);
  await expect(page.locator('[data-reader]')).toBeVisible();
});

test('the passage sits on the page like the Reader\'s text, with no border drawn round it, and Listen is in reach (mw-5r3p30.501)', async ({ page }) => {
  await start(page, '/#/?b=eph&c=5&view=greek&weave=off');
  await page.getByRole('button', { name: 'Wives and Husbands' }).first().click();
  const view = page.getByRole('region', { name: 'Verse view' });
  await expect(view.getByRole('heading', { name: 'Wives and Husbands, Ephesians 5:21-33' })).toBeVisible();
  const box = view.locator('[data-passage-box]');
  expect(await box.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('0px');
  expect(await box.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe('0px');
  const listen = view.getByRole('button', { name: 'Listen', exact: true });
  const b = await listen.boundingBox();
  if (!b) throw new Error('no Listen box');
  expect(b.y).toBeGreaterThanOrEqual(0);
  expect(b.y + b.height).toBeLessThanOrEqual(VIEWPORT.height);
  await shot(page, 'passage-view-no-border');
});

test('Read it aloud: the reading check for the passage above the one bar', async ({ page }) => {
  await start(page, '/#/?c=8&view=greek&weave=off');
  await page.locator('[data-heading]', { hasText: 'Heirs with Christ' }).getByRole('button').click();
  const view = page.getByRole('region', { name: 'Verse view' });
  await expect(view.getByRole('heading', { name: 'Heirs with Christ, Romans 8:12-17' })).toBeVisible();
  await view.getByRole('button', { name: 'Read it aloud', exact: true }).click();
  await expect(view.getByRole('region', { name: 'Reading check' })).toBeVisible();
  await expect(page.locator('.lp-bar')).toHaveCount(1);
  await expect(page.locator('.lp-bar').first()).toHaveText('Hold to read verses 12-17');
  await shot(page, 'passage-view-read');
});

test('Listen: Play reads the passage on by itself, lights the verse being read and keeps it in view in the passage box', async ({ page }) => {
  await honestSpeech(page, { langs: ['en-US', 'el-GR'], msPerWord: 100 });
  await start(page);
  await page.locator('[data-heading]', { hasText: HEADING }).getByRole('button').click();
  const view = page.getByRole('region', { name: 'Verse view' });
  await view.getByRole('button', { name: 'Play verses 1-11', exact: true }).click();
  // the speaking bar takes over from Play: Pause, Restart and Stop, and no hold bar anywhere
  const bar = page.getByRole('region', { name: 'Speaking', exact: true });
  await expect(bar.getByRole('button')).toHaveText(['Pause', 'Restart', 'Stop']);
  await expect(page.locator('.lp-bar')).toHaveCount(0);
  await expect(view.locator('[data-passage-verse="1"][data-reading]')).toHaveCount(1);
  // it moves verse to verse by itself; the verse lit starts inside the box (a verse taller than the box has its top at the box's top). The reading goes on while the spec looks, so a look
  // taken on a loaded host found the verse it waited for already read past (verse 8 lit, then no verse lit at all, for 30 s: mw-fnvjof.17.397): the spec holds the reading with Pause the
  // moment a verse at or past the one it wants is lit, reads the box and that verse while it stands still, and lets it go on with Resume.
  const box = view.locator('[data-passage-box]');
  const litNow = () => page.evaluate(() => Number(document.querySelector('[data-passage-box] [data-passage-verse][data-reading]')?.getAttribute('data-passage-verse') ?? 0));
  const speaking = page.getByRole('region', { name: 'Speaking', exact: true });
  for (const n of [4, 8, 11]) {
    await expect.poll(litNow, { message: `verse ${n} or a later one is lit`, timeout: 60_000 }).toBeGreaterThanOrEqual(n);
    await speaking.getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(speaking.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();
    // held: the verse that was lit stays lit, and the box moves to it after the mark is on it, so both boxes are read again until the verse starts inside the box (one look, taken the
    // moment the mark showed, read the box before its scroll arrived on a loaded host: inner.y -2 against a box at 86, mw-fnvjof.17.224)
    const lit = view.locator('[data-passage-verse][data-reading]');
    await untilSettled(
      async () => ({ outer: await box.boundingBox(), inner: (await lit.count()) === 1 ? await lit.boundingBox() : null }),
      ({ outer, inner }) => {
        if (!outer || !inner) return 'the box or the lit verse has no box';
        if (inner.y < outer.y - 1) return `the verse starts ${Math.round(outer.y - inner.y)} px above the box (y ${Math.round(inner.y)}, box y ${Math.round(outer.y)})`;
        if (inner.y >= outer.y + outer.height - 20) return 'the verse starts at the foot of the box';
        if (inner.height <= outer.height && inner.y + inner.height > outer.y + outer.height + 1) return 'the verse ends below the box';
        return null;
      },
      { message: `verse ${n} or a later one is lit and in view in the passage box` },
    );
    await speaking.getByRole('button', { name: 'Resume', exact: true }).click();
    await expect(speaking.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  }
  await shot(page, 'passage-view-listening');
  // the end of the passage: it stops by itself and offers Play again
  await expect(view.getByRole('button', { name: 'Play again', exact: true })).toBeVisible({ timeout: 60_000 });
  expect((await spoken(page)).some((u) => u.text.includes('Therefore there is now no condemnation'))).toBe(true);
});
