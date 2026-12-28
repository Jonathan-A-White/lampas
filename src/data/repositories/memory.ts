// src/data/repositories/memory.ts — Memory (mw-yrmkdf.1): the notes Lampas keeps about the reader, on the phone: one capped index and named notes
// ('book:Romans', 'word:λόγος', 'topic:aorist'), each with when it was last changed and by whom ('me' or 'tutor'). Beside the profile (profile.ts), in the
// settings store as two JSON values ('memoryIndex', 'memoryNotes'): no table, no Dexie version, and outside the settings registry, which the tutor may
// change by itself. A third value ('memoryFromHistory') lists the lines answers made from History wrote, held back from the tutor while Tutor may see History is Off (mw-fi2wq9i.51): the
// memory's, which the export file carries, and what else such an answer wrote to be sent later (linesHeldFromTutor, mw-fi2wq9i.53). A fourth ('memoryHeldForGood') lists those of them held back whatever the switch says, because places went from History (holdHistoryLines, mw-fi2wq9i.85): no line is deleted. The tutor's only write is an append (appendToNote, appendToIndex); a replace or a remove from a talk goes through src/talk/memoryUpdate.ts,
// which allows it only when the reader asked. selectNotes is what every tutor request carries (src/data/learnerMemory.ts); Settings > Memory
// (src/MemoryScreen.tsx) reads, edits, deletes, exports and imports. The notes the tutor wished it had are only counted here (keepWishedNotes).
import { db } from '../db';
import { HISTORY_TUTOR_KEY } from '../toldTurns';
import { apocryphaBookOf } from '../apocrypha';
import { BOOKS, bookOf, referenceName } from '../books';
import { parseCanonReference } from '../../nav/links';
import { getProfile, holdLearnedFromHistory } from './profile';
import { dayOf } from './usage';

const INDEX_KEY = 'memoryIndex';
const NOTES_KEY = 'memoryNotes';
const WISHED_KEY = 'memoryWished';
const HISTORY_KEY = 'memoryFromHistory';
const HELD_KEY = 'memoryHeldForGood';
/** The most lines from History that are remembered as such: the latest. */
const HISTORY_LINES_MAX = 500;

/** The most the index is, as the tutor reads it: what he writes and the notes section the app keeps. */
export const MEMORY_INDEX_MAX = 1500;
/** The room the notes section always has in the index, so the notes are listed however much he writes: he writes at most MEMORY_INDEX_BODY_MAX. */
export const MEMORY_SECTION_ROOM = 500;
export const MEMORY_INDEX_BODY_MAX = MEMORY_INDEX_MAX - MEMORY_SECTION_ROOM;
/** The longest a note is, in characters. */
export const MEMORY_NOTE_MAX = 2000;
/** The most notes kept, and the longest a note's name and its summary line in the index are. */
export const MEMORY_NOTES_MAX = 40;
export const MEMORY_NAME_MAX = 60;
export const MEMORY_SUMMARY_MAX = 60;

export type MemoryBy = 'me' | 'tutor';

export interface MemoryNote {
  /** 'book:<Book>' | 'word:<lemma>' | 'topic:<slug>' */
  name: string;
  text: string;
  /** when it was last changed (ms since the epoch) */
  when: number;
  by: MemoryBy;
}

/** The index: `body` is what he (or the tutor, by appending) wrote; `notes` is the section the app keeps from the notes ('' with none); `text` is both, as the
 *  tutor reads it. `when` and `by` are missing until the body has been written. */
export interface MemoryIndex {
  body: string;
  notes: string;
  text: string;
  when?: number;
  by?: MemoryBy;
}

export type PutResult = 'saved' | 'bad-name' | 'empty' | 'too-long' | 'full';
export type IndexResult = 'saved' | 'empty' | 'too-long';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isBy = (value: unknown): value is MemoryBy => value === 'me' || value === 'tutor';

