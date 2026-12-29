// src/ui/useKeptBox.ts — the words of a Composer's box kept on the phone until they are sent (mw-tnt8taa, mw-mdjddoi): the Talk sheet's and the form helper's.
// Give the Composer `text` and `onTextChange={boxChanged}`. The words are written under `key` (src/ui/unsentDraft.ts) at each change, so Back or Done does not
// lose them; a send, which empties the box, drops them. A hold cut off by the screen going away hands its words to the Composer's onTextChange once the screen
// is gone (voice-kit, mw-jy62iub), when there is no state to set and no effect to run, so the draft is then written at once (keepFromGoneBox); a screen open on
// the same key by then takes them into its box (registerDraftField). The state is the caller's, so the words outlive a Composer that is not drawn for a while.
import { useEffect, useRef, useState } from 'react';
import { keepFromGoneBox, readDraft, registerDraftField, withWords, writeDraft } from './unsentDraft';

/** `shared`: words that came in by Share, shown in place of the draft and kept only once he has changed them (mw-y3qno5.2). */
export function useKeptBox(key: string, shared?: string) {
  const [text, setText] = useState(() => shared ?? readDraft(key));
  const sharedText = useRef(shared);
  // the box, and the draft as this screen last saw it: what words that come once the screen is gone are measured against (keepFromGoneBox)
  const box = useRef(text);
  const leftDraft = useRef('');
  useEffect(() => {
    box.current = text;
    if (text !== sharedText.current) {
      sharedText.current = undefined;
      writeDraft(key, text);
    }
    leftDraft.current = readDraft(key);
  }, [key, text]);
  // words of a screen with this key that has gone, coming while this one is open, go in its box
  useEffect(() => registerDraftField(key, (words) => setText((now) => withWords(now, words))), [key]);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const boxChanged = (next: string): void => {
    const before = box.current;
    box.current = next;
    if (mounted.current) setText(next);
    else leftDraft.current = keepFromGoneBox(key, before, next, leftDraft.current);
  };
  return { text, setText, boxChanged, mounted };
}
