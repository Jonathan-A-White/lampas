// src/DrillItScreen.tsx — Drill it on screen (mw-i7xe0n.3, docs/grammar.md 'Drill it on the idea sheet'): a full screen over the idea sheet that walks one idea with the engine
// (data/grammar/drillIt.ts): the idea's title and 'Step N of M', one question at a time drawn as Review draws it (GrammarCard, multiple choice), a Hint that takes half the
// wrong answers away and marks the answer hinted (a hinted right does not count), and Stop. At the end, the result: 'Proved' or 'You reached step N of M', then 'Strong:' and
// 'Weak:' by facet, and Done, with the round Ask the tutor button at the foot's right end (mw-5r3p30.649): the tutor it opens is told every question of the run, his answer, the
// right answer and whether he was right (src/tutor/drillTalk.ts). The screen writes nothing: it hands the finished result to onResult (the sheet keeps the run and moves the level, grammarLevels.ts recordDrill).
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import type { Chapter } from './data/chapter';
import { addFetched, answer as answerWalk, enoughToProve, PROVED_STREAK, serveFetched, start, type DrillResult, type DrillWalk } from './data/grammar/drillIt';
import { planFrom, shortDrill, type PlanItem } from './data/grammar/drillPlan';
import { drillSeed } from './data/grammar/drillSeed';
import { hintTakes } from './data/grammar/hint';
import type { Facet } from './data/grammar/ladder';
import { ideaOfAny as ideaOf, ladderLangOf } from './data/grammar/ladders';
import type { Level } from './data/grammar/needs';
import { DialogAskTutor } from './AskTutor';
import { answerPlanItem, askedKeys, getDrillPlan, listUnseenFetched, takeAllFetched, takeFetchedItems, type DrillMode } from './data/repositories';
import { without } from './data/without';
import { FacetLabel } from './FacetLabel';
import { GrammarCard } from './GrammarCard';
import { OverRun } from './overRun';
import { PlanDrillScreen } from './PlanDrillScreen';
import { confirmAnswer } from './review/confirm';
import { askForIdea, canBeWritten, keepStocked, whyCannotAsk } from './review/moreItems';
import { StudyList } from './review/StudyList';
import { StudyThis } from './review/StudyThis';
import { studyOfQuestion } from './review/studyThis';
import { drillScreen, drillSuggestions, type DrillTry } from './tutor/drillTalk';
import { DRILL_SCREEN } from './tutor/screen';
import { questionFact, workScreen, workSuggestions } from './tutor/workTalk';
import { useSheetBack } from './ui/sheetBack';
import { focusOnMount } from './ui/focus';
import { FootBar } from './ui/NextBar';
import { SCREEN_OPENING_MOMENTS, useSettled } from './ui/settle';

/** What Drill it says when too few unseen questions are left and the mill writes none for this idea (a letter, a pair or a sound is drilled from items the app makes). */
const NONE_WRITTEN = 'Too few questions you have not been asked can be made for this idea, and the mill writes none for it, so Drill it cannot prove it yet.';

/** What Drill it says when too few unseen questions are left and no more can come (the outcomes of moreItems.ts whyCannotAsk), in plain words. */
const CANNOT_ASK = {
  offline: 'This phone is offline, so no more questions can be written.',
  'no-key': 'This phone has no key for the mill yet, so no more questions can be written.',
  'no-licence': 'There is no licence on this phone, so no more questions can be written.',
} as const;

const BUTTON = 'min-h-12 w-full rounded-xl border text-lg font-medium';

/** The walk of an idea. The ideas it builds on are taken to be solid (the sheet asked him about them before): a drill tests one idea, never what is under it. */
function begin(ideaId: string, passage: readonly Chapter[] | undefined, seed: number, seen?: ReadonlySet<string>): DrillWalk | null {
  const assumed = new Map<string, Level>(ideaOf(ideaId).needs.map((id) => [id, 'solid']));
  const walk = start(ideaId, assumed, { passage, seed, seen });
  return 'needs' in walk ? null : walk;
}

