// The tutor's links (mw-5r3p30.75): the answer schema and the app's guard agree on `links`, the grind's instructions say when to add one, and the
// chips a link becomes follow the study resources he switched on (src/resources/tutorLinks.ts).
import { readFileSync } from 'node:fs';
import { Utils } from '@bsv/sdk';
import { afterAll, describe, expect, it, vi } from 'vitest';
import type { Chapter } from '../../src/data/chapter';
import { setCurrentLicence } from '../../src/services/licenceNow';
import { MAX_LINKS, askTalk, buildTalkRequest, isTalkAnswer, type TalkAnswer } from '../../src/services/talk';
import { verseLink } from '../../src/resources/logosBible';
import { copyChip, hebrewLinkLemma, mapChip, placeOf, verseChips, wordChips } from '../../src/resources/tutorLinks';
import type { MapCard } from '../../src/maps/types';
import { TEST_CARDS } from '../support/test-maps';
import type { StudyResources } from '../../src/data/repositories';
import type { AnswerLink } from '../../src/data/db';
import { validate, type Schema } from '../support/schema-validate';
import { instructionsOf } from '../../scripts/grind-parts';
import { makeFakePostern } from '../support/fake-postern';
import '../support/grinds-in-graph';

const schema = JSON.parse(readFileSync('grinds/bible-talk.answer.schema.json', 'utf8')) as Schema;
const instructions = instructionsOf('bible-talk');
const base = { answer: 'Love, mostly.', question: 'What does it say?', words: [] };
const word = { kind: 'word', lemma: 'ἀγάπη' };
const verse = { kind: 'verse', reference: 'Romans 8:31' };
const on = (...ids: string[]): StudyResources => ({ on: ids, options: {} });

// mw-fi2wq9i.75: the app's guard (isAnswerLink, src/services/talk.ts) and the AnswerLink type list the link kinds by hand. These samples, every field of a
// kind in at least one, hold both to the schema: the typecheck asks for one of each kind of the type, the cases below for one of each kind of the schema.
const samples: { [K in AnswerLink['kind']]: Extract<AnswerLink, { kind: K }>[] } = {
  word: [{ kind: 'word', lemma: 'ἀγάπη' }],
  verse: [{ kind: 'verse', reference: 'Romans 8:31' }],
  setting: [{ kind: 'setting', key: 'languages' }],
  work: [{ kind: 'work', work: 'calvin-commentaries', reference: 'Romans 8:31', place: '3.11' }],
  map: [{ kind: 'map', map: 'Ararat' }],
  sermon: [{ kind: 'sermon', sermon: 'spurgeon-ccel:104' }],
  'find-sermon': [{ kind: 'find-sermon', find: { source: 'Spurgeon', number: '783', title: 'Saintly Deathbeds' } }],
  paradigm: [{ kind: 'paradigm', table: 'article' }],
  copy: [{ kind: 'copy', reference: 'Heb.9.11-10.4' }],
  share: [{ kind: 'share', reference: 'Hebrews 9:11-10:4' }],
};
const linkBranches = (schema.properties?.links?.items?.anyOf ?? []).map((branch) => ({ kind: String(branch.properties?.kind?.const), branch }));
const namesOf = (values: object[]): string[] => [...new Set(values.flatMap((value) => Object.keys(value)))].sort();

