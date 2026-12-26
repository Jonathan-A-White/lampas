// src/settings/grindText.ts — what the bible-talk grind is told about the settings: the `settings_changes` part of its answer
// schema and the list of keys and values in its instructions, both made from the registry (src/settings/registry.ts).
// `npm run grind:build` (scripts/grind-build.ts) writes them into grinds/; tests/unit/bible-talk-grind.test.ts fails when the
// files and the registry disagree, so a setting added to the registry is not talkable until the build has been run.
import { helpPlain } from './helpText';
import { MAX_CHANGES, SETTINGS, TEXT_MAX, type SettingEntry } from './registry';

/** Where the sermon switches are, as the one line of them in the instructions says it: each switch's own help (SOURCE_HELP) adds that a Logos list needs his import, which the tutor has no use for (mw-qtu3zvz.26: the room for the nine more keys). */
const SOURCE_PLACE_HELP = 'Settings > Study resources > Sermons > Sermon sources.';

/**
 * The one line of all the sermon switches in the instructions (mw-qtu3zvz.31, the Mayor's word after batch 6 took the room: every source cost about 47 bytes of the 10,000 the instructions keep free): the keys are not listed, as the
 * answer schema's own lists of keys carry each `sermons.<id>` by name (settingsChangesSchema, settingLinkSchema), so a new source costs the instructions nothing.
 */
export const SOURCE_FAMILY_KEY = 'sermons.<id>';
/** The key as the instructions say it: a sermon source's switch by the one family key, any other setting by its own. */
export const keySaid = (key: string): string => (key.startsWith('sermons.') ? SOURCE_FAMILY_KEY : key);
const SOURCE_FAMILY_HELP = `A sermon source's On | Off switch: \`sermons.\` and the source's id, each listed by name in the schema's keys (\`sermons.maclaren-logos\`). ${SOURCE_PLACE_HELP}`;

export const SETTINGS_BEGIN = '<!-- settings:begin -->';
export const SETTINGS_END = '<!-- settings:end -->';

/**
 * A choice's values, each with its label up to any subtitle ('Holiness Day by Day: Transformational Thoughts ...' is named by its title); "on" needs no (On). Values next to each other that
 * share a title are said together with it once ("LLS:TICHDD", "LLS:TICHDQ", "LLS:TICHDS" (Today in Christian History)), as the instructions say a thing once (mw-qtu3zvz.3).
 */
const choiceText = (values: readonly { value: string; label: string }[], help = ''): string => {
  const said: { title?: string; values: string[] }[] = [];
  for (const run of runsOf(values)) {
    const title = run.label.split(': ')[0];
    const quoted = run.values.map((v) => `"${v}"`);
    const named = run.values.length > 2 ? `${quoted[0]} to ${quoted[run.values.length - 1]}` : quoted.join(', ');
    // a label the help already names with its colon ('Atkinson Hyperlegible: Very clear') is not said again beside its value (mw-t3xu9a.5)
    const own = run.label.toLowerCase() === run.values[0] || help.includes(title) ? undefined : title;
    const last = said[said.length - 1];
    if (own !== undefined && last?.title === own) last.values.push(named);
    else said.push({ title: own, values: [named] });
  }
  return said.map((s) => (s.title === undefined ? s.values.join(', ') : `${s.values.join(', ')} (${s.title})`)).join(', ');
};

/**
 * The values of a choice in runs, so a label is said once for the values that share it (mw-gdcyf98.28): the three Today in Christian History
 * books are one run, and Volume 1 to Volume 6 of a series whose values count the same way ("LLS:365SPURGEON1" to "LLS:365SPURGEON6") are one run
 * with its label written 'Volume 1 to 6'. A run of two is written out, as a range would not be shorter.
 */
