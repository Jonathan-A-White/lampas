// A same-book next chapter in a tutor's answer keeps its verse range (mw-fnvjof.17.368, his words of 2026-11-30 on 'Talk about 1 Samuel 14':
// 'Isaiah 30:31-33 and 31:8-9' linked only '31:8').
import { describe, expect, it } from 'vitest';
import { referencesIn } from '../../src/markdown/verseLinks';

const linked = (text: string): [string, string][] => referencesIn(text).map((f) => [text.slice(f.start, f.end), f.as ?? f.written]);

describe("a next chapter's verse range after a connector is one link", () => {
  it.each([' and ', ', ', ' or ', ', and ', '; ', ' also ', ' then '])('"Isaiah 30:31-33%s31:8-9"', (connector) => {
    const text = `Isaiah 30:31-33${connector}31:8-9`;
    expect(linked(text), text).toEqual([['Isaiah 30:31-33', 'Isaiah 30:31-33'], ['31:8-9', 'Isaiah 31:8-9']]);
  });

  it('reads an en dash and still links a single verse', () => {
    expect(linked('Isaiah 30:31-33 and 31:8–9')).toEqual([['Isaiah 30:31-33', 'Isaiah 30:31-33'], ['31:8–9', 'Isaiah 31:8-9']]);
    expect(linked('Isaiah 30:31 and 31:8')).toEqual([['Isaiah 30:31', 'Isaiah 30:31'], ['31:8', 'Isaiah 31:8']]);
  });

  it("his answer: all of '31:8-9' is one link", () => {
    const text = 'Isaiah 14:24-27, Isaiah 11:11-16, Micah 5:5-6, Isaiah 30:31-33 and 31:8-9.';
    expect(linked(text).map(([shown]) => shown)).toEqual(['Isaiah 14:24-27', 'Isaiah 11:11-16', 'Micah 5:5-6', 'Isaiah 30:31-33', '31:8-9']);
  });
});
