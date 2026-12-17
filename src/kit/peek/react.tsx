// src/kit/peek/react.tsx — TrailChip, the chip '‹ label' over a trail (src/kit/peek/trail.ts; docs/design/cross-references.md 'Lego pieces', mw-fnvjof.17.431): drawn while a place is behind the entry he is
// on, it names the nearest, and its accessible name is 'Back to <label>'. A tap goes back to that very entry (history.go(-steps)), so it and the phone's Back cannot disagree; it never pushes. An app that
// must do something first (close what is open over the screen) takes the tap with `onGo` and goes itself. Imports React and nothing else.
import type { ReactNode } from 'react';
import type { Trail } from './trail';

export function TrailChip<P>({ trail, now, label, onGo, className, data }: {
  trail: Trail<P>;
  /** the number of the entry he is on now (what the app gave `leave` for the entries it numbers) */
  now: number;
  /** how a place is named: 'Ezra 3:11', 'Row 9 of Trees' */
  label: (place: P) => string;
  /** the tap, when the app goes itself; else history.go(-steps) */
  onGo?: (steps: number, place: P) => void;
  className?: string;
  /** data- attributes for the button */
  data?: Record<string, string>;
}): ReactNode {
  const behind = trail.nearest(now);
  if (!behind) return null;
  const name = label(behind.place);
  return (
    <button
      type="button"
      aria-label={`Back to ${name}`}
      className={className}
      {...data}
      onClick={() => {
        if (onGo) onGo(behind.steps, behind.place);
        else window.history.go(-behind.steps);
      }}
    >
      {/* a no-break space: a plain one between the arrow and the name is dropped where the button lays its content out as flex items */}
      <span aria-hidden="true">‹</span>
      {'\u00a0'}
      {name}
    </button>
  );
}