function runsOf(values: readonly { value: string; label: string }[]): { values: string[]; label: string }[] {
  const counted = (v: { value: string; label: string }) => {
    const l = /^(.*?)(\d+)(\D*)$/.exec(v.label);
    const k = /^(.*?)(\d+)$/.exec(v.value);
    return l && k ? { lead: l[1], tail: l[3], head: k[1], at: Number(l[2]), by: Number(k[2]) } : undefined;
  };
  const runs: { values: string[]; label: string; last?: ReturnType<typeof counted>; first?: number }[] = [];
  for (const v of values) {
    const run = runs[runs.length - 1];
    const now = counted(v);
    const last = run?.last;
    if (run && v.label === run.label) run.values.push(v.value);
    else if (run && now && last && now.lead === last.lead && now.tail === last.tail && now.head === last.head && now.at === last.at + 1 && now.by === last.by + 1) {
      run.values.push(v.value);
      run.last = now;
    } else runs.push({ values: [v.value], label: v.label, last: now, first: now?.at });
  }
  return runs.map((run) => {
    const { last, first } = run;
    const counting = last !== undefined && first !== undefined && last.at > first;
    return { values: run.values, label: counting ? `${last.lead}${first} to ${last.at}${last.tail}` : run.label };
  });
}

/**
 * A choice whose values are mostly an earlier setting's (todaysDevotional takes the devotionals Which devotional lists) names that setting
 * instead of listing them again: the instructions carry each long list once (mw-5r3p30.728), while the answer schema still lists every value.
 */
function sharedChoice(entry: SettingEntry): string | undefined {
  const { allowed } = entry;
  if (allowed.kind !== 'choice') return undefined;
  for (const earlier of SETTINGS.slice(0, SETTINGS.indexOf(entry))) {
    if (earlier.allowed.kind !== 'choice') continue;
    const theirs = earlier.allowed.values;
    const same = allowed.values.filter((v) => theirs.some((t) => t.value === v.value && t.label === v.label));
    if (same.length < 5) continue;
    const own = allowed.values.filter((v) => !same.includes(v));
    const notHere = theirs.filter((t) => !allowed.values.some((v) => v.value === t.value));
    const but = notHere.length > 0 ? ` but ${notHere.map((t) => `"${t.value}"`).join(', ')}` : '';
    return `${own.length > 0 ? `${choiceText(own)}, or ` : ''}any value of \`${earlier.key}\`${but}`;
  }
  return undefined;
}

function valueText(entry: SettingEntry, help: string): string {
  const { allowed } = entry;
  if (allowed.kind === 'choice') return sharedChoice(entry) ?? choiceText(allowed.values, help);
  if (allowed.kind === 'text') {
    // a clause of the note the help already says ('a book, a chapter or a verse') is not said again (mw-82lb97i.16)
    const clauses = (allowed.note ?? 'a book, a chapter or a verse; "" for none').split('; ').filter((c) => !help.includes(c));
    return `text, for example "${allowed.example}"${clauses.length > 0 ? ` (${clauses.join('; ')})` : ''}`;
  }
  return `a number from ${allowed.min} to ${allowed.max}, in steps of ${allowed.step}`;
}

/** A setting whose only values are "on" and "off": the instructions say once that it takes those, and the line leaves its Value out. */
const isOnOff = ({ allowed }: SettingEntry): boolean =>
  allowed.kind === 'choice' && allowed.values.length === 2 && allowed.values.some((v) => v.value === 'on') && allowed.values.some((v) => v.value === 'off');

/** The most a setting's help may take of the instructions, in bytes (mw-gdcyf98.2, 400 B; mw-gdcyf98.28, 280 B): a longer help gives way to the setting's hint, which the Value list after it completes. */
export const HELP_MAX_BYTES = 180;

/** The settings whose help the instructions keep whole however long: Weave says what Solid and + Learning show, which its hint does not. */
export const HELP_KEPT: readonly string[] = ['weave'];

