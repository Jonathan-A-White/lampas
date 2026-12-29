// src/data/without.ts — a read a screen can live without (mw-fi2wq9i.87): useLiveQuery throws a rejected querier into render, and the error boundary then takes the whole
// screen. Such a querier is run through this: a failure is logged with what could not be read, and reads as undefined. A read that IS the screen (a chapter, a list he
// came for) is not run through it: it is left to the error boundary and its Reload.

export async function without<T>(what: string, querier: () => T | PromiseLike<T>): Promise<T | undefined> {
  try {
    // called before the first await, so its reads start in the live query's own zone
    return await querier();
  } catch (error) {
    console.error(`could not read ${what}`, error);
    return undefined;
  }
}
