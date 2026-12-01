// src/today/Today.tsx — Today (#/today, mw-1fwagb.5, the grilling mw-6ww.126): the day's pieces in one list, each a tap into its drill or Logos: Review (n due, opens Review), Memorize (n verses due, a tap starts the longest overdue verse's session; pick verses in a list while none is memorized), the
// reading plan's next chapter (Read, Listen in Audible; Logos is reached by selecting a passage, mw-5r3p30.1214), the day's Psalms and Proverbs (src/data/daily/psalmsProverbs.ts, each Read in Lampas where Lampas holds the chapter, which is every one; a chapter it did not hold would keep Open in Logos), and today's
// devotional (opens Logos at the day, or is the day's Morning RePhil episode with a Watch link, mw-qtu3zvz.15, that plays it in Lampas's sermon player, mw-r9xo1pj.28): one row for each devotional slot that is On (Morning, Midday, Evening; mw-r9xo1pj.22), each with its own Seen and Another. A piece shows only while its Settings > Daily switch is On AND the settings it rests on are (Listen in Audible needs an
// Audio Bible). A tap on the plan's place opens src/plan/PlacePicker.tsx, where he says where he is (I'm at the Reader's chapter, or Pick a place), with Undo for a few seconds. With Tick boxes On each piece has a box HE ticks (nothing ticks by itself, not even by opening the link); Off, Today is a plain list of links. A link tap is also kept as
// 'opened' for the local date (dailyStore.ts). With nothing On, Today explains what it could hold, each with a link to the Settings row that turns it on; once he changes a Daily row
// that explanation is not shown again (an empty Today then names only where to choose). The day is the LOCAL date, read again when the app comes back to the front; Review's and Memorize's day figures are asked again then too, and at his local midnight (useLatestLiveQuery, mw-indx1x6.58).
import { useLiveQuery } from 'dexie-react-hooks';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { MORNING_REPHIL_ID, RANDOM, SLOT_IDS, SLOT_NAMES, canDrawAnother, slotPieceId, slotsLabelled, tickedDevotionals, type DevotionalSlots, type DrawSources, type SlotId } from '../data/daily/devotionals';
import { clearHeard, getDay, getExplained, getHeard, keptOfDay, localDate, markHeard, markOpened, markSeen, noteExplained, pickAnotherDevotional, pinEpisode, unmarkSeen, type SeenBefore } from '../data/daily/dailyStore';
import { useEpisodes } from './useEpisodes';
import { anotherEpisode, devotionalsToday, episodeDate, hasUnheard, serviceHasAnswered, type Episode, type EpisodeOrder, type TodaysDevotional } from '../data/daily/morningRephil';
import { dailyReadings, heldInLampas } from '../data/daily/psalmsProverbs';
import { dayProgress, getLogosBibles, markChapterRead, ownedResources, unmarkChaptersRead } from '../data/repositories';
import { useLatestLiveQuery } from '../data/useLatestLiveQuery';
import { bookOf } from '../data/books';
import { backTo, navigate, openMemorizeSession, openReader } from '../nav/route';
import { oneTap } from '../ui/settle';
import { useScrollMemory } from '../nav/scrollMemory';
import { chapterName } from '../plan/chapterName';
import { PlacePicker } from '../plan/PlacePicker';
import { SendOff } from '../plan/SendOff';
import { StartPlan } from '../plan/StartPlan';
import { usePlan } from '../plan/usePlan';
import { useMovePlace } from '../plan/useMovePlace';
import { useSendOff } from '../plan/useSendOff';
import { AnotherBookButton } from '../library/InLogosDoors';
import { useLogosOn } from '../useLogosOn';
import { devotionalLink } from '../resources/logosDevotional';
import { chapterLink } from '../resources/logosBible';
import { offeredBibleFor } from '../library/bibleParts';
import { audibleChapterLabel, audibleListen, audioBibleOf } from '../resources/audioBible';
import { armFallback } from '../resources/openApp';
import { HeaderButton, ScreenHeader } from '../ScreenHeader';
import { dailyMemorizeSetting, dailyPlanSetting, dailyPsalmsSetting, dailyReviewSetting, dailyTicksSetting } from '../settings/definitions/daily';
import { useSlots } from '../settings/devotionalSlots';
import { audioBibleSetting } from '../settings/definitions/audioBible';
import { useDrawSources } from '../settings/devotionalSources';
import { openSetting } from '../settings/link';
import { episodeRow, openSermon, videoOfRow } from '../sermons/player';
import { useSetting } from '../settings/store';
import { useReportScreen } from '../tutor/screenContext';
import { memorizeLine, memorizeToday } from './memorizeLine';
import { readRanges, readRuns } from './readToday';
import { openedTitles, passageName, todayFacts } from './tutorFacts';
import { useToday } from './useToday';
import { tickToday } from '../tutor/registry';

