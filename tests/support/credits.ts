// What the credits test checks besides "every dependency is credited" (mw-vtjxh4.12): credits follow removals.
//  - A credit has a kind, its ATTRIBUTION.md section. The sections in PACKAGE_SECTIONS list npm packages, each in `backticks`; every
//    such package must still be in package.json (dependencies or devDependencies). The other sections (texts, type, services,
//    ideas, tools) are not packages: their backticks (a licence file, a subpath) are left alone.
//  - Every font file and every shipped data file (public/, the maps' index and places in src/maps/data and the timeline's files in src/timeline/data) is named by a credit (bundledFiles: which credit each one needs).
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { OT_BOOKS } from '../../src/data/books';

export interface CreditSection {
  title: string | null;
  entries: string[];
}

export const PACKAGE_SECTIONS = ['Libraries the app runs on'];

/** `voice-kit/speech` is the package voice-kit; `@bsv/sdk/primitives` is @bsv/sdk. */
export function packageOf(token: string): string {
  const parts = token.split('/');
  return token.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

/** Every package that a credit of a package section names, once, in order. */
export function creditedPackages(sections: CreditSection[]): string[] {
  const names: string[] = [];
  for (const section of sections) {
    if (section.title === null || !PACKAGE_SECTIONS.includes(section.title)) continue;
    for (const entry of section.entries) {
      for (const m of entry.matchAll(/`([^`]+)`/g)) {
        const name = packageOf(m[1]);
        if (!names.includes(name)) names.push(name);
      }
    }
  }
  return names;
}

/** The packages that credits name and `installed` (dependencies and devDependencies) no longer holds. */
export function stalePackages(sections: CreditSection[], installed: string[]): string[] {
  return creditedPackages(sections).filter((name) => !installed.includes(name));
}

export interface BundledFile {
  path: string;
  /** a word of the credit that must appear in ATTRIBUTION.md (case and hyphens ignored); undefined = no rule knows this file */
  credit: string | null | undefined;
}

const FONT = /\.(woff2?|ttf|otf)$/i;
// fontsource names a file <family>-<subset>-<weight>-<style>.woff2
const FAMILY = /^(.+?)-(?:greek-ext|greek|hebrew|latin-ext|latin|cyrillic-ext|cyrillic|vietnamese)-\d+-(?:normal|italic)\.\w+$/;

function walk(root: string, dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) out.push(...walk(root, path));
    else out.push(path);
  }
  return out;
}

function creditFor(path: string): string | null | undefined {
  if (path.startsWith('src/fonts/')) {
    const file = path.slice('src/fonts/'.length);
    if (!FONT.test(file)) return null; // a licence text, not a font
    return (FAMILY.exec(file)?.[1] ?? file.replace(FONT, '')).replace(/-/g, ' ');
  }
  if (path.startsWith('src/maps/data/places/')) return 'TIPNR'; // STEPBible's TIPNR, a file of the places of each book (scripts/places-build.ts), credited in the TBESG bullet
  if (path.startsWith('src/timeline/data/')) return 'Theographic'; // Theographic's events and people, compacted with our corrections (scripts/timeline-import.ts, docs/timeline.md)
  if (path === 'src/maps/data/logosatlas.json') return 'Logos Atlas'; // the ids, titles and passages of the Logos Atlas's maps, so a link can name one (docs/maps.md), credited in the Logos bullet
  if (path.startsWith('src/maps/data/')) return 'Bible Mapper'; // the compacted index of Bible Mapper's maps and the chapters they belong to (scripts/maps-build.ts)
  if (path === 'public/data/lexicon.json') return 'TBESG';
  if (path === 'public/data/lexicon-hbo.json') return 'TBESH'; // the Hebrew lemmas, with TBESH's glosses (scripts/data-build-ot.ts)
  if (OT_BOOKS.some((b) => path.startsWith(`public/data/${b.code}/`))) return 'Berean Standard Bible'; // the Old Testament: the Berean tables, whose English the Majority Standard Bible's Old Testament is
  if (path === 'public/data/frequency-hbo.json') return 'Berean Standard Bible';
  // the blog popup's small file of a chapter's English (scripts/verses-build.ts): the Old Testament's is the Berean Standard Bible's, the New Testament's the Majority Standard Bible's (the last rule below)
  if (OT_BOOKS.some((b) => path.startsWith(`public/data/verses-${b.code}-`))) return 'Berean Standard Bible';
  // the Septuagint (mw-u2w5klk.10, scripts/data-build-lxx.ts): Swete's Greek with its licence and README beside it; the lemmas' glosses are TBESG's; the notes are ours
  if (path === 'public/data-lxx/lexicon-grc-lxx.json') return 'TBESG';
  if (path === 'public/data-lxx/README.md' || path === 'public/data-lxx/LICENSE-swete.txt' || path === 'public/data-lxx/README-swete.md') return null; // notices, not data (the last two are eliranwong's own)
  if (path.startsWith('public/data-lxx/')) return 'Swete'; // the chapters and index.json: Swete's Septuagint
  if (path.startsWith('public/data/audio/msb-david/')) return 'streamed from openbible.com'; // the recorded voice's verse timings (src/data/audioTimings.ts): our forced alignment of the publisher's MP3s, which are streamed and never in the repo; credited in the Recording bullet
  if (path.startsWith('public/data/')) return 'Majority Standard Bible';
  if (path.startsWith('public/lemma-forms/')) return 'Majority Standard Bible'; // the forms of each lemma the text uses, made from the chapters (scripts/build-lemma-forms.mjs)
  if (path.startsWith('public/sounds/')) return 'eSpeak NG'; // the clips of a one-letter Greek word's sound, made by eSpeak NG (scripts/sounds-build.sh)
  if (path.startsWith('public/sounds-trial/')) return null; // trial clips of other voices, credited on the listening page itself (public/sounds-trial.html), not on About: no screen uses them
  if (path.startsWith('public/sermons/spurgeon-ccel/')) return 'Spurgeon'; // the sermon index's book files (scripts/sermons-build.ts): rows of CCEL's Spurgeon source, facts only; one rule for each bundled source
  if (path.startsWith('public/sermons/henry-sermons/')) return 'Matthew Henry'; // rows of the Internet Archive's scans of Henry's sermons (sermon-index sources/henry-sermons), facts only
  if (path.startsWith('public/sermons/clarkson-works/')) return 'Clarkson'; // rows of the Internet Archive's scans of David Clarkson's Practical Works, Nichol edition (sermon-index sources/clarkson-works): titles, passages and page links, facts only
  if (path.startsWith('public/sermons/lifebible-ttb/')) return 'Life Bible Ministry'; // rows of Pastor Paul LeBoutillier's Through the Bible (sermon-index sources/lifebible-ttb): titles, passages, page links and YouTube ids, facts only
  if (path.startsWith('public/sermons/biblethinker/')) return 'Bible Thinker'; // rows of Mike Winger's teachings (his book series and others that name a passage) on biblethinker.org (sermon-index sources/biblethinker): titles, passages, post links and YouTube ids, facts only
  if (path.startsWith('public/sermons/allennolan/')) return 'Allen Nolan'; // rows of Pastor Allen Nolan's book playlists on his YouTube channel @allennolan (sermon-index sources/allennolan, read through YouTube's Data API): titles, passages, dates and watch links, facts only
  if (path.startsWith('public/sermons/greg-laurie-logos/')) return 'Greg Laurie Sermon Archive'; // rows of his Logos archive (sermon-index sources/greg-laurie-logos): titles, passages and ref.ly links, facts only
  if (path.startsWith('public/sermons/jd-greear-logos/')) return 'J. D. Greear Sermon Archive'; // likewise
  if (path.startsWith('public/sermons/skip-heitzig-logos/')) return 'Skip Heitzig Sermon Archive'; // likewise
  if (path.startsWith('public/sermons/spurgeon-sermon-notes-logos/')) return 'Spurgeon\'s My Sermon Notes'; // rows of his Logos copy of Spurgeon's My Sermon Notes (sermon-index sources/spurgeon-sermon-notes-logos), facts only
  if (path.startsWith('public/sermons/wesley-logos/')) return 'John Wesley\'s sermons'; // likewise
  if (path.startsWith('public/sermons/whitefield-logos/')) return 'George Whitefield\'s sermons'; // likewise
  if (path.startsWith('public/sermons/moody-logos/')) return 'D. L. Moody\'s sermons'; // likewise
  // batch 3 (mw-qtu3zvz.20); piper-logos, bunyan-logos and jimmy-evans-logos have no book file (their rows name no passage), the rules are for the form
  if (path.startsWith('public/sermons/augustine-logos/')) return 'Augustine\'s sermons'; // likewise
  if (path.startsWith('public/sermons/chrysostom-logos/')) return 'John Chrysostom\'s homilies'; // likewise
  if (path.startsWith('public/sermons/piper-logos/')) return 'John Piper\'s sermons'; // likewise
  if (path.startsWith('public/sermons/bunyan-logos/')) return 'John Bunyan\'s last sermon'; // likewise
  if (path.startsWith('public/sermons/charles-wesley-logos/')) return 'Charles Wesley\'s sermons'; // likewise
  if (path.startsWith('public/sermons/jimmy-evans-logos/')) return 'Jimmy Evans Sermon Archive'; // likewise
  // batch 4 (mw-qtu3zvz.24); kuyper-logos, worlds-great-sermons-logos, mcpherson-logos and strong-logos have no book file (their rows name no passage), the rules are for the form
  if (path.startsWith('public/sermons/shedd-logos/')) return 'Shedd\'s sermons'; // likewise
  if (path.startsWith('public/sermons/burroughs-logos/')) return 'Burroughs\'s sermons'; // likewise
  if (path.startsWith('public/sermons/keach-logos/')) return 'Keach\'s sermons'; // likewise
  if (path.startsWith('public/sermons/maclaren-logos/')) return 'Maclaren\'s sermons'; // likewise
  if (path.startsWith('public/sermons/kuyper-logos/')) return 'Kuyper\'s Rooted & Grounded'; // likewise
  if (path.startsWith('public/sermons/broadus-logos/')) return 'Broadus\'s Sermons'; // likewise
  if (path.startsWith('public/sermons/worlds-great-sermons-logos/')) return 'The World\'s Great Sermons'; // likewise
  if (path.startsWith('public/sermons/princeton-sermons-logos/')) return 'Princeton Sermons'; // likewise
  if (path.startsWith('public/sermons/mcpherson-logos/')) return 'McPherson\'s Healing Sermons'; // likewise
  if (path.startsWith('public/sermons/strong-logos/')) return 'Strong\'s Philosophy and Religion'; // likewise
  // batch 5 (mw-qtu3zvz.26); eyton-logos, chapin-logos, pope-logos and smale-logos have no book file (their rows name no passage), the rules are for the form
  if (path.startsWith('public/sermons/sedgwick-logos/')) return 'Sedgwick\'s sermons'; // likewise
  if (path.startsWith('public/sermons/moberly-logos/')) return 'Moberly\'s Sermons on the Beatitudes'; // likewise
  if (path.startsWith('public/sermons/eyton-logos/')) return 'Eyton\'s The Beatitudes'; // likewise
  if (path.startsWith('public/sermons/chapin-logos/')) return 'Chapin\'s Discourses on the Beatitudes'; // likewise
  if (path.startsWith('public/sermons/watson-logos/')) return 'Watson\'s sermons on the Beatitudes'; // likewise
  if (path.startsWith('public/sermons/pope-logos/')) return 'Pope\'s The Inward Witness'; // likewise
  if (path.startsWith('public/sermons/smale-logos/')) return 'Smale\'s The Pentecostal Blessing'; // likewise
  if (path.startsWith('public/sermons/wi-evans-logos/')) return 'W. I. Evans\'s This River Must Flow!'; // likewise
  if (path.startsWith('public/sermons/calvin-pt-logos/')) return 'Calvin\'s sermons in Portuguese'; // likewise
  // batch 6 (mw-qtu3zvz.31); every one has book files
  if (path.startsWith('public/sermons/evangelistic-sermon-outlines-logos/')) return 'Sermon Outlines: Evangelistic'; // likewise
  if (path.startsWith('public/sermons/sermon-outlines-for-growing-christians-logos/')) return 'Sermon Outlines: for Growing Christians'; // likewise
  if (path.startsWith('public/sermons/sermon-outlines-for-seekers-logos/')) return 'Sermon Outlines: for Seekers'; // likewise
  if (path.startsWith('public/sermons/sermon-outlines-for-special-days-logos/')) return 'Sermon Outlines: for Special Days'; // likewise
  if (path.startsWith('public/sermons/sermon-outlines-on-1-corinthians-logos/')) return 'Sermon Outlines: on 1 Corinthians'; // likewise
  if (path.startsWith('public/sermons/sermon-outlines-on-acts-logos/')) return 'Sermon Outlines: on Acts'; // likewise
  if (path.startsWith('public/sermons/sermon-outlines-on-christian-living-logos/')) return 'Sermon Outlines: on Christian Living'; // likewise
  if (path.startsWith('public/sermons/sermon-outlines-on-ephesians-logos/')) return 'Sermon Outlines: on Ephesians'; // likewise
  if (path.startsWith('public/sermons/sermon-outlines-on-galatians-ephesians-philippians-colossians-logos/')) return 'Sermon Outlines: on Galatians-Ephesians-Philippians-Colossians'; // likewise
  if (path.startsWith('public/sermons/sermon-outlines-on-romans-logos/')) return 'Sermon Outlines: on Romans'; // likewise
  if (path.startsWith('public/sermons/sermon-outlines-on-the-gospels-logos/')) return 'Sermon Outlines: on the Gospels'; // likewise
  if (path.startsWith('public/sermons/sermon-starters-volume-1-logos/')) return 'Sermon Starters, vol 1'; // likewise
  if (path.startsWith('public/sermons/sermon-starters-volume-2-logos/')) return 'Sermon Starters, vol 2'; // likewise
  if (path.startsWith('public/sermons/sermon-starters-volume-3-logos/')) return 'Sermon Starters, vol 3'; // likewise
  if (path.startsWith('public/sermons/sermon-starters-volume-4-logos/')) return 'Sermon Starters, vol 4'; // likewise
  if (path.startsWith('public/sermons/sermon-starters-volume-5-logos/')) return 'Sermon Starters, vol 5'; // likewise
  if (path.startsWith('public/themes/themes-tcr1934/')) return 'Thompson'; // the theme index's book files (scripts/sermons-build.ts): topics, part labels and passages of CrossWire's TCR module (Thompson's 1934 subject index), facts only
  if (path.startsWith('public/themes/themes-torrey/')) return 'Torrey'; // the same of CrossWire's Torrey module (R. A. Torrey's New Topical Textbook, 1897)
  if (path === 'public/themes/index.json') return 'Thompson'; // the index of the theme sources: each one's licence line and credit (each source has its own rule above)
  if (path === 'public/sermons/index.json') return 'Spurgeon'; // the index of the sources: each one's licence and credit, so it needs the credit of every source it lists (each source has its own rule above; the Spurgeon credit is the one it is checked against)
  if (path.startsWith('public/xrefs/')) return 'CrossReferences.org'; // the cross-references a book and their index (scripts/xrefs-build.ts, docs/data.md 'Cross-references'): CrossReferences.org's phrases and passages; OpenBible.info's votes, credited in a bullet of their own, only order them
  if (path.startsWith('public/pictures/')) return 'Claude Code'; // the memory pictures: drawn by Claude Code, credited as a tool
  // the app's own: the lamp icon (also Claude Code's drawing), the changelog mw next writes, the letter-sounds listening page (its clips are credited above) and the blog's dark stylesheet (blog-dark.css, ours: it sets the Source theme's own custom properties and borrows none of its code)
  if (/^public\/(icon\.svg|icon-\d+\.png|changelog\.json|sounds-trial\.html|blog-dark\.css)$/.test(path)) return null;
  return undefined;
}

/**
 * Every font file (src/fonts) and everything the app ships from public/ with the credit it needs. A new directory under public/
 * or a new kind of file has no rule: uncreditedFiles lists it until a rule here and an entry in ATTRIBUTION.md exist.
 */
export function bundledFiles(root: string, opts: { extra?: string[] } = {}): BundledFile[] {
  const paths = [...walk(root, 'src/fonts'), ...walk(root, 'public'), ...walk(root, 'src/maps/data'), ...walk(root, 'src/timeline/data'), ...(opts.extra ?? [])];
  return paths.map((path) => ({ path, credit: creditFor(path) })).filter((f) => f.credit !== null);
}

const fold = (s: string): string => s.toLowerCase().replace(/-/g, ' ');
const namesCredit = (foldedText: string, credit: string): boolean =>
  new RegExp(`(^|[^a-z0-9])${fold(credit).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9])`).test(foldedText);

/** The files whose credit ATTRIBUTION.md's plain text does not name, written as 'path (credit: x)' or 'path (no credit rule)'. */
export function uncreditedFiles(files: BundledFile[], creditsText: string): string[] {
  const text = fold(creditsText);
  const missing: string[] = [];
  for (const f of files) {
    if (f.credit === undefined || f.credit === null) missing.push(`${f.path} (no credit rule: add one in tests/support/credits.ts and an entry in ATTRIBUTION.md)`);
    else if (!namesCredit(text, f.credit)) missing.push(`${f.path} (credit: ${f.credit})`);
  }
  return missing;
}
