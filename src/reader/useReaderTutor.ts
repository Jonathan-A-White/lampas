// src/reader/useReaderTutor.ts — the Reader's tutor wiring (docs/module-map.md R1b): which Talk sheet is open and what it is about, and every way
// the Reader asks the tutor: Help with this word (helpWithWord), a grammar term
// (askAboutTerm), the teach sheet's new word (askAboutNewWord, the floating ? over it) and the Verse view's Quiz me (openQuiz); with the request another screen made
// (the Quick test's ask), met once as the Reader opens. helpWithWord, askAboutTerm and askAboutNewWord differ only in the question
// they build: askFrom is the one place that opens the sheet on the verse and sends it.
// The refs the Reader's effects share are passed in, never copied: `openTalkRef` (the conversation the sheet is open on, which useTalk's
// callback reads) is the Reader's, and this hook keeps it current.
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadChapter, type Chapter, type Verse } from '../data/chapter';
import { listTurns, talkRef } from '../data/repositories';
import { passageVerse, rangeOf, withOnward, type Pericope } from '../data/passage';
import type { OpenChapter } from '../data/readerChapter';
import { publish } from '../events/bus';
import { pendingReturn, takeReturn, watchReturn, type ReaderRequest } from '../nav/readerRequest';
import {
  englishWordQuestion,
  helpQuestion,
  reportQuestion,
  newWordQuestion,
  quizMeQuestion,
  scopeRef,
  scopeTitle,
  termQuestion,
  type EnglishWordAsk,
  type TalkFocus,
  type TalkScope,
  type WordFocus,
} from '../services/talk';
import { speakWord } from '../speech/greek';
import type { NewWordAsk } from '../TeachSheet';
import type { UseTalk } from '../useTalk';
import type { TermAsk, WordHelp } from '../WordSheet';

export interface ReaderTutor {
  /** the Talk sheet's scope: the chapter, a verse, or a quiz on a verse or passage; null while the sheet is closed (or the chapter not here) */
  talkScope: TalkScope | null;
  /** the conversation the sheet is open on, null while it is closed */
  talkKey: string | null;
  /** undefined is closed, a number the verse the sheet was opened on, null the chapter; every way of setting it but openQuiz ends a quiz */
  talkAbout: number | null | undefined;
  setTalkAbout(about: number | null | undefined): void;
  helpWithWord(help: WordHelp): void;
  askAboutEnglishWord(ask: EnglishWordAsk): void;
  askAboutTerm(ask: TermAsk): void;
  askAboutNewWord(ask: NewWordAsk): void;
  openQuiz(): void;
  /** the Talk sheet opens on the run of verses `first` to `last` (the range a hold on a verse number copied, mw-5r3p30.1074): its talk holds the whole range */
  askAboutRange(first: number, last: number, across?: { chapter: number; to: number }): void;
  /** What the tutor is asked about now: the talk the open sheet is on, else what is on screen: the verse or passage the Verse view shows (the whole range, John 17:6-19, not only its chapter), the range a hold
   * copied, the verse selected, else the chapter. The one function every way into the tutor takes its scope from (the floating ?, Hands-free's 'ask'); null while the chapter is not here. */
  scopeOnScreen(about: OnScreen): TalkScope | null;
  /** `scopeOnScreen` for a held range that runs into later chapters (Isaiah 3:16-4:1): their verses are fetched first, so the scope is the whole run (this chapter's part if one cannot be had); any other `about` is the sync answer. */
  scopeOnScreenWhole(about: OnScreen): Promise<TalkScope | null>;
  /** Opens the Talk sheet on what is on screen (the same `about`): the floating ?'s own opening. */
  openOnScreen(about: OnScreen): void;
  /** the quiz of the unit the Verse view shows has a turn or a message on its way: the button then says Continue */
  quizStarted: boolean;
}

/** What is on the Reader's screen that the tutor is asked about: the unit the Verse view shows (a verse, or a passage as one Verse with `to`), the range a hold on a verse number copied, the selected verse. */
export interface OnScreen {
  unit: Verse | undefined;
  range: { first: number; last: number; across?: { chapter: number; to: number } } | null;
  selected: number | null;
}

