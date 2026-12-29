// src/useLogosOn.ts — whether Logos is switched on in Settings > Study resources, live: undefined until it has been read. A read that failed is false (mw-fi2wq9i.87): undefined would keep a sheet waiting for it for ever. The Hebrew word sheet offers to turn it on while it is off (mw-5vvlay.2).
import { useStudyResourcesOrNull } from './useStudyResources';

export function useLogosOn(): boolean | undefined {
  const study = useStudyResourcesOrNull();
  return study === undefined ? undefined : (study?.on.includes('logos') ?? false);
}