describe('links in the answer schema and the guard', () => {
  it('are optional, at most three, and a word (a lemma) or a verse (a reference)', () => {
    expect((schema.required as string[]).sort()).toEqual(['answer', 'question', 'words']);
    const links = schema.properties?.links;
    expect(links?.maxItems).toBe(MAX_LINKS);
    expect(MAX_LINKS).toBe(3);
    for (const value of [base, { ...base, links: [word] }, { ...base, links: [word, verse, word] }]) {
      expect(validate(value, schema), JSON.stringify(value)).toEqual([]);
      expect(isTalkAnswer(value)).toBe(true);
    }
    // mw-5r3p30.691: leaving links out is the only way to send none; the phone's guard still takes [] from an older mill
    expect(validate({ ...base, links: [] }, schema)).not.toEqual([]);
    expect(isTalkAnswer({ ...base, links: [] })).toBe(true);
  });

  it('take a find-sermon link: a source, a number, a title, at least one, and nothing else (mw-qtu3zvz.287)', () => {
    for (const find of [{ number: '783' }, { source: 'Spurgeon', number: '783' }, { source: 'Spurgeon', number: 'No. 783', title: 'Sermons From Saintly Deathbeds' }, { title: 'Saintly Deathbeds' }]) {
      const value = { ...base, links: [{ kind: 'find-sermon', find }] };
      expect(validate(value, schema), JSON.stringify(value)).toEqual([]);
      expect(isTalkAnswer(value)).toBe(true);
    }
    // the schema's keywords are the mill's few, so "at least one" is the guard's alone
    expect(isTalkAnswer({ ...base, links: [{ kind: 'find-sermon', find: {} }] })).toBe(false);
    for (const find of [{ number: '' }, { url: 'https://example.com' }, { source: 'Spurgeon', id: '783' }, '783']) {
      const value = { ...base, links: [{ kind: 'find-sermon', find }] };
      expect(validate(value, schema), JSON.stringify(value)).not.toEqual([]);
      expect(isTalkAnswer(value)).toBe(false);
    }
    expect(isTalkAnswer({ ...base, links: [{ kind: 'find-sermon', find: { number: '783' }, sermon: 'x:1' }] })).toBe(false);
  });

  it('name the same link kinds in the schema as the app has a sample of (mw-fi2wq9i.75)', () => {
    expect(Object.keys(samples).sort()).toEqual(linkBranches.map(({ kind }) => kind).sort());
  });

  it.each(linkBranches)('take a $kind link, with every field the schema names, in the schema and in the guard (mw-fi2wq9i.75)', ({ kind, branch }) => {
    const links: AnswerLink[] = samples[kind as AnswerLink['kind']] ?? [];
    expect(links, `no sample of a ${kind} link`).not.toEqual([]);
    expect(namesOf(links)).toEqual(Object.keys(branch.properties ?? {}).sort());
    const find = branch.properties?.find;
    if (find) expect(namesOf(links.map((link) => (link as { find?: object }).find ?? {}))).toEqual(Object.keys(find.properties ?? {}).sort());
    for (const link of links) {
      // the schema takes a setting link only beside what he asked
      const value = { ...base, links: [link], ...(link.kind === 'setting' && { setting_link_ask: 'where-a-setting-is' }) };
      expect(validate(value, schema), JSON.stringify(value)).toEqual([]);
      expect(isTalkAnswer(value), JSON.stringify(value)).toBe(true);
    }
  });

  const bad: [string, unknown][] = [
    ['a link of no kind', { ...base, links: [{ lemma: 'ἀγάπη' }] }],
    ['a link of another kind', { ...base, links: [{ kind: 'url', lemma: 'https://example.com' }] }],
    ['a word link with no lemma', { ...base, links: [{ kind: 'word' }] }],
    ['a word link with an empty lemma', { ...base, links: [{ kind: 'word', lemma: '' }] }],
    ['a verse link with a lemma', { ...base, links: [{ kind: 'verse', lemma: 'ἀγάπη' }] }],
    ['an extra key on a link', { ...base, links: [{ ...word, url: 'https://example.com' }] }],
    ['links that are not a list', { ...base, links: word }],
  ];
  it.each(bad)('refuse %s in both', (_, value) => {
    expect(validate(value, schema)).not.toEqual([]);
    expect(isTalkAnswer(value)).toBe(false);
  });

  it('refuses four links in the schema (the mill), while the app, which keeps three, still takes the answer', () => {
    const four = { ...base, links: [word, word, word, word] };
    expect(validate(four, schema)).not.toEqual([]);
    expect(isTalkAnswer(four)).toBe(true);
  });
});

