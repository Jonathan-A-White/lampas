// src/speech/crossing.ts — the reading goes on into the chapter it crossed into (mw-fnvjof.17.436): the Reader's effect hands the chapter and its plan here, and the voice is decided.
// A reading David began stays in him while the next chapter is recorded, whatever Weave puts into it (the recording reads the English; woven Greek or Hebrew stays on screen, not spoken). Where he cannot
// go on (Recording on Wi-Fi only and the phone now on mobile data, the chapter not recorded) the phone's voice reads, and says so aloud in one short line first as well as showing it: he may be driving.
// A reading that began in the phone's voice stays in it, with nothing said.
import type { Chapter } from '../data/chapter';
import { continueReading, readingInDavid, type PlanVerse } from './readAloud';
import { decideVoice } from './voiceDecision';

/** The chapter a reading crossed into is here with its plan: decide the voice and start its first verse. */
export function continueInto(book: string, chapterNumber: number, chapter: Chapter | null, plan: PlanVerse[]): void {
  const inDavid = readingInDavid();
  const say = decideVoice(book, chapter, plan, false, inDavid);
  continueReading({ book, chapter: chapterNumber, plan, recorded: say.recorded, notice: say.notice, say: say.spoken, through: inDavid });
}
