// src/data/repositories/talks.ts — the turns of the Bible talk, kept on the phone per conversation. A repository owns its transactions.
import { searchTalks, type TalkSummary } from 'voice-kit/talks';
import type { AppliedChange } from '../../settings/registry';
import { db, type AnswerLink, type AnswerWord, type Bridge, type GreekOffer, type HebrewSounds, type HeldPassage, type RustyOffer, type TalkPicture, type TalkSummaryRow, type TalkTurn, type TurnDone } from '../db';
import { bibleTalks, conversationSearch, type BibleTurnFields, type ConversationFields } from './talkReader';

export type { TalkPicture, TalkSummaryRow, TalkTurn, TurnDone };

/** The key a conversation is kept under: the chapter 'rom.8', one of its verses 'rom.8.28' or a passage 'rom.8.1-11' (a string, src/data/passage.ts unitId).
 * A quiz (mw-5r3p30.74) is a conversation of its own beside the talk about the same verses: 'rom.8.1-11:quiz'. */
export const talkRef = (book: string, chapter: number, unit: number | string | null, quiz = false): string =>
  (unit === null ? `${book}.${chapter}` : `${book}.${chapter}.${unit}`) + (quiz ? ':quiz' : '');

/** The key a talk from a screen (mw-5r3p30.91) is kept under: 'screen.goal', 'screen.my-study-way'. Not a verse, not a chapter. */
export const screenRef = (slug: string): string => `screen.${slug}`;

/** What an answer did to the app: the settings changed and a sentence for each one ignored, and the words it put on his list
 * (`added`), found there already (`already`) or could not find in the lexicon (`unknown`). */
export interface TurnChanges {
  /** when he asked: an answer he has deleted something since is kept as forgotten (mw-fi2wq9i.52) */
  askedAt?: number;
  changes: AppliedChange[];
  refused: string[];
  added?: string[];
  already?: string[];
  unknown?: string[];
  /** the chapter the answer took him to (mw-5r3p30.172) */
  opened?: string;
  /** the chapter he was already on (mw-5r3p30.199): nothing moved */
  stayed?: string;
  /** the chapter the answer would have opened had he not closed Talk first (mw-5r3p30.199) */
  unopened?: { book: string; chapter: number; title: string };
  /** the links of the answer (mw-5r3p30.75) */
  links?: AnswerLink[];
  /** the study way line the answer proposed (mw-5r3p30.76) */
  studyWayLine?: string;
  /** the goal the answer offered to keep as his quiz goal (mw-5r3p30.185) */
  quizGoalOffer?: string;
  /** how the Hebrew word he asked to sound out is said (mw-5r3p30.98) */
  guide?: HebrewSounds;
  /** the one-line summary of an ask the app cannot meet, offered to the makers */
  feedbackOffer?: string;
  /** a setting change the answer offered, checked against the registry (mw-5r3p30.186) */
  settingOffer?: { key: string; value: string | number };
  /** the foundation ideas the answer bridged to (mw-1vuvq6.5) */
  bridge?: Bridge;
  /** the one offer of the Greek the answer made (mw-yrmkdf.4) */
  greekOffer?: GreekOffer;
  /** the rusty items the answer offered to move back to Frontier (mw-1vuvq6.6) */
  rustyOffer?: RustyOffer;
  /** the answer offered to open Today (mw-5r3p30.731) */
  todayOffer?: boolean;
  /** what he said, cleaned up by the tutor; shown in place of the raw words, which stay as `q` */
  cleanQ?: string;
  /** the question was spoken, so the tutor's cleaned question shows his own words under it (mw-5r3p30.308) */
  spoken?: boolean;
  /** the pictures he sent with it (mw-y3qno5.1), kept in their own table */
  pictures?: KeptPicture[];
  /** the key points the tutor wrote at a refresh of the talk's session (mw-pxji7y.3) */
  keyPoints?: string;
  /** what the commands of the answer's `do` did (mw-t3xu9a.7) */
  done?: TurnDone[];
  /** the answer was made from History (mw-fi2wq9i.50) */
  fromHistory?: TalkTurn['fromHistory'];
}

/** A picture to keep with a turn: the bytes that were sent. */
export interface KeptPicture {
  bytes: Uint8Array;
  mime: string;
  name: string;
}