// mw-fi2wq9i.90 (mw-fi2wq9i.89): the guard names the top-level fields by hand and refuses any other. These samples hold it to the schema: the typecheck asks for one of each
// field of the answer's type, the cases below for one of each property of the schema.
const fields: Required<TalkAnswer> = {
  answer: 'Love, mostly.',
  question: 'What does it say?',
  words: [{ greek: 'ἀγάπη', lemma: 'ἀγάπη', note: 'love' }],
  settings_changes: [{ key: 'languages', value: 'both' }],
  words_to_add: ['σάρξ'],
  syllables: ['ἀ', 'γά', 'πη'],
  transliteration: ['a', 'ga', 'pi'],
  summary: 'He asked about love.',
  setting_link_ask: 'other',
  links: [{ kind: 'word', lemma: 'ἀγάπη' }],
  study_way_line: 'Ask me one word at a time.',
  quiz_goal_state: 'none',
  quiz_goal_offer: 'Only the verbs.',
  profile_update: [{ field: 'ways', value: 'hands-on' }],
  profile_question: 'background',
  feedback_offer: { summary: 'A map of Paul' },
  setting_offer: { key: 'languages', value: 'both' },
  offer_reply: 'confirm',
  bridge: { missing: ['alphabet'], next: 'alphabet', why: 'The letters come first.' },
  greek_offer: { kind: 'view', text: 'See it in Greek' },
  greek_asked: true,
  rusty_offer: { items: [{ kind: 'word', id: 'σάρξ' }] },
  today_offer: true,
  welcome_done: true,
  form_values: [{ field: 'title', value: 'A map of Paul' }],
  form_ask: 'title',
  go: { name: 'open-chapter', args: { book: 'rom', chapter: 8 } },
  asks: ['settings'],
  do: [{ name: 'start-review' }],
  misses: [{ wanted: 'a map', why: 'there is none' }],
  said: 'Opened it.',
  memory_update: [{ name: 'book:Romans', append: 'He likes chapter 8.' }],
  wished_notes: ['word:σάρξ'],
  fetch: ['Romans 8:1'],
};
const answerFields = Object.keys(schema.properties ?? {});

describe('the top-level fields of the answer schema and the guard (mw-fi2wq9i.89)', () => {
  it.each(answerFields)('take %s, in the schema and in the guard', (name) => {
    const sample: unknown = fields[name as keyof TalkAnswer];
    expect(sample, `no sample of ${name}`).not.toBeUndefined();
    // the schema takes a quiz goal offer only beside a state of none
    const value = { ...base, [name]: sample, ...(name === 'quiz_goal_offer' && { quiz_goal_state: 'none' }) };
    expect(validate(value, schema), JSON.stringify(value)).toEqual([]);
    expect(isTalkAnswer(value), JSON.stringify(value)).toBe(true);
  });
});

describe('a find-sermon link that names nothing (mw-fi2wq9i.90)', () => {
  const chapter = JSON.parse(readFileSync('public/data/rom/8.json', 'utf8')) as Chapter;
  const key = Uint8Array.from(Utils.toArray('00'.repeat(31) + '0c', 'hex'));
  const empty = { kind: 'find-sermon', find: {} };

  /** he asks, and the mill answers with `links`, which the schema takes */
  async function answered(links: unknown[]) {
    const answer = { ...base, links };
    expect(validate(answer, schema)).toEqual([]);
    setCurrentLicence('licensed');
    const postern = makeFakePostern();
    postern.autoReply = { status: 'answered', answer };
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => postern.fetch(input, init));
    return askTalk(buildTalkRequest({ title: 'Romans 8', chapter, verse: null }, 'What is σάρξ?', [], []), { key });
  }
  afterAll(() => vi.unstubAllGlobals());

  it('is left out and the answer kept, with the links beside it', async () => {
    const answer = await answered([empty, verse]);
    expect(answer.answer).toBe(base.answer);
    expect(answer.links).toEqual([verse]);
  });

  it('leaves no links at all when it was the only one', async () => {
    const answer = await answered([empty]);
    expect(answer.answer).toBe(base.answer);
    expect('links' in answer).toBe(false);
  });
});

