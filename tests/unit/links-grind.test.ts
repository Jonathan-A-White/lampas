// The bible-talk grind's links (mw-5r3p30.160): the app draws a link only in a study resource he switched on, so with `resources` empty a link is a link no
// resource of his can open. The instructions are read by the mill, not by this app, so a grep proves the rule is stated, in every place that speaks of links.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { instructionsOf } from '../../scripts/grind-parts';
import '../support/grinds-in-graph';

const text = instructionsOf('bible-talk');

/** A section of the instructions, up to the next one, on one line. */
const section = (heading: string): string => {
  const start = text.indexOf(heading);
  expect(start).toBeGreaterThan(-1);
  const end = text.indexOf('\n## ', start + 1);
  return text.slice(start, end < 0 ? undefined : end).replace(/\s+/g, ' ');
};

describe('links with no study resource on', () => {
  it('the links section says to leave links out when `resources` is empty or missing', () => {
    expect(section('## Links to his study resources')).toMatch(/With `resources` empty or missing, leave `links` out/);
  });

  it('the other-passages section says the same, so naming an Old Testament verse does not ask for a link', () => {
    const other = section('## Other passages');
    expect(other).toMatch(/\bonly when a resource in `resources` can open it\b/);
    expect(other).toMatch(/\bwith `resources` empty or missing, leave `links` out\b/i);
  });

  it('the Old Testament bullet of the links section is held to the same rule', () => {
    const links = section('## Links to his study resources');
    expect(links).toMatch(/text a New Testament writer quotes, link it, but only when a resource in `resources` can open it/);
  });
});

// mw-5r3p30.770: the example work-not-ticked (resources empty) missed 1 of 3 on 2026-10-26: the answer carried a verse link (1 John 4:9) beside the verse it named.
// The empty-`resources` rule sat in the third paragraph, after a verse bullet that says a New Testament verse opens in the Reader, so it was read as optional.
describe('the empty-`resources` rule leads the links section (mw-5r3p30.770)', () => {
  const links = section('## Links to his study resources');
  const rule = /With `resources` empty or missing, leave `links` out, except a setting link/g;

  it('is stated once, before the kinds of link are listed', () => {
    expect(links.match(rule)).toHaveLength(1);
    expect(links.search(rule)).toBeLessThan(links.indexOf('- `kind` `word`'));
  });

  it('says a verse named in the answer is no reason for a link, even a New Testament one', () => {
    const lead = links.slice(0, links.indexOf('- `kind` `word`'));
    expect(lead).toMatch(/a verse you name in `answer` is not a reason for a `verse` link/);
  });
});

// mw-fi2wq9i.61: works-commentary-at-the-passage missed 1 of 3 with no link at all: its `resources` is empty, and the rule above excepted every link that needs none but `work`.
describe('the empty-`resources` rule excepts every link kind that needs no resource (mw-fi2wq9i.61)', () => {
  // mw-fi2wq9i.64: the kinds are read from the answer schema, so a new one is asked of the exceptions line without anyone listing it here.
  const schema = JSON.parse(readFileSync('grinds/bible-talk.answer.schema.json', 'utf8')) as {
    properties: { links: { items: { anyOf: { properties: { kind: { const: string } } }[] } } };
  };
  // The two kinds only a study resource can open: every other kind must be excepted.
  const needResource = ['word', 'verse'];
  const needNoResource = schema.properties.links.items.anyOf.map((link) => link.properties.kind.const).filter((kind) => !needResource.includes(kind));
  const lead = section('## Links to his study resources').split('- `kind` `word`')[0];
  const excepted = /With `resources` empty or missing, leave `links` out, except ([^:]*):/.exec(lead)?.[1] ?? '';

  it('reads the kinds from the schema: an empty or short read cannot pass', () => {
    expect(needNoResource).toEqual(expect.arrayContaining(['setting', 'map', 'sermon', 'find-sermon', 'work', 'paradigm', 'copy', 'share']));
  });

  it.each(needNoResource)('excepts a %s link', (kind) => {
    expect(excepted).toMatch(new RegExp(`(^|[ ,])${kind}([ ,]|$)`));
  });

  it('names no exception for a word or a verse link, which only a resource can open', () => {
    expect(excepted).not.toMatch(/\b(word|verse)\b/);
  });
});

// mw-fi2wq9i.61: hebrew-learner-level missed 2 of 3: asked about the article he is learning, the tutor said what it means and never named it.
describe('an idea he is learning is named (mw-fi2wq9i.61)', () => {
  it('says to name it, for the Greek ladder and the Hebrew one', () => {
    const level = section('## Teaching at his level');
    expect(level).toMatch(/Asked about an idea he is learning \(`frontier`, or `learning:` after `ladder:` in `learner`\), name it/);
  });
});