/** Keeps one turn and returns its id. */
export async function addTurn(ref: string, q: string, a: string, words: AnswerWord[], now = Date.now(), done?: TurnChanges): Promise<number> {
  const turn: TalkTurn = { ref, q, a, words, when: now };
  if (done && done.changes.length > 0) turn.changes = done.changes;
  if (done && done.refused.length > 0) turn.refused = done.refused;
  if (done?.opened) turn.opened = done.opened;
  if (done?.stayed) turn.stayed = done.stayed;
  if (done?.unopened) turn.unopened = done.unopened;
  if (done?.added?.length) turn.added = done.added;
  if (done?.already?.length) turn.already = done.already;
  if (done?.unknown?.length) turn.unknown = done.unknown;
  if (done?.links?.length) turn.links = done.links;
  if (done?.studyWayLine) turn.studyWayLine = done.studyWayLine;
  if (done?.quizGoalOffer) turn.quizGoalOffer = done.quizGoalOffer;
  if (done?.guide) turn.guide = done.guide;
  if (done?.feedbackOffer) turn.feedbackOffer = done.feedbackOffer;
  if (done?.settingOffer) turn.settingOffer = done.settingOffer;
  if (done?.bridge) turn.bridge = done.bridge;
  if (done?.greekOffer) turn.greekOffer = done.greekOffer;
  if (done?.rustyOffer) turn.rustyOffer = done.rustyOffer;
  if (done?.todayOffer) turn.todayOffer = true;
  if (done?.cleanQ) turn.cleanQ = done.cleanQ;
  if (done?.spoken) turn.spoken = true;
  if (done?.keyPoints) turn.keyPoints = done.keyPoints;
  if (done?.done?.length) turn.done = done.done;
  if (done?.fromHistory) turn.fromHistory = done.fromHistory;
  return db.transaction('rw', db.talks, db.talkPictures, db.settings, async () => {
    if (await forgottenSince(done?.askedAt, turn.fromHistory !== undefined)) turn.forgotten = true;
    const id = (await db.talks.add(turn)) as number;
    if (done?.pictures?.length) {
      await db.talkPictures.bulkAdd(done.pictures.map((p, place) => ({ turnId: id, place, bytes: bufferOf(p.bytes), mime: p.mime, name: p.name })));
    }
    return id;
  });
}

/** The bytes as an ArrayBuffer of their own (a view may sit in a bigger buffer). */
const bufferOf = (bytes: Uint8Array): ArrayBuffer => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;

/** The pictures kept with a turn, in the order they were sent. */
export async function listTurnPictures(turnId: number): Promise<TalkPicture[]> {
  const rows = await db.talkPictures.where('turnId').equals(turnId).toArray();
  return rows.sort((a, b) => a.place - b.place);
}

/** Marks change number `index` of a turn as undone, so its Undo is not offered again. */
export async function markChangeUndone(turnId: number, index: number): Promise<void> {
  await db.transaction('rw', db.talks, async () => {
    const turn = await db.talks.get(turnId);
    if (!turn?.changes?.[index]) return;
    const changes = turn.changes.map((c, i) => (i === index ? { ...c, undone: true } : c));
    await db.talks.update(turnId, { changes });
  });
}

/** Changes line number `index` of a turn's `done` (Put back after an Undo; what a confirm command said once its button ran). */
export async function updateDone(turnId: number, index: number, patch: Partial<TurnDone>): Promise<void> {
  await db.transaction('rw', db.talks, async () => {
    const turn = await db.talks.get(turnId);
    if (!turn?.done?.[index]) return;
    await db.talks.update(turnId, { done: turn.done.map((d, i) => (i === index ? { ...d, ...patch } : d)) });
  });
}

/** Adds changes to a turn's list, so its rows show them with Undo (a setting offer taken by its button). */
export async function addTurnChanges(turnId: number, added: AppliedChange[]): Promise<void> {
  await db.transaction('rw', db.talks, async () => {
    const turn = await db.talks.get(turnId);
    if (turn) await db.talks.update(turnId, { changes: [...(turn.changes ?? []), ...added] });
  });
}

/** Records that he tapped Open on a turn's unopened chapter (mw-5r3p30.216): the turn then reads 'Opened John 3' and offers no button. */
export async function markUnopenedOpened(turnId: number): Promise<void> {
  await db.transaction('rw', db.talks, async () => {
    const turn = await db.talks.get(turnId);
    if (!turn?.unopened) return;
    const { unopened, ...rest } = turn;
    await db.talks.put({ ...rest, opened: unopened.title });
  });
}

/** Keeps the passages the turn's answer asked for (mw-5r3p30.734), once they are read: the turn then reads 'Tutor fetched ...' and the talk's next request holds them; and the references it could
 * not read (mw-5r3p30.825), which the turn says in a line of its own. */
export async function keepFetched(turnId: number, passages: HeldPassage[], unread: string[] = []): Promise<void> {
  await db.talks.update(turnId, { ...(passages.length > 0 ? { fetched: passages } : {}), ...(unread.length > 0 ? { unread } : {}) });
}

