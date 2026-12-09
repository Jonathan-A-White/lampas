// src/talk/go.ts — the Bible talk answer's `go` (mw-5r3p30.172): the tutor takes him to a chapter when he asks to switch, open or go to it. The schema holds
// the tutor to {book, chapter}, a book of the app's own list and a chapter in range; the app reads whatever arrives and takes only what this accepts, so a
// go it cannot take never costs him the answer, and the talk never claims a move that did not happen.
import type { Registry } from 'voice-kit/talks';
import { titleOf } from '../data/books';
import { bookNamed, chapterOf, titleOfPlace } from '../tutor/registry';

/** A chapter the app can open. */
export interface GoPlace {
  book: string;
  chapter: number;
  /** 'Colossians 1' */
  title: string;
}

/** What the app made of an answer's `go`: a place it can open, or the words for what it could not ('Colossians 9', 'that chapter'). */
export type GoReading = { ok: true; place: GoPlace } | { ok: false; title: string };

const fold = (text: string): string => text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
const TITLE_MAX = 40;
const clip = (text: string): string => (text.length > TITLE_MAX ? `${text.slice(0, TITLE_MAX - 1)}…` : text);

/** Reads `go` as it came: undefined when the answer has none. */
export function readGo(go: unknown): GoReading | undefined {
  if (go === undefined) return undefined;
  const asked = typeof go === 'object' && go !== null ? (go as Record<string, unknown>) : null;
  const name = typeof asked?.book === 'string' ? asked.book.trim() : '';
  const raw = asked?.chapter;
  const chapter = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d{1,3}$/.test(raw.trim()) ? Number(raw) : NaN;
  if (!name || Number.isNaN(chapter)) return { ok: false, title: typeof go === 'string' && go.trim() ? clip(go.trim()) : name && raw !== undefined ? clip(`${name} ${String(raw)}`) : 'that chapter' };
  const book = bookNamed(fold(name));
  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) return { ok: false, title: clip(`${name} ${chapter}`) };
  return { ok: true, place: { book: book.code, chapter, title: titleOf(book.code, chapter) } };
}

/** What the app will open for an answer's `go` (mw-t3xu9a.4): a place of the registry (src/tutor/registry.ts) with the args it was checked with, and the words the talk says it by ('Opened Words'). A chapter also holds the
 * place of the chapter go, so the Reader can tell the chapter he is on. */
export interface GoTarget {
  name: string;
  args: unknown;
  title: string;
  chapter?: GoPlace;
}

export type TargetReading = { ok: true; target: GoTarget } | { ok: false; title: string };

const isNamed = (go: unknown): go is { name: string; args?: unknown } =>
  typeof go === 'object' && go !== null && typeof (go as Record<string, unknown>).name === 'string' && !('book' in go);

/**
 * Reads `go` as it came: undefined when the answer has none. The answer's own {book, chapter} is the chapter place, as ever (readGo); {name, args} names a place of `registry`,
 * which is taken only when the registry would take it with those args. Whatever else arrives is a go it cannot take, named for the talk to say so.
 */
export function readTarget(go: unknown, registry: Registry): TargetReading | undefined {
  if (go === undefined) return undefined;
  if (isNamed(go)) {
    const name = go.name.trim();
    const args = go.args ?? {};
    const title = registry.place(name) && !registry.refuses(name, args) ? titleOfPlace(name, args) : undefined;
    if (title === undefined) return { ok: false, title: clip(name) };
    const chapter = name === 'chapter' ? chapterOf(args) : undefined;
    return { ok: true, target: { name, args, title, ...(chapter ? { chapter: { book: chapter.book, chapter: chapter.chapter, title: chapter.title } } : {}) } };
  }
  const read = readGo(go);
  if (!read) return undefined;
  if (!read.ok) return read;
  const { book, chapter, title } = read.place;
  return { ok: true, target: { name: 'chapter', args: { book, chapter }, title, chapter: read.place } };
}

/** What a refused line says when the go came in no shape the app reads as a place. */
const NO_SHAPE = 'the tutor did not give it as a book and a chapter';

/** The words a chapter the app cannot open is named by, as the tutor wrote its book and chapter, and why it cannot be opened. */
function chapterRefusal(bookName: unknown, raw: unknown): { title: string; why: string } {
  const name = typeof bookName === 'string' ? bookName.trim() : '';
  const chapter = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d{1,3}$/.test(raw.trim()) ? Number(raw) : NaN;
  if (!name || !Number.isInteger(chapter)) return { title: name && raw !== undefined ? clip(`${name} ${String(raw)}`) : 'that chapter', why: NO_SHAPE };
  const title = clip(`${name} ${chapter}`);
  const book = bookNamed(fold(name));
  if (!book) return { title, why: `the app has no book called ${clip(name)}` };
  return { title, why: `${book.name} has ${book.chapters} chapter${book.chapters === 1 ? '' : 's'}` };
}

/**
 * The line a turn shows for a `go` that readTarget refused (mw-bwvd21a): what it was and why the app could not open it, in his words ('Could not open Colossians 9: Colossians has 4 chapters'),
 * never a bare 'Could not open Colossians 9' that leaves him guessing.
 */
export function refusedGoLine(go: unknown, registry: Registry): string {
  const line = ({ title, why }: { title: string; why: string }): string => `Could not open ${title}: ${why}`;
  const fields = (value: unknown): Record<string, unknown> => (typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {});
  if (isNamed(go)) {
    const name = go.name.trim();
    if (name === 'chapter') return line(chapterRefusal(fields(go.args).book, fields(go.args).chapter));
    if (!registry.place(name)) return line({ title: clip(name) || 'that place', why: 'the app has no place by that name' });
    return line({ title: titleOfPlace(name, go.args ?? {}) ?? clip(name), why: 'the tutor asked for it in a way the app cannot open' });
  }
  if (typeof go === 'object' && go !== null) return line(chapterRefusal(fields(go).book, fields(go).chapter));
  return line({ title: typeof go === 'string' && go.trim() ? clip(go.trim()) : 'that chapter', why: NO_SHAPE });
}
