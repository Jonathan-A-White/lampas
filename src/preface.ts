// src/preface.ts — what the Preface page says (mw-5r3p30.125): a few plain paragraphs about the text Lampas reads, and the sources it
// links to. It holds only what we chose (the Greek and Hebrew texts, the English, the sources); what the app does is Help's (src/help.ts, mw-5r3p30.823).
// The rule, and what a test holds: docs/PREFACE.md.
// Every address here was fetched and answered 200 before it went in (the story's closing comment lists each one).

/**
 * Which Greek Lampas shows (docs/greek-edition.md, made by `npm run greek:edition`, mw-5r3p30.136): the table's Greek was compared word by word with
 * both editions, and a test holds this line to that file's verdict. The 2026 changes are data/rp2026-overlay.json (mw-9ji6ek0.2): laid on the Greek,
 * or already read so in the 2005 edition. docs/PREFACE.md: this page holds the text, never the app.
 */
export const PREFACE_EDITION_LINE =
  'The Majority Standard Bible’s table does not say which edition its Greek is, so we compared it word by word with both. It is the 2005 edition: where the 2018 edition, which Robinson recommends in its place, changes a word’s accents or capitals, the Greek in Lampas has the 2005 reading, so the 2018 changes are not applied. Over the 2005 Greek we lay the 2026 changes, the few places where the Robinson-Pierpont 2026 text words a verse differently from 2018: Matthew 26:29, Philemon 1:1 and Revelation 13:14 read the 2026 way, and Romans 13:9 and Revelation 11:16 already did in 2005. Only Philemon 1:1 changes what the English says, the two names swapping places, so there Lampas can set an English of its own beside the Majority Standard Bible’s, made for Lampas by an AI model (Claude, by Anthropic) and marked as from the 2026 Greek; it is no published translation. Both editions are public domain.';

/** Where the variant readings come from (docs/greek-edition.md, mw-9ji6ek0.4): the 2018 edition's apparatus, laid on the Greek. */
export const PREFACE_VARIANTS_LINE =
  'The variant readings that can be shown beside the Greek are those of the Robinson-Pierpont 2018 edition with its apparatus, which records where the Byzantine manuscripts divide and where the Nestle-Aland text and the Editio Critica Maior read otherwise. Any one of those readings can be read in the Greek in place of the text’s own, or the whole text can be read as the Byzantine text, Nestle-Aland or the Editio Critica Maior (where its apparatus gives it) reads. The short English beside a reading is the Majority Standard Bible’s own footnote where it gives one, and where it gives none, a word-for-word rendering made for Lampas by an AI model (Claude, by Anthropic); that rendering is no published translation, and it is marked wherever it appears: in italics within a dotted ring beside the text, and by name on a reading’s card. The Strong’s number of each word of a reading is the one the Greek text or the lexicon gives that form or lemma, or, for a form they lack, the one STEPBible’s Translators Amalgamated Greek New Testament (TAGNT, Tyndale House, CC BY 4.0) gives it; where none has the form, the nearest lemma’s number is given and marked as a guess. The Greek of Lampas carries no punctuation, so where a sentence ends, which Diagram uses to draw a whole sentence across verse breaks, is read from the full stops and question marks of that same 2018 edition.';

