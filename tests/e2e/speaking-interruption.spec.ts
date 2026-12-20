// The tutor's answer read aloud, interrupted by a tapped Hebrew word (mw-5r3p30.122) at 412x915: the speaking bar shows Pause, Restart and Stop over
// the answer in the Talk sheet and covers none of its text; a tap on the Hebrew word says it and leaves the answer PAUSED, the bar offering Resume,
// which goes on from the sentence it was in. The engine is voice-kit's honest fake with a slow reader (tests/support/honest-fakes.ts).
// A sentence is cut into runs at each change of language (docs/read-aloud.md), and the run is what Resume goes on from: the second sentence is 'The Hebrew
// word' (750 ms), the Hebrew word, '(tsedeq) is about ...'. Which run the tap finds under way depends on how long the tap took to arrive (mw-fnvjof.17.149),
// so each case below says which run it taps in and the Resume is checked against the run the speech log shows was interrupted, not against a fixed one.
import { expect, test, type Page } from '@playwright/test';
import { makeFakePostern } from '../support/fake-postern';
import { routePostern } from '../support/playwright-postern';
import { honestSpeech, spoken } from '../support/honest-fakes';
import { shot } from './shot';
import { openUnlocked } from './unlocked';
import { openTalkAbout } from './verse-view';
import { talkField } from './talk-field';

const SENTENCES = [
  'Paul is describing righteousness as a status given by God, not earned by the one who receives it.',
  'The Hebrew word צֶדֶק (tsedeq) is about being in the right before God and before his people.',
  'That is why the next verses speak of no condemnation for those who are in Christ Jesus.',
];
const ANSWER = { answer: SENTENCES.join(' '), words: [] };

const bar = (page: Page) => page.getByRole('region', { name: 'Speaking', exact: true });

// where the tap lands: 'any' as soon as the first sentence is heard (whichever run is then under way), 'after-first-run' once 'The Hebrew word' has been said
const TAPS = ['any', 'after-first-run'] as const;

for (const tapAt of TAPS) {
test(`the bar sits clear of the answer, a tapped Hebrew word pauses the answer and Resume goes on from its sentence (tap: ${tapAt})`, async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await honestSpeech(page, { langs: ['en-US', 'el-GR', 'he-IL'], msPerWord: 250 });
  const fake = makeFakePostern();
  fake.autoReply = { status: 'answered', answer: ANSWER };
  await routePostern(page, fake);
  await openUnlocked(page);
  await page.goto('/');
  await openTalkAbout(page, 28);
  const sheet = page.getByRole('dialog', { name: 'Talk about Romans 8:28' });
  await (await talkField(sheet)).fill('Where does righteousness come from?');
  await sheet.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(sheet.locator('[data-turn] [lang="he"]')).toHaveCount(1);

  // while the answer is read: the bar, 44 px targets, below every line of the answer
  await expect(bar(page).getByRole('button')).toHaveText(['Pause', 'Restart', 'Stop']);
  const box = await bar(page).boundingBox();
  const answerEnd = await page.evaluate(() => {
    const turn = document.querySelector('[data-turn]') as HTMLElement;
    let scroller: HTMLElement | null = turn;
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    const r = (scroller ?? turn).getBoundingClientRect();
    return r.y + r.height;
  });
  expect(box && box.y >= answerEnd - 1).toBe(true);
  expect(box && box.x >= 0 && box.x + box.width <= 412).toBe(true);
  for (const name of ['Pause', 'Restart', 'Stop']) {
    const b = await bar(page).getByRole('button', { name, exact: true }).boundingBox();
    expect(b?.height).toBeGreaterThanOrEqual(43.5);
    expect(b?.width).toBeGreaterThanOrEqual(43.5);
  }
  await shot(page, 'speaking-interruption-playing');

  // the first sentence is heard; the tap on the Hebrew word interrupts the second
  await expect.poll(async () => (await spoken(page)).filter((e) => e.outcome === 'ended').length, { timeout: 15_000 }).toBeGreaterThanOrEqual(1);
  if (tapAt === 'after-first-run') {
    await expect.poll(async () => (await spoken(page)).some((e) => e.text.startsWith('The Hebrew word') && e.outcome === 'ended'), { timeout: 15_000 }).toBe(true);
  }
  await sheet.locator('[data-turn] button:has([lang="he"])').click();
  // the guide opens over the sheet: the bar is in it, in view, with Resume
  const guide = page.getByRole('dialog', { name: 'How to say it' });
  await expect(guide).toBeVisible();
  await expect(guide.getByRole('region', { name: 'Speaking', exact: true }).getByRole('button')).toHaveText(['Resume', 'Restart', 'Stop']);
  await shot(page, 'speaking-interruption-paused');

  // the answer's run the tap cut off (or, between two runs, the first one it cancelled) is where Resume goes on; the tapped word is the last thing said, after it
  const said = async () => {
    const log = await spoken(page);
    const cut = log.findIndex((e) => e.outcome === 'interrupted' || e.outcome === 'canceled');
    const last = log[log.length - 1];
    return { log, cut, last, tapped: cut >= 0 && last.text === 'צֶדֶק' && last.lang === 'he-IL' && last.outcome === 'ended' };
  };
  await expect.poll(async () => (await said()).tapped, { timeout: 15_000 }).toBe(true);
  const { log, cut } = await said();
  const interrupted = log[cut].text;
  expect(['The Hebrew word', 'צֶדֶק', '(tsedeq)'].some((start) => interrupted.startsWith(start))).toBe(true);
  const mark = log.length;
  await bar(page).getByRole('button', { name: 'Resume', exact: true }).click();
  await expect(bar(page).getByRole('button')).toHaveText(['Pause', 'Restart', 'Stop']);
  // the bar shows Pause the moment Resume is pressed, but the speech log gets the run it goes on from a little after (and a loaded host's a little more): look again until the first run after the mark is there
  await expect.poll(async () => (await spoken(page)).slice(mark)[0]?.text, { message: 'Resume goes on from the run the tap cut off', timeout: 15_000 }).toBe(interrupted);
  const resumed = (await spoken(page)).slice(mark).map((e) => e.text);
  expect(resumed.join(' ')).not.toContain('Paul is describing');
  // the rest of the answer is English and is said in the English voice: the Hebrew word said beside it does not leave its language on what Resume goes on with (mw-fnvjof.17.180)
  await expect.poll(async () => (await spoken(page)).slice(mark).some((e) => e.text.startsWith('That is why the next verses')), { timeout: 20_000 }).toBe(true);
  const after = (await spoken(page)).slice(mark);
  for (const start of ['(tsedeq) is about', 'That is why the next verses']) {
    const runs = after.filter((e) => e.text.startsWith(start));
    expect(runs.length, start).toBeGreaterThan(0);
    for (const run of runs) expect(run.lang, run.text).toBe('en-US');
  }
});
}
