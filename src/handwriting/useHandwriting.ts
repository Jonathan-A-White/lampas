// src/handwriting/useHandwriting.ts — whether Write it is offered now (mw-86e9r1.51): Handwriting drills On, or Automatic with a pen seen, following both.
import { useLiveQuery } from 'dexie-react-hooks';
import { getPenSeen, handwritingOn } from '../data/repositories';
import { without } from '../data/without';

/** True when Write it is offered; undefined until it is read. A read that failed is false, not undefined, which would keep the letter drill waiting for ever (mw-fi2wq9i.87). */
export const useHandwritingOn = (): boolean | undefined => useLiveQuery(async () => (await without('whether Write it is offered', handwritingOn)) ?? false, []);

/** Whether a pen has touched this phone; undefined until it is read, and when the read failed. */
export const usePenSeen = (): boolean | undefined => useLiveQuery(() => without('whether a pen has been seen', getPenSeen), []);
