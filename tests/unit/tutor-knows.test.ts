// The tutor is told what bears on its answer (mw-5r3p30.242): VISION.md carries his rule, and src/tutor/knows.ts lists, for each grind, the settings
// and the parts of his progress its request carries (or the written reason it does not). A setting that bears on speech, language, level, the quiz
// goal or his study way and is in no grind's request without a reason fails here; so does a builder that does not send what the table says.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { db } from '../../src/data/db';
import { NO_CHAPTER, type Chapter, type Verse } from '../../src/data/chapter';
import { learnerGrammarOf } from '../../src/data/grammar/learnerGrammar';
import { buildReadingRequest } from '../../src/services/reading';
import { buildTalkRequest } from '../../src/services/talk';
import { currentSettings, SETTINGS, isTalkable, ROWS } from '../support/settings';
import { buildTipRequest } from '../../src/tips/tip';
import { BEARS_ON, GRINDS, NOT_IN_THE_REGISTRY, PROGRESS, TUTOR_KNOWS, type GrindKind } from '../../src/tutor/knows';
import { SPLIT_SETTINGS } from '../../src/settings/definitions/split';
import type { Schema } from '../support/schema-validate';
import '../support/grinds-in-graph';

afterAll(() => db.close());
beforeEach(async () => {
  await db.open();
  await db.settings.clear();
});

const readJson = (rel: string): Schema => JSON.parse(readFileSync(rel, 'utf8')) as Schema;
const inputSchema = (kind: GrindKind): Schema => readJson(`grinds/${kind}.input.schema.json`);