/** The paragraphs: what the text is and who stands behind it, not an argument. Nothing of the app (docs/PREFACE.md; tests/unit/preface-rule.test.ts). */
export const PREFACE_PARAGRAPHS: string[] = [
  'The Greek you read in Lampas is the Byzantine Textform, edited by Maurice A. Robinson and William G. Pierpont and published in 2005 as The New Testament in the Original Greek. It is the form of the text found in the large majority of surviving Greek manuscripts, so it is often called the Majority text.',
  PREFACE_EDITION_LINE,
  PREFACE_VARIANTS_LINE,
  'Robinson makes the case that this form of the text goes back to the earliest centuries and should be read as the original line of transmission, not as a late revision. Other scholars, who give most weight to the oldest manuscripts, read the evidence differently, and most modern Bibles follow them. Lampas does not settle that question. It tells you which text it uses and points you to the people who wrote about it. Robinson’s essay, The Case for Byzantine Priority, is carried here as it is printed in the appendix of the 2005 edition, and the older article it grew from is linked beneath it.',
  'The English beside the Greek is the Majority Standard Bible, whose New Testament is translated from the same Robinson and Pierpont text. Its footnotes note where the modern critical texts read differently. The Robinson and Pierpont text and the Majority Standard Bible are both public domain. Where a passage is poetry (the Magnificat, the quotations from the Psalms), the lines in the Greek tab are Lampas’s own, borrowed from the English table’s line breaks: each starts at the Greek word its English line starts at, so a break is good, not exact. When a Greek word is asked for its meaning, the answer gives the meanings this English uses for it most, counted by Lampas; where the count cannot say, the STEPBible lexicon’s gloss stays.',
  'The Old Testament is read in the English of the Majority Standard Bible, which there is the Berean Standard Bible, and in the pointed Hebrew and Aramaic of the Westminster Leningrad Codex, word-aligned to it. Both are public domain. The section headings are the Berean Standard Bible’s, with the few we have moved or reworded, each with its reason, listed in data/headings/changes.tsv. The gloss and definition of a Hebrew word are from the STEPBible lexicon, and so is the definition of a Greek word, which is the Abbott-Smith lexicon’s. The parts a Greek word is built from, where we show them, are those the Abbott-Smith lexicon in STEPBible gives, or Lampas’s own notes on the word; a word whose parts no source states is shown with none. Old Testament verses carry the English Bible’s numbers; where the Hebrew Bible numbers a verse otherwise (Malachi 4:1 is 3:19), the Hebrew number is from the versification table of STEPBible’s Tyndale House (CC BY 4.0).',
  'Where an Old Testament book is read in the Septuagint, the Greek is Henry Barclay Swete’s The Old Testament in Greek (Cambridge, 1887 to 1894), which follows Codex Vaticanus, and the English is Sir Lancelot Brenton’s 1844 translation of the Septuagint, in eBible’s 2012 edition with modernised spelling. Brenton translated the Vatican text (the Sixtine Roman edition of 1587, built on Codex Vaticanus), not Swete’s edition, so his English can differ from the Greek shown, and Lampas maps his verses onto Swete’s. The 2012 edition writes Brenton’s old plural “ye” as “you^” (like “you-all”), and Lampas keeps that mark as the edition has it. Both are public domain. The lemma and parsing of each Greek word are Lampas’s own, worked out by the method written up in its docs, and the Septuagint’s chapters and verses are laid on Lampas’s by STEPBible’s TVTMS (CC BY 4.0). Neither Swete nor Brenton has section headings: the ones shown above a Septuagint verse are the Berean Standard Bible’s, put on the verse each heads by that same table, and left out where the table does not say. Neither has lines of poetry: where the Berean Standard Bible sets a verse as poetry, the Septuagint verse that answers it is set in lines too, in the English and in the Greek, borrowed from the Berean’s lines by Lampas’s own proportion of the letters, so a break is approximate.',
  'Sermons are listed against the passage each was preached on. The list holds only facts: a title, the passage, the preacher, the date where it is known, and the address of the page where the sermon is read; no sermon’s words are copied. Charles Haddon Spurgeon’s come from the Christian Classics Ethereal Library’s edition of his sermons (sermons 1 to 3563, preached 1855 to 1892 and printed to 1917), so his words are public domain; the Library asks that its pages be used for personal, educational or non-profit purposes, and each sermon is read there, on its own page. Lampas can also read one of his sermons aloud: the sermon index fetches its words from that page when they are asked for, one page at a time and ten seconds apart as the Library’s robots file asks, leaves out the Library’s introductions and notes, and keeps the words in its own cache; Lampas keeps none of them. Matthew Henry’s sermons (he died in 1714) are listed from the Internet Archive’s scans of the 1830 Miscellaneous Works and the 1847 Complete Works, each linked to the Archive’s page where the sermon begins; the Archive asks that its collections be used for noninfringing purposes. David Clarkson’s sermons (he died in 1686) are listed from the Internet Archive’s scans of the Nichol edition of his Practical Works (Edinburgh, 1864 to 1865), each linked to the Archive’s page where the sermon begins; the same terms of use apply, and nothing of a sermon but its title, its passage and that address is kept. Pastor Paul LeBoutillier’s Through the Bible, the teachings of Life Bible Ministry on every book of the Bible, is listed from the ministry’s own pages, each linked to the page of its teaching and played from the YouTube video that page shows; the site states no terms of use and offers its teaching free of charge, and nothing of a teaching but its title, its passage and its addresses is kept. Mike Winger’s book-by-book series on Bible Thinker (1 Peter, Hebrews, Mark and Romans) is listed the same way, each linked to its post and played from the YouTube video the post shows; the site states no terms of use, and nothing of an episode but its title, its passage, its date and its addresses is kept. Pastor Allen Nolan’s book-by-book preaching is listed from the playlists of his YouTube channel, @allennolan, as YouTube’s Data API gives them, each linked to its video, which plays in Lampas; only a title, a passage, a date and the video’s address are kept. The Martyn Lloyd-Jones Trust (mljtrust.org) holds his sermons, and under every chapter the list has one link to the Trust’s own sermon search for it, opened live when it is tapped; the Trust’s terms forbid building a database of its sermons, so nothing of them is read, copied or kept by Lampas. Sermons of Greg Laurie, J. D. Greear, Skip Heitzig, Charles Haddon Spurgeon (his My Sermon Notes), John Wesley, George Whitefield, D. L. Moody, Augustine of Hippo, John Chrysostom, John Piper, John Bunyan, Charles Wesley, Jimmy Evans, William G. T. Shedd, Jeremiah Burroughs, Benjamin Keach, Alexander Maclaren, Abraham Kuyper, John A. Broadus, Aimee Semple McPherson, A. H. Strong, the Princeton Sermons, Grenville Kleiser’s The World’s Great Sermons, Obadiah Sedgwick, George Moberly, Robert Eyton, E. H. Chapin, Alexander Watson, William Burt Pope, Joseph Smale, W. I. Evans, the eleven books of Sermon Outlines (by Burris Butler, Stephen M. Hooks, J. Michael Shannon, Robert C. Shannon, Ben Merold, C. C. Crawford, Floyd Strater, Sam E. Stone, Marshall W. Hayden and Mark Scott), John G. Butler’s five volumes of Sermon Starters and John Calvin (his Portuguese Sermões sobre Eleição e Reprovação) are listed from the owner’s own copies of their Logos sermon archives and books (Faithlife): only a title, the passage and an address are kept (a list whose sermons name no passage, such as Jimmy Evans’s, stands under no verse), and the address opens the sermon in Logos for someone who owns that archive and for no one else. Under a verse the sermon list also names its themes: the topics that carry the verse, and the sermons preached on a verse that shares a topic; online, a sermon that its source links to a topic from the church’s sermon notes is listed there as well, with a line saying so. The topics and the passages joined to them come from two public-domain indexes, kept as CrossWire’s modules: the subject index of Frank Charles Thompson’s 1934 Bible (the module is called Thompson Chain Topics, keyed and proofed by Paul Houghton), and R. A. Torrey’s New Topical Textbook of 1897. Only a topic’s name, its part labels and its passages are kept; none of either book’s words are copied. The choice of topics is theirs, not Lampas’s and not a preacher’s. The Bible talk is told the same facts for the passage it holds, and may link a sermon from them; it holds no sermon’s words either. Newer sermons, and other sermon lists, come from the sermon index that Jonathan A. White keeps (github.com/Jonathan-A-White/sermon-index), which holds the same facts and, apart from Spurgeon’s sermons fetched on demand as above, nothing of a sermon’s words; each list keeps the credit its own source asks for.',
  'The cross-references, the other passages that bear on a phrase of a verse, are CrossReferences.org’s edition of the Treasury of Scripture Knowledge (CC BY 4.0), chosen because it finds each of the Treasury’s phrases again in the Berean Standard Bible’s own words, the English beside the Hebrew and, as the Majority Standard Bible, beside the Greek, while the votes cast at OpenBible.info (CC BY 4.0) only choose which of a long list come first.',
  'The dates given to the Bible’s events and people are those of Theographic Bible Metadata, open data by Robert Rouse (CC BY-SA 4.0). They are the traditional dates of Floyd Nolen Jones, who builds on Archbishop James Ussher; many scholars date a number of these events differently. Where the data has a clear slip, Lampas corrects its own copy and keeps each correction with its reason and source.',
  'David Guzik’s Enduring Word Bible Commentary (enduringword.com) is linked, never copied, for a chapter whose volume of his Commentaries on the Bible is not in the owner’s own Logos library. Its permissions page says that no permission is needed to link to its resources, so Lampas opens the chapter’s page, at the outline section that holds the verse where it knows the outline (kept as verse numbers only), and keeps none of its words; wherever any of its words are shown they carry the credit the site asks for, unchanged: “(c)1996-present The Enduring Word Bible Commentary by David Guzik - enduringword.com”.',
];

