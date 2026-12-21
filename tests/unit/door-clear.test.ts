// tests/unit/door-clear.test.ts — where the floating ? stands over a row of buttons (src/tutor/doorClear.ts, mw-fnvjof.17.497). jsdom has no layout, so each box is the one the test says; the layout claim is
// proven by tests/e2e/door-overlap.spec.ts at 390x844 and 844x390.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepDoorClear } from '../../src/tutor/doorClear';

const WINDOW = { width: 390, height: 844 };
const FLOOR = 796; // 48 px bar floor: the lowest the ?'s foot may stand, less the gap, is 788

const rect = (left: number, top: number, width: number, height: number): DOMRect => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

/** The ?, with the box its `bottom` gives (the stylesheet's 17 rem: 844 - 48 - 272 = 524 for its foot), and a row with one button at `button`. */
function stage(button: DOMRect | null) {
  document.body.innerHTML = '<button data-floating-tutor></button><div data-dock-handle><button>Close</button></div>';
  const door = document.querySelector<HTMLElement>('[data-floating-tutor]')!;
  const close = document.querySelector<HTMLElement>('[data-dock-handle] button')!;
  door.getBoundingClientRect = () => {
    const bottom = door.style.bottom;
    if (bottom === 'var(--lp-bar-inset)') return rect(322, FLOOR - 56, 56, 56);
    const foot = bottom.endsWith('px') ? WINDOW.height - parseFloat(bottom) : 524;
    return rect(322, foot - 56, 56, 56);
  };
  if (button) close.getBoundingClientRect = () => button;
  else close.getBoundingClientRect = () => rect(0, 0, 0, 0);
  // the ? is topmost wherever it is asked; the row's button is under it where they meet
  document.elementFromPoint = () => close;
  return door;
}

beforeEach(() => {
  vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(WINDOW.height);
  vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(WINDOW.width);
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('keepDoorClear', () => {
  it('leaves the ? where its stylesheet puts it when no button is under it', () => {
    const door = stage(rect(310, 300, 66, 44));
    keepDoorClear(door);
    expect(door.style.bottom).toBe('');
  });

  it('lifts the ? to just above a handle row whose Close it stands over', () => {
    const door = stage(rect(310, 490, 66, 44));
    keepDoorClear(door);
    // the foot of the ? is 8 px above the button's top (490 - 8 = 482): bottom = 844 - 482
    expect(door.style.bottom).toBe('362px');
  });

  it('lifts the ? off a button it stands dead-centre over, where the point asked is the ?’s own round icon (mw-fnvjof.17.510)', () => {
    // the ? is a button holding an svg: at the middle of a Done under it, elementFromPoint answers the svg, not the button
    const door = stage(rect(310, 490, 66, 44));
    door.innerHTML = '<svg aria-hidden="true"></svg>';
    const icon = door.querySelector('svg')!;
    document.elementFromPoint = () => icon;
    keepDoorClear(door);
    expect(door.style.bottom).toBe('362px');
  });

  it('puts it just below the row where the room above is short of the shell’s bars', () => {
    const door = stage(rect(310, 90, 66, 44));
    door.getBoundingClientRect = () => {
      const bottom = door.style.bottom;
      if (bottom === 'var(--lp-bar-inset)') return rect(322, FLOOR - 56, 56, 56);
      const foot = bottom.endsWith('px') ? WINDOW.height - parseFloat(bottom) : 160;
      return rect(322, foot - 56, 56, 56);
    };
    keepDoorClear(door);
    // above would put its top at 90 - 8 - 56 = 26, under the least 64: it stands below, its top 8 px under the button's foot (134 + 8 = 142)
    expect(door.style.bottom).toBe(`${WINDOW.height - 142 - 56}px`);
  });

  it('is put back where the stylesheet has it once the row has gone', () => {
    const door = stage(rect(310, 490, 66, 44));
    keepDoorClear(door);
    expect(door.style.bottom).not.toBe('');
    document.querySelector('[data-dock-handle]')!.remove();
    keepDoorClear(door);
    expect(door.style.bottom).toBe('');
  });

  it('keeps clear of a row marked data-door-clear, as of a handle row', () => {
    const door = stage(null);
    document.querySelector('[data-dock-handle]')!.removeAttribute('data-dock-handle');
    document.querySelector('div')!.setAttribute('data-door-clear', '');
    document.querySelector<HTMLElement>('div button')!.getBoundingClientRect = () => rect(330, 500, 44, 44);
    keepDoorClear(door);
    expect(door.style.bottom).toBe('352px');
  });
});