describe('VISION.md', () => {
  const vision = readFileSync('VISION.md', 'utf8');

  it('keeps his words on the tutor, verbatim, dated, with the txid, under a heading for the tutor', () => {
    expect(vision).toMatch(/^## .*\btutor\b/im);
    expect(vision).toContain(
      "so the general rule is is that the tutor always needs to be able to know the up-to-date that could have an impact what he's doing in addition to what he needs to know about you know my progress when I'm at all that you know all the other things we've spoken about before",
    );
    expect(vision).toContain('2026-10-12');
    expect(vision).toContain('direct:8d723b2f');
  });

  it('says the rule in one plain line', () => {
    expect(vision).toContain('The tutor is told, on every ask, each app setting and each part of his progress that could change its answer.');
  });
});

describe('the table of what each grind is told (src/tutor/knows.ts)', () => {
  it('names the three grinds', () => {
    expect([...GRINDS]).toEqual(['bible-talk', 'verse-read', 'tips']);
  });

  it('says what every setting of the registry bears on, and nothing else', () => {
    expect(Object.keys(BEARS_ON).sort()).toEqual(SETTINGS.map((s) => s.key).sort());
  });

  it("keeps his library out of the settings the tutor reads and changes: the shelf reaches it as works, never as a setting (docs/design/library-at-scale.md 3.8)", () => {
    expect(isTalkable('library')).toBe(false);
    expect(SETTINGS.some((s) => s.key === 'library')).toBe(false);
    expect(Object.keys(BEARS_ON)).not.toContain('library');
  });

  it('classifies the Reader split\'s settings: declared once, kept out of the registry and the tutor\'s reach, each with its reason (mw-5r3p30.1129.1, splitMap mw-5r3p30.1129.2, splitText and splitLink mw-5r3p30.1130, splitTimeline mw-fnvjof.17.317.2, splitHistory mw-fi2wq9i.10)', () => {
    expect(SPLIT_SETTINGS.map((s) => s.key)).toEqual(['readerSplit', 'splitSize', 'splitMap', 'splitText', 'splitLink', 'splitTimeline', 'splitHistory']);
    expect(Object.keys(NOT_IN_THE_REGISTRY).sort()).toEqual(SPLIT_SETTINGS.map((s) => s.key).sort());
    for (const [key, reason] of Object.entries(NOT_IN_THE_REGISTRY)) {
      expect(SETTINGS.some((s) => s.key === key), `${key} is in the registry`).toBe(false);
      expect(Object.keys(BEARS_ON), `${key} is in BEARS_ON`).not.toContain(key);
      expect(isTalkable(key) && ROWS.some((r) => r.key === key), `${key} is a row the tutor reads`).toBe(false);
      expect(reason.trim().length, `${key} has a written reason`).toBeGreaterThanOrEqual(20);
    }
  });

  it('classifies Cross-references as a setting of the screen: the tutor is told it, as it is told Variants (mw-fnvjof.17.428)', () => {
    expect(BEARS_ON.crossRefs).toBe('screen');
    expect(SETTINGS.some((s) => s.key === 'crossRefs')).toBe(true);
    // the chip's own value is kept out of the registry, as Hand is: the tutor is told the setting, not the chip
    expect(SETTINGS.some((s) => s.key === 'crossRefsShown')).toBe(false);
    expect(Object.keys(BEARS_ON)).not.toContain('crossRefsShown');
  });

  describe.each(GRINDS)('%s', (kind) => {
    const knows = TUTOR_KNOWS[kind];
    const bearing = Object.entries(BEARS_ON).filter(([, on]) => on !== 'screen');

    it.each(bearing)('%s (bears on %s) is sent, or has a written reason it is not', (key) => {
      const sent = key in knows.settings;
      const reason = knows.notSent[key];
      expect(sent || (typeof reason === 'string' && reason.trim().length >= 20), `${kind} neither sends ${key} nor says why not`).toBe(true);
      expect(sent && reason !== undefined, `${kind} both sends ${key} and gives a reason it does not`).toBe(false);
    });

    it.each(Object.keys(PROGRESS))('his progress, %s, is sent or has a written reason it is not', (part) => {
      const sent = part in knows.progress;
      const reason = knows.notSent[part];
      expect(sent || (typeof reason === 'string' && reason.trim().length >= 20), `${kind} neither sends ${part} nor says why not`).toBe(true);
      expect(sent && reason !== undefined).toBe(false);
    });

    it('lists no setting or part of progress that does not exist, and no reason for nothing', () => {
      const known = new Set([...Object.keys(BEARS_ON), ...Object.keys(PROGRESS)]);
      for (const key of [...Object.keys(knows.settings), ...Object.keys(knows.progress), ...Object.keys(knows.notSent)]) expect(known.has(key), `${kind} names ${key}`).toBe(true);
    });

    it("every field it sends is in the grind's input schema", () => {
      const properties = inputSchema(kind).properties ?? {};
      for (const field of [...Object.values(knows.settings), ...Object.values(knows.progress)]) {
        expect(Object.keys(properties), `${kind} has no ${field.split('.')[0]}`).toContain(field.split('.')[0]);
      }
    });
  });

  it('his shelf, works, is sent by the place to the Bible talk, and has its reason in the verdict on a reading and in the tips', () => {
    expect(Object.keys(PROGRESS)).toContain('works');
    expect(TUTOR_KNOWS['bible-talk'].progress.works).toBe('works');
    for (const kind of ['verse-read', 'tips'] as const) {
      expect(TUTOR_KNOWS[kind].progress, `${kind} must not send the shelf`).not.toHaveProperty('works');
      expect(TUTOR_KNOWS[kind].notSent.works, `${kind} must say why it does not`).toMatch(/\w+ \w+ \w+/);
    }
    expect(TUTOR_KNOWS['bible-talk'].notSent).not.toHaveProperty('works');
  });

  it('the maps of the passage are sent to the Bible talk alone (mw-zbjgn3r.4); the other grinds say why not', () => {
    expect(Object.keys(PROGRESS)).toContain('maps');
    expect(TUTOR_KNOWS['bible-talk'].progress.maps).toBe('maps');
    for (const kind of ['verse-read', 'tips'] as const) {
      expect(TUTOR_KNOWS[kind].progress, `${kind} must not send the maps`).not.toHaveProperty('maps');
      expect(TUTOR_KNOWS[kind].notSent.maps, `${kind} must say why it does not`).toMatch(/\w+ \w+ \w+/);
    }
  });

  it('the sermons of the passage are sent to the Bible talk alone (mw-qtu3zvz.6); the other grinds say why not', () => {
    expect(Object.keys(PROGRESS)).toContain('sermons');
    expect(TUTOR_KNOWS['bible-talk'].progress.sermons).toBe('sermons');
    for (const kind of ['verse-read', 'tips'] as const) {
      expect(TUTOR_KNOWS[kind].progress, `${kind} must not send the sermons`).not.toHaveProperty('sermons');
      expect(TUTOR_KNOWS[kind].notSent.sermons, `${kind} must say why it does not`).toMatch(/\w+ \w+ \w+/);
    }
  });

  it('every setting bible-talk is told is a setting it is sent', async () => {
    const sent = Object.keys(await currentSettings());
    expect(Object.keys(TUTOR_KNOWS['bible-talk'].settings).sort()).toEqual(sent.sort());
  });
});

describe('the builders send what the table says', () => {
  const verse = { n: 28, g: [{ t: 'οἴδαμεν' }], e: [{ t: 'We know' }] } as unknown as Verse;
  const grammar = learnerGrammarOf({
    goal: 'Read 1 John 1:1',
    words: { solid: 1, frontier: 1, notYet: 1 },
    ideas: [],
    placed: true,
    move: 'none',
    pickerLevel: 'frontier',
    approach: { name: 'Lampas ladder', credit: null, nextLesson: null },
  });
  const profile = { pace: 'steady' as const };
  const memory = { index: 'Likes a picture first.', notes: [{ name: 'book:Romans', text: 'Reads it slowly.' }] };
  const at = (request: Record<string, unknown>, path: string): unknown => path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], request);

  it('the Hebrew dial is its own field beside the Greek one: hebrew_interest to the Bible talk, in the shape of greek_interest (mw-gdcyf98.3)', async () => {
    expect(TUTOR_KNOWS['bible-talk'].settings.hebrewInterest).toBe('hebrew_interest');
    const talk = buildTalkRequest({ title: 'Romans 8', chapter: NO_CHAPTER, verse: null }, 'Hello', [], [], { greekInterest: '2', hebrewInterest: '4' });
    expect(talk.greek_interest).toEqual({ level: 2, name: 'Dipping a toe', next: { level: 3, name: 'Learning' } });
    expect(talk.hebrew_interest).toEqual({ level: 4, name: 'Reading in Hebrew', next: { level: 5, name: 'All in' } });
    expect(Object.keys(inputSchema('bible-talk').properties ?? {})).toContain('hebrew_interest');
  });

  it('the Bible talk on an Old Testament chapter is told the Hebrew by its dial: `hebrew` and `hebrew_words` from Curious up, the English alone at Just English, hebrewDepth always (mw-gdcyf98.18)', () => {
    const jonah = JSON.parse(readFileSync('public/data/jon/1.json', 'utf8')) as Chapter;
    const scope = { title: 'Jonah 1', chapter: jonah, verse: jonah.verses[0] };
    const properties = Object.keys(inputSchema('bible-talk').properties ?? {});
    for (const field of ['hebrew', 'hebrew_words', 'hebrew_interest']) expect(properties, field).toContain(field);
    expect(TUTOR_KNOWS['bible-talk'].settings.hebrewDepth).toBe('settings.hebrewDepth');
    const curious = buildTalkRequest(scope, 'What does it say?', [], [], { hebrewInterest: '1', hebrewDepth: 'both' });
    expect(curious.hebrew).toBeTruthy();
    expect(curious.hebrew_words?.length).toBeGreaterThan(0);
    expect(curious.settings.hebrewDepth).toBe('both');
    const justEnglish = buildTalkRequest(scope, 'What does it say?', [], [], { hebrewInterest: '0', hebrewDepth: 'both' });
    expect(justEnglish.hebrew).toBeUndefined();
    expect(justEnglish.hebrew_words).toBeUndefined();
    expect(justEnglish.english).toBeTruthy();
    expect(justEnglish.hebrew_interest).toMatchObject({ level: 0 });
  });

  it('verse-read: every setting and part of progress the table lists is in the request', () => {
    const request = buildReadingRequest('Romans 8:28', verse, 'greek', 'el', profile, 'solid 1 words', grammar, 'modern', memory) as unknown as Record<string, unknown>;
    const knows = TUTOR_KNOWS['verse-read'];
    for (const key of Object.keys(knows.settings)) expect(at(request, knows.settings[key]), `verse-read request lacks ${key}`).toBeDefined();
    for (const part of Object.keys(knows.progress)) expect(at(request, knows.progress[part]), `verse-read request lacks ${part}`).toBeDefined();
  });

  it('tips: every part of progress the table lists is in the request', () => {
    const summary = { settings_changed: [], settings_never: [] } as never;
    const request = buildTipRequest(summary, [], profile, 'solid 1 words', grammar, memory) as unknown as Record<string, unknown>;
    const knows = TUTOR_KNOWS.tips;
    for (const part of Object.keys(knows.progress)) expect(at(request, knows.progress[part]), `tips request lacks ${part}`).toBeDefined();
    for (const key of Object.keys(knows.settings)) expect(at(request, knows.settings[key]), `tips request lacks ${key}`).toBeDefined();
  });
});
