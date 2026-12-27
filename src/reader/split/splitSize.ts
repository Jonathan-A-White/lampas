// src/reader/split/splitSize.ts — the Reader split's divider as pure maths (docs/design/reader-split.md D4, as the Governor changed it on 2026-11-06: "Do a, but allow for dynamic sizes
// (not just 3 fixed ones)"). The dock has no fixed sizes: the divider rests wherever he lets go, between a smallest size (its handle row and two text lines, or the body's own
// minimum a caller passes, and the foot the phone keeps clear) and a largest (the passage above keeps two lines). A drag past the smallest by CLOSE_DISTANCE closes.
// The size is kept as a fraction of the box, so a box that turns or grows keeps it (the bounds are worked out again from the box). PROVISIONAL, the Governor to confirm: the bounds, Half as
// the first opening, the tenth of a step and the 80 px. Sideways and wide the same sums run on the box's width, with the bounds of a width (ROW_DOCK_MIN, ROW_PASSAGE_MIN).
import { CLOSE_DISTANCE } from '../../ui/sheetDrag';

export { CLOSE_DISTANCE };

/** The dock's handle row, the divider: 44 px, the sheets' own. */
export const HANDLE_ROW = 44;
/** One line of text, for the bounds: the Reader's 44 px line. */
export const TEXT_LINE = 44;
/** Lines of text the dock keeps at its smallest, and the passage keeps at the dock's largest. */
export const DOCK_LINES = 2;
export const PASSAGE_LINES = 2;
/** Side by side the lengths are widths, where two lines mean nothing: the dock keeps at least what its handle row needs for the title, the pill and Close, and the passage keeps a column of text. */
export const ROW_DOCK_MIN = 240;
export const ROW_PASSAGE_MIN = 280;
/** History's dock is wider at its least (mw-fi2wq9i.10): its handle row holds the name, the pill, Shelf and Close, and the name stays a fingertip's button. */
export const HISTORY_ROW_MIN = 312;
/** The same for a text's dock (the name, the pill, Link and Close) and for the timeline's (Whole Bible for Link), mw-fi2wq9i.40. A map's row has no third button, so ROW_DOCK_MIN is enough for it. */
export const TEXT_ROW_MIN = 272;
export const TIMELINE_ROW_MIN = 332;
/** What the handle row and the dock add to the width of the buttons' line: the row's px-3 on both sides and the dock's 1 px border. */
export const ROW_PADDING = 25;
/** The fraction of the box the dock opens at the first time: Half. */
export const FIRST_FRACTION = 0.5;
/** An arrow key or the Larger split / Smaller split button moves the divider by this much of the box. */
export const KEY_STEP = 0.1;

export interface Bounds {
  min: number;
  max: number;
}

/** Which way the box runs: 'column' the passage above the dock (the divider moves up and down), 'row' side by side (it moves left and right). */
export type Axis = 'column' | 'row';

/**
 * The smallest and largest size, in px along the box's axis. `box` is the box's length, `body` the least the dock's body needs (default two text lines; a map passes its credit row's),
 * `foot` the room the phone's bar keeps clear at the dock's foot, `row` the handle row's height as it is drawn (44, more when its buttons stand on a line of their own). Side by side (`axis` 'row') the box is a width: the dock keeps ROW_DOCK_MIN and the passage ROW_PASSAGE_MIN. In a box too small
 * for both ends the largest gives way to the smallest. `across` is the dock's least width side by side, and `buttons` the width of the handle row's buttons as they are drawn: they are in rem and grow with
 * the text while `across` is px, so the least width holds their line too (mw-fi2wq9i.68), but never takes the passage under ROW_PASSAGE_MIN for it.
 */
export function boundsOf({ box, body = 0, foot = 0, row = HANDLE_ROW, axis = 'column', across = ROW_DOCK_MIN, buttons = 0 }: { box: number; body?: number; foot?: number; row?: number; axis?: Axis; across?: number; buttons?: number }): Bounds {
  if (axis === 'row') {
    const least = buttons > 0 ? Math.max(across, Math.min(buttons + ROW_PADDING, box - ROW_PASSAGE_MIN)) : across;
    return { min: least, max: Math.max(least, box - ROW_PASSAGE_MIN) };
  }
  const min = row + Math.max(DOCK_LINES * TEXT_LINE, body) + foot;
  return { min, max: Math.max(min, box - PASSAGE_LINES * TEXT_LINE) };
}

export const clampSize = (size: number, bounds: Bounds): number => Math.min(bounds.max, Math.max(bounds.min, size));

/** The size as a fraction of the box, to keep. */
export const fractionOf = (size: number, box: number): number => (box > 0 ? Math.round((size / box) * 10_000) / 10_000 : FIRST_FRACTION);

/** The size a kept fraction makes in this box, inside the bounds. */
export const sizeOf = (fraction: number, box: number, bounds: Bounds): number => clampSize(fraction * box, bounds);

/** Where a drag lets go: the size it rests at (no snapping, only the bounds), and whether it was pulled past the smallest size by CLOSE_DISTANCE, which closes. */
export function dragTo(raw: number, bounds: Bounds): { size: number; close: boolean } {
  return { size: clampSize(raw, bounds), close: bounds.min - raw >= CLOSE_DISTANCE };
}

/** The size one tenth of the box larger (`by` 1) or smaller (-1), inside the bounds. */
export const stepSize = (size: number, box: number, bounds: Bounds, by: 1 | -1): number => clampSize(size + by * KEY_STEP * box, bounds);

/** What a key does to the divider: the size it makes, or null for a key that is not its own. Up and Down move a divider that runs across (the column), Left and Right one that runs up and down (the row);
 * the key that makes the dock larger is the one that points away from it. Home goes to the smallest size and End to the largest. */
export function keyedSize(key: string, size: number, box: number, bounds: Bounds, axis: Axis): number | null {
  if (key === 'Home') return bounds.min;
  if (key === 'End') return bounds.max;
  const [larger, smaller] = axis === 'column' ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
  if (key === larger) return stepSize(size, box, bounds, 1);
  if (key === smaller) return stepSize(size, box, bounds, -1);
  return null;
}