describe('the grind instructions on links', () => {
  it('say what a link is, when to add one, the limit of three, and that the app shows only the resources he has on', () => {
    expect(instructions).toContain('`links`');
    expect(instructions).toContain('## Links to his study resources');
    expect(instructions).toMatch(/at most (three|3) links/i);
    expect(instructions).toContain('`kind` `word`');
    expect(instructions).toContain('`kind` `verse`');
    expect(instructions).toMatch(/quiz/i);
    expect(instructions).toMatch(/does not show a link to a resource he has not switched on|shows only the links of the resources he has switched on/i);
  });
});

describe('wordChips', () => {
  it('gives the first link of each resource he switched on, named for the lemma', () => {
    const chips = wordChips('ἀγάπη', 'G26', on('strongs', 'logos'));
    expect(chips.map((c) => c.label)).toEqual(['G26 for ἀγάπη', 'Open in Logos: BDAG for ἀγάπη']);
    expect(chips[1].url).toBe('logosres:LLS:46.30.18;hw=%E1%BC%80%CE%B3%CE%AC%CF%80%CE%B7');
    expect(chips[1].tile).toBe('BDAG');
  });

  it('gives nothing for a resource that is off, and nothing at all when none is on', () => {
    expect(wordChips('ἀγάπη', 'G26', on('logos')).map((c) => c.label)).toEqual(['Open in Logos: BDAG for ἀγάπη']);
    expect(wordChips('ἀγάπη', 'G26', on())).toEqual([]);
  });

  it('follows the lexicon he ticked first', () => {
    const chosen: StudyResources = { on: ['logos'], options: { logos: JSON.stringify(['louwnida', 'bdag']) } };
    expect(wordChips('ἀγάπη', 'G26', chosen)[0].label).toBe('Open in Logos: BDAG for ἀγάπη');
    expect(wordChips('ἀγάπη', 'G26', { on: ['logos'], options: { logos: JSON.stringify(['louwnida']) } })[0].label).toBe('Open in Logos: Louw-Nida for ἀγάπη');
  });

  it('gives no Strong\'s chip for a word the lexicon does not have', () => {
    expect(wordChips('ζζζ', undefined, on('strongs', 'logos')).map((c) => c.label)).toEqual(['Open in Logos: BDAG for ζζζ']);
  });
});

describe('verseLink and verseChips', () => {
  it('writes a New Testament verse in Logos as the chapter link does for the Old', () => {
    expect(verseLink('rom', 8, 31, 'LLS:LGCYSTNDRDBBLSB')).toEqual({
      url: 'logosres:lgcystndrdbblsb;ref=Bible.Ro8.31',
      fallback: 'https://ref.ly/logosres/lgcystndrdbblsb?ref=Bible.Ro8.31',
    });
    expect(verseLink('1jn', 1, 9, 'LLS:LGCYSTNDRDBBLSB')?.url).toBe('logosres:lgcystndrdbblsb;ref=Bible.1Jn1.9');
    expect(verseLink('isa', 53, 5, 'LLS:LGCYSTNDRDBBLSB')).toEqual({
      url: 'logosres:lgcystndrdbblsb;ref=Bible.Isa53.5',
      fallback: 'https://ref.ly/logosres/lgcystndrdbblsb?ref=Bible.Isa53.5',
    });
    expect(verseLink('xyz', 1, 1, 'LLS:LGCYSTNDRDBBLSB')).toBeUndefined();
  });

  it('gives Logos\' chip only when Logos is on, in the Bible he chose', () => {
    expect(verseChips({ book: 'rom', chapter: 8, verse: 31 }, 'Romans 8:31', on('strongs'), 'LLS:LGCYSTNDRDBBLSB')).toEqual([]);
    const [chip] = verseChips({ book: 'rom', chapter: 8, verse: 31 }, 'Romans 8:31', on('logos'), 'LLS:1.0.710');
    expect(chip).toMatchObject({ label: 'Open Romans 8:31 in Logos', tile: 'Logos', url: 'logosres:1.0.710;ref=Bible.Ro8.31' });
  });
});

