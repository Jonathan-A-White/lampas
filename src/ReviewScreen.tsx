// src/ReviewScreen.tsx — Review: what is due today on the back-off schedule. Start asks the due items first (the longest
// overdue first), then other words up to ten, as Quick test questions; every answer moves the item on the schedule; the
// end card gives the score and says how many come back tomorrow and how many later.
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { countDue, LESSON_KIND, listDue, recordRound, reviewsOf } from './data/repositories';
import { parsePassageKey, passageLabel } from './approaches';
import { DAY, type Grade } from './data/schedule';
import { type Random } from './data/quiz';
import { navigate, openParadigm, openVerseRange, routeOf, type ParadigmAddress } from './nav/route';
import { ItemCard } from './review/ItemCard';
import { askForMoreItems } from './review/moreItems';
import { KINDS, flashGrade, isGradedChoice, kindOf, recordParseStep, type ReviewItem } from './review/kinds';
import { makeMove, moveQuestion, moveSaid, pendingMove, type PendingMove } from './review/pickerMove';
import { heldRound, holdRound, releaseRound } from './review/heldRound';
import { dropRound, keepRound, keptRound } from './review/keptRound';
import { rowOutcome } from './review/rowOutcome';
import type { RunningRound } from './review/heldRound';
import { hasPractise, takePractise } from './review/practise';
import { drawReviewRound } from './review/round';
import { ScreenHeader } from './ScreenHeader';
import { ToolBack } from './ToolBack';
import { HintCard } from './tips/HintCard';
import { REVIEW_OPENED } from './tips/hints';
import { languageFact } from './tutor/screen';
import { useReportScreen } from './tutor/screenContext';
import { reviewFacts } from './review/reviewFacts';
import { StudyList } from './review/StudyList';
import { StudyThis } from './review/StudyThis';
import { studyOfItem, type Study } from './review/studyThis';
import { focusOnMount } from './ui/focus';
import { NextBar } from './ui/NextBar';
import { SourceSegment } from './ui/SourceSegment';
import { useLanguageInHand } from './useLanguageInHand';

/** What the end card says of New words at (mw-hqd5bz.11): nothing, an offer to move it, or that it was moved. */
type MoveCard = { status: 'none' } | { status: 'offer'; move: PendingMove } | { status: 'said'; move: PendingMove };

type Round =
  | { status: 'start'; nothing?: boolean }
  | { status: 'loading' }
  | RunningRound
  | { status: 'done'; total: number; right: number; tomorrow: number; later: number; move: MoveCard; studied: Study[] };

/**
 * A right pick on a word's multiple choice that he has not graded is written as 'some' (kind of: today's right) when he goes on or leaves. Takes the round from `roundRef` and
 * marks it not pending there at once, so a second call writes nothing.
 */
function settlePending(roundRef: { current: Round }, writing: { current: Promise<unknown> }): void {
  const round = roundRef.current;
  if (round.status !== 'running' || !round.pending) return;
  roundRef.current = { ...round, pending: false };
  const item = round.items[round.index];
  writing.current = writing.current.then(() => kindOf(item.kind).record(item, true, 'some')).catch((error: unknown) => console.error('could not record the answer', error));
}

/** 'N come back tomorrow, M later', from the schedule rows the round's items now have. */
async function whatComesBack(items: ReviewItem[]): Promise<{ tomorrow: number; later: number }> {
  // a table asked several cells in the round is one row
  const rows = await reviewsOf([...new Map(items.map((i) => [`${i.kind}\0${i.id}`, i])).values()]);
  const cutoff = Date.now() + DAY;
  const tomorrow = rows.filter((r) => r.due <= cutoff).length;
  return { tomorrow, later: rows.length - tomorrow };
}

/** The move the round's grammar answers call for: made at once when Move it is Auto, else offered. None when the round asked no grammar. */
async function moveAfter(items: ReviewItem[]): Promise<MoveCard> {
  if (!items.some((i) => i.kind === 'grammar')) return { status: 'none' };
  const move = await pendingMove();
  if (!move) return { status: 'none' };
  if (move.how === 'ask') return { status: 'offer', move };
  await makeMove(move);
  return { status: 'said', move };
}

/** 'Due today' counts, a kind with none left out: '2 ideas, 3 words'; '0 words' when nothing is due. */
function dueText(counts: number[]): string {
  const parts = KINDS.flatMap((k, i) => (counts[i] > 0 ? [k.count(counts[i])] : []));
  return parts.length > 0 ? parts.join(', ') : (KINDS.find((k) => k.kind === 'word') ?? KINDS[0]).count(0);
}

