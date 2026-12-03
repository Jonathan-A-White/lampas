// tests/support/swipe-up.ts — a finger drawn up across an element in jsdom (src/ui/swipeAway.ts takes pointer events: down on the element, up on the window).
import { fireEvent } from '@testing-library/react';

/** Presses on `el` and lifts `dy` px above it (negative is up), `dx` px across. */
export function swipeUp(el: Element, { dy = -90, dx = 4 }: { dy?: number; dx?: number } = {}): void {
  const at = { pointerId: 1, pointerType: 'touch', isPrimary: true };
  fireEvent.pointerDown(el, { ...at, clientX: 200, clientY: 300 });
  fireEvent.pointerUp(window, { ...at, clientX: 200 + dx, clientY: 300 + dy });
}
