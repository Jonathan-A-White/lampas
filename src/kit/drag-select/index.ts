// src/kit/drag-select — hold one item of a list, drag to another, and the run between them is picked; the list scrolls under a finger resting at its edge.
// A folder that stands alone: it imports nothing from outside itself but React (react.ts only), and knows nothing of what its items are
// (tests/unit/kit-drag-select-self-contained.test.ts holds it to that). docs/design/drag-to-copy.md 'Lego pieces' says what each piece is for.
export { rangeBetween, sameRange, type PickedRange } from './range';
export { createHold, HOLD_DEFAULTS, type Hold, type HoldOptions, type HoldPhase, type HoldSignal, type Point } from './hold';
export { createEdgeScroller, edgeSpeed, zoneOf, EDGE_DEFAULTS, type EdgeOptions, type EdgeScroller, type EdgeScrollerOptions, type ScrollBox } from './edgeScroll';
export { itemAt, orderOf, markItems, type Bounds } from './hit';
export { bindHold, type BindHoldOptions, type BoundHold } from './bindHold';
export { bindDragSelect, type DragSelectOptions } from './dragSelect';
export { useDragSelect, useEdgeScroll, useHoldGesture, usePickedRange } from './react';
