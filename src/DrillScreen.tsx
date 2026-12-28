// src/DrillScreen.tsx — the Parsing drill: ten words of the chapter he reads whose lemma he knows, each asked step by
// step (part of speech first, then tense, voice and mood, or case, number and gender ...) with four choices. A step shows at
// once whether it was right; a miss shows the right choice and the full parsing, and so does the last step of a word.
// Every question has Ask the tutor and Talk about it, which send him to the Reader on that verse (src/nav/readerRequest.ts).
// The words come from src/data/drill.ts; each answer is kept per word and step (src/data/repositories/drills.ts). The round is tuned to him (mw-indx1x6.9): the Reader's
// Weave settings, Words (solid | + Learning) and Grammar (Any | Solid | + Frontier), choose the forms, and the idea of the Goal screen's Learning now comes first; the
// two rows sit on the screen where a round begins, and when no form fits the screen says so and offers the widest setting.
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { loadChapter } from './data/chapter';
import { drawDrill, type DrillQuestion, type DrillTuning } from './data/drill';
import { clearDrill, readDrill, saveDrill, type SavedDrill, type Slip } from './data/drillKeep';
import type { Random } from './data/quiz';
import { getStudyChapter } from './data/readerChapter';
import { studyLanguage } from './data/studyLanguage';
import { getWeave, getWeaveGrammar, listLevels, listWords, recordDrillStep } from './data/repositories';
import { EXTENT_LABELS } from './data/grammar/extent';
import { learningNow, levelsOf } from './data/grammar/goalProgress';
import { extentOf } from './settings/definitions/grammarExtent';
import { ExtentChips } from './settings/controls/grammarExtent';
import { ChipRow } from './settings/controls/SettingRow';
import { writeSetting } from './settings/registry';
import { useAiAllowed } from './gate/licenceContext';
import { askInReader, talkInReader } from './nav/readerRequest';
import { backTo, navigate } from './nav/route';
import { OverRun } from './overRun';
import { HeaderButton, ScreenHeader } from './ScreenHeader';
import { focusOnMount } from './ui/focus';
import { NextBar } from './ui/NextBar';
import { useSettled } from './ui/settle';
import { useDoorRoom } from './tutor/doorRoom';
import { faceOf } from './script/greekLang';
import { DrillReference } from './markdown/DrillReference';
import { StudyList } from './review/StudyList';
import { StudyThis } from './review/StudyThis';
import { studyOfParseStep } from './review/studyThis';

/** The screen the tutor is told he is on when a 'Study this' link opens a layer over the drill. */
const DRILL_SCREEN = 'Parsing drill';

interface Session {
  status: 'loading' | 'offer' | 'failed' | 'ready';
  questions: DrillQuestion[];
  /** the word, and the step of it, he is on; a word number past the last is the end of the round */
  question: number;
  step: number;
  picked: string | null;
  missed: number[];
  /** every step he answered wrong, for the Study list at the end (mw-indx1x6.10) */
  slips: Slip[];
  asked: number;
  right: number;
}

const FRESH: Omit<Session, 'status'> = { questions: [], question: 0, step: 0, picked: null, missed: [], slips: [], asked: 0, right: 0 };

const restored = ({ questions, question, step, picked, missed, slips, asked, right }: SavedDrill): Session => ({
  status: 'ready',
  questions,
  question,
  step,
  picked,
  missed,
  slips,
  asked,
  right,
});

/** He is back from the Reader (Ask the tutor, Talk about it) if he left it within this long. */
const BACK_FROM_READER_MS = 15 * 60 * 1000;

/** A round left half done is picked up where it stopped when he went to the Reader from it a moment ago; otherwise it is offered (Resume | New round). */
function opening(): Session {
  const saved = readDrill();
  if (!saved) return { status: 'loading', ...FRESH };
  const back = saved.away !== null && Date.now() - saved.away < BACK_FROM_READER_MS;
  return back ? restored(saved) : { ...restored(saved), status: 'offer' };
}

const keep = (s: Session, away: number | null = null): void =>
  saveDrill({ questions: s.questions, question: s.question, step: s.step, picked: s.picked, missed: s.missed, slips: s.slips, asked: s.asked, right: s.right, away });

/** A round, and whether his settings narrowed it (so that an empty one can offer the widest setting). */
interface Round {
  questions: DrillQuestion[];
  narrowed: boolean;
}