function Facets({ title, testId, facets }: { title: string; testId: string; facets: readonly Facet[] }) {
  return (
    <section data-testid={testId} className="mt-4">
      <h3 className="text-lg font-bold">{title}</h3>
      {facets.length === 0 ? (
        <p className="text-base text-muted">none</p>
      ) : (
        <ul className="mt-1 space-y-1 text-lg">
          {facets.map((facet) => (
            <li key={facet.id}>
              <FacetLabel label={facet.label} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Your drill plan (mw-i7xe0n.4, docs/grammar.md 'Your drill plan'): after a run that did not prove the idea, the plan its weak facets make, as the sheet kept it: a short drill for each,
 * easiest first, then Prove it; 'Start the first drill' opens the first one here and now, and the rest come up in Review. Shown once the kept plan is the one this run made.
 */
function DrillPlan({ result, passage }: { result: DrillResult; passage: readonly Chapter[] | undefined }) {
  const mine = planFrom(result, 0);
  const kept = useLiveQuery(() => without('the drill plan', () => getDrillPlan(result.ideaId)), [result.ideaId]);
  const [running, setRunning] = useState<PlanItem | null>(null);
  const [questions] = useState(() => (mine?.items[0]?.kind === 'facet' ? shortDrill(result.ideaId, mine.items[0], { passage, seed: drillSeed.next(ladderLangOf(result.ideaId)) }) : []));
  if (!mine || !kept || kept.items.map((i) => i.id).join() !== mine.items.map((i) => i.id).join()) return null;
  const first = kept.items[0];
  const untouched = kept.items.every((i) => !i.done);
  return (
    <section data-testid="drill-plan" className="mt-6 rounded-xl border border-line p-4">
      <h3 className="text-lg font-bold">Your drill plan</h3>
      <p className="mt-1 text-base text-muted">A short drill on each weak point, easiest first, then Drill it again to prove it. The rest come up in Review.</p>
      <ol className="mt-3 list-decimal space-y-1 pl-6 text-lg">
        {kept.items.map((item) => (
          <li key={item.id} data-item={item.id} data-done={item.done || undefined}>
            {item.kind === 'prove' ? 'Prove it' : <FacetLabel label={item.facet?.label ?? ''} />}
            {item.done ? ' (done)' : ''}
          </li>
        ))}
      </ol>
      {untouched && questions.length > 0 ? (
        <button type="button" onClick={() => setRunning(first)} className={`${BUTTON} mt-3 border-accent bg-accent text-accent-fg`}>
          Start the first drill
        </button>
      ) : null}
      {running ? (
        <PlanDrillScreen
          ideaId={result.ideaId}
          facetLabel={running.facet?.label ?? ''}
          questions={questions}
          onFinish={(passed) => {
            void answerPlanItem(result.ideaId, kept.at, running.id, passed);
            setRunning(null);
          }}
          onClose={() => setRunning(null)}
        />
      ) : null}
    </section>
  );
}

const headlineOf = (result: DrillResult): string =>
  result.proved ? 'Proved' : result.edgeStep === 0 ? `You have not reached step 1 of ${result.topStep} yet` : `You reached step ${result.edgeStep} of ${result.topStep}`;

function Result({ result, mode, passage, tries }: { result: DrillResult; mode: DrillMode; passage: readonly Chapter[] | undefined; tries: readonly DrillTry[] }) {
  const headline = headlineOf(result);
  const note = result.proved
    ? 'It is solid now: proved by drill.'
    : mode === 'prove'
      ? 'Not proved yet. It stays on Learning; drill it again when you are ready.'
      : 'Not proved this time. Your level has not changed.';
  return (
    <div data-testid="drill-result">
      <h3 className="text-2xl font-bold">{headline}</h3>
      <p className="mt-1 text-base text-muted">{note}</p>
      <Facets title="Strong:" testId="drill-strong" facets={result.strong} />
      <Facets title="Weak:" testId="drill-weak" facets={result.weak} />
      {/* everything the run's misses linked to, once each, the most missed first; a table opens as a layer over the run (mw-indx1x6.8) */}
      <StudyList studies={tries.filter((t) => t.picked !== t.question.right).map((t) => studyOfQuestion(t.question, t.picked))} screen={DRILL_SCREEN} back="Back to the drill" className="mt-4" />
      <DrillPlan result={result} passage={passage} />
    </div>
  );
}

function DrillItRun({ ideaId, mode, passage, onResult, onClose }: {
  ideaId: string;
  mode: DrillMode;
  /** the chapters the questions about forms are drawn from; none asks only what the idea says of itself */
  passage?: readonly Chapter[];
  /** the run is over: keep it and move the level (called once) */
  onResult: (result: DrillResult) => void;
  /** Stop, Done or Back: the screen goes */
  onClose: () => void;
}) {
  useSheetBack(onClose);
  const idea = ideaOf(ideaId);
  // the walk is drawn at once, then made again from the questions he has not been asked once the phone's list of them is read (a seen question never counts toward proving, docs/grammar.md
  // 'Confirming a missed idea'; the same seed, so nothing is asked that the first walk did not hold); an answer given before that waits for it. Never the network.
  const [seed] = useState(() => drillSeed.next(ladderLangOf(ideaId)));
  const [walk, setWalk] = useState<DrillWalk | null>(() => begin(ideaId, passage, seed));
  const [ready, setReady] = useState(false);
  const [onTheirWay, setOnTheirWay] = useState(false);
  // too few unseen questions and the mill cannot be asked: why (the mill's own gate, moreItems.ts whyCannotAsk), so no question is promised that cannot come
  const [cannotAsk, setCannotAsk] = useState<ReturnType<typeof whyCannotAsk> | 'not-written'>(null);
  // the walk after the answer he has given, held until he taps Next so he can read whether he was right
  const [after, setAfter] = useState<{ walk: DrillWalk; picked: string } | null>(null);
  const [taken, setTaken] = useState<ReadonlySet<number> | null>(null);
  // every question as he answered it, for the tutor on the results (mw-5r3p30.649), and the key this run's talk is kept under
  const [tries, setTries] = useState<DrillTry[]>([]);
  const [talkKey] = useState(() => `screen.drill-it.${Date.now()}`);
  const reported = useRef(false);
  const result = walk?.result ?? null;
  // a question the mill wrote for this idea is asked in place of the first built one (docs/grammar.md 'More items from the mill'): taken from the phone as the screen opens, never waited for.
  // With too few built questions he has not been asked to prove the idea on (or too few built from the start: a short top step would be asked twice), the kept ones he has not been asked make up
  // the number; with too few of those, nothing is proved: the mill is asked in the background and the screen says so.
  const opened = useRef(false);
  const pending = useRef<string | null>(null);
  useEffect(() => {
    // once for this screen: a second run of the effect must not take a second item
    if (opened.current) return;
    opened.current = true;
    void (async () => {
      try {
        const seen = new Set(await askedKeys(ideaId).catch(() => []));
        const drawn = begin(ideaId, passage, seed);
        let first = seen.size > 0 ? begin(ideaId, passage, seed, seen) : drawn;
        if (first && drawn && !enoughToProve(first.steps, drawn.steps)) {
          const top = first.steps[first.steps.length - 1];
          const have = top?.title === drawn.steps[drawn.steps.length - 1].title ? top.questions.length : 0;
          if (have + (await listUnseenFetched(ideaId)).length >= PROVED_STREAK) first = addFetched(first, await takeAllFetched(ideaId), drawn.steps);
          else {
            // questions are promised only when an ask goes out for this idea (mw-indx1x6.70): keepStocked leaves an idea he has never been asked alone, so this asks itself
            const blocked = canBeWritten(ideaId) ? whyCannotAsk() : 'not-written';
            if (blocked) setCannotAsk(blocked);
            else {
              setOnTheirWay(true);
              void askForIdea(ideaId);
            }
            first = null;
          }
        } else if (first) {
          const item = (await takeFetchedItems([ideaId])).get(ideaId);
          if (item) first = serveFetched(first, item);
        }
        setWalk(first);
        // a kept item was served, or the stock is low: the next ones are asked for ahead, in the background
        void keepStocked([ideaId]);
      } catch (error) {
        console.warn('could not start Drill it', error);
      } finally {
        setReady(true);
      }
    })();
  }, [ideaId, passage, seed]);
  // Hint (and Done, after Finish) stands where Next was: a second tap of a double tap on Next lands on it, so it waits for the new card to settle
  // as the card's options do (src/ui/settle.ts, mw-5r3p30.430)
  const settled = useSettled(walk?.asked.length ?? 0);
  // Done of the screen that has nothing to ask (too few questions, the phone offline) stands where the Drill it that opened this screen stood, and a thumb's second tap comes up to
  // 800 ms after the first: it takes no tap for two settle moments after the screen opens (src/ui/settle.ts, mw-indx1x6.69)
  const opening = useSettled('opened', SCREEN_OPENING_MOMENTS);
  useEffect(() => {
    if (result && !reported.current) {
      reported.current = true;
      onResult(result);
    }
  }, [result, onResult]);

  const question = walk?.current ?? null;
  // the dialog always draws its Talk, so the floating ? always asks about it, in front of it: on a step it is told the idea, the step and the question on screen; on the results, every question of the run
  const talkScreen = result
    ? drillScreen({ idea: idea.title, headline: headlineOf(result), tries, strong: result.strong.map((f) => f.label), weak: result.weak.map((f) => f.label) })
    : workScreen(DRILL_SCREEN, [{ label: 'Idea', value: idea.title }, walk ? { label: 'Step', value: `${walk.step} of ${walk.steps.length}` } : null, ...questionFact(question)]);
  const pick = (option: string) => {
    if (!walk || !question || after) return;
    // the list of questions he has been asked is not read yet: this answer waits for the walk it may change
    if (!ready) {
      pending.current = option;
      return;
    }
    setAfter({ walk: answerWalk(walk, option === question.right, taken !== null), picked: option });
    setTries((all) => [...all, { question, picked: option, hinted: taken !== null }]);
    // noted as asked first (by the confirm): the ask it may start carries the questions he has seen
    void confirmAnswer(question, option === question.right, { hinted: taken !== null });
  };
  useEffect(() => {
    // an answer given before the walk was made again from the unseen questions
    const option = pending.current;
    if (!ready || option === null) return;
    pending.current = null;
    // the walk may have changed the question under his tap: an option it does not have is not an answer
    if (question?.options.includes(option)) pick(option);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  // a wrong answer to a long question leaves its 'Study this' row below the box's fold, behind Next, and nothing says it is there (mw-indx1x6.60): the box moves to show it, as
  // far as the row's own foot, so the answer and his feedback stay as near as they can
  const box = useRef<HTMLDivElement>(null);
  const missed = after !== null && question !== null && after.picked !== question.right;
  useEffect(() => {
    const scroller = box.current;
    if (!missed || !scroller) return;
    const show = () => {
      const row = scroller.querySelector<HTMLElement>('[data-testid="study-this"]');
      if (!row) return;
      const over = row.getBoundingClientRect().bottom - scroller.getBoundingClientRect().bottom;
      if (over > 0) scroller.scrollTop += over + 12;
    };
    show();
    // turning the phone resizes the box, and the row is behind Next again (mw-indx1x6.114): the box shows it again whenever it is resized, as long as the answer stays wrong
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(show);
    watch.observe(scroller);
    return () => watch.disconnect();
  }, [missed, walk?.asked.length]);
  const next = () => {
    if (!after) return;
    setWalk(after.walk);
    setAfter(null);
    setTaken(null);
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Drill it" className="fixed inset-0 z-40 flex flex-col bg-surface">
      <header className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-1">
        <div className="min-w-0 flex-1">
          <h2 className="title-wrap text-lg font-bold">{idea.title}</h2>
          {walk && !result ? (
            <p data-testid="drill-step" className="text-sm text-muted">
              Step {walk.step} of {walk.steps.length}
            </p>
          ) : null}
        </div>
        {result ? null : (
          <button type="button" onClick={onClose} className="min-h-11 min-w-11 shrink-0 rounded-lg px-3 text-base font-medium text-accent">
            Stop
          </button>
        )}
      </header>
      <div ref={box} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3">
        {onTheirWay ? (
          <p role="status" data-testid="drill-more-on-the-way" className="text-lg">
            More questions are on their way. Drill it again in a little while: it proves an idea only on questions you have not been asked.
          </p>
        ) : cannotAsk ? (
          <p role="status" data-testid="drill-cannot-ask" className="text-lg">
            {cannotAsk === 'not-written' ? NONE_WRITTEN : `${CANNOT_ASK[cannotAsk]} Drill it proves an idea on questions the mill writes, and too few you have not been asked are kept for this idea.`}
          </p>
        ) : walk === null ? (
          <p className="text-lg">Drill it could not start on this idea.</p>
        ) : result ? (
          <Result result={result} mode={mode} passage={passage} tries={tries} />
        ) : question ? (
          <>
            <GrammarCard
              key={walk.asked.length}
              question={question}
              mode="choice"
              picked={after?.picked ?? null}
              onPick={pick}
              taken={taken ?? undefined}
              sideBySide
            />
            {/* a wrong answer links to what teaches it, each opened over the drill so the run is kept (mw-indx1x6.6) */}
            {after && after.picked !== question.right ? (
              <StudyThis key={`study-${walk.asked.length}`} study={studyOfQuestion(question, after.picked)} screen={DRILL_SCREEN} back="Back to the drill" className="mb-3 mt-2" />
            ) : null}
          </>
        ) : null}
      </div>
      <FootBar>
        {result || walk === null ? (
          <button type="button" ref={focusOnMount} onClick={() => settled() && opening() && onClose()} className={`${BUTTON} border-accent bg-accent text-accent-fg`}>
            Done
          </button>
        ) : after ? (
          <button type="button" data-testid="drill-next" ref={focusOnMount} onClick={next} className={`${BUTTON} border-accent bg-accent text-accent-fg`}>
            {after.walk.result ? 'Finish' : 'Next'}
          </button>
        ) : (
          <button
            type="button"
            disabled={taken !== null || question === null}
            onClick={() => settled() && question && setTaken(hintTakes(question.options, question.right, question.near))}
            className={`${BUTTON} border-line text-accent active:bg-line disabled:text-muted`}
          >
            {taken !== null ? 'Hint used' : 'Hint'}
          </button>
        )}
      </FootBar>
      <DialogAskTutor kept={talkKey} screen={talkScreen} suggestions={result ? drillSuggestions(talkScreen) : workSuggestions('this drill')} />
    </div>
  );
}

/**
 * Drill it. What opens over it (the lesson of a 'Study this' row, a word's sheet, the tutor's Talk and its bridge) is told it stands over a run (src/overRun.ts), so an idea sheet there
 * draws no Drill it of its own, which would start a second drill over this one (mw-indx1x6.29), and no sheet there draws a link to a page of its own, which would lose the run (mw-indx1x6.57).
 */
export function DrillItScreen(props: ComponentProps<typeof DrillItRun>) {
  return (
    <OverRun.Provider value={true}>
      <DrillItRun {...props} />
    </OverRun.Provider>
  );
}