export interface PrefaceLink {
  /** the name the link carries */
  name: string;
  /** one line under it: what you will find there */
  about: string;
  url: string;
  /** a copy of it inside the app (src/Essay.tsx): the entry opens that, and `url` is kept beneath as the original */
  copy?: 'essay';
}

/** Robinson's essay inside the app (mw-5r3p30.138; the 2005 appendix's text since mw-5r3p30.162). */
export const ESSAY_TITLE = 'The Case for Byzantine Priority';
/** The article the journal published in 2001: an earlier form of the essay, which the 2005 release does not cover; linked beneath the copy. */
export const ESSAY_ORIGINAL = { name: 'Original (TC Journal, 2001)', url: 'http://rosetta.reltech.org/TC/vol06/Robinson2001.html' };
/** The appendix of the 2005 edition as the editors' site gives it: the text the app carries. */
export const ESSAY_SOURCE = {
  name: 'Appendix of the 2005 edition (PDF, byzantinetext.com)',
  url: 'https://byzantinetext.com/wp-content/uploads/2016/11/editions-rp-11-appendix.pdf',
};
/** Under the original link, and on the Preface under the entry: what the old page is like (it answers on plain http only, so Chrome calls it Not secure). */
export const ESSAY_ORIGINAL_NOTE = 'An old-format page, small on a phone. It answers only on http, so Chrome shows “Not secure” for it.';
/** The line under the essay's title. */
export const ESSAY_CREDIT = 'Maurice A. Robinson. The appendix of the Robinson-Pierpont 2005 edition (pp. 533 to 586); the essay was first published in TC: A Journal of Biblical Textual Criticism (2001).';
/** What the copy is and why Lampas may carry it: the 2005 edition's own release of its appendix (https://byzantinetext.com/study/editions/robinson-pierpont/). */
export const ESSAY_RELEASE =
  'This is the appendix of the Robinson-Pierpont 2005 edition, set for a phone. The editors wrote in the edition’s copyright notice: “Likewise, we hereby release into the public domain the introduction and appendix which have been especially prepared for this edition.” This text is that appendix, taken from the editors’ own PDF of it. It is not the article the journal published in 2001: Robinson revised the essay for the book, and the wording differs in many places, so the 2001 article, which that release does not cover, is only linked below as the older version. Here the Greek, which the PDF types in Latin letters, is set in Greek letters (without accents, as the PDF’s text has none), the signs for the papyri and the great uncials are letters, a footnote opens under the paragraph that cites it, and the chart is left in the edition.';

