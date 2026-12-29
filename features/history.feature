Feature: Every place he opens is recorded, with its heading and how long he stayed
  Lampas History keeps a stop for each place he jumps to (src/history/recorder.ts): a chapter turned from it is a visit of the same stop, and the phone's own Back moves 'here'
  without adding one. Closing a sheet, the Verse view or Settings is no move at all. The chapter is always drawn before anything is written about it.

  Scenario: A place picked and one a talk link opens make two stops, and the phone's Back goes back along them
    Given Lampas is opened on Romans 8
    When he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    And he goes back with the phone
    Then History holds 2 stops
    And here is Genesis 1

  Scenario: Closing a sheet, the Verse view or Settings with the phone's Back adds no stop
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    When he opens the chapter picker and goes back with the phone
    And he opens the Verse view of verse 2 and goes back with the phone
    And he opens Settings and goes back with the phone
    Then History holds 2 stops
    And here is John 1
    And each stop has 1 visit

  Scenario: Turning through three chapters is one stop with three visits
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    When he turns to the next chapter twice
    Then History holds 1 stop
    And its visits are of Genesis 1, 2 and 3

  Scenario: A stop carries the heading of its chapter, written after the chapter is drawn
    Given Lampas is opened on Romans 8
    When a talk link takes him to John 1
    Then History holds 1 stop
    And its heading is "The Beginning"
    And nothing was written about John 1 before it was drawn

  Scenario: A stop waits for the verses, however late the Reader draws them
    Given Lampas is opened on Romans 8
    And the Reader is slow to read its section headings
    When a talk link takes him to John 1 and the frames go by
    Then nothing was written about John 1
    When the section headings are read
    Then History holds 1 stop
    And its heading is "The Beginning"
    And nothing was written about John 1 before it was drawn

  Scenario: Leaving the Reader before its verses are drawn still writes the stop
    Given Lampas is opened on Romans 8
    And the Reader is slow to read its section headings
    When a talk link takes him to John 1 and the frames go by
    And he opens Settings
    Then History holds 1 stop
    And the section headings are read

  Scenario: A cross-reference records the verse it goes to and the verse he left from
    Given Lampas is opened on John 1 with cross-references on
    When he opens Hebrews 11:3 from the cross-references of verse 10
    Then History holds 1 stop
    And it is Hebrews 11:3, reached by a reference from John 1:10

  Scenario: Go to a verse of the chapter on screen is a stop, and stays 'here' when the picker's sheet has closed
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    When he types Genesis 1:14 in the chapter picker and goes to it
    Then History holds 2 stops
    And here is verse 14 of Genesis 1

  Scenario: Read aloud that runs into the next chapter is one stop, marked listened
    Given Lampas is opened on Romans 8
    And a talk link takes him to John 1
    When the voice reads the last verse of John 1 on into John 2
    Then History holds 1 stop
    And its visits are of John 1 and 2, both listened

  Scenario: The arrows at the foot go back to the verse he left and forward again, and add no stop
    Given Lampas is opened on John 1 with cross-references on
    And he has read there for 11 seconds
    When he opens Hebrews 11:3 from the cross-references of verse 10
    And he taps the arrow "Back to John 1:10"
    Then the Reader shows John 1 with verse 10 glowing and its list of cross-references open again
    When he closes the list and taps the arrow "Forward to Hebrews 11:3"
    Then the Reader shows Hebrews 11 with verse 3 glowing
    And History holds 2 stops

  Scenario: An arrow with nowhere to go is there, and says so
    Given Lampas is opened on Romans 8
    Then the foot has the arrows "Back, nowhere to go" and "Forward, nowhere to go", both dim
    When he taps the arrow "Back, nowhere to go"
    Then the Reader still shows Romans 8

  Scenario: Forward still works after a sheet has been opened and closed
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    When he taps the arrow "Back to Genesis 1"
    And he opens the chapter picker and goes back with the phone
    And he taps the arrow "Forward to John 1"
    Then the Reader shows John 1
    And History holds 2 stops
    And here is John 1

  Scenario: The chip back to a cross-reference and the arrow never lead to different places
    Given Lampas is opened on John 1 with cross-references on
    And he has read there for 11 seconds
    When he opens Hebrews 11:3 from the cross-references of verse 10
    Then the chip and the arrow are both "Back to John 1:10"
    When he chooses Genesis 1 in the chapter picker
    Then the arrow is "Back to Hebrews 11:3" and there is no chip
    When he taps the arrow "Back to Hebrews 11:3"
    Then both are "Back to John 1:10" again

  Scenario: Left before ten seconds by a cross-reference, the chapter the app opened on is still where Back goes
    Given Lampas is opened on John 1 with cross-references on, his last stop being Genesis 1
    When he opens Hebrews 11:3 from the cross-references of verse 10
    Then the chip and the arrow are both "Back to John 1:10"
    When he taps the arrow "Back to John 1:10"
    Then the Reader shows John 1 with verse 10 glowing and its list of cross-references open again

  Scenario: History in Tools draws where he has been and ends at 'You are here', and one tap opens a place
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    When he opens History from Tools
    Then the thread shows Genesis 1 and then John 1, where he is
    When he taps Genesis 1 on the thread
    Then the Reader shows Genesis 1
    And History holds 2 stops
    And here is Genesis 1
    When he goes back with the phone
    Then the thread shows 'You are here' on Genesis 1

  Scenario: With nothing kept, History says in one sentence what will be here
    Given Lampas is opened on Romans 8
    When he opens History from Tools
    Then it says that every place he opens will be drawn here

  Scenario: The Shelf drills from a book to a chapter's visits, opens one in the Reader, and the phone's Back goes back up
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    When he opens History from Tools
    And he chooses the Shelf at the foot
    And he taps the book "John" on the Shelf
    And he taps its chapter 1
    Then History lists 1 visit to John 1, reached from a talk
    When he opens that visit
    Then the Reader shows John 1
    When he goes back with the phone
    Then History lists that visit again
    When he goes back with the phone again
    Then the chapters read of "John" are shown
    When he goes back with the phone once more
    Then the Shelf is shown with no book open

  Scenario: The List finds a place by its heading with a letter missed, and one tap goes there
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    When he opens History from Tools
    And he chooses the List at the foot
    Then the List shows John 1 and then Genesis 1
    When he types "begining" in the search of the List
    Then the List shows John 1 alone
    When he taps John 1 on the List
    Then the Reader shows John 1
    When he goes back with the phone
    Then the search of the List still says "begining"

  Scenario: A search that finds nothing says so and offers to clear it
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    When he opens History from Tools
    And he chooses the List at the foot
    And he types "zzzz" in the search of the List
    Then the List says no place matches "zzzz"
    When he taps "Clear the search"
    Then the List shows Genesis 1 alone

  Scenario: The clock between the arrows shows the last places around 'You are here', and a tap on one goes there
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    When he taps the clock
    Then the recent places are Genesis 1 and then John 1, where he is
    When he taps Genesis 1 among them
    Then the Reader shows Genesis 1
    And the recent places are closed
    And History holds 2 stops
    And here is Genesis 1

  Scenario: History › under the recent places opens History, and the phone's Back returns to the Reader
    Given Lampas is opened on Romans 8
    And a talk link takes him to John 1
    When he taps the clock
    And he taps "History ›"
    Then History is shown
    When he goes back with the phone
    Then the Reader shows John 1
    And the recent places are closed

  Scenario: Escape, the phone's Back and a tap outside each close the recent places
    Given Lampas is opened on Romans 8
    And a talk link takes him to John 1
    Then each of Escape, the phone's Back and a tap outside closes the recent places, leaving him on John 1
    And History holds 1 stop

  Scenario: Holding Back goes to where the sitting started, holding Forward to the end of the branch, and neither adds a stop
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    And he types Genesis 1:14 in the chapter picker and goes to it
    When he holds the arrow "Back to John 1"
    Then the Reader shows Genesis 1
    And History holds 3 stops
    And here is the first stop, Genesis 1
    When he holds the arrow "Forward to John 1"
    Then here is verse 14 of Genesis 1, the end of the branch
    And History still holds 3 stops

  Scenario: Shift and Enter on an arrow does what holding it does
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    And he types Genesis 1:14 in the chapter picker and goes to it
    When he presses Shift and Enter on the arrow "Back to John 1"
    Then here is the first stop, Genesis 1
    When he presses Shift and Enter on the arrow "Forward to John 1"
    Then here is verse 14 of Genesis 1, the end of the branch
    And History holds 3 stops

  Scenario: Talks beside Places lists his past talks, and a tap opens one
    Given Lampas is opened on Romans 8
    And he asked the tutor about John 1 last week
    When he opens History from Tools
    And he chooses Talks at the top of History
    Then Talks lists the talk on John 1
    When he taps that talk in Talks
    Then the talk on John 1 is open with what he asked

  Scenario: A stop where he talked carries a mark that opens the talk, and a stop where he did not carries none
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    And he asks the tutor about John 1 while he is there
    When he opens History from Tools
    Then the thread marks John 1 as talked about, and Genesis 1 not
    When he taps the mark on the thread
    Then the talk on John 1 is open with what he asked

  Scenario: Places and Talks each keep their search when he switches between them
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    And he asked the tutor about John 1 last week
    When he opens History from Tools
    And he chooses the List at the foot
    And he types "genesis" in the search of the List
    And he chooses Talks at the top of History
    And he types "beginning" in the search of Talks
    And he chooses Places at the top of History
    Then the search of the List still says "genesis"
    And the List shows Genesis 1 alone
    When he chooses Talks at the top of History
    Then the search of Talks still says "beginning"

  Scenario: The address of Conversations opens History on Talks
    Given Lampas is opened on Romans 8
    And he asked the tutor about John 1 last week
    When he follows the address of Conversations
    Then History shows Talks with the talk on John 1

  Scenario: The Conversations row in Settings opens History on Talks, and its back button returns to Settings
    Given Lampas is opened on Romans 8
    And he asked the tutor about John 1 last week
    When he taps Conversations in Settings
    Then History shows Talks with the talk on John 1
    When he taps the back button to Settings
    Then Settings is shown again

  Scenario: The split offers History, docks the thread, and remembers it
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    When he taps Split at the foot and chooses History
    Then the dock is History, with John 1 marked "You are here"
    When he closes the dock and taps Split at the foot
    Then the dock comes back as History, with John 1 marked "You are here"

  Scenario: A tap on a docked stop moves the passage, keeps the dock open and moves 'You are here'
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    When he taps Split at the foot and chooses History
    And he taps the docked stop of Genesis 1
    Then the Reader shows Genesis 1
    And the dock is History, with Genesis 1 marked "You are here"
    And History holds 2 stops

  Scenario: A cross-reference followed in the passage adds its stop to the docked thread
    Given Lampas is opened on Romans 8 with cross-references on
    And a talk link takes him to John 1
    And he taps Split at the foot and chooses History
    When he opens the cross-reference of Hebrews 11 from John 1
    Then the dock is History, with Hebrews 11 marked "You are here"
    And the docked thread shows John 1 and Hebrews 11

  Scenario: Shelf and Thread switch in one tap, and a book and a chapter on the docked shelf open the chapter
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    And he taps Split at the foot and chooses History
    When he taps Shelf in the dock
    Then the dock shows the shelf of 66 books
    When he taps Thread in the dock by the same button
    Then the dock is History, with John 1 marked "You are here"
    When he taps Shelf in the dock again
    And he taps the spine of Genesis and then chapter 1
    Then the Reader shows Genesis 1
    And the dock is still History

  Scenario: With History docked the clock goes to 'You are here' and opens nothing
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    And he taps Split at the foot and chooses History
    And he taps Shelf in the dock
    When he taps the clock at the foot
    Then the dock is History, with John 1 marked "You are here"
    And 'You are here' is brought into view and no recent places open

  Scenario: Asked where he read about faith, the tutor reads History only when it asks, and finds it
    Given Lampas is opened on Romans 8 with a stop on Hebrews 11 "By Faith" yesterday
    When he asks the tutor "where was I when I read about faith yesterday?" and it asks for "visited: faith yesterday"
    Then the question goes without any of History
    And the follow-up tells it Hebrews 11 "By Faith" and when he was there

  Scenario: With the switch off the tutor is told only that his history is off
    Given Lampas is opened on Romans 8 with a stop on Hebrews 11 "By Faith" yesterday
    And the switch "Tutor may see History" is turned Off in Settings
    When he asks the tutor "where was I when I read about faith yesterday?" and it asks for "visited"
    Then nothing of History is in any request
    And the follow-up tells it only that his history is off

  Scenario: Downloaded and brought in on an empty phone it is the same history, and bringing it in twice adds nothing
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    When he opens History from Tools
    And he downloads his history from the menu
    Then the file is named by today's date and carries format version 1
    When the phone is left with no history and he brings that file in
    Then History says "Brought in 2 places." and holds the stops of the file
    When he brings the same file in again
    Then it says "Nothing new: your history already has all of that file." and still holds the stops of the file

  Scenario: A newer file, a broken one and one of something else are each refused in a sentence, and nothing changes
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    When he opens History from Tools
    Then bringing in a file of a newer Lampas says "That file is from a newer Lampas, so update this one and bring it in again." and changes nothing
    And bringing in a broken file says "That file is damaged or cut short, so nothing was brought in." and changes nothing
    And bringing in a file of something else says "That file is not a Lampas history, so nothing was brought in." and changes nothing

  Scenario: Deleting a stop in the middle joins the thread, and deleting 'here' moves it to the stop before
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    And he types Genesis 1:14 in the chapter picker and goes to it
    When he opens History from Tools
    And he chooses to delete a stop or a day from the menu
    And he taps John 1 on the thread and deletes that stop
    Then the thread shows Genesis 1 and then Genesis 1:14, where he is, one come from the other
    When he taps Genesis 1:14 on the thread and deletes that stop
    Then the thread shows 'You are here' on Genesis 1
    And History holds 1 stop

  Scenario: Deleting a day takes every place of that day and leaves the others
    Given Lampas is opened on Romans 8 with a stop on Hebrews 11 "By Faith" yesterday
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    When he opens History from Tools
    And he chooses to delete a stop or a day from the menu
    And he taps John 1 on the thread and deletes that day
    Then History holds 1 stop
    And the one left is Hebrews 11

  Scenario: Delete everything asks once, says what goes, and leaves no row
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    When he opens History from Tools
    And he chooses Delete everything from the menu
    Then he is asked, and told that all 2 places go and his talks, words and settings stay
    And History holds 2 stops
    When he confirms Delete everything
    Then History says it is deleted and keeps no row

  Scenario: Paused, no place is written, the arrows still work, and History says so with a way to go on
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And a talk link takes him to John 1
    When he opens History from Tools
    And he pauses History from the menu
    Then History says it is paused
    When he goes back to the Reader
    And he types Genesis 1:14 in the chapter picker and goes to it
    Then what is kept has not changed
    When he taps the arrow "Back to John 1"
    Then the Reader shows John 1
    And nothing more is kept either
    When he opens History a second time
    And he taps Go on
    Then History is no longer paused

  Scenario: A chapter turned to is headed by its own heading, not that of the place he jumped to
    Given Lampas is opened on Romans 8
    And he chooses Genesis 1 in the chapter picker
    And he turns to Genesis 2
    When he leaves Lampas for more than 30 minutes and comes back
    And he stays on Genesis 2 a minute
    And he opens History from Tools
    Then the thread's Genesis 2 row is headed "The Seventh Day"

  Scenario: A stop whose chapter could not be loaded has its heading once he comes back to it
    Given Lampas is opened on Romans 8
    And John 1 cannot be fetched
    When a talk link takes him to John 1 and it cannot be shown
    Then History holds 1 stop
    And the stop has no heading
    When John 1 can be fetched again
    And he chooses Genesis 1 in the chapter picker
    And he presses the phone's Back to John 1
    Then the John 1 stop's heading is "The Beginning"

  Scenario: A stop with no heading has one once Lampas is opened on it again
    Given Lampas is opened on John 1 where a stop with no heading was kept
    Then the John 1 stop's heading is "The Beginning"
