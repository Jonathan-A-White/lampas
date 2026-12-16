Feature: The letters of cross-references in the Reader's text (mw-fnvjof.17.429)
  With Settings > Reading > Cross-references On, a small raised letter stands before each phrase another passage bears on (docs/design/cross-references.md 'The letters in the
  text'). The book's file is fetched once, by its fingerprint, only while the setting is On. Each letter is a button named for its phrase and its count of passages; a tap fills
  it and washes its phrase (the list's sheet is the next story's). A word keeps its own tap, and a run cut in two by a letter opens the same sheet from either part. The letters
  are the passage's alone: the Verse view's text, the split's dock and a reference card draw none. Where each letter stands is proven by tests/unit/xrefs-letters.test.ts, the
  layout by tests/e2e/cross-references-letters.spec.ts.

  Scenario: With the setting Off no letter is drawn and no book's file is asked for
    Given Lampas is opened on Ezra 3 in English with Cross-references Off
    Then no letter of cross-references is drawn
    And no request was made to "/xrefs/"

  Scenario: With it On, Ezra 3 asks for its book's file once and verse 11 has four letters
    Given Lampas is opened on Ezra 3 in English with Cross-references On
    Then the file "/xrefs/ezr.json" was asked for once, by its fingerprint
    And verse 11 has the letters "a, b, c, d"
    And the first letter of verse 11 is named "Cross-references: sang responsively, 5 passages"

  Scenario: With the chip unpressed there is no letter
    Given Lampas is opened on Ezra 3 in English with Cross-references On
    When he taps the chip "Refs, cross-references"
    Then no letter of cross-references is drawn

  Scenario: A word keeps its tap, and both parts of a cut run open the same sheet
    Given Lampas is opened on Ezra 3 in English with Cross-references On
    When he taps the word "sang" of verse 11
    Then the word sheet opens on "And they sang responsively"
    When he closes the word sheet
    And he taps the first part of the cut run of verse 11, before the letter
    Then the same word sheet opens on "And they sang responsively"

  Scenario: A tap on a letter fills it and marks its phrase, and a tap on another moves both
    Given Lampas is opened on Ezra 3 in English with Cross-references On
    When he taps the letter "a" of verse 11
    Then the letter "a" of verse 11 is filled and the phrase marked is "sang responsively"
    When he then taps the letter "c" of verse 11
    Then the letter "c" of verse 11 is filled now and the phrase marked is "great shout of praise"
    And the letter "a" of verse 11 is not filled

  Scenario: The Verse view's text draws no letter
    Given Lampas is opened on Ezra 3 in English with Cross-references On
    When he taps the number of verse 11
    Then the Verse view's text draws no letter

  Scenario: The split's dock draws no letter
    Given Lampas is opened on Ezra 3 in Hebrew with Cross-references On and the split open on the English
    Then the passage has letters and the dock has none

  Scenario: A reference card draws no letter
    Given Cross-references is On and a tutor answer says "Read Ezra 3:11 aloud."
    When he taps the link "Ezra 3:11"
    Then the card's text draws no letter