const LINK = 'flex min-h-12 min-w-0 flex-1 flex-col justify-center rounded-lg px-3 py-2 text-left active:bg-line';
const ACTION = 'flex min-h-12 items-center rounded-lg bg-surface px-3 text-base font-medium text-accent active:bg-line';
const HEADING = 'px-1 pb-1 pt-5 text-sm font-semibold uppercase tracking-wide text-muted';

interface Ticks {
  /** whether the pieces have a box at all (Tick boxes On) */
  on: boolean;
  ticked: readonly string[];
  date: string;
}

/** One piece: its box (with Tick boxes On) and what it holds. The box is his alone to tick. */
function Piece({ id, label, ticks, children }: { id: string; label: string; ticks: Ticks; children: ReactNode }) {
  const done = ticks.ticked.includes(id);
  return (
    <li data-piece={id} className="flex items-stretch gap-1 py-1">
      {ticks.on ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={`Done: ${label}`}
          onClick={() => oneTap(`tick:${id}`, () => void tickToday(id, !done))}
          className="flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-lg active:bg-line"
        >
          <span aria-hidden="true" className={`flex h-7 w-7 items-center justify-center rounded-md border-2 text-base ${done ? 'border-accent bg-accent text-accent-fg' : 'border-line'}`}>
            {done ? '✓' : ''}
          </span>
        </button>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col justify-center">{children}</div>
    </li>
  );
}

/** A small tick box: Read today's (ticked, an untick un-marks the run) and Next's (a tick marks the chapter read). */
function TickBox({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label} onClick={() => oneTap('plan-tick', onToggle)} className="flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-lg active:bg-line">
      <span aria-hidden="true" className={`flex h-7 w-7 items-center justify-center rounded-md border-2 text-base ${checked ? 'border-accent bg-accent text-accent-fg' : 'border-line'}`}>
        {checked ? '✓' : ''}
      </span>
    </button>
  );
}

const List = ({ children }: { children: ReactNode }) => <ul className="divide-y divide-line rounded-xl border border-line bg-surface px-1">{children}</ul>;

function ReviewPiece({ ticks }: { ticks: Ticks }) {
  const progress = useLatestLiveQuery(() => dayProgress());
  if (progress === undefined) return null;
  const { done, due } = progress;
  const total = done + due;
  const open = (): void => {
    void markOpened(ticks.date, 'review');
    navigate('review');
  };
  const left = due === 0 ? 'Nothing due' : `${due} due`;
  // with nothing answered yet today the row reads as ever: '27 due' / 'Nothing due' (no '0 of 27', no '0 of 0')
  const line = done === 0 ? left : `${done} of ${total} done today · ${left}`;
  return (
    <section aria-label="Review">
      <h2 className={HEADING}>Review</h2>
      <List>
        <Piece id="review" label="Review" ticks={ticks}>
          <button type="button" onClick={open} className={LINK}>
            <span className="text-lg font-medium text-accent">{line}</span>
            {done > 0 ? (
              <span
                role="progressbar"
                aria-label="Review done today"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={done}
                aria-valuetext={`${done} of ${total} done today`}
                className="my-1 block h-2 w-full overflow-hidden rounded-full bg-line"
              >
                <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.round((done / total) * 100)}%` }} />
              </span>
            ) : null}
            <span className="text-sm text-muted">{due === 0 ? 'Open Review anyway' : 'Open Review'}</span>
          </button>
        </Piece>
      </List>
    </section>
  );
}

/** Memorize: how many verses are due, and once he has answered some today, how far the day is (3 of 8 done today, with a bar; mw-indx1x6.21); a tap starts the longest overdue verse's session, or opens the Memorize home when none is due, or the lists while no verse is memorized. */
function MemorizePiece({ ticks }: { ticks: Ticks }) {
  const today = useLatestLiveQuery(() => memorizeToday());
  if (today === undefined) return null;
  const line = memorizeLine(today);
  const open = (): void => {
    void markOpened(ticks.date, 'memorize');
    if (today.first) openMemorizeSession(today.first.ref, today.first.lang);
    else navigate(today.any ? 'memorize' : 'lists');
  };
  return (
    <section aria-label="Memorize">
      <h2 className={HEADING}>Memorize</h2>
      <List>
        <Piece id="memorize" label="Memorize" ticks={ticks}>
          <button type="button" onClick={open} className={LINK}>
            <span className="text-lg font-medium text-accent">{line}</span>
            {today.done > 0 ? (
              <span
                role="progressbar"
                aria-label="Memorize done today"
                aria-valuemin={0}
                aria-valuemax={today.done + today.due}
                aria-valuenow={today.done}
                aria-valuetext={`${today.done} of ${today.done + today.due} done today`}
                className="my-1 block h-2 w-full overflow-hidden rounded-full bg-line"
              >
                <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.round((today.done / (today.done + today.due)) * 100)}%` }} />
              </span>
            ) : null}
            <span className="text-sm text-muted">{today.first ? 'Start the first verse' : today.any ? 'Open Memorize' : 'Open your verse lists'}</span>
          </button>
        </Piece>
      </List>
    </section>
  );
}