const BOOK_NAMES: ReadonlySet<string> = new Set(BOOKS.map((b) => b.name));
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The name as it is kept (NFC, trimmed), or null when it is not book:<a book of the Bible>, word:<one word> or topic:<a-slug>. */
export function memoryName(raw: string): string | null {
  const name = raw.normalize('NFC').trim();
  if (name.length > MEMORY_NAME_MAX) return null;
  const colon = name.indexOf(':');
  if (colon < 0) return null;
  const kind = name.slice(0, colon);
  const rest = name.slice(colon + 1);
  if (kind === 'book' && BOOK_NAMES.has(rest)) return name;
  if (kind === 'word' && rest !== '' && !/\s/u.test(rest)) return name;
  if (kind === 'topic' && SLUG.test(rest)) return name;
  return null;
}

const isNote = (value: unknown): value is MemoryNote =>
  isObject(value) &&
  typeof value.name === 'string' &&
  memoryName(value.name) === value.name &&
  typeof value.text === 'string' &&
  value.text.trim() !== '' &&
  value.text.length <= MEMORY_NOTE_MAX &&
  typeof value.when === 'number' &&
  Number.isFinite(value.when) &&
  isBy(value.by);

const byName = (a: MemoryNote, b: MemoryNote): number => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
const noteOf = (n: MemoryNote): MemoryNote => ({ name: n.name, text: n.text, when: n.when, by: n.by });

/** What is stored for the index. */
interface StoredIndex {
  body: string;
  when: number;
  by: MemoryBy;
}

const isStoredIndex = (value: unknown): value is StoredIndex =>
  isObject(value) && typeof value.body === 'string' && value.body.length <= MEMORY_INDEX_BODY_MAX && typeof value.when === 'number' && Number.isFinite(value.when) && isBy(value.by);

