// src/reader/Tap.tsx — a word he can tap in the Reader's text (moved as is from VerseText.tsx, mw-9ji6ek0.15: the words inside a variant's brace are the same Tap).
import type { MouseEvent, ReactNode } from 'react';
import { NO_SELECT, useLongPress } from '../ui/longPress';
// 44 px (--lp-tap) minus 1 em, halved, top and bottom. Every face's content area is taller than 1 em (Gentium Plus
// about 1.11 em, a phone's sans about 1.1 em), so an inline word is never under 44 px whatever the font, and the line
// box stays --lp-tap tall, so the spare pixels cost no layout.
const NBSP = '\u00a0';
export const TAP_PAD = 'py-[calc((var(--lp-tap)-1em)/2)]';

/** A word he can tap: a span with role button and no chrome. The caller pads it to a 44 px tap height (an inline box
 * is as tall as its font's content area, so the padding is 44 px minus that, which differs by face). The trailing
 * space is inside so the gap between two words is tappable too. It has no horizontal padding: the gap between two words is that one space (mw-5r3p30.127). A finger held on it for half a second (`onLongPress`)
 * is a press, not a tap: the click that follows is dropped, and so is one after the finger wandered over 10 px
 * (src/ui/longPress.ts). The word never selects text and never raises the phone's callout menu, so the hold is free for the press. */
export function Tap({ onTap, onLongPress, still, lang, dir, className, children, glued, bare, ...data }: {
  /** a tap by touch or mouse gives its click: where on the word the finger was; the keyboard's Enter gives none */
  onTap: (e?: MouseEvent<HTMLElement>) => void;
  onLongPress: () => void;
  /** read only (a verse on a card): a plain span, not a button */
  still?: boolean;
  lang?: string;
  /** the direction the word is isolated in: an Old Testament weave puts English chunks (ltr) and Hebrew ones (rtl) in one row, each its own way round */
  dir?: 'ltr' | 'rtl';
  'data-lang'?: string;
  className?: string;
  children: ReactNode;
  'data-chunk'?: string;
  'data-woven'?: string;
  'data-learning'?: string;
  'data-word'?: string;
  /** a Greek word he knows drawn in gold beside the English chunk that hides it (mw-5r3p30.878): its index in the verse's words */
  'data-beside'?: string;
  'data-hint'?: string;
  'data-marked'?: string;
  /** a Septuagint word the derivation only guessed (VerseText draws its mark) */
  'data-guess'?: string;
  'data-variant'?: string;
  'data-chosen'?: string;
  'data-rp2026'?: string;
  'data-brace-word'?: string;
  /** a word of a variant chip the Weave shows in Greek (mw-9ji6ek0.37) */
  'data-brace-greek'?: string;
  'data-sheet-word'?: string;
  /** under the phrase of the open cross-references letter (src/reader/XrefLetter.tsx): the page's highlight washes it, up to `data-xref-to` characters of it where given */
  'data-xref-wash'?: string;
  'data-xref-to'?: string;
  /** the word's trailing space is a no-break space: the next thing (a variant's siglum) stays on the word's line (mw-9ji6ek0.16) */
  glued?: boolean;
  /** no trailing space: the caller draws it, outside the box the word's neighbours share (a variant run's dotted line stops at the word's last letter, mw-9ji6ek0.28) */
  bare?: boolean;
}) {
  const press = useLongPress((e) => onTap(e as MouseEvent<HTMLElement>), onLongPress);
  if (still) {
    return (
      <>
        <span lang={lang} dir={dir} {...data} className={className}>
          {children}
        </span>
        {bare ? null : ' '}
      </>
    );
  }
  // A word with a direction of its own is a bidi isolate and its trailing space stands outside it: inside, the space would sit on the isolate's own end, which is the side of the previous neighbour
  // for a left-to-right chunk and of the next for a right-to-left one, and the gaps in a row of both would fall unevenly.
  const word = (
    <span
      role="button"
      tabIndex={0}
      lang={lang}
      dir={dir}
      {...data}
      {...press}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTap();
        }
      }}
      className={`cursor-pointer ${NO_SELECT} rounded active:bg-line ${className ?? ''}`}
    >
      {children}
      {dir || bare ? null : glued ? NBSP : ' '}
    </span>
  );
  return dir ? (
    <>
      {word}
      {bare ? null : ' '}
    </>
  ) : (
    word
  );
}