function PlanPiece({ ticks, date }: { ticks: Ticks; date: string }) {
  const plan = usePlan();
  const audioId = useSetting(audioBibleSetting);
  const sendOff = useSendOff();
  const [starting, setStarting] = useState(false);
  const [placing, setPlacing] = useState(false);
  const place = useMovePlace();
  const runs = readRuns(plan?.started?.readOn(date) ?? []);
  if (!plan || audioId === undefined) return null;
  const { started } = plan;
  const next = started?.next;
  // what he read today (chapters marked done on this date), each run with a ticked box that un-marks it, above Next (mw-5r3p30.630)
  const readToday: ReactNode =
    runs.length > 0 ? (
      <div data-testid="plan-read-today" className="px-1 pt-1">
        <p className="px-2 text-sm font-medium text-muted">Read today</p>
        <ul>
          {runs.map((run) => (
            <li key={`${run.code}.${run.chapters[0]!.chapter}`} data-run={run.name} className="flex items-center">
              <TickBox label={`Read today: ${run.name}`} checked onToggle={() => place.move({ run: () => unmarkChaptersRead(run.chapters), said: `Unmarked ${run.name}.` })} />
              <span data-run-name className="min-w-0 flex-1 text-lg">{run.name}</span>
            </li>
          ))}
        </ul>
      </div>
    ) : null;
  let body: ReactNode;
  if (!next) {
    body = (
      <Piece id="plan" label="Reading plan" ticks={ticks}>
        {readToday}
        <p className="px-3 text-base text-muted">{started ? 'Your plan is finished.' : 'No reading plan is started.'}</p>
        <div className="flex flex-wrap gap-2 px-1 py-1">
          <button type="button" onClick={() => setStarting(true)} className={ACTION}>
            Start a plan
          </button>
          {started ? (
            <button type="button" onClick={() => setPlacing(true)} className={ACTION}>
              Change where you are
            </button>
          ) : null}
        </div>
      </Piece>
    );
  } else {
    const name = chapterName(next);
    const audio = audioBibleOf(audioId);
    const inLampas = bookOf(next.code) !== undefined;
    const listen = audio && audibleChapterLabel(next.code, next.chapter) !== undefined ? audio : undefined;
    const opened = (): void => void markOpened(date, 'plan');
    body = (
      <Piece id="plan" label={name} ticks={ticks}>
        {readToday}
        <div className="flex items-stretch">
          <TickBox label={`Mark ${name} read`} checked={false} onToggle={() => place.move({ run: () => markChapterRead(next, date), said: `Marked ${name} read.` })} />
          <button type="button" data-testid="plan-place" onClick={() => setPlacing(true)} className={LINK}>
            <span className="text-lg font-medium">{`Next: ${name}`}</span>
            <span className="text-sm text-muted">{`${started!.count.toLocaleString('en-US')} of ${started!.total.toLocaleString('en-US')} chapters done`}</span>
            {/* its own line, not after a ' · ': a wrapped line must not end in the separator (mw-indx1x6.15) */}
            <span className="text-sm text-muted">Change where you are</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-2 px-2 pb-1 pt-2">
          {inLampas ? (
            <button type="button" onClick={() => { opened(); openReader({ book: next.code, chapter: next.chapter }); }} className={ACTION}>
              Read
            </button>
          ) : null}
          {listen ? (
            <a
              href={audibleListen(listen, next.code, next.chapter).href}
              aria-label={`Listen in Audible: ${listen.name}, ${audibleChapterLabel(next.code, next.chapter)}`}
              onClick={(e) => { opened(); sendOff.tap(e, { audio: listen, code: next.code, chapter: next.chapter }); }}
              className={ACTION}
            >
              Listen in Audible
            </a>
          ) : null}
        </div>
        {inLampas || listen ? null : (
          <div className="flex flex-wrap gap-2 px-2 pb-1 pt-1">
            <button type="button" onClick={() => openSetting('audioBible')} className={ACTION}>
              Choose an Audio Bible
            </button>
          </div>
        )}
      </Piece>
    );
  }
  return (
    <section aria-label="Reading plan">
      <h2 className={HEADING}>Reading plan</h2>
      <List>{body}</List>
      {place.said ? (
        <div role="status" data-testid="plan-moved" className="mt-2 flex min-h-12 items-center gap-2 rounded-xl border border-line bg-surface pl-4">
          <p className="min-w-0 flex-1 text-base">{place.said}</p>
          <button type="button" onClick={place.undo} className="min-h-12 min-w-12 shrink-0 rounded-lg px-4 text-base font-medium text-accent">
            Undo
          </button>
        </div>
      ) : null}
      <SendOff send={sendOff} />
      {placing ? <PlacePicker next={next} onMove={place.move} onClose={() => setPlacing(false)} /> : null}
      {starting ? <StartPlan onClose={() => setStarting(false)} /> : null}
    </section>
  );
}

