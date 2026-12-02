// src/data/grammar/extent.ts — how much of the grammar a screen takes in, by the level of each idea (mw-irpgqi.2, docs/paradigm-components.md): Any (every
// idea, whatever its level), Solid and frontier (the ideas he has or is learning: today's rule for a paradigm's cells and the picker's Frontier grammar) or
// Solid only. The ONE rule 'is this idea's level within the extent' is learn-kit/table's (mw-g2cslw4.2): the Weave's grammar dial (formLevel.ts formPasses), the
// frontier picker (pickerDial) and the paradigm tables (src/data/paradigms/index.ts isAvailable, standingOf) all read it. Lampas keeps the words each extent is called.
import { DEFAULT_EXTENT, EXTENTS, isExtent, withinExtent, type Extent } from 'learn-kit/table';

export type GrammarExtent = Extent;

export { DEFAULT_EXTENT, EXTENTS, isExtent, withinExtent };

/** What each extent is called wherever it is drawn (the Governor's words, 2026-10-21: 'solid, frontier and any'). */
export const EXTENT_LABELS: Readonly<Record<GrammarExtent, string>> = { any: 'Any', 'solid+frontier': 'Solid and frontier', solid: 'Solid only' };