/** The end card's line about New words at: the offer with Yes · Not now, or what was done. */
function MoveNote({ card, onChange }: { card: MoveCard; onChange: (card: MoveCard) => void }) {
  if (card.status === 'none') return null;
  if (card.status === 'said') {
    return (
      <p data-testid="move-said" className="mt-4 text-lg">
        {moveSaid(card.move.to)}
      </p>
    );
  }
  const yes = async () => {
    await makeMove(card.move);
    onChange({ status: 'said', move: card.move });
  };
  return (
    <div data-testid="move-offer" className="mt-4 rounded-xl border border-line p-4">
      <p className="text-lg font-medium">{moveQuestion(card.move.to)}</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button type="button" onClick={() => void yes()} className="min-h-12 rounded-xl bg-accent text-lg font-medium text-accent-fg">
          Yes
        </button>
        <button type="button" onClick={() => onChange({ status: 'none' })} className="min-h-12 rounded-xl border border-line text-lg font-medium">
          Not now
        </button>
      </div>
    </div>
  );
}

/** The passage a due lesson row names, with the words he reads it by ('1 John 1:1-4'); none for a key that names no passage. */
function passageLessonOf(key: string) {
  const passage = parsePassageKey(key);
  return passage ? [{ key, passage, label: passageLabel(passage) }] : [];
}

/** The due lessons on the start screen: a button each, which opens the Verse view on the lesson (its Check passes it). */
function DueLessons({ lessons }: { lessons: { key: string; passage: { book: string; chapter: number; from: number; to: number }; label: string }[] }) {
  if (lessons.length === 0) return null;
  return (
    <div data-testid="due-lessons" className="mt-6 grid grid-cols-1 gap-3">
      {lessons.map((l) => (
        <button
          key={l.key}
          type="button"
          data-lesson={l.key}
          onClick={() => openVerseRange({ book: l.passage.book, chapter: l.passage.chapter, from: l.passage.from, to: l.passage.to }, { means: 'other' })}
          className="min-h-12 rounded-xl border border-accent px-3 text-lg font-medium text-accent active:bg-line"
        >
          Read {l.label}, then Check
        </button>
      ))}
    </div>
  );
}

