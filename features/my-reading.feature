@uc-reading-ladder @greek
Feature: Play my reading back, and Developer mode
  After a reading check (features/reading-check.feature) the clip he recorded is kept with its result, so the result has 'Play my
  reading' to hear himself again. Download is a debugging option: 'Download my recording' stays hidden until Developer mode is on.
  Developer mode is found by tapping the version number on About 7 times within 3 seconds; it then has a switch in Settings
  and stays across reloads. The recorder and the mill are fakes (tests/support/fake-recorder.ts, fake-postern.ts).

  Scenario: After a check, Play my reading plays the clip he recorded
    Given Lampas is opened on Romans 8 with a reading check he has just made
    Then the result has "Play my reading"
    When he taps "Play my reading"
    Then an audio element plays a blob that holds the recording
    And the button now says "Stop my reading"
    When he stops it with "Stop my reading"
    Then the audio element is paused and the button says "Play my reading"

  Scenario: Download my recording is hidden until Developer mode is on
    Given Lampas is opened on Romans 8 with a reading check he has just made
    Then the result has no "Download my recording"

  Scenario: With Developer mode on, Download my recording saves the clip as lampas-ref-time.webm
    Given Lampas is opened on Romans 8 with a reading of verse 28 kept at 12:00 UTC on 9 October 2026
    And Developer mode is on
    When he taps "Download my recording"
    Then the phone is given the file "lampas-rom.8.28-20261009T120000Z.webm" holding the recording

  Scenario: Seven taps within 3 seconds on the version number on About turn Developer mode on
    Given Lampas is opened on About
    When he taps the version number 7 times
    Then About says "Developer mode is on"
    And Settings has the switch "Developer mode" set to "On"

  Scenario: Fewer than seven taps, or taps spread over more than 3 seconds, do nothing
    Given Lampas is opened on About
    When he taps the version number 6 times
    And 4 seconds go by
    And he taps the version number 6 times again
    Then Settings has no "Developer mode"

  Scenario: Developer mode stays after the app is opened again, and can be switched off
    Given Lampas is opened on About
    And he taps the version number 7 times
    When Lampas is opened again on Settings
    Then Settings has the switch "Developer mode" set to "On"
    When he sets "Developer mode" to "Off"
    Then the switch "Developer mode" reads "Off"

  Scenario: A flagged word the mill timed has Me beside its speaker, and one it did not time has none
    Given Lampas is opened on Romans 8 with a reading check he has just made, the mill timing "together" from 1.2 to 1.7 seconds and not "purpose"
    Then "together" is marked with its speaker "Hear together" and "Me" right beside it
    And "purpose" is marked with its speaker "Hear purpose" and no "Me"

  Scenario: Me plays only the clip of that word, from its start to its end
    Given Lampas is opened on Romans 8 with a reading check he has just made, the mill timing "together" from 1.2 to 1.7 seconds and not "purpose"
    When he taps "Me" beside "together"
    And the phone is busy for 1 second
    Then the audio element plays the recording from 1.2 seconds
    And the button beside "together" now says "Stop"
    When the recording reaches 1.7 seconds
    Then the audio element is paused and the button beside "together" says "Me"

  Scenario: Me stops at the word's end on a phone that moves the clip's clock only at its timeupdate events
    Given Lampas is opened on Romans 8 with a reading check he has just made, the mill timing "together" from 1.2 to 1.7 seconds and not "purpose"
    And the phone moves the clip's clock only at its timeupdate events, 0.25 seconds apart, the first 0.2 seconds in
    When he taps "Me" beside "together"
    Then the clip is paused once the word has ended at 1.7 seconds, ahead of the phone's clock, and the button beside "together" says "Me"

  Scenario: Me can be stopped before the word ends
    Given Lampas is opened on Romans 8 with a reading check he has just made, the mill timing "together" from 1.2 to 1.7 seconds and not "purpose"
    When he taps "Me" beside "together"
    And the phone is busy for 1 second
    And he taps "Stop" beside "together"
    Then the audio element is paused and the button beside "together" says "Me"

  Scenario: A reading with no clip has no Me, even for a timed word
    Given Lampas is opened on Romans 8 with a reading of verse 28 kept with "together" timed from 1.2 to 1.7 seconds and no clip
    Then "together" is marked with its speaker "Hear together" and no "Me"

  Scenario: Play my reading starts near his first word when the clip begins with silence, and the kept recording stays whole
    Given Lampas is opened on Romans 8 with a reading check he has just made, the clip holding 2 seconds of silence before his voice
    When he taps "Play my reading"
    Then the audio element plays the recording from about 1.8 seconds
    And the reading kept on the phone still holds the whole recording

  Scenario: With the times of his first and last words, Play my reading plays from just before the first to just after the last
    Given Lampas is opened on Romans 8 with a reading check he has just made, the mill timing his first word "And" from 1.5 to 1.7 seconds and his last word "purpose" from 4.0 to 4.6 seconds
    When he taps "Play my reading"
    Then the audio element plays the recording from 1.3 seconds
    When the recording reaches 4.9 seconds
    Then the audio element is paused and the button says "Play my reading"