/** The day's Psalms and Proverbs (mw-5r3p30.1007): a chapter Lampas holds is one button, just the passage name (no 'Read in Lampas' under it, since he said so 2026-11-18; its aria-label says 'opens in the Reader'), that opens it in the Reader (a tap is kept as 'opened', like the plan's, and never ticks the box); a chapter it does not hold keeps Open in Logos and In another book…. */
function PsalmsPiece({ ticks, today }: { ticks: Ticks; today: Date }) {
  const bibles = useLiveQuery(getLogosBibles, []);
  const logosOn = useLogosOn();
  const owned = useLiveQuery(ownedResources, []);
  if (bibles === undefined || owned === undefined) return null;
  return (
    <section aria-label="Psalms and Proverbs">
      <h2 className={HEADING}>Psalms and Proverbs</h2>
      <List>
        {dailyReadings(today).map((reading) => {
          const id = `${reading.code}.${reading.chapter}`;
          const name = passageName(reading.code, reading.chapter);
          if (heldInLampas(reading)) {
            return (
              <Piece key={id} id={id} label={name} ticks={ticks}>
                <button type="button" onClick={() => { void markOpened(ticks.date, id); openReader({ book: reading.code, chapter: reading.chapter }); }} aria-label={`${name}, opens in the Reader`} className={LINK}>
                  <span className="text-lg font-medium text-accent">{name}</span>
                </button>
              </Piece>
            );
          }
          const bible = offeredBibleFor(reading.code, bibles, owned);
          const link = logosOn && bible !== undefined ? chapterLink(reading.code, reading.chapter, bible) : undefined;
          return (
            <Piece key={id} id={id} label={name} ticks={ticks}>
              {link ? (
                <a href={link.url} data-fallback={link.fallback} onClick={() => { void markOpened(ticks.date, id); armFallback(link.fallback); }} className={LINK}>
                  <span className="text-lg font-medium text-accent">{name}</span>
                  <span className="text-sm text-muted">Open in Logos</span>
                </a>
              ) : (
                <p className="px-3 py-2 text-lg">{name}</p>
              )}
              {/* the second door (docs/design/library-at-scale.md 3.6): the chapter in another book of his shelf; nothing while no interlinear that covers it is On */}
              <div className="px-2 empty:hidden">
                <AnotherBookButton place={{ book: reading.code, chapter: reading.chapter }} name={name} className={ACTION} />
              </div>
            </Piece>
          );
        })}
      </List>
    </section>
  );
}