describe('an Old Testament verse link', () => {
  it('schema: takes an Old Testament reference and says any book of the Bible', () => {
    const value = { ...base, links: [{ kind: 'verse', reference: 'Isaiah 53:5' }, { kind: 'verse', reference: 'Genesis 15:6' }] };
    expect(validate(value, schema)).toEqual([]);
    expect(isTalkAnswer(value)).toBe(true);
    const description = JSON.stringify(schema.properties?.links);
    expect(description).toMatch(/Old Testament/);
    expect(description).not.toMatch(/verse of the New Testament/);
    expect(instructions).toMatch(/any book of the Bible/i);
  });

  it('is placed by the one canon list: Isaiah 53:5 and Romans 8:31 both have a Reader, as Lampas holds both books', () => {
    expect(placeOf('Isaiah 53:5')).toEqual({ book: 'isa', chapter: 53, verse: 5, name: 'Isaiah 53:5', reader: true });
    expect(placeOf('Romans 8:31')).toMatchObject({ book: 'rom', chapter: 8, verse: 31, name: 'Romans 8:31', reader: true });
    expect(placeOf('Psalm 23')).toMatchObject({ book: 'psa', chapter: 23, name: 'Psalms 23', reader: true });
  });

  it('drops a place the canon lacks: a chapter past the end, a verse 0, an unknown book', () => {
    for (const text of ['Isaiah 67:1', 'Isaiah 53:0', 'Tobit 15:1', 'Obadiah 2:1', 'Romans 17:1']) expect(placeOf(text), text).toBeNull();
  });

  it('gives Logos\' chip in his Bible, no Reader chip, and nothing when Logos is off', () => {
    const place = placeOf('Isaiah 53:5');
    if (!place) throw new Error('no place');
    const [chip, ...rest] = verseChips(place, place.name, on('strongs', 'logos'), 'LLS:LGCYSTNDRDBBLSB');
    expect(rest).toEqual([]);
    expect(chip).toMatchObject({
      label: 'Open Isaiah 53:5 in Logos',
      tile: 'Logos',
      url: 'logosres:lgcystndrdbblsb;ref=Bible.Isa53.5',
      fallback: 'https://ref.ly/logosres/lgcystndrdbblsb?ref=Bible.Isa53.5',
    });
    expect(verseChips(place, place.name, on('strongs'), 'LLS:LGCYSTNDRDBBLSB')).toEqual([]);
  });

  it('opens in whatever Bible he chose in Settings, never a fixed one', () => {
    const place = placeOf('Genesis 15:6');
    if (!place) throw new Error('no place');
    expect(verseChips(place, place.name, on('logos'), 'LLS:1.0.710')[0].url).toBe('logosres:1.0.710;ref=Bible.Ge15.6');
    expect(verseChips(place, place.name, on('logos'), 'LLS:KJV1900')[0].url).toBe('logosres:kjv1900;ref=Bible.Ge15.6');
  });
});