async function drawRound(random: Random): Promise<Round> {
  // the chapter of the language he is studying: the open chapter's when he chose it, else the one he chose, else the segment's (src/data/studyLanguage.ts)
  const open = getStudyChapter(await studyLanguage());
  const [words, chapter, levels, extent, weave] = await Promise.all([listWords(), loadChapter(open.book, open.chapter), listLevels(), getWeaveGrammar(), getWeave()]);
  // the Weave's Words: Off asks the solid and the learning words, as the drill always did
  const tuning: DrillTuning = { extent, words: weave === 'solid' ? 'solid' : 'solid+learning', levels, learning: learningNow(levelsOf(levels))?.id };
  return { questions: drawDrill(chapter, words, random, undefined, tuning), narrowed: extent !== 'any' || weave === 'solid' };
}

/** Said by the Words row while Off or + Learning is chosen: the drill asks the solid and the learning words for both (drawRound), so the two are one choice here. */
const WORDS_SAME_LINE = 'Off and + Learning ask the same words here';

/** The Weave's Words and Grammar rows, the settings the round is drawn by (the same as the Reader's Weave). The Grammar row is for Greek: a Hebrew chapter is not held to it. */
function RoundSettings({ greek, learning }: { greek: boolean; learning: string | undefined }) {
  const weave = useLiveQuery(getWeave, []);
  const grammar = useLiveQuery(getWeaveGrammar, []);
  return (
    <section data-testid="drill-settings" aria-label="Settings for this round" className="mt-4 space-y-2 text-left">
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-16 shrink-0 text-sm font-medium text-muted">Words</span>
        {weave ? <ChipRow name="Words" current={weave} options={[['off', 'Off'], ['solid', 'Solid'], ['solid+learning', '+ Learning']]} settingKey="weave" /> : null}
      </div>
      {weave && weave !== 'solid' ? <p data-testid="drill-words-same" className="text-sm text-muted">{WORDS_SAME_LINE}</p> : null}
      {greek ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-16 shrink-0 text-sm font-medium text-muted">Grammar</span>
          <ExtentChips settingKey="weaveGrammar" name="Grammar" current={grammar} />
        </div>
      ) : null}
      <p className="text-sm text-muted">
        {greek ? 'Forms use only the grammar these settings take' : 'Words these settings take'}
        {learning ? `; forms with ${learning} (Learning now) come first.` : '.'}
      </p>
    </section>
  );
}

const OPTION_BASE = 'block min-h-14 w-full break-words rounded-xl border px-4 py-3 text-left text-lg first-letter:uppercase disabled:opacity-100';
const OPTION_LOOK = {
  idle: 'border-line bg-surface',
  right: 'border-good bg-good/20 font-medium',
  wrong: 'border-bad bg-bad/20 font-medium',
  other: 'border-line bg-surface text-muted',
};

/** The verse, with the word asked about marked; the box scrolls (a long verse) to show the word. */
function VerseWithWord({ q }: { q: DrillQuestion }) {
  const box = useRef<HTMLParagraphElement>(null);
  const mark = useRef<HTMLElement>(null);
  useEffect(() => {
    // Scroll the verse's own box, never the page (docs/pwa-best-practices.md section 7).
    if (box.current && mark.current) box.current.scrollTop = Math.max(0, mark.current.offsetTop - box.current.clientHeight / 2);
  }, [q]);
  return (
    <p
      ref={box}
      data-testid="drill-verse"
      {...faceOf(q.lang, { greek: 'text-2xl', hebrew: 'hebrew-choice' }, 'relative max-h-[20dvh] overflow-y-auto overscroll-contain rounded-xl border border-line bg-surface px-3 py-2 leading-snug')}
    >
      {q.words.map((w, i) => (
        <span key={i}>
          {i > 0 ? ' ' : ''}
          {i === q.at ? (
            <mark ref={mark} data-testid="drill-word" data-lemma={q.lemma} data-verse={q.verse} data-at={q.at} className="rounded bg-accent px-1 text-accent-fg">
              {w}
            </mark>
          ) : (
            w
          )}
        </span>
      ))}
    </p>
  );
}