/** Start again clears EVERY Seen mark, so one tap asks first (mw-r9xo1pj.10): 'Forget all your Seen marks?' with Forget them and Cancel; nothing is cleared until Forget them. */
function StartAgain({ date, label, className }: { date: string; label: string; className: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" onClick={() => oneTap('rephil-again', () => setAsking(true))} className={className}>
        {label}
      </button>
    );
  }
  return (
    <div role="group" aria-label="Start again" className="flex flex-col gap-1 self-start">
      <span className="px-1 text-base font-medium">Forget all your Seen marks?</span>
      <div className="flex gap-2">
        <button type="button" onClick={() => oneTap('rephil-forget', () => { setAsking(false); void clearHeard(date); })} className={ACTION}>
          Forget them
        </button>
        <button type="button" onClick={() => oneTap('rephil-cancel', () => setAsking(false))} className={ACTION}>
          Cancel
        </button>
      </div>
    </div>
  );
}

/** What Seen did, for a few seconds: Undo takes the episode back (mw-r9xo1pj.10). */
const UNDO_MS = 8000;
interface SeenUndo {
  slot: SlotId;
  date: string;
  id: string;
  title: string;
  before: SeenBefore;
}

/** What names a slot's row: its slot's name above the title, while Today names its rows by slot (more than one On, or one that is not Morning; slotsLabelled). */
function SlotName({ slot, labelled }: { slot: SlotId; labelled: boolean }) {
  return labelled ? <span data-slot-name className="px-3 pt-1 text-sm font-medium text-muted">{SLOT_NAMES[slot]}</span> : null;
}

/** What one slot's row is told about the others: the episodes their rows show now (this one never takes them) and `keep`, which keeps each of them as its slot's own when this row moves, so the other rows stay where they are. */
interface Around {
  taken: ReadonlySet<string>;
  keep: Partial<Record<SlotId, string>>;
}

/** A slot's episode for the day (mw-qtu3zvz.15): its title (the number the church prints), its date and Watch. Watch plays it in Lampas's sermon player, as a sermon's row does (mw-r9xo1pj.28; the
 *  link stays for a long press); an episode whose link the player cannot read says 'Watch on the web' and opens it in the browser. Playing it keeps it heard on this device (never offered again), and Seen
 *  does the same without playing, so this row moves on to the next episode (mw-r9xo1pj.2), and no other row moves with it (mw-r9xo1pj.22). With every episode seen and no backup to open (Logos Off) it says so and offers to start again. */
function RephilEpisode({ ticks, slot, labelled, episode, heard, choice, order, around, onSeen }: { ticks: Ticks; slot: SlotId; labelled: boolean; episode: Episode | undefined; heard: ReadonlySet<string>; choice: string; order: EpisodeOrder; around: Around; onSeen: (undo: SeenUndo) => void }) {
  const piece = slotPieceId(slot);
  const name = <SlotName slot={slot} labelled={labelled} />;
  if (!episode) {
    return (
      <Piece id={piece} label={labelled ? `${SLOT_NAMES[slot]}: Morning RePhil` : 'Morning RePhil'} ticks={ticks}>
        {name}
        <div className="flex min-w-0 flex-1 flex-col justify-center px-3 py-2">
          <span className="text-lg font-medium">Morning RePhil</span>
          <span className="text-base text-muted">
            {serviceHasAnswered()
              ? "You've heard every Morning RePhil so far; new episodes show here as they come out."
              : "You've heard every Morning RePhil in this version of Lampas; new ones come with an update."}
          </span>
          <StartAgain date={ticks.date} label="Start again from the top" className={`${ACTION} mt-1 self-start`} />
        </div>
      </Piece>
    );
  }
  const unavailable = new Set([...heard, ...around.taken]);
  const other = choice === MORNING_REPHIL_ID ? anotherEpisode(order, unavailable, episode.id) : undefined;
  const row = episodeRow(episode);
  const plays = videoOfRow(row) !== undefined;
  return (
    <Piece id={piece} label={labelled ? `${SLOT_NAMES[slot]}: ${episode.title}` : episode.title} ticks={ticks}>
      {name}
      <a
        href={episode.share}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(event) => {
          void markOpened(ticks.date, piece);
          void markHeard(ticks.date, episode.id, slot);
          if (!plays) return;
          event.preventDefault();
          openSermon(row);
        }}
        className={LINK}
      >
        <span className="text-lg font-medium text-accent">{episode.title}</span>
        <span className="text-sm text-muted">{`${plays ? 'Watch' : 'Watch on the web'} · ${episodeDate(episode.date)}`}</span>
      </a>
      <div className="flex gap-2 px-2 pb-1">
        <button type="button" onClick={() => oneTap(`rephil-seen:${slot}`, () => void markSeen(ticks.date, episode.id, slot, around.keep).then((before) => onSeen({ slot, date: ticks.date, id: episode.id, title: episode.title, before })))} className={ACTION}>
          Seen
        </button>
        {other ? (
          <button type="button" aria-label="Another episode" onClick={() => oneTap(`rephil-another:${slot}`, () => void pinEpisode(ticks.date, other.id, slot, around.keep))} className={ACTION}>
            Another
          </button>
        ) : null}
      </div>
    </Piece>
  );
}

