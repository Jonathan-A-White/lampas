Feature: Devotional sources in Settings > Daily
  Every source of devotionals has its own On | Off in one section of Settings > Daily, "Devotional sources" (mw-r9xo1pj.4): "Logos devotionals" (the ones that are on in Your Logos library).
  Which devotional lists, and Random and Another draw, only from the sources that are On there, by the one draw (src/data/daily/devotionals.ts drawPool). With Logos itself Off the "Logos devotionals" row is not shown
  and no Logos devotional is drawn. Nothing is added to Tools; Library > Devotionals still turns each Logos devotional On and Off.

  Scenario: The section lists the one source
    Given the shelf holds the devotionals "The Heart of Praise, Manual of Family Devotions (Book of Common Prayer)" and Settings > Daily is open with Logos On
    Then the "Devotional sources" section has the sources "Logos devotionals"
    And "Logos devotionals" is On and says "2 devotionals"

  Scenario: Turning Logos devotionals Off draws only the default devotional
    Given the shelf holds the devotionals "The Heart of Praise, Manual of Family Devotions (Book of Common Prayer)" and Settings > Daily is open with Logos On
    When he turns "Logos devotionals" Off
    Then the Which devotional picker offers "Random"
    And Random draws only the default devotional in a year of days

  Scenario: With Logos Off the Logos devotionals row is not shown and none is drawn
    Given the shelf holds the devotionals "The Heart of Praise, Manual of Family Devotions (Book of Common Prayer)" and Settings > Daily is open with Logos Off
    Then the "Devotional sources" section is not shown
    And Random draws only the default devotional in a year of days

  Scenario: Tools has no Devotionals door
    Given the shelf holds the devotionals "The Heart of Praise" and Tools is open with Logos On
    Then Tools has no door "Devotionals"