/** What the Reader shares with this hook besides the chapter and the talk. */
export interface ReaderTutorShared {
  /** a request from another screen, met once as the Reader opens (undefined: none for this chapter) */
  request: ReaderRequest | undefined;
  /** the verse or passage the open Verse view shows, if any: what Quiz me quizzes */
  viewUnit: Verse | undefined;
  /** the ref of the open Talk sheet's conversation: this hook keeps it current, useTalk's callback reads it */
  openTalkRef: { current: string | null };
}

export function useReaderTutor(open: OpenChapter, chapter: Chapter | null, talk: UseTalk, shared: ReaderTutorShared): ReaderTutor {
  const { book: BOOK, chapter: CHAPTER, title: TITLE } = open;
  const { request, viewUnit, openTalkRef } = shared;
  const { states, say } = talk;
  // The Talk sheet: undefined is closed, a number the verse it was opened on, null the chapter. A request from another screen opens it first.
  const [talkAbout, setTalkAboutRaw] = useState<number | null | undefined>(() =>
    request?.action === 'talk' || request?.action === 'word' || request?.action === 'ask' ? request.verse : pendingReturn(BOOK, CHAPTER)?.about,
  );
  // The quiz (the Verse view's Quiz me, mw-5r3p30.74): the verse or passage the open Talk sheet quizzes, else null.
  const [quizUnit, setQuizUnit] = useState<Verse | null>(null);
  // The passage the open Talk sheet is about, when it is a passage (a Verse with `to`, src/data/passage.ts): its talk holds the whole range, not its first verse.
  const [passageUnit, setPassageUnit] = useState<Verse | null>(null);
  const setTalkAbout = useCallback((about: number | null | undefined) => {
    setQuizUnit(null);
    setPassageUnit(null);
    setTalkAboutRaw(about);
  }, []);
  // The tutor took him to another place from this chapter's Talk sheet and Back has brought him here: the sheet opens again on what it was about (src/nav/readerRequest.ts reopenTalk)
  useEffect(() => {
    const back = pendingReturn(BOOK, CHAPTER);
    if (back) takeReturn(back);
    return watchReturn((asked) => {
      if (asked.book !== BOOK || asked.chapter !== CHAPTER) return;
      takeReturn(asked);
      setTalkAbout(asked.about);
    });
  }, [BOOK, CHAPTER, setTalkAbout]);
  useEffect(() => {
    openTalkRef.current =
      talkAbout === undefined ? null : quizUnit ? scopeRef(BOOK, CHAPTER, { verse: quizUnit, quiz: true }) : passageUnit ? scopeRef(BOOK, CHAPTER, { verse: passageUnit }) : talkRef(BOOK, CHAPTER, talkAbout);
  }, [openTalkRef, talkAbout, quizUnit, passageUnit, BOOK, CHAPTER]);
  // A Reader that is gone has no talk open: an answer that came as it went, and is read a moment later (speakTutor reads the saved choice first), is not spoken (mw-5r3p30.114).
  useEffect(() => () => void (openTalkRef.current = null), [openTalkRef]);

  const talkScope = useMemo<TalkScope | null>(
    () =>
      chapter && talkAbout !== undefined
        ? quizUnit
          ? { title: TITLE, chapter, verse: quizUnit, quiz: true }
          : passageUnit
            ? { title: TITLE, chapter, verse: passageUnit }
            : { title: TITLE, chapter, verse: chapter.verses.find((v) => v.n === talkAbout) ?? null }
        : null,
    [chapter, talkAbout, quizUnit, passageUnit, TITLE],
  );
  const talkKey = talkScope ? scopeRef(BOOK, CHAPTER, talkScope) : null;

  // The Quick test's Ask the tutor: the Talk sheet is open on the word's verse; once the chapter is here the first question goes with
  // the focus it was asked with (the word, the question, his answers so far).
  const wordSent = useRef(false);
  useEffect(() => {
    if (request?.action !== 'word' || !chapter || wordSent.current) return;
    wordSent.current = true;
    const verse = chapter.verses.find((v) => v.n === request.verse) ?? null;
    say({ title: TITLE, chapter, verse }, request.question, request.focus);
  }, [request, chapter, say, TITLE]);

  // The one way to ask the tutor about a verse from a sheet: drop what he was saying, open the Talk sheet on the verse and send the first
  // question `build` makes for its scope; a conversation still waiting for its answer is only shown. `beforeSay` runs just before the send.
  const askFrom = useCallback(
    (
      verseN: number,
      build: (scope: { title: string; chapter: Chapter; verse: Verse | null }) => { question: string; focus?: TalkFocus; beforeSay?: () => void },
    ) => {
      if (!chapter) return;
      const verse = chapter.verses.find((v) => v.n === verseN) ?? null;
      const scope = { title: TITLE, chapter, verse };
      setTalkAbout(verseN);
      const state = states[talkRef(BOOK, CHAPTER, verseN)];
      if (state?.phase === 'sending' || state?.phase === 'waiting') return;
      const { question, focus, beforeSay } = build(scope);
      beforeSay?.();
      say(scope, question, focus);
    },
    [chapter, states, say, setTalkAbout, BOOK, CHAPTER, TITLE],
  );
  // Help with this word (the word sheet's Grammar | Sound it out): the first question names the word. Sound it out says the word, slowly, now.
  const helpWithWord = useCallback(
    (help: WordHelp) => {
      if (!chapter) return;
      const focus: WordFocus = { form: help.form, lemma: help.lemma, parse: help.parse, kind: help.kind, ...(help.language ? { language: help.language } : {}) };
      publish({ kind: 'word-help', help: help.kind, form: focus.form, lemma: focus.lemma, parse: focus.parse, chapter: CHAPTER, verse: help.verse });
      askFrom(help.verse, (scope) => ({
        question: (help.report ? reportQuestion : helpQuestion)(focus, scopeTitle(scope)),
        focus,
        beforeSay: () => help.kind === 'sound' && speakWord(help.form, help.language === 'he' ? 'hebrew' : 'greek', true),
      }));
    },
    [chapter, askFrom, CHAPTER],
  );
  // The floating ? over an English word's sheet: the verse it was tapped in; the question names the word as tapped, its pairing and what the lexicons found (no focus: there is no Greek form to focus on).
  const askAboutEnglishWord = useCallback(
    (ask: EnglishWordAsk) => askFrom(ask.verse, (scope) => ({ question: englishWordQuestion(ask, scopeTitle(scope)) })),
    [askFrom],
  );
  // Ask the tutor on a Grammar sheet: the verse of the word the term was tapped on.
  const askAboutTerm = useCallback(
    (ask: TermAsk) => askFrom(ask.verse, (scope) => ({ question: termQuestion(ask.term, scopeTitle(scope)), focus: { term: ask.term, kind: 'grammar-term' } })),
    [askFrom],
  );
  // The teach sheet's new word (the floating ? over it): the verse the sheet shows it in.
  const askAboutNewWord = useCallback(
    (ask: NewWordAsk) => askFrom(ask.verse, (scope) => ({ question: newWordQuestion(ask.lemma, ask.gloss, scopeTitle(scope)) })),
    [askFrom],
  );
  // The verses of the chapters after this one that a range running on into them (Isaiah 3:16-4:1) takes in, fetched (the ones had when one cannot be).
  const onwardOf = useCallback(
    async (across: { chapter: number; to: number }): Promise<Pericope['parts']> => {
      const parts: Pericope['parts'] = [];
      if (!chapter) return parts;
      for (let c = chapter.chapter + 1; c <= across.chapter; c++) {
        const later = await loadChapter(chapter.code, c).catch(() => null);
        if (!later) break;
        parts.push({ chapter: c, verses: later.verses.filter((v) => c < across.chapter || v.n <= across.to) });
      }
      return parts;
    },
    [chapter],
  );
  // Quiz me: the quiz about the unit the view shows is begun when it has no turn yet and nothing is on its way; the button then says Continue.
  const askAboutRange = useCallback(
    (first: number, last: number, across?: { chapter: number; to: number }) => {
      const range = chapter ? rangeOf(chapter.verses, first, last, '') : undefined;
      if (!chapter || !range || (range.last === range.first && !across)) return setTalkAbout(first);
      const open = (passage: typeof range) => {
        setQuizUnit(null);
        setPassageUnit(passageVerse(passage));
        setTalkAboutRaw(passage.first);
      };
      if (!across) return open(range);
      // a range that runs on into later chapters (Isaiah 3:16-4:1): their verses are fetched, the sheet opening on the whole run (the part of this chapter alone if one cannot be had)
      void onwardOf(across).then((parts) => open(withOnward(range, parts)));
    },
    [chapter, setTalkAbout, onwardOf],
  );
  // The one place that says what the tutor is about while he is on this Reader. A passage in the Verse view is asked about whole (its range), as is a copied range; a verse number or the chapter otherwise.
  const scopeOnScreen = useCallback(
    (about: OnScreen): TalkScope | null => {
      if (!chapter) return null;
      if (talkScope) return talkScope;
      const range = about.range && about.range.last > about.range.first ? rangeOf(chapter.verses, about.range.first, about.range.last, '') : undefined;
      if (about.unit) return { title: TITLE, chapter, verse: about.unit };
      if (range) return { title: TITLE, chapter, verse: passageVerse(range) };
      const n = about.range?.first ?? about.selected;
      return { title: TITLE, chapter, verse: n === null ? null : (chapter.verses.find((v) => v.n === n) ?? null) };
    },
    [chapter, talkScope, TITLE],
  );
  const scopeOnScreenWhole = useCallback(
    async (about: OnScreen): Promise<TalkScope | null> => {
      const across = about.range?.across;
      if (!chapter || talkScope || about.unit || !across || !about.range) return scopeOnScreen(about);
      const range = rangeOf(chapter.verses, about.range.first, about.range.last, '');
      if (!range) return scopeOnScreen(about);
      return { title: TITLE, chapter, verse: passageVerse(withOnward(range, await onwardOf(across))) };
    },
    [chapter, talkScope, TITLE, scopeOnScreen, onwardOf],
  );
  const openOnScreen = useCallback(
    (about: OnScreen) => {
      if (about.unit && about.unit.to !== undefined && about.unit.to > about.unit.n) {
        setQuizUnit(null);
        setPassageUnit(about.unit);
        setTalkAboutRaw(about.unit.n);
      } else if (!about.unit && about.range && (about.range.last > about.range.first || about.range.across)) askAboutRange(about.range.first, about.range.last, about.range.across);
      else setTalkAbout(about.unit?.n ?? about.range?.first ?? about.selected);
    },
    [askAboutRange, setTalkAbout],
  );
  const quizKey = viewUnit ? scopeRef(BOOK, CHAPTER, { verse: viewUnit, quiz: true }) : null;
  const quizTurns = useLiveQuery(() => (quizKey ? listTurns(quizKey) : Promise.resolve([])), [quizKey]);
  const quizStarted = (quizTurns?.length ?? 0) > 0 || (quizKey !== null && states[quizKey] !== undefined);
  const openQuiz = useCallback(() => {
    if (!chapter || !viewUnit || !quizKey) return;
    setQuizUnit(viewUnit);
    setPassageUnit(null);
    setTalkAboutRaw(viewUnit.n);
    if (quizTurns?.length === 0 && !states[quizKey]) {
      say({ title: TITLE, chapter, verse: viewUnit, quiz: true }, quizMeQuestion(scopeTitle({ title: TITLE, verse: viewUnit })));
    }
  }, [chapter, viewUnit, quizKey, quizTurns, states, say, TITLE]);

  return { talkScope, talkKey, talkAbout, setTalkAbout, scopeOnScreen, scopeOnScreenWhole, openOnScreen, helpWithWord, askAboutEnglishWord, askAboutTerm, askAboutNewWord, openQuiz, askAboutRange, quizStarted };
}