function ParsingDrill({ newRandom = () => Math.random }: { newRandom?: () => Random }) {
  const ai = useAiAllowed();
  const [s, setS] = useState<Session>(opening);
  const [narrowed, setNarrowed] = useState(false);
  // the drawKey of the last round asked for; a change of it before the first answer draws the round again
  const drawnBy = useRef<string | null>(null);
  const drawing = useRef(0);

  const another = () => {
    clearDrill();
    setS({ status: 'loading', ...FRESH });
    start();
  };

  // a setting changed: the screen and its settings row stay, so the next tap on them is taken, until the new round takes their place
  const redraw = () => {
    clearDrill();
    start();
  };

  // what he does with the question on the screen stands: a round still being drawn is dropped
  const dropDraw = () => {
    drawing.current += 1;
  };

  const start = () => {
    const mine = (drawing.current += 1);
    drawRound(newRandom()).then(
      ({ questions, narrowed: narrow }) => {
        if (mine !== drawing.current) return; // a later round was asked for meanwhile
        setNarrowed(narrow);
        const next: Session = { status: 'ready', ...FRESH, questions };
        if (questions.length > 0) keep(next);
        setS(next);
      },
      () => mine === drawing.current && setS({ status: 'failed', ...FRESH }),
    );
  };

  const resume = () => {
    const saved = readDrill();
    if (!saved) return another();
    setS(restored(saved));
    keep(restored(saved));
  };

  useEffect(() => {
    if (s.status !== 'loading') return;
    start();
    // A round is drawn once, when the screen opens; Another round draws the next.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const total = s.questions.length;
  const weaveNow = useLiveQuery(getWeave, []);
  const grammarNow = useLiveQuery(getWeaveGrammar, []);
  const levelsNow = useLiveQuery(listLevels, []);
  const learningIdea = levelsNow ? learningNow(levelsOf(levelsNow)) : undefined;
  const atStart = s.status === 'ready' && total > 0 && s.question === 0 && s.step === 0 && s.picked === null;
  // what the round is drawn by: Off and + Learning draw the same words (drawRound), so changing between them leaves the round as it was
  const drawKey = weaveNow && grammarNow ? `${weaveNow === 'solid' ? 'solid' : 'solid+learning'}|${grammarNow}` : null;
  useEffect(() => {
    if (drawKey === null) return;
    const before = drawnBy.current;
    drawnBy.current = drawKey;
    // a setting changed where a round begins, under an empty round, or on the offer of a round left unfinished: that round was drawn by the
    // settings of its day, so it is dropped and one is drawn by the new setting, and Resume never asks forms the row would not (mw-indx1x6.34)
    if (before !== null && before !== drawKey && (s.status === 'offer' || atStart || (s.status === 'ready' && total === 0))) redraw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawKey]);
  const finished = s.status === 'ready' && total > 0 && s.question >= total;
  const question = s.questions[s.question];
  const step = question?.steps[s.step];
  // the chapter named in the header: the language of the word being drilled, else the language he studies now
  const studying = useLiveQuery(studyLanguage, []);
  const reader = getStudyChapter(question ? (question.lang ?? 'grc') : (studying ?? 'grc'));
  // Ask the tutor and Talk about it move up into the place Next stood when the next step is drawn: a second tap of a double tap on Next lands on
  // one of them, so they wait for the step to settle (src/ui/settle.ts, mw-5r3p30.430)
  const settled = useSettled(`${s.question}:${s.step}`);
  // the options leave the floating ? its room on the Hand's side (src/tutor/doorRoom.ts)
  const room = useDoorRoom();

  const greek = (question ? (question.lang ?? 'grc') : (studying ?? 'grc')) === 'grc';
  // the key keeps the row's own buttons as the screen around it changes (the offer, an empty round, the first question of a new one)
  const settings = <RoundSettings key="settings" greek={greek} learning={greek ? learningIdea?.title : undefined} />;

  const header = (
    <ScreenHeader
      title="Parsing drill"
      subtitle={s.status === 'ready' && question ? `Word ${s.question + 1} of ${total} · step ${s.step + 1} of ${question.steps.length}` : reader.title}
      back={<HeaderButton onClick={() => backTo('test')}>‹ Test</HeaderButton>}
    />
  );

  if (s.status === 'offer') {
    return (
      <>
        {header}
        <main className="screen min-h-0 flex-1 px-6 pt-8 text-center">
          <p className="text-lg">Round left unfinished</p>
          <p className="mt-1 text-muted">Go on where you stopped, or start a new round.</p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" onClick={resume} className="min-h-12 rounded-xl bg-accent text-lg font-medium text-accent-fg">
              Resume
            </button>
            <button type="button" onClick={another} className="min-h-12 rounded-xl border border-line text-lg font-medium">
              New round
            </button>
          </div>
          {settings}
        </main>
      </>
    );
  }

  if (s.status === 'loading') return <>{header}<main className="screen min-h-0 flex-1" aria-busy="true" /></>;

  if (s.status === 'failed') {
    return (
      <>
        {header}
        <main className="screen min-h-0 flex-1 px-6 pt-8 text-center">
          <p role="alert" className="text-lg">Could not load {reader.title}.</p>
          <p className="mt-1 text-muted">Check the connection, then try again.</p>
          <button type="button" onClick={another} className="mt-6 min-h-12 w-full rounded-xl bg-accent text-lg font-medium text-accent-fg">
            Try again
          </button>
        </main>
      </>
    );
  }

  if (total === 0) {
    // his settings left no form to ask: say so and offer the widest setting, never an empty round
    const widen = () => {
      void writeSetting('weaveGrammar', 'any');
      if (weaveNow === 'solid') void writeSetting('weave', 'solid+learning');
    };
    return (
      <>
        {header}
        <main className="screen min-h-0 flex-1 px-6 pt-8 text-center">
          {narrowed ? (
            <>
              <p data-testid="drill-none" className="text-lg">No form of {reader.title} fits your settings.</p>
              <p className="mt-1 text-muted">Grammar: {EXTENT_LABELS[extentOf('weaveGrammar', grammarNow ?? 'any')]} · Words: {weaveNow === 'solid' ? 'Solid' : 'Solid and learning'}</p>
              <button type="button" data-testid="drill-widen" onClick={widen} className="mt-6 min-h-12 w-full rounded-xl bg-accent text-lg font-medium text-accent-fg">
                {weaveNow === 'solid' ? 'Use Any grammar and + Learning words' : 'Use Any grammar'}
              </button>
            </>
          ) : (
            <>
              <p className="text-lg">No words of {reader.title} to drill yet.</p>
              <p className="mt-1 text-muted">Words that are solid or learning are asked here. Add some with Import.</p>
            </>
          )}
          {settings}
        </main>
      </>
    );
  }

  if (finished) {
    const score = total - s.missed.length;
    return (
      <>
        {header}
        <main className="screen min-h-0 flex-1 px-4 pt-6">
          <p data-testid="score" className="text-center text-4xl font-semibold">
            {score} of {total}
          </p>
          <p className="mt-1 text-center text-muted">words with every step right ({s.right} of {s.asked} steps)</p>
          {s.missed.length > 0 ? (
            <section aria-labelledby="missed-title" className="mt-6">
              <h2 id="missed-title" className="px-1 pb-1 text-sm font-semibold uppercase tracking-wide text-muted">
                Missed
              </h2>
              <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
                {s.missed.map((i) => (
                  <li key={i} data-missed={s.questions[i].lemma} className="px-3 py-2">
                    <span {...faceOf(s.questions[i].lang, { greek: 'text-2xl', hebrew: 'hebrew-choice' }, 'block break-words')}>{s.questions[i].form}</span>
                    <span className="block break-words text-sm text-muted">
                      <DrillReference reference={s.questions[i].reference} mark={s.questions[i].form} linked />
                      : {s.questions[i].parsing}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <p className="mt-6 text-center text-lg">All right. Well done.</p>
          )}
          <StudyList studies={s.slips.map((l) => studyOfParseStep(s.questions[l.question], s.questions[l.question].steps[l.step], l.picked))} screen={DRILL_SCREEN} back="Back to the drill" className="mt-4" />
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => navigate('home')} className="min-h-12 rounded-xl border border-line text-lg font-medium">
              Done
            </button>
            <button type="button" onClick={another} className="min-h-12 rounded-xl bg-accent text-lg font-medium text-accent-fg">
              Another round
            </button>
          </div>
          {settings}
        </main>
      </>
    );
  }

  const answered = s.picked !== null;
  const lastStep = s.step === question.steps.length - 1;
  const lastWord = s.question === total - 1;
  const rightPick = answered && s.picked === step.right;
  const lookOf = (option: string): keyof typeof OPTION_LOOK => {
    if (!answered) return 'idle';
    if (option === step.right) return 'right';
    return option === s.picked ? 'wrong' : 'other';
  };

  const pick = (option: string) => {
    if (answered) return;
    dropDraw();
    const right = option === step.right;
    const next: Session = {
      ...s,
      picked: option,
      asked: s.asked + 1,
      right: s.right + (right ? 1 : 0),
      missed: right || s.missed.includes(s.question) ? s.missed : [...s.missed, s.question],
      slips: right ? s.slips : [...s.slips, { question: s.question, step: s.step, picked: option }],
    };
    keep(next);
    setS(next);
    void recordDrillStep(question.lemma, step.id, right);
  };

  const goOn = () => {
    const next: Session = lastStep ? { ...s, question: s.question + 1, step: 0, picked: null } : { ...s, step: s.step + 1, picked: null };
    if (lastStep && lastWord) clearDrill();
    else keep(next);
    setS(next);
  };

  const ask = () => {
    dropDraw();
    keep(s, Date.now());
    askInReader(question.book ?? 'rom', question.chapter, question.verse, `Parse ${question.form} in ${question.reference}: why is it ${question.parsing}?`);
  };
  const talk = () => {
    dropDraw();
    keep(s, Date.now());
    talkInReader(question.book ?? 'rom', question.chapter, question.verse);
  };

  return (
    <>
      {header}
      <main className="screen min-h-0 flex-1 px-4 pt-4">
        {atStart ? settings : null}
        <VerseWithWord q={question} />
        <p className="mt-1 text-sm text-muted">
          <DrillReference reference={question.reference} mark={question.form} linked />
        </p>
        <p data-testid="drill-step" data-step-id={step.id} className="mt-3 text-center text-xl font-semibold">
          What is the {step.label.toLowerCase()} of{' '}
          <span {...faceOf(question.lang, { greek: 'text-2xl', hebrew: 'hebrew-choice' })}>
            {question.form}
          </span>
          ?
        </p>
        <ul className={`mt-3 space-y-3 ${room}`}>
          {step.options.map((option) => {
            const look = lookOf(option);
            return (
              <li key={`${s.question}:${s.step}:${option}`}>
                <button
                  type="button"
                  data-option
                  data-result={look === 'right' || look === 'wrong' ? look : undefined}
                  disabled={answered}
                  onClick={() => pick(option)}
                  className={`${OPTION_BASE} ${OPTION_LOOK[look]}`}
                >
                  {option}
                </button>
              </li>
            );
          })}
        </ul>
        <div role="status" data-testid="feedback" className="mt-3 min-h-6 text-center text-lg">
          {!answered ? '' : rightPick ? 'Right.' : `Not quite. It is ${step.right}.`}
        </div>
        {answered && (!rightPick || lastStep) ? (
          <p data-testid="drill-parsing" className="mt-1 text-center text-base">
            <span className="text-muted">Full parsing: </span>
            {question.parsing}
          </p>
        ) : null}
        {answered && !rightPick ? (
          // a wrong step shows what teaches it, through the mapping Review uses (src/review/studyThis.ts, mw-indx1x6.10)
          <StudyThis key={`study-${s.question}:${s.step}`} study={studyOfParseStep(question, step, s.picked ?? '')} screen={DRILL_SCREEN} back="Back to the drill" className="mt-3" keepInView />
        ) : null}
        {answered ? (
          <NextBar>
            <button
              type="button"
              data-testid="next"
              ref={focusOnMount}
              onClick={goOn}
              className="min-h-12 w-full rounded-xl bg-accent text-lg font-medium text-accent-fg"
            >
              {!lastStep ? 'Next step' : lastWord ? 'Finish' : 'Next word'}
            </button>
          </NextBar>
        ) : null}
        {ai ? (
          <div className="mt-3 grid grid-cols-2 gap-3 pb-4">
            <button type="button" onClick={() => settled() && ask()} className="min-h-12 rounded-xl border border-line text-base font-medium">
              Ask the tutor
            </button>
            <button type="button" onClick={() => settled() && talk()} className="min-h-12 rounded-xl border border-line text-base font-medium">
              Talk about it
            </button>
          </div>
        ) : null}
      </main>
    </>
  );
}

/** The Parsing drill; what opens over it is told it stands over a run, as over Drill it (src/overRun.ts, mw-indx1x6.29, .57). */
export function DrillScreen(props: ComponentProps<typeof ParsingDrill>) {
  return (
    <OverRun.Provider value={true}>
      <ParsingDrill {...props} />
    </OverRun.Provider>
  );
}
