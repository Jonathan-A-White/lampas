Feature: Cross-references with no network (mw-fnvjof.17.432)
  Settings > Reading > Keep on this phone takes each scope's books' cross-reference files with its chapters, whatever the Cross-references setting is (docs/design/cross-references.md
  'Offline and data size'), so the letters work the first time he turns them on with no network. A book whose file is not on the phone reads plain, and nothing is said about it.

  Scenario: A book kept with the setting Off draws its letters when it is turned on with no network
    Given Ezra was kept on this phone with Cross-references Off, its file "/xrefs/ezr.json" with it
    When the network fails and Lampas is opened on Ezra 3 in English with Cross-references On
    Then verse 11 has the letters "a, b, c, d"
    And no error is shown

  Scenario: With no file kept and the network failing, the chapter reads plain
    Given only the chapter Ezra 3 is on this phone, with no cross-reference file
    When the network fails and Lampas is opened on Ezra 3 in English with Cross-references On
    Then verse 11 reads "sang responsively"
    And the file "/xrefs/ezr.json" was asked for and not answered
    And no letter of cross-references is drawn
    And no error is shown