/**
 * The settings the instructions say by their hint, not their help, whatever the help's length (mw-82lb97i.16): Which devotional's help ('one of the 37 in your Logos library, Morning and Evening (LLS:20.10.1) to start')
 * only repeats what its Value list says with all 37 named, and that list is the line's bulk; Layout's help only spells out its two values, "Verse by verse" and "Paragraph", which its Value list gives with their labels.
 * Weave's grammar level and Tick boxes (mw-rl10piw.9, to keep the room for a new setting): the first's help names its three values, which its Value list gives with their labels, and the second's adds only what its Off does.
 * In the draw (its help repeats its row, and the Value note names 'all', 'none' and the ids) and the five Today switches (their help only says their hint again with 'Whether') (mw-r9xo1pj.2).
 * New words at and Witnesses (mw-qtu3zvz.24, to make room for the ten sermon switches of batch 4): the first's help repeats its row and its Value list, and the second's only spells out its three values, which its Value list gives with their labels.
 * The Midday and Evening choices, Pronunciation, Set each language on its own, English from the 2026 Greek and Copy: reference (mw-r9xo1pj.36, to make room for the four slot keys): the first's help only says again what its row and Value list say, and the others' only spell out their On and Off and their one value.
 * New words a day and Offer the lessons (mw-qtu3zvz.20, to make room for the six sermon switches of batch 3): the first's help only spells out what its Value list says (0 offers none), and the second's repeats its row, whose On and Off say the rest.
 */
const HINT_ONLY: readonly string[] = ['devotional', 'layout', 'weaveGrammar', 'dailyTicks', 'devotionalDraw', 'dailyReview', 'dailyMemorize', 'dailyPlan', 'dailyPsalms', 'dailyDevotional', 'newWordsADay', 'variantLessonsOffer', 'pickerGrammar', 'variantWitnesses', 'slot.midday.choice', 'slot.evening.choice', 'pronunciationSeparate', 'pronunciation', 'rp2026English', 'copyReference'];

/** A how-to for the person at the phone ('Android: Settings > System > Languages & input > ... add Hebrew.'): the tutor sets a keyboard row, it does not walk him through the phone's own settings (mw-82lb97i.16, to keep room). */
const PHONE_STEPS = /\s*Android: [^.]*\./g;

const bytesOf = (text: string): number => new TextEncoder().encode(text).length;

/** A sentence that says only when a row is drawn ('It shows only while the Weave is not Off.'): the tutor can set a row whether or not it is drawn, and the Settings screen's own `settings` say what is there, so the instructions leave it out (mw-qtu3zvz.3, to keep their room). */
const WHEN_SHOWN = /\s*(?:It shows|Shown)(?: only)? while [^.]*\./g;

/** A sentence of a help that is for the reader alone, about what is on his screen (mw-fi2wq9i.56): the instructions leave it out, so the help is measured, and said, without it. */
const READER_ONLY = /\s*What it has already said in your talks stays in them\./;

const LANGUAGES = /\b(?:English|Greek|Hebrew)\b/g;

/** A key of a Midday or Evening devotional slot (`slot.midday.on`): the instructions say the two slots' keys in one line, each key still in the answer schema's key lists. */
const isSlotKey = (key: string): boolean => key.startsWith('slot.');

/** Two keys of one family, `themes.themes-tcr1934` and `themes.themes-torrey`: the same word before the dot (the switches of a list of sources, one for each source). */
const sameFamily = (a: string, b: string): boolean => a.includes('.') && a.split('.')[0] === b.split('.')[0];

/**
 * The list of keys and values the instructions carry, between the two markers: a setting's help, or its hint when it has no help or its help is longer than HELP_MAX_BYTES.
 * Settings next to each other that say the same but for the language they name (the three voices, the three speeds) are one line (mw-gdcyf98.28), and so are the switches of one family of sources
 * that say the same (themes.*, sermons.*, mw-qtu3zvz.3):
 * their keys and labels together, the words once, with 'that language' where the first named its own.
 */