/** One slot's row: the devotional it draws, its own Seen and Another. */
function SlotRow({ ticks, today, heard, slot, labelled, shown, settings, sources, around, onSeen }: { ticks: Ticks; today: Date; heard: ReadonlySet<string>; slot: SlotId; labelled: boolean; shown: TodaysDevotional; settings: DevotionalSlots[SlotId]; sources: DrawSources; around: Around; onSeen: (undo: SeenUndo) => void }) {
  const { choice, draw, order } = settings;
  const piece = slotPieceId(slot);
  const ticked = tickedDevotionals(draw);
  const rephil = hasUnheard(new Set([...heard, ...around.taken]));
  const { devotional } = shown;
  const another = canDrawAnother(devotional.id, ticked, rephil, sources);
  const link = devotionalLink(devotional.id, today);
  const draws = (): void => void pickAnotherDevotional(ticks.date, devotional.id, ticked, undefined, rephil, sources, slot, around.keep);
  if (devotional.kind === 'rephil') {
    return (
      <>
        <RephilEpisode ticks={ticks} slot={slot} labelled={labelled} episode={shown.episode} heard={heard} choice={choice} order={order} around={around} onSeen={onSeen} />
        {choice === RANDOM && another ? (
          <li className="px-2 pb-1">
            <button type="button" aria-label="Another devotional" data-slot={slot} onClick={() => oneTap(`devotional-another:${slot}`, draws)} className={ACTION}>
              Another devotional
            </button>
          </li>
        ) : null}
      </>
    );
  }
  return (
    <Piece id={piece} label={labelled ? `${SLOT_NAMES[slot]}: ${devotional.title}` : devotional.title} ticks={ticks}>
      <SlotName slot={slot} labelled={labelled} />
      <a href={link.url} data-fallback={link.fallback} onClick={() => { void markOpened(ticks.date, piece); armFallback(link.fallback); }} className={LINK}>
        <span className="text-lg font-medium text-accent">{devotional.title}</span>
        <span className="text-sm text-muted">{devotional.author ? `${devotional.author} · Open in Logos` : 'Open in Logos'}</span>
      </a>
      {choice === RANDOM && !shown.backup && another ? (
        <div className="px-2 pb-1">
          <button type="button" aria-label="Another devotional" data-slot={slot} onClick={() => oneTap(`devotional-another:${slot}`, draws)} className={ACTION}>
            Another
          </button>
        </div>
      ) : null}
      {shown.backup ? (
        <div className="px-2 pb-1">
          <StartAgain date={ticks.date} label="Start Morning RePhil again" className={ACTION} />
        </div>
      ) : null}
    </Piece>
  );
}

