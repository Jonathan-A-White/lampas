// src/ui/unsentDraft.ts — the words typed or pasted into a question box and not yet sent, kept on the phone per place so that Back or Done does not lose
// them (docs/pwa-best-practices.md section 16: keep the draft; mw-5r3p30.495). localStorage, because it is synchronous: a write lands before the sheet unmounts.
// The Talk sheet keeps one per talk (its talkRef, src/data/repositories/talks.ts) and Ask the tutor one per verse or passage; sending clears it.

const PREFIX = 'lampas.draft.';

/** The key the Talk sheet's unsent words are kept under: one per conversation (a verse's, a chapter's, a screen's, a quiz's). */
export const talkDraftKey = (talkRef: string): string => `${PREFIX}talk.${talkRef}`;

/** The key Ask the tutor's unsent words are kept under: one per verse or passage (`unit` is unitId, '28' or '1-11'). */
export const askDraftKey = (book: string, chapter: number, unit: string): string => `${PREFIX}ask.${book}.${chapter}.${unit}`;

/** The key the form helper's unsent answer is kept under ('Let the tutor do it', src/formHelper/): one per form, by the form's name. */
export const formDraftKey = (form: string): string => `${PREFIX}form.${form}`;

/** What was kept under `key`, or '' where nothing is kept or the phone refuses storage. */
export function readDraft(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

/** Keeps `text` under `key`; empty words (sent, or cleared by hand) drop the draft. A phone that refuses storage loses the draft, as it was. */
export function writeDraft(key: string, text: string): void {
  try {
    if (text === '') window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, text);
  } catch {
    // the phone refuses storage: nothing to keep it in
  }
}

/** `words` said after what `text` holds, one space between. */
export const withWords = (text: string, words: string): string => (text.trim() ? `${text.trim()} ${words}` : words);

// A hold cut off by the sheet going away hands its words on once the sheet is gone (mw-tnt8taa). A sheet open on the same talk by then says here how its field takes them.
const fields = new Map<string, (words: string) => void>();

/** The open sheet of the talk kept under `key` says how it adds words to its field. Returns what takes it back. */
export function registerDraftField(key: string, add: (words: string) => void): () => void {
  fields.set(key, add);
  return () => {
    if (fields.get(key) === add) fields.delete(key);
  };
}

/** What a box changed from `before` to `next` gained at either end; '' where it only lost words (a send took them out). */
function gained(before: string, next: string): string {
  const had = before.trim();
  if (!had) return next.trim();
  if (next.startsWith(had)) return next.slice(had.length).trim();
  if (next.endsWith(had)) return next.slice(0, -had.length).trim();
  return '';
}

/**
 * The box of a sheet that is gone changed from `before` to `next`; `left` is what the draft held as that sheet last saw it. A draft still as it was left, with
 * the talk not open, takes the whole box. Else there are newer words, or a field open on them: only what was gained is added, after them, and never in their place.
 * Returns the draft as this box now knows it, to give as `left` next time.
 */
export function keepFromGoneBox(key: string, before: string, next: string, left: string): string {
  const field = fields.get(key);
  const stored = readDraft(key);
  if (!field && stored === left) {
    writeDraft(key, next);
    return next;
  }
  const words = gained(before, next);
  if (!words) return left;
  if (field) field(words);
  else writeDraft(key, withWords(stored, words));
  return left;
}
