// src/data/toldTurns.ts — what of a talk's earlier answers the tutor is told while Settings > Tutor may see History is Off (mw-fi2wq9i.50). An answer made from History (TalkTurn.fromHistory) may name
// places he has been, so the request holds one fixed sentence for it and nothing that came with it, the summary that covers it is not sent, and the talk goes by a new name, so the mill's own session
// does not remember it either. His own words stay, and on his screen nothing is hidden. Pure.
// The memory lines such an answer wrote are held back from every talk by src/data/learnerMemory.ts (mw-fi2wq9i.51).

/** The store key of Settings > Tutor may see History (src/settings/definitions/historyTutor.ts takes it from here). */
export const HISTORY_TUTOR_KEY = 'historyTutor';

/** What the tutor is told in place of an answer that was made from History. */
export const HISTORY_OFF_ANSWER = 'He has turned History off, so this earlier answer is not repeated.';

interface Marked {
  fromHistory?: { noted: string[] };
}

/** The lines an answer's memory_update writes, to be left out of the memory the tutor is told. */
export const notedLines = (updates: readonly { append?: string; replace?: string }[] | undefined): string[] =>
  (updates ?? []).flatMap((u) => (u.append ?? u.replace ?? '').split('\n')).map((line) => line.trim()).filter((line) => line !== '');

/** A turn as the tutor may be told it: one made from History keeps his words, and of the answer only the fixed sentence (no links, fetched passages or offers in words of the tutor's). */
function withoutHistory<T extends Marked & { a: string }>(turn: T): T {
  if (!turn.fromHistory) return turn;
  const rest: T = { ...turn, a: HISTORY_OFF_ANSWER };
  for (const key of ['links', 'linksUndrawn', 'fetched', 'feedbackOffer', 'quizGoalOffer', 'greekOffer']) delete (rest as Record<string, unknown>)[key];
  return rest;
}

export const toldTurns = <T extends Marked & { a: string }>(turns: readonly T[], off: boolean): T[] => (off ? turns.map(withoutHistory) : [...turns]);

/** The turns the mill's session may have been sent: with the switch Off, those after the last answer made from History (src/services/talk.ts talkNameOf names the talk by the first of them); else all. */
export function sessionTurns<T extends Marked>(turns: readonly T[], off: boolean): readonly T[] {
  return off ? turns.slice(turns.findLastIndex((t) => t.fromHistory) + 1) : turns;
}

/** The running summary the request may carry: with the switch Off, not one that covers an answer made from History, unless it was itself written with the switch Off. */
export function toldSummary<S extends { covered: number; historyFree?: true }>(summary: S | undefined, turns: readonly Marked[], off: boolean): S | undefined {
  return off && summary && !summary.historyFree && turns.slice(0, summary.covered).some((t) => t.fromHistory) ? undefined : summary;
}
