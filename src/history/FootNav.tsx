// src/history/FootNav.tsx — Back and Forward at the foot of the Reader (mw-fi2wq9i.4; the vault's plans/lampas-history-2026-12-23, back-forward/foot.png): two quiet arrows, 48 x 44 px each, at the end
// of the row away from the Split button. An arrow with nowhere to go stays where it is, dim, and says so; pressed (or focused by the keyboard) a live one shows its place above it ('‹ Genesis 1',
// drawn from data-where by `.foot-nav` in src/index.css). Between them is the clock, 44 x 44 px, which opens the last few places (src/history/SmallThread.tsx, mw-fi2wq9i.6); `press` gives each arrow
// its tap and its hold. It takes labels and callbacks only and knows nothing of the app.

import type { ButtonHTMLAttributes } from 'react';

/** Where an arrow goes, by name, and the step. */
export interface FootStep {
  label: string;
  go: () => void;
}

/** What a button does with a finger or a click: `step.go` for a tap alone. */
type Press = Pick<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onContextMenu'>;

const ARROWS = {
  back: { says: 'Back', path: 'M10 3.5 5.5 8l4.5 4.5', shows: (label: string) => `‹ ${label}` },
  forward: { says: 'Forward', path: 'M6 3.5 10.5 8 6 12.5', shows: (label: string) => `${label} ›` },
};

function Arrow({ way, step, press }: { way: keyof typeof ARROWS; step: FootStep | null; press?: Press }) {
  const { says, path, shows } = ARROWS[way];
  return (
    <button
      type="button"
      data-way={way}
      data-where={step ? shows(step.label) : undefined}
      aria-label={step ? `${says} to ${step.label}` : `${says}, nowhere to go`}
      // not `disabled`: the arrow he has just used keeps the keyboard's focus when it has nowhere further to go
      aria-disabled={step ? undefined : true}
      aria-keyshortcuts={press ? 'Shift+Enter' : undefined}
      {...(press ?? { onClick: () => step?.go() })}
    >
      <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d={path} />
      </svg>
    </button>
  );
}

/** `hand` is the side the Split button stands at: the arrows take the other. `covered`: a sheet is over the row, and no control under it is reached. `onClock` is given the top of the clock's button, on the glass. */
export function FootNav({ back, forward, hand, covered = false, press, onClock, clockOpen = false, docked = false }: {
  back: FootStep | null;
  forward: FootStep | null;
  hand: 'left' | 'right';
  covered?: boolean;
  press?: { back: Press; forward: Press };
  onClock?: (top: number) => void;
  clockOpen?: boolean;
  /** History is beside the passage: the clock opens nothing, it shows where he is there */
  docked?: boolean;
}) {
  return (
    <div data-foot-nav="" data-hand={hand} role="group" aria-label="History" inert={covered} className="foot-nav">
      <Arrow way="back" step={back} press={press?.back} />
      {onClock ? (
        <button type="button" data-way="clock" aria-label={docked ? 'Show where you are' : 'Recent places'} aria-haspopup={docked ? undefined : 'dialog'} aria-expanded={docked ? undefined : clockOpen} onClick={(event) => onClock(event.currentTarget.getBoundingClientRect().top)}>
          <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="8" cy="8" r="6.25" />
            <path d="M8 4.5V8l2.5 1.5" />
          </svg>
        </button>
      ) : null}
      <Arrow way="forward" step={forward} press={press?.forward} />
    </div>
  );
}