/** The sources, the Robinson essay first. Its original is only on an older site that answers on plain http; the app carries a copy. */
export const PREFACE_LINKS: PrefaceLink[] = [
  {
    name: 'Maurice A. Robinson, The Case for Byzantine Priority',
    about: 'His essay on why he holds the Byzantine form of the text to be the original line, as printed in the appendix of the 2005 edition; a copy is carried here.',
    url: ESSAY_ORIGINAL.url,
    copy: 'essay',
  },
  {
    name: 'Robinson and Pierpont, The New Testament in the Original Greek: Byzantine Textform (2005)',
    about: 'The editors’ page for the edition Lampas reads, on byzantinetext.com, with its public domain release.',
    url: 'https://byzantinetext.com/study/editions/robinson-pierpont/',
  },
  {
    name: 'The 2005 edition, a free scan on the Internet Archive',
    about: 'The printed edition with its introduction and appendix, to read or download.',
    url: 'https://archive.org/details/RP2005KoineGreekNTinByzantineTextform',
  },
  {
    name: 'The 2018 edition and both texts, on GitHub',
    about: 'Robinson’s files as the byztxt project keeps them (public domain): the 2018 text and its apparatus of variant readings, which Lampas carries, and the release closest to the 2005 text that we compared the Greek with.',
    url: 'https://github.com/byztxt/byzantine-majority-text',
  },
  {
    name: 'TAGNT, on GitHub',
    about: 'STEPBible’s Translators Amalgamated Greek New Testament (CC BY 4.0), which gives the words of the other editions’ readings their Strong’s numbers where the Greek of Lampas does not have the form.',
    url: 'https://github.com/STEPBible/STEPBible-Data',
  },
  {
    name: 'The 2026 changes to the Greek, listed',
    about: 'Each place where the Robinson-Pierpont 2026 text changes the 2018 wording, and how it is laid on the Greek.',
    url: 'https://github.com/Jonathan-A-White/lampas/blob/main/docs/greek-edition.md',
  },
  {
    name: 'The Majority Standard Bible (majoritybible.com)',
    about: 'The English translation Lampas reads, and its downloads; its footnotes give the critical text’s English for many variant readings. The site has no separate preface.',
    url: 'https://majoritybible.com/',
  },
  {
    name: 'Theographic Bible Metadata, on GitHub',
    about: 'Robert Rouse’s open data on the events, people and places of the Bible (CC BY-SA 4.0), with its notes on where its dates come from.',
    url: 'https://github.com/robertrouse/theographic-bible-metadata',
  },
  {
    name: 'Spurgeon’s sermons, at the Christian Classics Ethereal Library (ccel.org)',
    about: 'The edition of C. H. Spurgeon’s sermons that the sermon list links to, in sixty-three volumes, with the Library’s terms of use.',
    url: 'https://ccel.org/ccel/spurgeon',
  },
  {
    name: 'Matthew Henry’s sermons, at the Internet Archive (archive.org)',
    about: 'The scans of the 1830 Miscellaneous Works and the 1847 Complete Works that the sermon list links to, with the Archive’s terms of use.',
    url: 'https://archive.org/about/terms.php',
  },
  {
    name: 'David Clarkson’s Practical Works, Nichol edition, at the Internet Archive (archive.org)',
    about: 'The scans of the three volumes (1864 to 1865) that the sermon list links to, each row to the page where its sermon begins, with the Archive’s terms of use.',
    url: 'https://archive.org/about/terms.php',
  },
  {
    name: 'Life Bible Ministry’s Through the Bible, by Pastor Paul LeBoutillier (lifebibleministry.com)',
    about: 'The verse-by-verse teachings that the sermon list links to, each with the video its page shows; the site states no terms of use and offers them free.',
    url: 'https://www.lifebibleministry.com/through-the-bible',
  },
  {
    name: 'The Martyn Lloyd-Jones Trust (mljtrust.org)',
    about: 'The Trust’s own sermon search, which the sermon list links to for each chapter; the Trust’s terms forbid copying its sermons into a list, so Lampas only opens its search.',
    url: 'https://www.mljtrust.org/sermons/',
  },
  {
    name: 'Wikipedia, Martyn Lloyd-Jones (en.wikipedia.org)',
    about: 'The list of his published works, from which Lampas takes only the passage each series covers, so the Trust’s row can say a sermon on a chapter is likely; shared under CC BY-SA 4.0.',
    url: 'https://en.wikipedia.org/wiki/Martyn_Lloyd-Jones',
  },
  {
    name: 'Bible Thinker, Mike Winger’s teachings (biblethinker.org)',
    about: 'His series on 1 Peter, Hebrews, Mark and Romans and his other teachings that name a passage, which the sermon list links to, each with the video its post shows; the site states no terms of use.',
    url: 'https://biblethinker.org/mark/',
  },
  {
    name: 'Pastor Allen Nolan’s book-by-book preaching, on YouTube (@allennolan)',
    about: 'The playlists of his channel named by a Bible book and his series on the Olivet Discourse, which the sermon list links to, each with its video; read through YouTube’s Data API.',
    url: 'https://www.youtube.com/@allennolan',
  },
  {
    name: 'Sermon archives and books of Greg Laurie, J. D. Greear, Skip Heitzig, Spurgeon, Wesley, Whitefield, Moody, Augustine, Chrysostom, Piper, Bunyan, Charles Wesley, Jimmy Evans, Shedd, Burroughs, Keach, Maclaren, Kuyper, Broadus, McPherson, Strong, Princeton, The World’s Great Sermons, Sedgwick, Moberly, Eyton, Chapin, Watson, Pope, Smale, W. I. Evans, Calvin, Sermon Outlines and Sermon Starters, in Logos (logos.com)',
    about: 'The Logos sermon archives that the sermon list links to; an archive is listed only when your Library import says you own it, and a link opens its sermon in Logos.',
    url: 'https://www.logos.com',
  },
  {
    name: 'Enduring Word Bible Commentary, by David Guzik (enduringword.com)',
    about: 'David Guzik’s commentary, chapter by chapter, that is linked for a chapter whose volume of his Commentaries on the Bible is not in your Logos library, with its permissions page.',
    url: 'https://enduringword.com/permissions/',
  },
  {
    name: 'Thompson Chain Topics, at CrossWire (crosswire.org)',
    about: 'The SWORD module of the subject index of Frank Charles Thompson’s 1934 Bible, with its terms and the keyer’s notes.',
    url: 'https://crosswire.org/study/fulllibrary.jsp?show=TCR',
  },
  {
    name: 'Torrey’s New Topical Textbook, at CrossWire (crosswire.org)',
    about: 'The SWORD module of R. A. Torrey’s 1897 topical textbook, with its terms.',
    url: 'https://crosswire.org/study/fulllibrary.jsp?show=Torrey',
  },
];