export function settingsBlock(): string {
  const lines: { keys: string[]; labels: string[]; body: string; same: string; byLanguage?: true }[] = [];
  for (const s of SETTINGS) {
    const plain = s.help ? helpPlain(s.help).replace(READER_ONLY, '') : s.hint;
    const help = (s.hint && (HINT_ONLY.includes(s.key) || (!HELP_KEPT.includes(s.key) && bytesOf(plain) > HELP_MAX_BYTES)) ? s.hint : plain).replace(WHEN_SHOWN, '').replace(PHONE_STEPS, '');
    // a hint, unlike a help, has no closing full stop: the line ends its sentence before its Value (mw-82lb97i.21)
    const body = `${help.replace(/([^.?!])$/, '$1.')}${isOnOff(s) ? '' : ` Value: ${valueText(s, help)}.`}`;
    const same = `${s.label.replace(LANGUAGES, '')}|${body.replace(LANGUAGES, '')}`;
    const last = lines[lines.length - 1];
    if (last && last.same === same && s.label.search(LANGUAGES) >= 0) {
      last.keys.push(s.key);
      last.labels.push(s.label);
      last.byLanguage = true;
      // 'a Greek keyboard' becomes 'a keyboard of that language', not 'a that language keyboard' (mw-82lb97i.21)
      last.body = last.body.replace(/\b(a|an) (English|Greek|Hebrew) (\w+)/g, '$1 $3 of that language').replace(LANGUAGES, 'that language');
    } else if (last && last.body === body && sameFamily(last.keys[0], s.key)) {
      // the switches of two sources of one list that say the same (the two theme lists, the sermon lists) are one line
      last.keys.push(s.key);
      last.labels.push(s.label);
    } else if (isSlotKey(s.key) && lines.some((l) => l.body === body && isSlotKey(l.keys[0]))) {
      // Midday's and Evening's On | Off, and their Which devotional, say the same, and each is one line though the other slot's setting stands between them (mw-r9xo1pj.36)
      const same = lines.find((l) => l.body === body && isSlotKey(l.keys[0])) as (typeof lines)[number];
      same.keys.push(s.key);
      same.labels.push(s.label);
    } else lines.push({ keys: [s.key], labels: [s.label], body, same });
  }
  // the labels of a family line of sermon sources are not said at all (mw-qtu3zvz.24, to keep the room for the ten sources of batch 4): each key names its source ('sermons.maclaren-logos'), so its label said it again;
  // and its help, where they are, is said shorter (mw-qtu3zvz.26: nine more keys took the room the next setting needs)
  for (const l of lines) {
    if (l.keys.length < 4 || !l.keys.every((k) => k.startsWith('sermons.'))) continue;
    l.keys = [SOURCE_FAMILY_KEY];
    l.labels = [];
    l.body = SOURCE_FAMILY_HELP;
  }
  // the labels of the two slots' lines are not said (mw-r9xo1pj.36): each key names its slot ('slot.midday.on'), so its label said it again
  for (const l of lines) if (l.keys.length === 2 && l.keys.every(isSlotKey)) l.labels = [];
  // the labels of a line that says one setting of each language (the three voices, the three speeds, the two keyboards) are its keys said again, so they are not said (mw-qtu3zvz.26)
  return [
    SETTINGS_BEGIN,
    ...lines.map((l) => (l.byLanguage ? `- ${keysOf(l.keys)} — ${l.body}` : l.labels.length === 0 ? `- ${keysOf(l.keys, ',')} — ${l.body}` : `- ${keysOf(l.keys)} — ${l.labels.join(', ')}${/[?!.]$/.test(l.labels[l.labels.length - 1]) ? '' : '.'} ${l.body}`)),
    SETTINGS_END,
  ].join('\n');
}

/** The keys of a line, in backticks; a line of thirty-four sermon switches is joined with a bare comma, to keep the room (mw-qtu3zvz.26). */
const keysOf = (keys: readonly string[], between = ', '): string => keys.map((k) => `\`${k}\``).join(between);

/** `instructions` with the text between its two markers replaced by the registry's list. */
export function withSettingsBlock(instructions: string): string {
  const from = instructions.indexOf(SETTINGS_BEGIN);
  const to = instructions.indexOf(SETTINGS_END);
  if (from < 0 || to < from) throw new Error(`the instructions need ${SETTINGS_BEGIN} and ${SETTINGS_END}`);
  return instructions.slice(0, from) + settingsBlock() + instructions.slice(to + SETTINGS_END.length);
}

