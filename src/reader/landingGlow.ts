// src/reader/landingGlow.ts — the short glow on the verse an arrow at the foot has brought him back to (mw-fi2wq9i.4): the verse carries data-landed for GLOW_MS and `[data-landed]` in src/index.css washes
// it, fading; with less motion asked for the wash stands still and then is gone. The mark is set on the element, as data-brought-verse is, so it is no state of the Reader's.

/** How long the verse is marked; the CSS animation lasts as long. */
export const GLOW_MS = 1800;

const fading = new WeakMap<Element, ReturnType<typeof setTimeout>>();

/** The first verse that begins inside `box`, else the first with any line in it. */
function firstInView(box: HTMLElement): HTMLElement | undefined {
  const view = box.getBoundingClientRect();
  const verses = [...box.querySelectorAll<HTMLElement>('[data-verse]')];
  const inside = (r: DOMRect | undefined) => r !== undefined && r.top >= view.top - 1 && r.top < view.bottom && r.left >= view.left - 1 && r.left < view.right;
  return verses.find((v) => inside(v.getClientRects()[0])) ?? verses.find((v) => [...v.getClientRects()].some((r) => r.bottom > view.top && r.top < view.bottom && r.right > view.left && r.left < view.right));
}

/** Makes `verse` glow; none named, the first in view. */
export function glowVerse(box: HTMLElement, verse?: number): void {
  const el = (verse === undefined ? null : box.querySelector<HTMLElement>(`[data-verse="${verse}"]`)) ?? firstInView(box);
  if (!el) return;
  // one verse glows at a time, and one that glows already begins again
  for (const other of box.querySelectorAll('[data-landed]')) {
    clearTimeout(fading.get(other));
    other.removeAttribute('data-landed');
  }
  void el.offsetWidth;
  el.setAttribute('data-landed', '');
  fading.set(
    el,
    setTimeout(() => el.removeAttribute('data-landed'), GLOW_MS),
  );
}