/** Keeps whether the turn's links drew nothing when it was last shown (mw-fnvjof.17.318): false takes the mark away. */
export async function markLinksUndrawn(turnId: number, undrawn: boolean): Promise<void> {
  await db.talks.update(turnId, { linksUndrawn: undrawn ? true : undefined });
}

/** Marks the turn's feedback offer as sent, so it reads Sent from then on. */
export async function markFeedbackSent(turnId: number): Promise<void> {
  await db.talks.update(turnId, { feedbackSent: true });
}

/** The turn as kept now, or undefined when it is gone. */
export function getTurn(turnId: number): Promise<TalkTurn | undefined> {
  return db.talks.get(turnId);
}

/** Marks the turn's feedback offer as withdrawn (he said no): nothing is sent and the offer reads Not sent. */
export async function markFeedbackWithdrawn(turnId: number): Promise<void> {
  await db.talks.update(turnId, { feedbackWithdrawn: true });
}

/** Records what became of a turn's setting offer: 'taken' (the caller changed the setting) or 'declined'. */
export async function markSettingChoice(turnId: number, choice: 'taken' | 'declined'): Promise<void> {
  await db.talks.update(turnId, { settingChoice: choice });
}

/** Records what became of a turn's bridge (mw-1vuvq6.5): 'taken' (the idea's sheet was opened) or 'declined'. */
export async function markBridgeChoice(turnId: number, choice: 'taken' | 'declined'): Promise<void> {
  await db.talks.update(turnId, { bridgeChoice: choice });
}

/** Records what became of a turn's offer of the Greek (mw-yrmkdf.4): 'taken' (the word's sheet or the Greek view was opened) or 'declined' (his no). */
export async function markGreekChoice(turnId: number, choice: 'taken' | 'declined'): Promise<void> {
  await db.talks.update(turnId, { greekChoice: choice });
}

/** Records what became of a turn's offer to move rusty items back to Frontier (mw-1vuvq6.6): 'taken' (they were moved and their practice opened) or 'declined'. */
export async function markRustyChoice(turnId: number, choice: 'taken' | 'declined'): Promise<void> {
  await db.talks.update(turnId, { rustyChoice: choice });
}

/** Records what became of a turn's offer to open Today (mw-5r3p30.731): 'taken' (Today was opened) or 'declined'. */
export async function markTodayChoice(turnId: number, choice: 'taken' | 'declined'): Promise<void> {
  await db.talks.update(turnId, { todayChoice: choice });
}

/** Records what he did with a turn's quiz goal offer: 'kept' (Yes, from now on; the caller keeps the goal), 'once' (Just this time) or 'declined' (no: nothing kept). */
export async function markQuizGoalChoice(turnId: number, choice: 'kept' | 'once' | 'declined'): Promise<void> {
  await db.talks.update(turnId, { quizGoalChoice: choice });
}

/** One conversation's turns, the oldest first. */
export function listTurns(ref: string): Promise<TalkTurn[]> {
  return db.talks.where('[ref+when]').between([ref, -Infinity], [ref, Infinity]).toArray();
}

/** The running summary of a conversation (mw-5r3p30.700), or undefined when none is kept yet. */
export function getTalkSummary(ref: string): Promise<TalkSummaryRow | undefined> {
  return db.talkSummaries.get(ref);
}

/** Keeps the running summary of a conversation, replacing the one before: `covered` is how many of its oldest turns the summary holds, `historyFree` that it was written with History off, `fromHistory`
 * that an answer from History wrote it. One asked for (`askedAt`) before he deleted something is not kept (mw-fi2wq9i.52), nor, from History, before he deleted places (mw-fi2wq9i.76). */
export async function keepTalkSummary(ref: string, summary: string, covered: number, when = Date.now(), historyFree = false, fromHistory = false, askedAt?: number): Promise<void> {
  await db.transaction('rw', db.talkSummaries, db.settings, async () => {
    if (await forgottenSince(askedAt, fromHistory)) return;
    await db.talkSummaries.put({ ref, summary, covered, when, ...(historyFree ? { historyFree: true as const } : {}), ...(fromHistory ? { fromHistory: true as const } : {}) });
  });
}

/** Forgets one conversation (New talk): its turns, the pictures kept with them and its summary. */
export async function deleteTurns(ref: string): Promise<void> {
  await db.transaction('rw', db.talks, db.talkPictures, db.talkSummaries, async () => {
    await db.talkSummaries.delete(ref);
    const ids = (await db.talks.where('[ref+when]').between([ref, -Infinity], [ref, Infinity]).primaryKeys()) as number[];
    await db.talkPictures.where('turnId').anyOf(ids).delete();
    await db.talks.bulkDelete(ids);
  });
}