/**
 * A grind's instructions read from a directory of parts (grinds/<kind>.instructions/NNN-<section>.md, in name order): each part but the last
 * loses its trailing newlines and one blank line goes between them, as the mill joins them (millwright mw-skwocd.7, joinGrindParts).
 */
export function joinGrindParts(parts: readonly string[]): string {
  return parts.map((part, i) => (i < parts.length - 1 ? part.replace(/\n+$/, '') : part)).join('\n\n');
}

type Json = Record<string, unknown>;

function valueSchema({ allowed }: SettingEntry): Json {
  if (allowed.kind === 'choice') return { type: 'string', enum: allowed.values.map((v) => v.value) };
  if (allowed.kind === 'text') return { type: 'string', maxLength: TEXT_MAX };
  return { type: 'number', minimum: allowed.min, maximum: allowed.max };
}

function changeSchema(entry: SettingEntry): Json {
  const value = valueSchema(entry);
  return {
    type: 'object',
    additionalProperties: false,
    required: ['key', 'value'],
    properties: { key: { const: entry.key }, value },
  };
}

/** The `settings_changes` property of the answer schema: a list of changes, each one setting with the values it allows. */
export function settingsChangesSchema(): Json {
  return {
    description:
      'The settings he asked to change, each applied at once by the app. Only when he asked for the change in words, never on your own; only the keys and values the instructions list; leave it out when he asked for no change.',
    type: 'array',
    minItems: 1,
    maxItems: MAX_CHANGES,
    items: { anyOf: SETTINGS.map(changeSchema) },
  };
}

/** The `links` kind that names a setting (mw-5r3p30.502): its `key` is one of the registry's, so the tutor cannot link a setting that is not there. */
export function settingLinkSchema(): Json {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['kind', 'key'],
    properties: {
      kind: { const: 'setting' },
      key: {
        description: 'The key of the setting, exactly as the instructions list it.',
        type: 'string',
        enum: SETTINGS.map((s) => s.key),
      },
    },
  };
}

/** `schema` with its `settings_changes` property and the setting kind of its `links` set to the registry's. */
export function withSettingsChanges(schema: Json): Json {
  const properties: Json = { ...(schema.properties as Json), settings_changes: settingsChangesSchema() };
  const links = properties.links as Json | undefined;
  if (links) {
    const items = links.items as Json;
    const others = (items.anyOf as Json[]).filter((v) => ((v.properties as Json).kind as Json).const !== 'setting');
    properties.links = { ...links, items: { ...items, anyOf: [...others, settingLinkSchema()] } };
  }
  return { ...schema, properties };
}

const INLINE_MAX = 140;

const inline = (value: unknown): string => {
  if (Array.isArray(value)) return value.length === 0 ? '[]' : `[${value.map(inline).join(', ')}]`;
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value);
    return entries.length === 0 ? '{}' : `{ ${entries.map(([k, v]) => `${JSON.stringify(k)}: ${inline(v)}`).join(', ')} }`;
  }
  return JSON.stringify(value);
};

/** The schema file's layout: two spaces, and any array or object that fits in a line is written on one. */
export function formatJson(value: unknown, depth = 0): string {
  const short = inline(value);
  if (typeof value !== 'object' || value === null || depth * 2 + short.length <= INLINE_MAX) return short;
  const pad = ' '.repeat((depth + 1) * 2);
  const end = ' '.repeat(depth * 2);
  if (Array.isArray(value)) return `[\n${value.map((v) => pad + formatJson(v, depth + 1)).join(',\n')}\n${end}]`;
  const lines = Object.entries(value).map(([k, v]) => `${pad}${JSON.stringify(k)}: ${formatJson(v, depth + 1)}`);
  return `{\n${lines.join(',\n')}\n${end}}`;
}
