// src/history/FootNav.tsx — Back and Forward at the foot of the Reader (mw-fi2wq9i.4; the vault's plans/lampas-history-2026-12-23, back-forward/foot.png): two quiet arrows, 48 x 44 px each, at the end
// of the row away from the Split button. An arrow with nowhere to go stays where it is, dim, and says so; pressed (or focused by the keyboard) a live one shows its place above it ('‹ Genesis 1',
// drawn from data-where by `.foot-nav` in src/index.css). It takes labels and callbacks only and knows nothing of the app.

/** Where an arrow goes, by name, and the step. */
export interface FootStep {
  label: string;
  go: () => void;
}

const ARROWS = {
  back: { says: 'Back', path: 'M10 3.5 5.5 8l4.5 4.5', shows: (label: string) => `‹ ${label}` },
  forward: { says: 'Forward', path: 'M6 3.5 10.5 8 6 12.5', shows: (label: string) => `${label} ›` },
};

function Arrow({ way, step }: { way: keyof typeof ARROWS; step: FootStep | null }) {
  const { says, path, shows } = ARROWS[way];
  return (
    <button
      type="button"
      data-way={way}
      data-where={step ? shows(step.label) : undefined}
      aria-label={step ? `${says} to ${step.label}` : `${says}, nowhere to go`}
      // not `disabled`: the arrow he has just used keeps the keyboard's focus when it has nowhere further to go
      aria-disabled={step ? undefined : true}
      onClick={() => step?.go()}
    >
      <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d={path} />
      </svg>
    </button>
  );
}

/** `hand` is the side the Split button stands at: the arrows take the other. `covered`: a sheet is over the row, and no control under it is reached. */
export function FootNav({ back, forward, hand, covered = false }: { back: FootStep | null; forward: FootStep | null; hand: 'left' | 'right'; covered?: boolean }) {
  return (
    <div data-foot-nav="" data-hand={hand} role="group" aria-label="History" inert={covered} className="foot-nav">
      <Arrow way="back" step={back} />
      <Arrow way="forward" step={forward} />
    </div>
  );
}
