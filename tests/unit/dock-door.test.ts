import { describe, expect, it } from 'vitest';
import { dockDoorOpens } from '../../src/reader/split/splitSettings';

// The dock's door on the chapter line (mw-fnvjof.17.414, docs/reach-timeline-split.md Story 2): which of the three things the dock can hold a tap on the door brings back is one pure function
// of what the split keeps: the timeline while `splitTimeline` is on, else the text, else the map, else the sheet 'Beside <chapter>' (the dock has never held anything).
const MAP = 'gen|14|biblemapper|BattleAtValleyOfSiddim';

describe('what the dock door opens', () => {
  it('opens the sheet when the dock has never held anything', () => {
    expect(dockDoorOpens({ splitTimeline: undefined, splitText: undefined, splitMap: undefined })).toEqual({ opens: 'sheet' });
    expect(dockDoorOpens({ splitTimeline: 'off', splitText: '', splitMap: '' })).toEqual({ opens: 'sheet' });
  });

  it('opens History while splitHistory holds a face, whatever else is kept under it (mw-fi2wq9i.10)', () => {
    for (const splitHistory of ['thread', 'shelf']) expect(dockDoorOpens({ splitHistory, splitTimeline: 'on', splitText: 'english', splitMap: MAP })).toEqual({ opens: 'history' });
    expect(dockDoorOpens({ splitHistory: 'off', splitTimeline: 'on', splitText: '', splitMap: '' })).toEqual({ opens: 'timeline' });
  });

  it('opens the timeline while splitTimeline is on, whatever else is kept under it', () => {
    expect(dockDoorOpens({ splitTimeline: 'on', splitText: '', splitMap: '' })).toEqual({ opens: 'timeline' });
    expect(dockDoorOpens({ splitTimeline: 'on', splitText: 'lxx-greek', splitMap: MAP })).toEqual({ opens: 'timeline' });
  });

  it('opens the text when there is no timeline, whatever map is kept under it', () => {
    expect(dockDoorOpens({ splitTimeline: 'off', splitText: 'lxx-greek', splitMap: '' })).toEqual({ opens: 'text', key: 'lxx-greek' });
    expect(dockDoorOpens({ splitTimeline: undefined, splitText: 'english', splitMap: MAP })).toEqual({ opens: 'text', key: 'english' });
  });

  it('opens the map when there is neither a timeline nor a text', () => {
    expect(dockDoorOpens({ splitTimeline: 'off', splitText: '', splitMap: MAP })).toEqual({ opens: 'map', map: MAP });
  });

  it('passes over a text or a map it cannot read', () => {
    expect(dockDoorOpens({ splitTimeline: 'off', splitText: 'klingon', splitMap: MAP })).toEqual({ opens: 'map', map: MAP });
    expect(dockDoorOpens({ splitTimeline: 'off', splitText: '', splitMap: 'damaged' })).toEqual({ opens: 'sheet' });
  });
});
