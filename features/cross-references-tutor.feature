Feature: A card opened from the list of cross-references tells the tutor where it came from (mw-fnvjof.17.433)
  A chip of the cross-references list opens the reference card every reference in Lampas opens (docs/design/cross-references.md 'The peek'). Asked with its ?, that card tells the tutor two facts more:
  the verse the list is of ('Cross-reference from') and the phrase of the verse the open group is about ('Phrase'), and its first suggestion is 'How does Psalm 106:1 bear on Ezra 3:11?'.
  A card opened anywhere else (a tutor's answer, a Share list, a Review question) is as it was. With no licence a card has no ?.

  Scenario: The card of Ps 106:1 opened from group b of Ezra 3:11 offers the question first and sends where it came from
    Given Lampas is opened on Ezra 3 in English with Cross-references On and a licence
    When he taps the letter "b" of verse 11
    And he taps the chip "Ps 106:1"
    And he taps the ? of the reference card
    Then the first suggestion is "How does Psalm 106:1 bear on Ezra 3:11?"
    When he asks "What does it add?"
    Then the tutor was told the facts "Cross-reference from: Ezra 3:11" and "Phrase: He is good; for His loving devotion to Israel endures forever" and "Reference: Psalm 106:1"

  Scenario: A card opened from a tutor's answer sends neither fact and offers what it offered before
    Given a tutor's answer holds the reference "Psalm 106:1" and the phone has a licence
    When he taps the reference "Psalm 106:1"
    And he taps the ? of the reference card
    Then the first suggestion is "What is Psalm 106:1 about?"
    When he asks "What does it add?"
    Then the tutor was told neither "Cross-reference from" nor "Phrase"

  Scenario: Without a licence the card of a chip has no ?
    Given Lampas is opened on Ezra 3 in English with Cross-references On and no licence
    When he taps the letter "b" of verse 11
    And he taps the chip "Ps 106:1"
    Then the reference card is showing and has no ?
