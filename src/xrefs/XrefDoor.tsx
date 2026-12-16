// src/xrefs/XrefDoor.tsx — the quiet door 'References · N' of the Verse view's Tools line (mw-fnvjof.17.430; docs/design/cross-references.md 'The list'): N is the verse's passages across all its groups. It is drawn while
// Settings > Reading > Cross-references is On, whether or not the letters are shown in the Reader, and opens the list's sheet (src/xrefs/XrefSheet.tsx) with the first group open: the way in for a keyboard and for TalkBack,
// which have no letter to tap. It sits at the end of the line, after Sermons, in the same quiet look (accent words, no border).
const QUIET_DOOR = 'inline-flex min-h-11 items-center justify-center rounded-lg px-2.5 text-sm font-medium text-accent active:bg-line';

export function XrefDoor({ count, onOpen }: { count: number; onOpen: () => void }) {
  return (
    <button type="button" aria-haspopup="dialog" data-xref-door onClick={onOpen} className={QUIET_DOOR}>
      {`References · ${count}`}
    </button>
  );
}
