// src/reader/XrefLetter.tsx — a letter of cross-references in the Reader's text (mw-fnvjof.17.429; docs/design/cross-references.md 'The letters in the text'). VerseText draws one before each phrase
// another passage bears on (src/xrefs/letters.ts says where). A small raised lowercase letter in the accent colour, sans, 0.7 of the text's size; tapped, it is filled (the accent behind it) while its
// group is open. It is a span with role button, an inline-block exactly 44 px tall: it keeps the text's own face and size and the 44 px line height (--lp-tap), so its box is the line's own box and
// moves no line apart, and the raised glyph in it has a line height of 0, so it adds no height; its text-indent is 0, or a poetry line's hanging indent (src/index.css [data-line]) would move the glyph out of its own box. Its 32 px width is padding taken back from its neighbours by negative margins, as a raised verse number's
// box is (src/reader/raisedNumber.ts). Standing first in its verse it does not reach back over the verse number: it starts where the number's box ends (`first`). The letter and a word joiner are in a
// nowrap span, which keeps the letter on the line of the word it stands before (Chrome breaks after an inline-block even before a joiner, mw-u2w5klk.303).
import type { KeyboardEvent } from 'react';
import { NO_SELECT } from '../ui/longPress';

/** Where a letter that stands first in its verse starts: past a paragraph's raised number, whose 44 px box reaches 0.75 rem over the verse's first words (-mx-3), or straight after a number whose box
 * takes its own room (Verse by verse, a wide Septuagint label). */
export type FirstAfter = 'pulled' | 'plain';

/** The touch box: 12 px reached back over the gap before it (a line's start in a right-to-left paragraph has 12 px of padding to reach into), 16 px forward over the word it stands before; with the
 * narrowest glyph, 6 px, it is 34 px wide. First in its verse: none back (the number's box is there), 10 px of its own and 18 px forward. */
const REACH = 'ps-[12px] -ms-[12px] pe-[16px] -me-[16px]';
const REACH_FIRST = 'ps-[10px] pe-[18px] -me-[18px]';

export function XrefLetter({ letter, label, open, onOpen, first }: {
  letter: string;
  /** 'Cross-references: sang responsively, 5 passages' */
  label: string;
  /** its group is the one open: drawn filled */
  open: boolean;
  onOpen: () => void;
  /** it stands first in its verse, after the verse number */
  first?: FirstAfter;
}) {
  const keys = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen();
    }
  };
  return (
    <span className="whitespace-nowrap">
      <span
        role="button"
        tabIndex={0}
        data-xref={letter}
        aria-label={label}
        aria-pressed={open}
        onClick={(e) => {
          e.stopPropagation();
          onOpen();
        }}
        onKeyDown={keys}
        className={`${NO_SELECT} inline-block h-(--lp-tap) cursor-pointer align-baseline indent-0 leading-(--lp-tap) ${first ? `${first === 'pulled' ? 'ms-3' : ''} ${REACH_FIRST}` : REACH}`}
      >
        {/* in a right-to-left line the letter keeps its own direction */}
        <span aria-hidden="true" dir="ltr" data-xref-glyph className={`relative -top-[0.6em] rounded-sm px-[0.15em] font-sans text-[0.7em] font-semibold leading-[0] ${open ? 'bg-accent text-accent-fg' : 'text-accent'}`}>
          {letter}
        </span>
      </span>
      {'\u2060'}
    </span>
  );
}
