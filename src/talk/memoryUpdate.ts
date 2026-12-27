// src/talk/memoryUpdate.ts — what a bible-talk answer does to the reader's memory (mw-yrmkdf.2, docs/ask-tutor.md 'Memory'). `memory_update` is a short
// list of {name | 'index', append | replace | remove}: an append goes on the end of the note (or the index) by 'tutor' and needs nothing more; a
// replace or a remove is applied ONLY when the entry carries the grind's flag that his own words asked for it, which the grind's instructions allow only when he asked for exactly that in
// his words of this turn. The app does not see his words as meaning anything, so such a replace or remove without it is refused, logged and changes nothing.
// That rule, the four lines and the never-throws loop are voice-kit/talks' applyNoteUpdates (mw-o480n1.7); this file gives it Lampas's NoteStore.
// `wished_notes` are names of notes the tutor would have used had they existed: they are counted and the last names kept (Settings > About), nothing else.
import { applyNoteUpdates, type NoteStore, type NotesChange, type NoteUpdate } from 'voice-kit/talks';
import { appendToIndex, appendToNote, clearOfferNo, getIndex, getNote, keepWishedNotes, memoryName, putNote, removeNote, setIndex, type NoLang } from '../data/repositories/memory';
import { forgetKeptAnswers } from '../data/repositories/talks';
import { takesOut } from '../data/takesOut';

/** One entry of `memory_update`: exactly one of append, replace or remove (the answer guard checks); the grind's flag for his own words only with the last two. The kit's NoteUpdate. */
export type MemoryUpdate = NoteUpdate;

/** The part of a bible-talk answer this reads. */
export interface MemoryAnswer {
  memory_update?: MemoryUpdate[];
  wished_notes?: string[];
  /** he asked for Greek himself (mw-yrmkdf.4): his earlier no to the Greek offer leaves the index */
  greek_asked?: true;
}

/** What was done (`applied`, one line each: 'Added to word:λόγος') and what was refused (`refused`, one line each, also logged). */
export type MemoryResult = NotesChange;

const INDEX = 'index';

/** What is kept under `name` now: the index body he or the tutor wrote, or the note; '' when there is none. */
const keptUnder = async (name: string): Promise<string> => (name === INDEX ? (await getIndex()).body : ((await getNote(name))?.text ?? ''));

/** Lampas's notes as the kit sees them: book:/word:/topic: names through memoryName, and 'index' for the index body. A remove, or a replace that takes words out, stops the talks repeating earlier
 *  answers, which may hold them, as a delete on the Memory page does (mw-fi2wq9i.65); the answer that did it is one of them. */
const notes: NoteStore = {
  nameOf: (raw) => (raw === INDEX ? INDEX : memoryName(raw)),
  append: (name, text, when) => (name === INDEX ? appendToIndex(text, 'tutor', when) : appendToNote(name, text, 'tutor', when)),
  replace: async (name, text, when) => {
    const before = await keptUnder(name);
    const result = await (name === INDEX ? setIndex(text, 'tutor', when) : putNote(name, text, 'tutor', when));
    if (result === 'saved' && takesOut(before, text)) await forgetKeptAnswers();
    return result;
  },
  remove: async (name, when) => {
    if ((await keptUnder(name)) !== '') await forgetKeptAnswers();
    if (name === INDEX) await setIndex('', 'tutor', when);
    else await removeNote(name);
    return 'saved';
  },
};

/** Applies the answer's memory_update and counts its wished_notes; `greek_asked` clears the no of the offer's language, the chapter's (`lang`, Greek by default). It never throws: a note it cannot write is refused and logged. */
export async function applyMemoryFromAnswer(answer: MemoryAnswer, when: number = Date.now(), lang: NoLang = 'grc'): Promise<MemoryResult> {
  const result = await applyNoteUpdates(answer.memory_update ?? [], notes, { when, warn: (line) => console.warn(`Lampas memory: ${line}`) });
  if (answer.greek_asked) await clearOfferNo(when, lang).catch(() => undefined);
  if (answer.wished_notes?.length) await keepWishedNotes(answer.wished_notes).catch(() => 0);
  return result;
}
