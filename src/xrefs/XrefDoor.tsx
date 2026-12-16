// src/xrefs/XrefDoor.tsx — the second way into the list of cross-references, with no letter (mw-fnvjof.17.430; docs/design/cross-references.md 'The list'): the Verse view's Tools line has 'References · N'
// while Settings > Reading > Cross-references is On, whether the letters are shown or hidden, N the verse's passages. The door is in the line; the sheet it opens is drawn by the Verse view outside the line,
// whose one-tap guard would otherwise see the sheet's chips (as the Split chooser is).
import type { XrefGroup } from './load';

export function XrefDoor({ groups, onOpen }: { groups: readonly XrefGroup[]; onOpen: () => void }) {
  const count = groups.reduce((sum, group) => sum + group.r.length, 0);
  if (count === 0) return null;
  return (
    <button type="button" aria-haspopup="dialog" data-xref-door onClick={onOpen} className="inline-flex min-h-11 items-center justify-center rounded-lg px-2.5 text-sm font-medium text-accent active:bg-line">
      {`References · ${count}`}
    </button>
  );
}