/** The store key of when he last deleted something in Settings > Memory or About you. */
const FORGOTTEN_AT_KEY = 'answersForgottenAt';

/** He deleted something Lampas kept of him (mw-fi2wq9i.52): any answer kept until now, or any running summary, may repeat it. Every turn is marked, so the tutor is not told it again and its talk goes
 * by a new name (src/data/toldTurns.ts), and every summary is dropped. The turns stay on his screen. */
export async function forgetKeptAnswers(when = Date.now()): Promise<void> {
  await db.transaction('rw', db.talks, db.talkSummaries, db.settings, async () => {
    await db.talks.toCollection().modify({ forgotten: true });
    await db.talkSummaries.clear();
    await db.settings.put({ key: FORGOTTEN_AT_KEY, value: String(when) });
  });
}

/** The store key of when he last deleted places from History (mw-fi2wq9i.76). */
const HISTORY_FORGOTTEN_AT_KEY = 'historyAnswersForgottenAt';

/** He deleted places from History (mw-fi2wq9i.76): an answer made from it may name them. Those turns alone are marked, and the summaries that may repeat them dropped: one that an answer from History wrote,
 * or one, not written with History off, that covers such a turn not marked yet. Every other answer stays told. */
export async function forgetHistoryAnswers(when = Date.now()): Promise<void> {
  await db.transaction('rw', db.talks, db.talkSummaries, db.settings, async () => {
    for (const row of await db.talkSummaries.toArray()) {
      const covered = row.fromHistory || row.historyFree ? [] : (await listTurns(row.ref)).slice(0, row.covered);
      if (row.fromHistory || covered.some((t) => t.fromHistory && !t.forgotten)) await db.talkSummaries.delete(row.ref);
    }
    await db.talks.filter((turn) => turn.fromHistory !== undefined).modify({ forgotten: true });
    await db.settings.put({ key: HISTORY_FORGOTTEN_AT_KEY, value: String(when) });
  });
}

/** Whether he has deleted something since `askedAt`, so an answer asked for then may repeat it; for an answer `fromHistory`, places from History too. One read, and not an async function: it runs
 * inside a transaction. */
const forgottenSince = (askedAt: number | undefined, fromHistory: boolean): PromiseLike<boolean> =>
  db.settings
    .bulkGet([FORGOTTEN_AT_KEY, HISTORY_FORGOTTEN_AT_KEY])
    .then(([all, history]) => askedAt !== undefined && (Number(all?.value ?? 0) > askedAt || (fromHistory && Number(history?.value ?? 0) > askedAt)));

/** A conversation as the lists show it (Share to Lampas > Choose a talk, and Conversations): its key, the first and the last thing he said in it and when the last turn came. */
export interface Conversation {
  ref: string;
  firstQuestion: string;
  lastQuestion: string;
  lastWhen: number;
}

/** The conversations, the one with the newest turn first (all of them, or at most `limit`): the summaries of the reader over the kept talks (talkReader.ts). */
export async function listConversations(limit = Infinity): Promise<Conversation[]> {
  return conversationsOf(await bibleTalks.list({ limit }));
}

const conversationsOf = (summaries: TalkSummary<BibleTurnFields>[]): Conversation[] =>
  summaries.map(({ id, fields, updatedAt }) => {
    const { firstQuestion, lastQuestion } = fields as ConversationFields;
    return { ref: id, firstQuestion, lastQuestion, lastWhen: updatedAt };
  });

/** How many question-and-answer rows are kept in all: a screen that lists the conversations reads its list again when this changes. */
export const countTurns = (): Promise<number> => db.talks.count();

/** Every kept turn as its conversation's key and when it came, read from the index alone (History's marks, src/history/talkMarks.ts). */
export const listTurnTimes = async (): Promise<[string, number][]> => (await db.talks.orderBy('[ref+when]').keys()) as unknown as [string, number][];

/** A conversation the search found, with the line of its newest matching turn that holds the first word searched for. */
export interface ConversationHit extends Conversation {
  line: string;
}

/** The conversations with a turn whose question or answer holds every word of `query` (case-insensitive), the one with the newest last turn first:
 * the kit's search over the reader, with Lampas's places, fold and line (conversationSearch). */
export async function searchConversations(query: string): Promise<ConversationHit[]> {
  const hits = await searchTalks(bibleTalks, query, conversationSearch);
  if (hits.length === 0) return [];
  const byRef = new Map(conversationsOf(await bibleTalks.list()).map((conversation) => [conversation.ref, conversation]));
  return hits.flatMap((hit) => {
    const conversation = byRef.get(hit.id);
    const line = hit.matches[hit.matches.length - 1]?.snippet;
    return conversation && line !== undefined ? [{ ...conversation, line }] : [];
  });
}
