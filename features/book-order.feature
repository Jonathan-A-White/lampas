Feature: Book order, in Settings and by a long press on the Reader's title
  The order Choose a book lists the Old Testament in, Christian (Genesis to Malachi) or Jewish (Torah, Nevi'im, Ketuvim), is a setting, Settings > Reading > Book order, beside Verse numbers; both are
  Christian until he chooses. Choose a book no longer has a toggle: it lists the books in the order the setting holds. A long press on the Reader's title ("Romans 8" with its arrow) switches the book order
  without opening Choose a book and says which is on; a tap still opens Choose a book. Verse numbers are never touched by it. A hold on the place line at the foot still copies the whole chapter. (mw-fnvjof.17.385)

  Scenario: A fresh install shows Christian for Book order and for Verse numbers
    Given Lampas is opened with nothing saved
    When he opens Settings > Reading
    Then "Book order" is set to "Christian"
    And "Verse numbers" is set to "Christian"

  Scenario: Choose a book has no Christian | Jewish toggle and lists the books in Christian order
    Given Lampas is opened with nothing saved
    When he taps the Reader's title
    Then Choose a book is open
    And Choose a book has no Christian or Jewish toggle
    And Choose a book lists Genesis first and Malachi before Matthew

  Scenario: A long press on the Reader's title switches the book order without opening Choose a book
    Given Lampas is opened with nothing saved
    When he long presses the Reader's title
    Then a toast says "Jewish book order"
    And Choose a book is not open
    When he opens Settings > Reading
    Then "Book order" is set to "Jewish"
    And "Verse numbers" is set to "Christian"

  Scenario: Choose a book lists the Tanakh's parts when the book order is Jewish
    Given Lampas is opened with nothing saved
    And he has long pressed the Reader's title
    When he taps the Reader's title
    Then Choose a book lists the headings "Torah (Law)", "Nevi'im (Prophets)", "Ketuvim (Writings)" and "New Testament", and Chronicles before Matthew
    And Choose a book has no Christian or Jewish toggle

  Scenario: A second long press on the Reader's title switches back to Christian
    Given Lampas is opened with nothing saved
    And he has long pressed the Reader's title
    When he long presses the Reader's title
    Then a toast says "Christian book order"
    And Choose a book is not open

  Scenario: A hold on the place line still copies the whole chapter
    Given Lampas is opened on Romans 8 with Turn pages
    When he holds the place line
    Then the phone's clipboard holds the line "— Romans 8 (MSB)"
    And a toast says "Copied Romans 8"
    And the book order is still Christian
