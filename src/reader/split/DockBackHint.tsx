// src/reader/split/DockBackHint.tsx — the tip of the first close (mw-fnvjof.17.417, reworded by mw-fnvjof.17.446): the first time he closes the dock the Reader draws this once, a Tip line naming the Split button that brings it back
// (src/tips/hints.ts, event DOCK_CLOSED; Help lists it under Tips). There is no swipe on the chapter line that does it: Android's swipe up for Home started there. It is counted as seen as it is drawn (HintCard `once`): a second close, or a reload, draws none. It sits in the Reader's flow above the text.
import { DOCK_CLOSED } from '../../tips/hints';
import { HintCard } from '../../tips/HintCard';

export function DockBackHint() {
  return <HintCard event={DOCK_CLOSED} once className="mx-2 mt-2 shrink-0" />;
}