/** The Devotional section: one row for each slot that is On and draws something, in the order Morning, Midday, Evening, all day, each with its own Seen and Another (mw-r9xo1pj.22). */
function DevotionalPiece({ ticks, today, heard, shown, slots }: { ticks: Ticks; today: Date; heard: ReadonlySet<string>; shown: Partial<Record<SlotId, TodaysDevotional>>; slots: DevotionalSlots }) {
  const sources = useDrawSources();
  const [undo, setUndo] = useState<SeenUndo | undefined>(undefined);
  useEffect(() => {
    if (!undo) return undefined;
    const timer = setTimeout(() => setUndo(undefined), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);
  if (sources === undefined) return null;
  const drawn = SLOT_IDS.filter((id) => shown[id] !== undefined);
  const labelled = slotsLabelled(drawn);
  const around = (slot: SlotId): Around => {
    const others = drawn.filter((o) => o !== slot);
    const keep: Partial<Record<SlotId, string>> = {};
    for (const o of others) {
      const episode = shown[o]?.episode;
      if (episode) keep[o] = episode.id;
    }
    return { taken: new Set(Object.values(keep)), keep };
  };
  return (
    <section aria-label="Devotional">
      <h2 className={HEADING}>Devotional</h2>
      <List>
        {drawn.map((slot) => (
          <Fragment key={slot}>
            <SlotRow ticks={ticks} today={today} heard={heard} slot={slot} labelled={labelled} shown={shown[slot]!} settings={slots[slot]} sources={sources} around={around(slot)} onSeen={setUndo} />
            {undo && undo.slot === slot ? (
              <li className="flex items-center gap-2 px-3 py-1">
                <span className="min-w-0 flex-1 text-base text-muted">{`Seen: ${undo.title}`}</span>
                <button type="button" onClick={() => oneTap(`rephil-undo:${slot}`, () => { setUndo(undefined); void unmarkSeen(undo.date, undo.id, undo.before, slot); })} className={ACTION}>
                  Undo
                </button>
              </li>
            ) : null}
          </Fragment>
        ))}
      </List>
    </section>
  );
}

/** What Today could hold, each with the Settings row that turns it on. */
const COULD_HOLD: readonly { key: string; name: string; text: string }[] = [
  { key: 'dailyReview', name: 'Review', text: 'the words and ideas that are due' },
  { key: 'dailyMemorize', name: 'Memorize', text: 'the verses you are memorizing that are due' },
  { key: 'dailyPlan', name: 'Reading plan', text: "the reading plan's chapter for the day" },
  { key: 'dailyPsalms', name: 'Psalms and Proverbs', text: "the day's Psalms and Proverbs, read in Lampas" },
  { key: 'dailyDevotional', name: 'Devotional', text: 'one devotional for the day, from your Logos library or Morning RePhil' },
];

/** The pieces drawn only when something can be drawn for them: the Devotional, which devotionalToday leaves out with Logos Off and a Logos book chosen, but draws as Morning RePhil, a web page that needs no Logos.
 *  (The Psalms and Proverbs read in Lampas since mw-5r3p30.1007.) */
const DRAWN_PIECES: readonly string[] = ['dailyDevotional'];

/** With nothing switched on: the first time, a kind explanation of what Today could hold; once he has changed a Daily row, only where to choose. `devotionalDrawn`: Today would draw a devotional were the piece On. */
function Nothing({ devotionalDrawn }: { devotionalDrawn: boolean }) {
  const explained = useLiveQuery(async () => ({ at: await getExplained() }), []);
  useEffect(() => {
    if (explained && explained.at === undefined) void noteExplained();
  }, [explained]);
  if (!explained) return null;
  if (explained.at === 'done') {
    return (
      <section data-testid="today-empty" aria-label="Nothing on Today" className="px-1 pt-6">
        <p className="text-lg">Nothing is switched on for Today.</p>
        <button type="button" onClick={() => openSetting('dailyReview')} className={`${ACTION} mt-3`}>
          Choose in Settings
        </button>
      </section>
    );
  }
  return (
    <section data-testid="today-explained" aria-label="What Today could hold" className="px-1 pt-6">
      <p className="text-lg font-medium">Today is empty for now.</p>
      <p className="pt-1 text-base text-muted">It can gather the day in one place, and you choose what goes on it. Turn on any of these:</p>
      <ul className="divide-y divide-line pt-3">
        {COULD_HOLD.filter((piece) => devotionalDrawn || !DRAWN_PIECES.includes(piece.key)).map((piece) => (
          <li key={piece.key} className="py-2">
            <p className="text-base font-medium">{piece.name}</p>
            <p className="text-base text-muted">{piece.text}</p>
            <button type="button" onClick={() => openSetting(piece.key)} className={`${ACTION} mt-1`}>
              {`Turn on ${piece.name} in Settings`}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Today() {
  const today = useToday();
  const date = localDate(today);
  const review = useSetting(dailyReviewSetting);
  const memorize = useSetting(dailyMemorizeSetting);
  const plan = useSetting(dailyPlanSetting);
  const psalms = useSetting(dailyPsalmsSetting);
  const sources = useDrawSources();
  const tickBoxes = useSetting(dailyTicksSetting);
  const day = useLiveQuery(() => getDay(date), [date]);
  const heard = useLiveQuery(getHeard, []);
  const slots = useSlots();
  const episodes = useEpisodes();
  // each slot's devotional is a Logos book (drawn only while Logos is On, what he set is kept; mw-rfjjzd.23) or Morning RePhil, a web page that needs no Logos (mw-r9xo1pj.2). The Psalms and Proverbs read in Lampas, so Logos does not govern them
  const devotionalRead = slots !== undefined && sources !== undefined && day !== undefined && heard !== undefined;
  const todays = !devotionalRead ? undefined : devotionalsToday({ slots, kept: keptOfDay(day), date: today, heard, sources, list: episodes });
  // what the empty Today offers to turn on: a devotional, when Morning's would draw one
  const wouldDraw = !devotionalRead ? false : devotionalsToday({ slots: { ...slots, morning: { ...slots.morning, on: true } }, kept: keptOfDay(day), date: today, heard, sources, list: episodes }).morning !== undefined;
  const drawn = todays === undefined ? [] : SLOT_IDS.filter((id) => todays[id] !== undefined);
  const devotional = todays === undefined ? undefined : drawn.length > 0 ? 'on' : 'off';
  const scrollRef = useScrollMemory('today');
  const shown = [review, memorize, plan, psalms, devotional];
  const ready = !shown.includes(undefined) && tickBoxes !== undefined && day !== undefined && heard !== undefined;
  const none = ready && shown.every((s) => s === 'off');
  // what the tutor is told: the date, what is On and the pieces he opened today by name (this date's list only), so it can open by naming what he read
  // the plan's next chapter (live: he can move it) names the plan piece he opened, and is told to the tutor as the plan's place (the name is not in the id)
  const planView = usePlan()?.started;
  const planNext = planView?.next;
  const planName = planNext ? chapterName(planNext) : undefined;
  const names = { plan: planName, devotional: todays?.morning?.devotional.title, others: { midday: todays?.midday?.devotional.title, evening: todays?.evening?.devotional.title }, labelled: slotsLabelled(drawn) };
  useReportScreen({
    name: 'Today',
    facts: ready ? todayFacts({ date, on: COULD_HOLD.filter((_, i) => shown[i] === 'on').map((p) => p.name), opened: openedTitles(day.opened, names), plan: plan === 'on' ? planName : undefined, readToday: planView ? readRanges(planView.readOn(date)) : [] }) : [],
  });
  const ticks: Ticks = { on: tickBoxes === 'on', ticked: day?.ticked ?? [], date };
  return (
    <>
      <ScreenHeader title="Today" back={<HeaderButton onClick={() => backTo('home')}>‹ Reader</HeaderButton>} action={<HeaderButton onClick={() => openSetting('dailyReview')}>Settings</HeaderButton>} />
      <main ref={scrollRef} className="screen min-h-0 flex-1 px-3">
        <div>
          {!ready ? null : none ? <Nothing devotionalDrawn={wouldDraw} /> : null}
          {ready && review === 'on' ? <ReviewPiece ticks={ticks} /> : null}
          {ready && memorize === 'on' ? <MemorizePiece ticks={ticks} /> : null}
          {ready && plan === 'on' ? <PlanPiece ticks={ticks} date={date} /> : null}
          {ready && psalms === 'on' ? <PsalmsPiece ticks={ticks} today={today} /> : null}
          {ready && devotional === 'on' && todays && slots ? <DevotionalPiece ticks={ticks} today={today} heard={heard} shown={todays} slots={slots} /> : null}
        </div>
      </main>
    </>
  );
}
