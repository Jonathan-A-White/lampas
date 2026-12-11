// src/reader/split/DockPullHint.tsx — the tip of the pull (mw-fnvjof.17.417): the first time he closes the dock the Reader draws this once, a Tip line saying the chapter line can be pulled up to bring it back
// (src/tips/hints.ts, event DOCK_CLOSED; Help lists it under Tips). It is counted as seen as it is drawn (HintCard `once`): a second close, or a reload, draws none. It sits in the Reader's flow above the text.
import { DOCK_CLOSED } from '../../tips/hints';
import { HintCard } from '../../tips/HintCard';

export function DockPullHint() {
  return <HintCard event={DOCK_CLOSED} once className="mx-2 mt-2 shrink-0" />;
}
