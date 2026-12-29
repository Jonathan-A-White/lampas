// src/useStudyResources.ts — the study resources he switched on (Settings > Study resources), live (mw-fi2wq9i.87): the one place a screen reads them through a live
// query, so that one failed read takes no screen down (src/data/without.ts).
import { useLiveQuery } from 'dexie-react-hooks';
import { getStudyResources, type StudyResources } from './data/repositories';
import { without } from './data/without';

/** Undefined while it is read; null when the read failed, for a screen that has to say so (the switches of Settings must not look all Off). */
export function useStudyResourcesOrNull(): StudyResources | null | undefined {
  return useLiveQuery(async () => (await without('the study resources', getStudyResources)) ?? null, []);
}

/** Undefined while it is read, and when the read failed: whatever a resource adds is left out. */
export function useStudyResources(): StudyResources | undefined {
  return useStudyResourcesOrNull() ?? undefined;
}
