// src/data/toldTurns.ts — what of a talk's earlier answers the tutor is told while Settings > Tutor may see History is Off (mw-fi2wq9i.50). An answer made from History (TalkTurn.fromHistory) may name
// places he has been, so the request holds one fixed sentence for it and nothing that came with it, the summary that covers it is not sent, and the talk goes by a new name, so the mill's own session
// does not remember it either. His own words stay, and on his screen nothing is hidden. An answer that repeats such an answer is one too, and what either writes to be sent from elsewhere is listed
// with the memory lines (mw-fi2wq9i.53). Pure.
// The memory lines such an answer wrote are held back from every talk by src/data/learnerMemory.ts (mw-fi2wq9i.51).
// An answer kept before he deleted something in Settings > Memory or About you (TalkTurn.forgotten, mw-fi2wq9i.52) is told the same way, with its own sentence, whatever the switch says.

/** The store key of Settings > Tutor may see History (src/settings/definitions/historyTutor.ts takes it from here). */
export const HISTORY_TUTOR_KEY = 'historyTutor';

/** What the tutor is told in place of an answer that was made from History. */
export const HISTORY_OFF_ANSWER = 'He has turned History off, so this earlier answer is not repeated.';

/** What the tutor is told in place of an answer kept before he deleted something in Settings > Memory or About you (mw-fi2wq9i.52). */
export const FORGOTTEN_ANSWER = 'He has deleted something kept about him since, so this earlier answer is not repeated.';

interface Marked {
  fromHistory?: { noted: string[] };
  forgotten?: true;
}

/**
 * Whether an answer is from History (mw-fi2wq9i.53): it read History (`read`), or, with the switch On, the talk it answers holds an answer that was. The request holds that one, or the summary
 * that covers it, or the mill's session of the talk remembers it, so this answer may say it again. With the switch Off the request holds none of them.
 */
export const answerFromHistory = (read: boolean, turns: readonly Marked[], off: boolean): boolean => read || (!off && turns.some((t) => t.fromHistory && !t.forgotten));

/** The parts of a tutor answer that are kept outside its turn and sent by a later request. */
export interface KeptOutside {
  study_way_line?: string;
  quiz_goal_offer?: string;
  feedback_offer?: { summary: string };
  setting_offer?: { key: string; value: unknown };
  settings_changes?: readonly unknown[];
  do?: readonly { name: string; args?: unknown }[];
  misses?: readonly { wanted: string; why: string }[];
}

/** The value `change` sets the quiz goal to, the one setting that holds the tutor's own words: none for anything else. */
const goalSet = (change: unknown): unknown => (typeof change === 'object' && change !== null && 'key' in change && change.key === 'quizGoal' && 'value' in change ? change.value : undefined);

/** What an answer from History writes outside its turn and its memory lines that a later request would send: a study way line, a quiz goal (offered or set), the summary of a request to the makers and a miss. */
export function linesSentLater(answer: KeptOutside): string[] {
  const set = [answer.setting_offer, ...(answer.settings_changes ?? []), ...(answer.do ?? []).filter((d) => d.name === 'set-setting').map((d) => d.args)].map(goalSet);
  const said = [answer.study_way_line, answer.quiz_goal_offer, answer.feedback_offer?.summary, ...set, ...(answer.misses ?? []).flatMap((m) => [m.wanted, m.why])];
  return said.flatMap((line) => (typeof line === 'string' && line.trim() !== '' ? [line.trim()] : []));
}

const loosely = (text: string): string => text.normalize('NFC').toLowerCase().replace(/\s+/gu, ' ').trim();
const WORD = '[\\p{L}\\p{M}\\p{N}]';

/**
 * Whether what an answer writes to be kept, letter case and spacing apart, holds the whole of a line or value already marked as from History (mw-fi2wq9i.56): it was sent to another talk, or
 * to this one after New talk, and copied. Whole words only, so a marked '40' is not found in '1400'. A paraphrase is not looked for.
 */
export function copiesHistory(written: string, marked: readonly string[]): boolean {
  const text = loosely(written);
  return marked.map(loosely).some((line) => line !== '' && new RegExp(`(?<!${WORD})${line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!${WORD})`, 'u').test(text));
}

/** The lines an answer's memory_update writes, to be left out of the memory the tutor is told. */
export const notedLines = (updates: readonly { append?: string; replace?: string }[] | undefined): string[] =>
  (updates ?? []).flatMap((u) => (u.append ?? u.replace ?? '').split('\n')).map((line) => line.trim()).filter((line) => line !== '');

/** The sentence told in place of this answer, when it may not be repeated. */
const inPlaceOf = (turn: Marked, off: boolean): string | undefined => (turn.forgotten ? FORGOTTEN_ANSWER : off && turn.fromHistory ? HISTORY_OFF_ANSWER : undefined);

/** A turn as the tutor may be told it: one that may not be repeated keeps his words, and of the answer only the fixed sentence (no links, fetched passages or offers in words of the tutor's). */
function asTold<T extends Marked & { a: string }>(turn: T, off: boolean): T {
  const a = inPlaceOf(turn, off);
  if (a === undefined) return turn;
  const rest: T = { ...turn, a };
  for (const key of ['links', 'linksUndrawn', 'fetched', 'feedbackOffer', 'settingOffer', 'quizGoalOffer', 'greekOffer']) delete (rest as Record<string, unknown>)[key];
  return rest;
}

export const toldTurns = <T extends Marked & { a: string }>(turns: readonly T[], off: boolean): T[] => turns.map((t) => asTold(t, off));

/** The turns the mill's session may be sent on with: those after the last answer that may not be repeated (src/services/talk.ts talkNameOf names the talk by the first of them). */
export function sessionTurns<T extends Marked>(turns: readonly T[], off: boolean): readonly T[] {
  return turns.slice(turns.findLastIndex((t) => inPlaceOf(t, off) !== undefined) + 1);
}

/** The running summary the request may carry: with the switch Off, not one that an answer from History wrote or that covers one, unless it was itself written with the switch Off. */
export function toldSummary<S extends { covered: number; historyFree?: true; fromHistory?: true }>(summary: S | undefined, turns: readonly Marked[], off: boolean): S | undefined {
  return off && summary && !summary.historyFree && (summary.fromHistory || turns.slice(0, summary.covered).some((t) => t.fromHistory)) ? undefined : summary;
}
