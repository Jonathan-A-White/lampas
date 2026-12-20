// tests/e2e/door-clear.ts — the floating ? stands clear of a control (mw-fnvjof.17.497): the box of the control and the box of [data-floating-tutor] do not meet, and a touch at the control's middle and at its end nearest the ?
// reaches the control and not the ?. The shared check of the specs that open a sheet or a dock (door-overlap.spec.ts, reader-split-dock.spec.ts, timeline-dock.spec.ts).
import { expect, type Locator, type Page } from '@playwright/test';
import { FLOATING } from './open-tutor';

export type Box = { x: number; y: number; width: number; height: number };

export const overlaps = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Asserts the box of `button` is apart from the ?'s, and that what is under the middle of the button and under its end nearest the ? is the button itself. */
export async function expectApartFromDoor(page: Page, button: Locator, label: string, hand: 'right' | 'left' = 'right'): Promise<void> {
  const door = page.locator(FLOATING);
  await expect(door, `the ? is drawn while ${label} is`).toBeVisible();
  // a sheet slides in and a dock is let go of; the ? settles at the next frame after it, so the boxes are asked until they are apart (a ? that never leaves fails at the poll's end)
  await expect
    .poll(async () => {
      const [d, at] = [(await door.boundingBox())!, (await button.boundingBox())!];
      return overlaps(d, at);
    }, { message: `the ? stays over ${label}` })
    .toBe(false);
  const at = (await button.boundingBox())!;
  for (const x of [at.x + at.width / 2, hand === 'right' ? at.x + at.width - 3 : at.x + 3]) {
    const reached = await button.evaluate((el, [px, py]) => el.contains(document.elementFromPoint(px, py)), [x, at.y + at.height / 2]);
    expect(reached, `a touch at ${Math.round(x)},${Math.round(at.y + at.height / 2)} on ${label} reaches it, not the ?`).toBe(true);
  }
}