export function ReviewScreen({ newRandom = () => Math.random }: { newRandom?: () => Random }) {
  // Items chosen to practise (rusty ones moved back to Frontier, Welcome back's) open their round at once; the rest of Review waits for Start
  // A round he left for another page of the app (a table, or a link of a sheet over the question) is taken up again where he stood on Back (mw-svw421.5, mw-indx1x6.56);
  // items he chose to practise since then come first, and a reload carries on from the round kept in session storage
  const [round, setRound] = useState<Round>(() => (hasPractise() ? { status: 'loading' } : (heldRound() ?? keptRound() ?? { status: 'start' })));
  useEffect(() => releaseRound(), []);
  // The round in hand is kept in session storage, so a reload carries on at the next question (mw-86e9r1.32); the end card and an empty draw let it go
  useEffect(() => {
    if (round.status === 'running') keepRound(round);
    else if (round.status !== 'loading') dropRound();
  }, [round]);
  // The answers are written one after the other; the end card waits for the last of them.
  const writing = useRef<Promise<unknown>>(Promise.resolve());
  // the round as the handlers see it, for the write of a right pick left ungraded when he leaves the screen
  const roundRef = useRef<Round>(round);
  useEffect(() => {
    roundRef.current = round;
  }, [round]);
  useEffect(
    () => () => {
      settlePending(roundRef, writing);
      // The screen goes because the address left Review (not a reload, which takes this module's state with it): any link of a sheet over the question does that, the lesson's
      // Table link and the word sheet's links among them, and none of them knows of the round. It is held as it stands, his answer and its Study this row with it, so Back is
      // the question he was on; the round kept in session storage stands at the next question, which is for a reload (mw-indx1x6.56).
      const left = roundRef.current;
      if (left.status === 'running' && routeOf(window.location.hash) !== 'review') holdRound(left);
    },
    [],
  );
  const due = useLiveQuery(() => Promise.all(KINDS.map((k) => countDue(Date.now(), k.kind))), []);
  // a due passage lesson is opened from the start screen, never asked in a round: it is not counted among the items still to ask
  const stillDue = due?.reduce((a, b, i) => a + (KINDS[i].kind === LESSON_KIND ? 0 : b), 0);
  const lessons = useLiveQuery(async () => (await listDue(LESSON_KIND, Date.now())).flatMap((r) => passageLessonOf(r.id)), []);
  // with both languages chosen the start screen has the Greek | Hebrew segment: a round asks the words of the language it is on (mw-gdcyf98.19)
  const { lang, both } = useLanguageInHand();
  useReportScreen({ name: 'Review', facts: [...languageFact(lang, both), ...reviewFacts(round, due ? dueText(due) : undefined)] });

  const draw = () =>
    void drawReviewRound(newRandom(), Date.now(), undefined, takePractise()).then(({ items }) =>
      setRound(items.length > 0 ? { status: 'running', items, index: 0, picked: null, right: 0, missed: [] } : { status: 'start', nothing: true }),
    );
  const start = () => {
    setRound({ status: 'loading' });
    draw();
  };

  // The round of chosen items is drawn once the screen is up (StrictMode runs the effect twice: the ref lets the first one draw)
  const drawn = useRef(false);
  useEffect(() => {
    if (round.status !== 'loading' || drawn.current) return;
    drawn.current = true;
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const header = (subtitle?: string) => (
    <>
      <ScreenHeader title="Review" subtitle={subtitle} back={<ToolBack fallback="home" label="‹ Reader" />} />
      <HintCard event={REVIEW_OPENED} className="mx-4 mt-2 shrink-0" />
    </>
  );

  if (round.status === 'loading') {
    return (
      <>
        {header()}
        <main className="screen min-h-0 flex-1" aria-busy="true">
          <p role="status" className="px-4 pt-6 text-center text-muted">
            Getting your questions…
          </p>
        </main>
      </>
    );
  }

  if (round.status === 'start') {
    return (
      <>
        {header()}
        <main className="screen min-h-0 flex-1 px-6 pt-8 text-center">
          <p data-testid="due-today" className="text-2xl font-semibold">
            Due today: {due ? dueText(due) : '…'}
          </p>
          <p className="mt-2 text-muted">
            {stillDue === 0 ? `${lessons && lessons.length > 0 ? 'No idea or word is due' : 'Nothing is due'}. Start still asks ten of your words.` : 'The due ones come first, then other words, up to ten.'}
          </p>
          {both ? (
            <div className="-mx-4">
              <SourceSegment label="Review language" />
            </div>
          ) : null}
          {round.nothing ? (
            <p role="status" data-testid="nothing-to-ask" className="mt-4 text-lg">
              Nothing is due and there is no word to ask.
            </p>
          ) : null}
          <button type="button" onClick={start} className="mt-6 min-h-12 w-full rounded-xl bg-accent text-lg font-medium text-accent-fg">
            Start
          </button>
          <DueLessons lessons={lessons ?? []} />
          <button type="button" onClick={() => navigate('home')} className="mt-3 min-h-12 w-full rounded-xl border border-line text-lg font-medium">
            Back to reading
          </button>
        </main>
      </>
    );
  }

  if (round.status === 'done') {
    return (
      <>
        {header()}
        <main className="screen min-h-0 flex-1 px-6 pt-8 text-center">
          <p data-testid="score-label" className="text-lg text-muted">
            Score
          </p>
          <p data-testid="score" className="text-4xl font-semibold">
            {round.right} of {round.total}
          </p>
          <p data-testid="comes-back" className="mt-4 text-lg">
            {round.tomorrow} {round.tomorrow === 1 ? 'comes' : 'come'} back tomorrow, {round.later} later
          </p>
          <MoveNote card={round.move} onChange={(move) => setRound({ ...round, move })} />
          {stillDue ? <p className="mt-2 text-muted">{stillDue} more {stillDue === 1 ? 'is' : 'are'} still due.</p> : null}
          {/* everything the round's misses linked to, once each, the most missed first (mw-indx1x6.8); a table opens as a layer over this card */}
          <StudyList studies={round.studied} screen="Review" back="Back to Review" className="mt-6" />
          <div className="mt-6 grid grid-cols-1 gap-3">
            {stillDue ? (
              <button type="button" onClick={start} className="min-h-12 rounded-xl bg-accent text-lg font-medium text-accent-fg">
                Another round
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => navigate('home')}
              className={`min-h-12 rounded-xl text-lg font-medium ${stillDue ? 'border border-line' : 'bg-accent text-accent-fg'}`}
            >
              Back to reading
            </button>
          </div>
        </main>
      </>
    );
  }

  const { items, index, picked, right } = round;
  const item = items[index];
  const last = index === items.length - 1;
  const pick = (option: string) => {
    if (picked !== null) return;
    const kind = kindOf(item.kind);
    const wasRight = kind.isRight(item, option);
    // a word's flashcard is graded by the button (Know it well, Kind of, Don't know); a right pick on a word's multiple choice waits for its grade (below)
    const answer = flashGrade(item, option) ?? wasRight;
    const waits = wasRight && isGradedChoice(item);
    // a table asked several cells in the round has one outcome on its row (src/review/rowOutcome.ts)
    const { write, outcomes } = rowOutcome(round.outcomes, item, answer);
    if (!waits) writing.current = writing.current.then(() => kind.record(item, wasRight, write)).catch((error: unknown) => console.error('could not record the answer', error));
    // a miss on a grammar idea is remembered: when the round ends the mill is asked, in the background, for more on the weakest of them
    setRound({ ...round, outcomes, picked: option, pending: waits, grade: undefined, right: right + (wasRight ? 1 : 0), missed: !wasRight && item.kind === 'grammar' ? [...round.missed, item.id] : round.missed, studied: wasRight ? round.studied : [...(round.studied ?? []), studyOfItem(item, option)] });
    kind.hear?.(item);
  };
  // the grade tapped after a right pick on a word's multiple choice: it is the word's one answer for the round ('Don't know' is a wrong, so the score loses the right)
  const grade = (given: Grade) => {
    if (!round.pending) return;
    roundRef.current = { ...round, pending: false };
    writing.current = writing.current.then(() => kindOf(item.kind).record(item, given !== 'not', given)).catch((error: unknown) => console.error('could not record the answer', error));
    // 'Don't know' after a right pick is a miss too: it is on the Study list
    setRound({ ...round, pending: false, grade: given, right: given === 'not' ? right - 1 : right, studied: given === 'not' && picked !== null ? [...(round.studied ?? []), studyOfItem(item, picked)] : round.studied });
  };
  const next = async () => {
    settlePending(roundRef, writing);
    if (!last) return setRound({ ...round, index: index + 1, picked: null, pending: false, grade: undefined });
    await writing.current;
    const back = await whatComesBack(items);
    // the round's score is what the pace dial reads (src/data/pace.ts)
    await recordRound(right, items.length);
    // not waited for: the end card does not depend on the mill, and the next round starts from what is kept
    void askForMoreItems(round.missed);
    setRound({ status: 'done', total: items.length, right, ...back, move: await moveAfter(items), studied: round.studied ?? [] });
  };
  // a wrong answer (a wrong pick, a flashcard graded down, 'Don't know' after a right pick) shows what teaches the question under it (src/review/StudyThis.tsx, mw-indx1x6.6); a right one shows nothing more
  const missed = picked !== null && (!kindOf(item.kind).isRight(item, picked) || round.grade === 'not');
  const seeTable = (address: ParadigmAddress) => {
    holdRound(round);
    openParadigm(address);
  };
  return (
    <>
      {header(`${index + 1} of ${items.length}`)}
      {/* sideways the round Ask button (56 px, right-3) sits over the options' right edge: the options leave it its room (mw-hqd5bz.35); upright it sits at
          the Next bar's right end and NextBar leaves it its room there (tests/e2e/review-next-ask.spec.ts, mw-86e9r1.27) */}
      <main className="screen min-h-0 flex-1 px-4 pt-6 short:pr-20">
        <ItemCard
          item={item}
          index={index}
          picked={picked}
          onPick={pick}
          grade={round.grade ?? null}
          onGrade={grade}
          onStep={(step, wasRight) => {
            writing.current = writing.current.then(() => recordParseStep(item, step, wasRight)).catch((error: unknown) => console.error('could not record the step', error));
          }}
          // after a miss the table is a link of the row below, with the lesson and the word beside it
          onSeeTable={missed ? undefined : seeTable}
        />
        {missed && picked !== null ? <StudyThis key={index} study={studyOfItem(item, picked)} screen="Review" back="Back to Review" onParadigm={seeTable} className="mt-3" /> : null}
        {picked !== null ? (
          <NextBar>
            <button
              type="button"
              data-testid="next"
              ref={focusOnMount}
              onClick={() => void next()}
              className="min-h-12 w-full rounded-xl bg-accent text-lg font-medium text-accent-fg"
            >
              {last ? 'Finish' : 'Next'}
            </button>
          </NextBar>
        ) : null}
        <div className="pb-4" />
      </main>
    </>
  );
}