describe('a map link (mw-zbjgn3r.4)', () => {
  const map = { kind: 'map', map: 'SodomAndGomorrah' };

  it('is optional like the others: the schema and the guard take {kind: map, map: <id>} within the three', () => {
    const value = { ...base, links: [map, verse, word] };
    expect(validate(value, schema), JSON.stringify(value)).toEqual([]);
    expect(isTalkAnswer(value)).toBe(true);
    expect(validate({ ...base, links: [map, map, map, map] }, schema)).not.toEqual([]);
  });

  it.each([
    ['no map id', { kind: 'map' }],
    ['an empty id', { kind: 'map', map: '' }],
    ['a lemma beside the id', { kind: 'map', map: 'Ararat', lemma: 'ἀγάπη' }],
    ['a reference instead of an id', { kind: 'map', reference: 'Genesis 10:19' }],
  ])('refuses %s in both', (_, link) => {
    expect(validate({ ...base, links: [link] }, schema)).not.toEqual([]);
    expect(isTalkAnswer({ ...base, links: [link] })).toBe(false);
  });

  it('the schema says the id is a line of the request\'s maps and never one not listed', () => {
    expect(JSON.stringify(schema.properties?.links)).toMatch(/line of the request's `maps`, exactly as given; never one not listed/);
  });

  it('is a chip \'Map: <title>\' for an id among the maps of the chapter', () => {
    expect(mapChip('SodomAndGomorrah', TEST_CARDS['gen.10'])).toMatchObject({ label: 'Map: Sodom and Gomorrah Are Destroyed', card: { id: 'SodomAndGomorrah' } });
  });

  it('is a chip \'Map: <title> ↗\' that carries the link for a card that opens elsewhere, and a Bible Mapper card\'s has none', () => {
    const logos: MapCard = { id: 'places', source: 'logosatlas', title: 'Logos Atlas at Gerar, Admah, Lasha', kind: 'link', period: '', article: 'https://app.logos.com/tools/atlas/X', places: [], open: { url: 'https://app.logos.com/tools/atlas/X?zoom=8', fallback: 'https://app.logos.com/tools/atlas/X' } };
    expect(mapChip('places', [...TEST_CARDS['gen.10'], logos])).toMatchObject({ label: 'Map: Logos Atlas at Gerar, Admah, Lasha ↗', card: { id: 'places', open: { url: 'https://app.logos.com/tools/atlas/X?zoom=8' } } });
    expect(mapChip('SodomAndGomorrah', TEST_CARDS['gen.10'])?.card.open).toBeUndefined();
  });

  it('is no chip for an id the chapter lacks, for a video, or for no maps at all', () => {
    expect(mapChip('NoSuchMap', TEST_CARDS['gen.10'])).toBeNull();
    expect(mapChip('Genesis_10', TEST_CARDS['gen.10'])).toBeNull();
    expect(mapChip('SodomAndGomorrah', [])).toBeNull();
  });
});

describe('a word link to a Hebrew lemma (mw-gdcyf98.20)', () => {
  const lemma = 'רֵאשִׁית';

  it('is a Hebrew lemma when it holds Hebrew letters, and a Greek one never is', () => {
    expect(hebrewLinkLemma(lemma)).toBe(true);
    expect(hebrewLinkLemma('ἀγάπη')).toBe(false);
  });

  it('gives the Hebrew lexicons he ticked and Strong\'s Hebrew, never a Greek lexicon', () => {
    const chosen: StudyResources = { on: ['strongs', 'logos'], options: { logos: JSON.stringify(['bdag', 'bdb']) } };
    const chips = wordChips(lemma, 'H7225', chosen);
    expect(chips.map((c) => c.label)).toEqual([`H7225 for ${lemma}`, `Open in Logos: Enhanced Brown-Driver-Briggs Hebrew and English Lexicon for ${lemma}`]);
    expect(chips[0].url).toBe('https://www.stepbible.org/?q=version=LSB|strong=H7225G');
    expect(chips[1].url).toBe('logosres:LLS:46.30.16;hw=%D7%A8%D7%90%D7%A9%D7%99%D7%AA');
  });
});

describe('a sermon link (mw-qtu3zvz.6)', () => {
  const sermon = { kind: 'sermon', sermon: 'spurgeon-ccel:104' };

  it('is optional like the others: the schema and the guard take {kind: sermon, sermon: <source>:<id>} within the three', () => {
    const value = { ...base, links: [sermon, verse, word] };
    expect(validate(value, schema), JSON.stringify(value)).toEqual([]);
    expect(isTalkAnswer(value)).toBe(true);
    expect(validate({ ...base, links: [sermon, sermon, sermon, sermon] }, schema)).not.toEqual([]);
  });

  it.each([
    ['no sermon id', { kind: 'sermon' }],
    ['an empty id', { kind: 'sermon', sermon: '' }],
    ['a map id beside it', { kind: 'sermon', sermon: 'spurgeon-ccel:104', map: 'Ararat' }],
  ])('refuses %s in both', (_, link) => {
    expect(validate({ ...base, links: [link] }, schema)).not.toEqual([]);
    expect(isTalkAnswer({ ...base, links: [link] })).toBe(false);
  });

  it("the schema says the id is a row of the request's sermons and never one not listed", () => {
    expect(JSON.stringify(schema.properties?.links)).toMatch(/row of the request's `sermons.rows`, exactly as given; never one not listed/);
  });
});

describe('a copy or share link (mw-5r3p30.1075)', () => {
  const copy = { kind: 'copy', reference: 'Heb.9.11-10.4' };
  const share = { kind: 'share', reference: 'Hebrews 9:11-10:4' };

  it('is optional like the others: the schema and the guard take {kind: copy|share, reference} within the three', () => {
    for (const link of [copy, share]) {
      const value = { ...base, links: [link, verse, word] };
      expect(validate(value, schema), JSON.stringify(value)).toEqual([]);
      expect(isTalkAnswer(value)).toBe(true);
    }
    expect(validate({ ...base, links: [copy, share, copy, copy] }, schema)).not.toEqual([]);
  });

  it.each([
    ['no reference', { kind: 'copy' }],
    ['an empty reference', { kind: 'share', reference: '' }],
    ['text beside the reference', { kind: 'copy', reference: 'Heb.9.11', text: 'the verse' }],
    ['a lemma in place of the reference', { kind: 'share', lemma: 'ἀγάπη' }],
  ])('refuses %s in both', (_, link) => {
    expect(validate({ ...base, links: [link] }, schema)).not.toEqual([]);
    expect(isTalkAnswer({ ...base, links: [link] })).toBe(false);
  });

  it('is told in the instructions: the link, never the text, and the chip is how a phone copies', () => {
    expect(instructions).toContain('## Copy and share a passage');
    expect(instructions).toContain('`kind` `copy`');
    expect(instructions).toContain('`kind` `share`');
    expect(instructions).toMatch(/Tap Copy for Hebrews 9:11-10:4\./);
    expect(instructions).toMatch(/never the text itself/i);
  });
});

describe('copyChip', () => {
  it('names the chip for the range, in Lampas’s way of writing it, whatever way the tutor wrote it', () => {
    expect(copyChip('copy', 'Heb.9.11-10.4')).toEqual({ label: 'Copy Hebrews 9:11-10:4', range: expect.objectContaining({ book: 'heb', toChapter: 10 }) });
    expect(copyChip('share', 'Hebrews 9:11-10:4')?.label).toBe('Share Hebrews 9:11-10:4');
    expect(copyChip('copy', 'Romans 8:28')?.label).toBe('Copy Romans 8:28');
    expect(copyChip('copy', 'Isaiah 53')?.label).toBe('Copy Isaiah 53');
  });

  it('draws nothing for the Apocrypha, a chapter the book lacks, or what is no reference', () => {
    expect(copyChip('copy', 'Wisdom of Solomon 3:1')).toBeNull();
    expect(copyChip('copy', 'Hebrews 40:1-2')).toBeNull();
    expect(copyChip('share', 'every verse about faith')).toBeNull();
  });
});
