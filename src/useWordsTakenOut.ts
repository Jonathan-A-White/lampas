// src/useWordsTakenOut.ts — for a field saved as he types (the Index; Age, Background and Why), mw-fi2wq9i.65: a backspace over a slip must not make the talks forget, so the text as he came to the
// field is compared with the text as he leaves it, leaves the screen or puts the app away with it still open, and they forget once if words were taken out (src/data/takesOut.ts).
import { useCallback, useEffect, useRef } from 'react';
import { forgetKeptAnswers } from './data/repositories/talks';
import { takesOut } from './data/takesOut';

/** `typed(before, after)` on each change of the field, `left` when it loses focus; leaving the screen and putting the app away are seen to here. */
export function useWordsTakenOut(): { typed: (before: string, after: string) => void; left: () => void } {
  const open = useRef<{ came: string; now: string } | null>(null);
  const typed = useCallback((before: string, after: string) => {
    open.current = { came: open.current?.came ?? before, now: after };
  }, []);
  const left = useCallback(() => {
    const was = open.current;
    open.current = null;
    if (was && takesOut(was.came, was.now)) void forgetKeptAnswers();
  }, []);
  useEffect(() => {
    // the phone may close an app put away without unmounting anything
    const onHidden = () => {
      if (document.visibilityState === 'hidden') left();
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      left();
    };
  }, [left]);
  return { typed, left };
}