function json(raw: unknown): unknown {
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

const readNotes = async (): Promise<MemoryNote[]> => {
  const value = json((await db.settings.get(NOTES_KEY))?.value);
  return (Array.isArray(value) ? value.filter(isNote) : []).slice(0, MEMORY_NOTES_MAX).map(noteOf).sort(byName);
};
const writeNotes = (notes: MemoryNote[]) => db.settings.put({ key: NOTES_KEY, value: JSON.stringify([...notes].sort(byName)) });

const readStoredIndex = async (): Promise<StoredIndex | undefined> => {
  const value = json((await db.settings.get(INDEX_KEY))?.value);
  return isStoredIndex(value) ? { body: value.body, when: value.when, by: value.by } : undefined;
};
const writeStoredIndex = (index: StoredIndex) => db.settings.put({ key: INDEX_KEY, value: JSON.stringify(index) });

const linesOf = (text: string): string[] => text.split('\n').map((line) => line.trim()).filter((line) => line !== '');

/** The lines of the memory that came from History. Until any is kept, those noted on the turns answered before the memory was marked (mw-fi2wq9i.50). */
const readHistoryLines = async (): Promise<string[]> => {
  const value = json((await db.settings.get(HISTORY_KEY))?.value);
  if (Array.isArray(value)) return value.filter((line): line is string => typeof line === 'string');
  const turns = await db.talks.filter((turn) => turn.fromHistory !== undefined).toArray();
  return [...new Set(turns.flatMap((turn) => turn.fromHistory?.noted ?? []))];
};
const writeHistoryLines = (lines: readonly string[]) => db.settings.put({ key: HISTORY_KEY, value: JSON.stringify(lines.slice(-HISTORY_LINES_MAX)) });

/** A line held for good, and when places went that held it. */
interface Held {
  line: string;
  when: number;
}

const isHeld = (value: unknown): value is Held => isObject(value) && typeof value.line === 'string' && typeof value.when === 'number';

const readHeld = async (): Promise<Held[]> => {
  const value = json((await db.settings.get(HELD_KEY))?.value);
  return Array.isArray(value) ? value.filter(isHeld) : [];
};
const writeHeld = (held: readonly Held[]) => db.settings.put({ key: HELD_KEY, value: JSON.stringify(held.slice(-HISTORY_LINES_MAX)) });

/** `held` with `lines` added at `when`, each once. */
const alsoHeld = (held: readonly Held[], lines: readonly string[], when: number): Held[] => {
  const added = new Set(lines);
  return [...held.filter((h) => !added.has(h.line)), ...[...added].map((line) => ({ line, when }))];
};

/** Whether a text names one of the books `codes`, by its name in the app's language ('Psalm' for Psalms too; 'John' is not the John of '1 John'). */
function namesOneOf(codes: readonly string[]): (text: string) => boolean {
  const patterns = codes.flatMap((code) => {
    const name = (bookOf(code) ?? apocryphaBookOf(code))?.name;
    if (name === undefined) return [];
    const numbered = BOOKS.some((b) => b.name === `1 ${name}`) ? '(?<![1-3] )' : '';
    return [...new Set([name, referenceName(name)])].map((n) => new RegExp(`${numbered}(?<!\\p{L})${n}(?!\\p{L})`, 'u'));
  });
  return (text) => patterns.some((pattern) => pattern.test(text));
}

/** He deleted places from History (mw-fi2wq9i.85): the marked lines are held from the tutor for good, whatever Tutor may see History says; with `books` (the codes of the places that went),
 * only those that name one. The lines stay where he reads them. */
export async function holdHistoryLines(books?: readonly string[], when: number = Date.now()): Promise<void> {
  const goes = books === undefined ? () => true : namesOneOf(books);
  await db.transaction('rw', db.settings, db.talks, async () => {
    const lines = (await readHistoryLines()).filter(goes);
    if (lines.length > 0) await writeHeld(alsoHeld(await readHeld(), lines, when));
  });
  await holdLearnedFromHistory(goes);
}

/** Whether Tutor may see History is Off. */
export const historyKeptFromTutor = async (): Promise<boolean> => (await db.settings.get(HISTORY_TUTOR_KEY))?.value === 'off';

/** The lines held for good (mw-fi2wq9i.85) and, while Tutor may see History is Off, every line listed as from History: for a sender of something other than the memory to leave out (mw-fi2wq9i.53). */
export async function linesHeldFromTutor(): Promise<ReadonlySet<string>> {
  const marked = (await historyKeptFromTutor()) ? await readHistoryLines() : [];
  return new Set([...(await readHeld()).map((h) => h.line), ...marked]);
}

/** Every line and value marked as from History, whatever the switch says: the lines listed here and the notes and learned values of the profile (mw-fi2wq9i.56). */
export async function markedFromHistory(): Promise<string[]> {
  const { notes, learned = [] } = await getProfile();
  return [...(await readHistoryLines()), ...notes.filter((n) => n.fromHistory).map((n) => n.text), ...learned.filter((l) => l.fromHistory).map((l) => l.value)];
}

/** Keeps the lines noted on earlier turns, so that New talk (which deletes the turns) does not lose them. Writes nothing when there are none. */
export function keepNotedHistoryLines(): Promise<void> {
  return db.transaction('rw', db.settings, db.talks, async () => {
    if (await db.settings.get(HISTORY_KEY)) return;
    const lines = await readHistoryLines();
    if (lines.length > 0) await writeHistoryLines(lines);
  });
}

/** Marks the `lines` an answer made from History is about to write in the memory (mw-fi2wq9i.51). One the memory holds already is not History's: he, or a plain answer, wrote it.
 * One held for good is told again when the answer was asked (`askedAt`) after the places went: it is written anew (mw-fi2wq9i.85). */
export function markHistoryLines(lines: readonly string[], askedAt: number = Date.now()): Promise<void> {
  if (lines.length === 0) return Promise.resolve();
  return db.transaction('rw', db.settings, db.talks, async () => {
    const written = new Set(lines.map((line) => line.trim()));
    const held = await readHeld();
    const still = held.filter((h) => !(written.has(h.line) && askedAt > h.when));
    if (still.length < held.length) await writeHeld(still);
    const there = new Set([(await readStoredIndex())?.body ?? '', ...(await readNotes()).map((n) => n.text)].flatMap(linesOf));
    const added = lines.map((line) => line.trim()).filter((line) => line !== '' && !there.has(line));
    await writeHistoryLines([...new Set([...(await readHistoryLines()), ...added])]);
  });
}

/** A line he wrote or changed himself (in `text`, not in `before`) is his, whatever it says: it is History's no longer. */
async function releaseHistoryLines(before: string, text: string): Promise<void> {
  const had = new Set(linesOf(before));
  const written = new Set(linesOf(text).filter((line) => !had.has(line)));
  if (written.size === 0) return;
  const kept = await readHistoryLines();
  const left = kept.filter((line) => !written.has(line));
  if (left.length < kept.length) await writeHistoryLines(left);
  const held = await readHeld();
  const still = held.filter((h) => !written.has(h.line));
  if (still.length < held.length) await writeHeld(still);
}

/** The first line of a note, cut to a summary. */
export function summaryOf(text: string): string {
  const line = text.split('\n')[0].trim();
  return line.length <= MEMORY_SUMMARY_MAX ? line : line.slice(0, MEMORY_SUMMARY_MAX - 1).trimEnd() + '…';
}

/** The notes section: a heading and one line per note, its name and a one-line summary, as many as fit in what the body leaves of MEMORY_INDEX_MAX. */
export function notesSection(notes: readonly MemoryNote[], bodyLength: number): string {
  if (notes.length === 0) return '';
  const room = MEMORY_INDEX_MAX - bodyLength - (bodyLength > 0 ? 2 : 0);
  const heading = 'Notes:';
  let section = heading;
  for (const n of notes) {
    const next = `${section}\n- ${n.name} — ${summaryOf(n.text)}`;
    if (next.length > room) break;
    section = next;
  }
  return section === heading ? '' : section;
}

function indexOf(stored: StoredIndex | undefined, notes: readonly MemoryNote[]): MemoryIndex {
  const body = stored?.body ?? '';
  const section = notesSection(notes, body.length);
  const index: MemoryIndex = { body, notes: section, text: body && section ? `${body}\n\n${section}` : body || section };
  if (stored) {
    index.when = stored.when;
    index.by = stored.by;
  }
  return index;
}

/** The index as it is kept now. */
export async function getIndex(): Promise<MemoryIndex> {
  return db.transaction('r', db.settings, async () => indexOf(await readStoredIndex(), await readNotes()));
}

/** What he wrote, without the notes section the app keeps (a text that carries it, as `getIndex().text` does, loses it). */
const bodyOf = (text: string): string => {
  const at = text.search(/(?:^|\n\n)Notes:\n- /);
  return (at < 0 ? text : text.slice(0, at)).trim();
};

/** Writes the index body (trimmed; anything from the notes section on is dropped). Refused when it is longer than MEMORY_INDEX_BODY_MAX. */
export function setIndex(text: string, by: MemoryBy = 'me', when: number = Date.now()): Promise<IndexResult> {
  const body = bodyOf(text);
  if (body.length > MEMORY_INDEX_BODY_MAX) return Promise.resolve('too-long');
  return db.transaction('rw', db.settings, db.talks, async (): Promise<IndexResult> => {
    if (by === 'me') await releaseHistoryLines((await readStoredIndex())?.body ?? '', body);
    await writeStoredIndex({ body, when, by });
    return 'saved';
  });
}

/** Adds `line` to the end of the index on a line of its own: the tutor's only write to the index. */
export function appendToIndex(line: string, by: MemoryBy = 'tutor', when: number = Date.now()): Promise<IndexResult> {
  const add = line.trim();
  return db.transaction('rw', db.settings, async (): Promise<IndexResult> => {
    if (add === '') return 'empty';
    const kept = await readStoredIndex();
    const body = kept && kept.body !== '' ? `${kept.body}\n${add}` : add;
    if (body.length > MEMORY_INDEX_BODY_MAX) return 'too-long';
    await writeStoredIndex({ body, when, by });
    return 'saved';
  });
}

/** The line the index keeps when he said no to the tutor's offer of the Greek (mw-yrmkdf.4): the tutor offers no more until he asks for Greek himself. */
export const GREEK_NO_PREFIX = 'said no to the Greek offer';
/** The same for the Hebrew offer (mw-gdcyf98.17), beside the Greek line; each is honoured for its own language. */
export const HEBREW_NO_PREFIX = 'said no to the Hebrew offer';
/** The language of an offer of the original that a no is kept for. */
export type NoLang = 'grc' | 'he';
const noPrefixOf = (lang: NoLang): string => (lang === 'he' ? HEBREW_NO_PREFIX : GREEK_NO_PREFIX);
/** The whole line for a no said at `when`: 'said no to the Greek offer 2026-10-13', the phone's own day (as the page's 'Changed' line shows it), never the UTC one (mw-yrmkdf.9). */
export const offerNoLine = (when: number, lang: NoLang = 'grc'): string => `${noPrefixOf(lang)} ${dayOf(when)}`;
export const greekNoLine = (when: number): string => offerNoLine(when, 'grc');
/** True when the index text holds the no for `lang`, on a line of its own. */
export const hasOfferNo = (indexText: string, lang: NoLang = 'grc'): boolean => new RegExp(`^${noPrefixOf(lang)}`, 'm').test(indexText);
export const hasGreekNo = (indexText: string): boolean => hasOfferNo(indexText, 'grc');

/** Writes his no to the offer of `lang` to the end of the index, once: a second no changes nothing. */
export function noteOfferNo(when: number = Date.now(), lang: NoLang = 'grc'): Promise<IndexResult> {
  return db.transaction('rw', db.settings, async (): Promise<IndexResult> => {
    const kept = await readStoredIndex();
    if (kept && hasOfferNo(kept.body, lang)) return 'saved';
    return appendToIndex(offerNoLine(when, lang), 'tutor', when);
  });
}
export const noteGreekNo = (when: number = Date.now()): Promise<IndexResult> => noteOfferNo(when, 'grc');

/** Takes his no to the offer of `lang` out of the index (he asked for that language himself); the rest of the index stays as it was. */
export function clearOfferNo(when: number = Date.now(), lang: NoLang = 'grc'): Promise<void> {
  return db.transaction('rw', db.settings, async (): Promise<void> => {
    const kept = await readStoredIndex();
    if (!kept || !hasOfferNo(kept.body, lang)) return;
    const body = kept.body.split('\n').filter((line) => !line.startsWith(noPrefixOf(lang))).join('\n').trim();
    await writeStoredIndex({ body, when, by: kept.by });
  });
}
export const clearGreekNo = (when: number = Date.now()): Promise<void> => clearOfferNo(when, 'grc');

/** Every note, by name. */
export const listNotes = (): Promise<MemoryNote[]> => readNotes();

/** The note named `name`, or undefined. */
export async function getNote(name: string): Promise<MemoryNote | undefined> {
  const wanted = memoryName(name);
  return wanted === null ? undefined : (await readNotes()).find((n) => n.name === wanted);
}

/** Puts `text` (trimmed) under `name`, replacing the note there; it keeps when and by whom. */
export function putNote(name: string, text: string, by: MemoryBy = 'me', when: number = Date.now()): Promise<PutResult> {
  const kept = memoryName(name);
  const body = text.trim();
  return db.transaction('rw', db.settings, db.talks, async (): Promise<PutResult> => {
    if (kept === null) return 'bad-name';
    if (body === '') return 'empty';
    if (body.length > MEMORY_NOTE_MAX) return 'too-long';
    const notes = await readNotes();
    const others = notes.filter((n) => n.name !== kept);
    if (others.length === notes.length && notes.length >= MEMORY_NOTES_MAX) return 'full';
    if (by === 'me') await releaseHistoryLines(notes.find((n) => n.name === kept)?.text ?? '', body);
    await writeNotes([...others, { name: kept, text: body, when, by }]);
    return 'saved';
  });
}

/** Adds `line` to the end of the note `name` on a line of its own, making the note when it is not there: the tutor's only write to a note. */
export function appendToNote(name: string, line: string, by: MemoryBy = 'tutor', when: number = Date.now()): Promise<PutResult> {
  const kept = memoryName(name);
  const add = line.trim();
  return db.transaction('rw', db.settings, async (): Promise<PutResult> => {
    if (kept === null) return 'bad-name';
    if (add === '') return 'empty';
    const notes = await readNotes();
    const there = notes.find((n) => n.name === kept);
    if (!there && notes.length >= MEMORY_NOTES_MAX) return 'full';
    const text = there ? `${there.text}\n${add}` : add;
    if (text.length > MEMORY_NOTE_MAX) return 'too-long';
    await writeNotes([...notes.filter((n) => n.name !== kept), { name: kept, text, when, by }]);
    return 'saved';
  });
}

/** Drops the note `name`. */
export async function removeNote(name: string): Promise<void> {
  const kept = memoryName(name);
  if (kept === null) return;
  await db.transaction('rw', db.settings, async () => {
    const notes = await readNotes();
    if (notes.some((n) => n.name === kept)) await writeNotes(notes.filter((n) => n.name !== kept));
  });
}

/** What a request may carry: the index as the tutor reads it, and the notes named for the place, the word and the screen. */
export interface MemorySelection {
  index: string;
  notes: MemoryNote[];
}

/** The index and the notes that match by name: the book of `reference` ('Romans 8:28' -> book:Romans), the word `focusLemma` (word:<NFC lemma>) and the
 *  screen (its topic: 'Goal' -> topic:goal). A note that matches nothing asked for is left out. No line held for good is in the index, its summaries of the notes
 *  or the notes, nor, with `withoutHistory`, any line that came from History (what is kept is not changed). */
export async function selectNotes(reference: string | undefined, focusLemma: string | undefined, screen: string | undefined, withoutHistory = false): Promise<MemorySelection> {
  const wanted = new Set<string>();
  const place = reference ? parseCanonReference(reference) : null;
  const book = place && BOOKS.find((b) => b.code === place.book);
  if (book) wanted.add(`book:${book.name}`);
  if (focusLemma && focusLemma.trim() !== '') wanted.add(`word:${focusLemma.normalize('NFC').trim()}`);
  const topic = screen?.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (topic) wanted.add(`topic:${topic}`);
  return db.transaction('r', db.settings, db.talks, async () => {
    let [stored, notes] = [await readStoredIndex(), await readNotes()];
    const held = new Set([...(await readHeld()).map((h) => h.line), ...(withoutHistory ? await readHistoryLines() : [])]);
    if (held.size > 0) {
      const told = (text: string): string => text.split('\n').filter((line) => !held.has(line.trim())).join('\n').trim();
      if (stored) stored = { ...stored, body: told(stored.body) };
      notes = notes.map((n) => ({ ...n, text: told(n.text) })).filter((n) => n.text !== '');
    }
    return { index: indexOf(stored, notes).text, notes: notes.filter((n) => wanted.has(n.name)) };
  });
}

// Export and import: one JSON file. It carries no date of its own, so the same memory is the same bytes and an import exports back to the file it came from.
const FORMAT = 'lampas-memory';
const VERSION = 1;

/** A memory file, read: what it would put on the phone. */
export interface MemoryFile {
  index: StoredIndex | null;
  notes: MemoryNote[];
  /** the lines of this memory that came from History (mw-fi2wq9i.53); left out when none */
  fromHistory?: string[];
  /** those of them held from the tutor for good (mw-fi2wq9i.85); left out when none */
  heldFromTutor?: string[];
}

const fileText = (file: MemoryFile): string =>
  JSON.stringify({ format: FORMAT, version: VERSION, index: file.index ? { body: file.index.body, when: file.index.when, by: file.index.by } : null, notes: file.notes.map(noteOf), ...(file.fromHistory?.length ? { fromHistory: file.fromHistory } : {}), ...(file.heldFromTutor?.length ? { heldFromTutor: file.heldFromTutor } : {}) }, null, 2) + '\n';

/** The whole memory as one file's text. */
export async function exportMemory(): Promise<string> {
  const [index, notes, marked, held] = await db.transaction('r', db.settings, db.talks, async () => [await readStoredIndex(), await readNotes(), await readHistoryLines(), await readHeld()] as const);
  const there = new Set([index?.body ?? '', ...notes.map((n) => n.text)].flatMap(linesOf));
  return fileText({ index: index ?? null, notes, fromHistory: marked.filter((line) => there.has(line)), heldFromTutor: held.map((h) => h.line).filter((line) => there.has(line)) });
}

const isLines = (value: unknown): value is string[] => Array.isArray(value) && value.every((line) => typeof line === 'string');

/** Reads a memory file's text for what it holds, or null when it is not a Lampas memory (the wrong format or version, or any index, note, `fromHistory` or `heldFromTutor` not as kept). */
export function readMemoryFile(text: string): MemoryFile | null {
  const value = json(text);
  if (!isObject(value) || value.format !== FORMAT || value.version !== VERSION || !Array.isArray(value.notes)) return null;
  if (value.index !== null && !isStoredIndex(value.index)) return null;
  if (value.notes.length > MEMORY_NOTES_MAX || !value.notes.every(isNote)) return null;
  const names = value.notes.map((n) => n.name);
  if (new Set(names).size !== names.length) return null;
  const marked: unknown = value.fromHistory;
  if (marked !== undefined && !isLines(marked)) return null;
  const held: unknown = value.heldFromTutor;
  if (held !== undefined && !isLines(held)) return null;
  return { index: value.index === null ? null : { body: value.index.body, when: value.index.when, by: value.index.by }, notes: value.notes.map(noteOf).sort(byName), ...(marked?.length ? { fromHistory: marked } : {}), ...(held?.length ? { heldFromTutor: held } : {}) };
}

/** Puts a memory file in place of what is kept: the index and every note. Its marks of History and its holds are added to those kept, and none is removed.
 * Answers whether a line that was kept is in the file no more (mw-fi2wq9i.52). */
export async function replaceMemory(file: MemoryFile): Promise<boolean> {
  return db.transaction('rw', db.settings, db.talks, async () => {
    const coming = new Set([file.index?.body ?? '', ...file.notes.map((n) => n.text)].flatMap(linesOf));
    const dropped = [(await readStoredIndex())?.body ?? '', ...(await readNotes()).map((n) => n.text)].flatMap(linesOf).some((line) => !coming.has(line));
    if (file.fromHistory) await writeHistoryLines([...new Set([...(await readHistoryLines()), ...file.fromHistory])]);
    if (file.heldFromTutor) await writeHeld(alsoHeld(await readHeld(), file.heldFromTutor, Date.now()));
    if (file.index) await writeStoredIndex(file.index);
    else await db.settings.delete(INDEX_KEY);
    if (file.notes.length > 0) await writeNotes(file.notes);
    else await db.settings.delete(NOTES_KEY);
    return dropped;
  });
}

export type ImportResult = { status: 'imported'; notes: number; index: boolean } | { status: 'bad-file' };

/** Replaces what is kept by the memory file `text`; a file that is not one changes nothing. (The screen asks first.) */
export async function importMemory(text: string): Promise<ImportResult> {
  const file = readMemoryFile(text);
  if (!file) return { status: 'bad-file' };
  await replaceMemory(file);
  return { status: 'imported', notes: file.notes.length, index: file.index !== null };
}

/** How many names of wished-for notes are kept (the count is of all of them). */
export const WISHED_NAMES_KEPT = 20;

/** The notes the tutor said (in `wished_notes`) it would have used had they existed: how many times, and the names of the last WISHED_NAMES_KEPT, oldest first. */
export interface WishedNotes {
  count: number;
  names: string[];
}

export async function getWishedNotes(): Promise<WishedNotes> {
  const value = json((await db.settings.get(WISHED_KEY))?.value);
  if (!isObject(value) || typeof value.count !== 'number' || !Number.isInteger(value.count) || value.count < 0 || !Array.isArray(value.names)) return { count: 0, names: [] };
  return { count: value.count, names: value.names.filter((n): n is string => typeof n === 'string' && memoryName(n) === n).slice(-WISHED_NAMES_KEPT) };
}

/** Counts the wished-for note names (each in the naming scheme, or it is left out) and keeps the last WISHED_NAMES_KEPT, a name wished again moving to the end. Returns how many it counted. Nothing else is done for them. */
export async function keepWishedNotes(names: readonly string[]): Promise<number> {
  const wanted = names.map(memoryName).filter((n): n is string => n !== null);
  if (wanted.length === 0) return 0;
  await db.transaction('rw', db.settings, async () => {
    const kept = await getWishedNotes();
    const list = wanted.reduce((all, name) => [...all.filter((n) => n !== name), name], kept.names);
    await db.settings.put({ key: WISHED_KEY, value: JSON.stringify({ count: kept.count + wanted.length, names: list.slice(-WISHED_NAMES_KEPT) }) });
  });
  return wanted.length;
}
