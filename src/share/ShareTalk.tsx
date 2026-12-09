// src/share/ShareTalk.tsx — the talk Share > Lampas placed its share in (mw-y3qno5.2): the Talk sheet opened on the conversation `talkRef` names, outside the
// Reader, over a scope made from the key (src/share/talkPlace.ts): a chapter, a verse or a passage of the Bible (the chapter fetched like the Reader's), a quiz
// on one, a screen's talk, or a talk of its own. It is scrolled to its end like any talk; `shared` waits in the composer and its field, not sent. A Greek word
// of an answer opens its word sheet, and Help with this word and a grammar term ask the tutor here, in this talk. A `go` in the answer opens its place while the sheet is open, as the
// round Ask button's does (src/AskTutor.tsx).
// The scope is made BEFORE the sheet is drawn (src/share/talkScope.ts useTalkScope).
import { useCallback, useEffect, useRef } from 'react';
import { helpQuestion, scopeTitle, termQuestion, type TalkScope, type WordFocus } from '../services/talk';
import { answerRuns } from '../speech/answerRuns';
import { spokenAnswer } from '../talk/drawnLinks';
import { speakTutor } from '../speech/tutorVoice';
import { stopReading } from '../speech/readAloud';
import { isHolding } from '../talk/holding';
import { READER_SUGGESTIONS, suggestionsFor } from '../tutor/screen';
import { TalkSheet } from '../Talk';
import { useTalk } from '../useTalk';
import type { TermAsk, WordHelp } from '../WordSheet';
import type { SharedContent } from './shared';

/** The Talk sheet over `scope`, with the voice, the answers read aloud and the word sheet's help wired as the Reader and the Ask the tutor button wire them. */
export function TalkHost({ scope, talkRef, book, chapter, shared, onClose }: { scope: TalkScope; talkRef: string; book: string; chapter: number; shared?: SharedContent; onClose: () => void }) {
  const openRef = useRef<string | null>(talkRef);
  const { states, say, resume } = useTalk(book, chapter, (ref, id, answer, info) => {
    if (openRef.current !== ref || isHolding()) return;
    spokenAnswer(id, answer, info.links, (words) => speakTutor(id, answerRuns(words), () => openRef.current === ref));
  }, {
    // the tutor takes him to a chapter or another place (the answer's `go`) while this sheet is open (mw-bwvd21a: a talk started from a shared photo had no door, and every go said
    // 'Could not open'): the place opens as a new Back step over the screen this sheet is on (Share, Conversations, Ask for more), which goes with it, and Back returns to that screen
    allowed: (ref) => openRef.current === ref,
  });
  useEffect(() => {
    openRef.current = talkRef;
  });
  // A talk that is gone has nothing open: an answer that comes as it goes is not read aloud.
  useEffect(() => () => void (openRef.current = null), []);
  // Opening the talk ends a reading under way, as the Ask the tutor button does.
  useEffect(() => stopReading(), []);
  const help = useCallback(
    (asked: WordHelp) => {
      const focus: WordFocus = { form: asked.form, lemma: asked.lemma, parse: asked.parse, kind: asked.kind };
      say(scope, helpQuestion(focus, scopeTitle(scope)), focus);
    },
    [say, scope],
  );
  const askTerm = useCallback((ask: TermAsk) => say(scope, termQuestion(ask.term, scopeTitle(scope)), { term: ask.term, kind: 'grammar-term' }), [say, scope]);
  const suggestions = scope.free ? undefined : scope.screen ? suggestionsFor(scope.screen.name) : scope.verse === null && !scope.quiz ? READER_SUGGESTIONS : undefined;
  return (
    <TalkSheet
      scope={scope}
      talkRef={talkRef}
      state={states[talkRef]}
      suggestions={suggestions}
      shared={shared}
      onSay={(message, focus, pictures) => say(scope, message, focus, pictures)}
      onResume={() => resume(scope)}
      onHelp={help}
      onAskTerm={askTerm}
      onClose={onClose}
    />
  );
}
