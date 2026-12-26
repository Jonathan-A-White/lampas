// tests/e2e/dock-row.ts — the split's handle row as it is laid out (mw-fi2wq9i.40): the name button's box, whether the name is cut, and what is wrong with the row's controls (two that meet, one
// under a fingertip, one outside the row).
import type { Page } from '@playwright/test';

export interface HandleRow {
  width: number;
  height: number;
  name: { width: number; height: number };
  /** the name is wider than the box it is drawn in, so some of it is not to be read */
  cut: boolean;
  faults: string[];
}

export const handleRow = (page: Page): Promise<HandleRow> =>
  page.locator('[data-dock-handle]').evaluate((row) => {
    const at = row.getBoundingClientRect();
    const controls = [...row.querySelectorAll<HTMLElement>('button, [role="separator"]')]
      .map((el) => ({ label: el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '', r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0);
    const small = controls.filter(({ r }) => r.width < 43.5 || r.height < 43.5).map(({ label, r }) => `small: ${label} ${r.width} x ${r.height}`);
    const outside = controls
      .filter(({ r }) => r.left < at.left - 0.5 || r.right > at.right + 0.5 || r.top < at.top - 0.5 || r.bottom > at.bottom + 0.5)
      .map(({ label }) => `outside the row: ${label}`);
    const meet = controls.flatMap((a, i) =>
      controls.slice(i + 1).flatMap((b) => (a.r.left < b.r.right - 0.5 && b.r.left < a.r.right - 0.5 && a.r.top < b.r.bottom - 0.5 && b.r.top < a.r.bottom - 0.5 ? [`meet: ${a.label} and ${b.label}`] : [])),
    );
    const title = row.querySelector<HTMLElement>('[data-dock-title]')!;
    const name = title.closest('button')!.getBoundingClientRect();
    return {
      width: at.width,
      height: at.height,
      name: { width: name.width, height: name.height },
      cut: title.scrollWidth > title.clientWidth,
      faults: [...small, ...outside, ...meet],
    };
  });
