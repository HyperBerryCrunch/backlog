# Back(log)

A gym log you type in plain words. Tap **Log a set**, type what you did, and it writes the sheet.

Open it: https://hyperberrycrunch.github.io/backlog/

## What it understands

- Sets: "Leg press, 3 sets of 12 at 90", or short: "leg press 3x12 90".
- Your own exercises: any name works. One with no drawing gets a circle with its first letters.
- Slips: "3 sets of 12 at 80, no wait, 90."
- Later fixes: "The chest press was 45."
- Starting weights: "My starting weight on leg press is 80."
- Everyday names: "the inner thigh machine", "the butt machine".

Every entry can also be changed by hand.

## The pages

- **Log**: the newest set is on top. Each exercise shows the main muscles and the ones that help.
- **Calendar**: every day with a log. Pull day is 3 back and 2 biceps exercises, push day is 3 chest and 2 shoulder, leg day is 3 or more and all legs.
- **Progress**: the max weight for each exercise, with a graph and every day.
- **Settings**: popups, the opening quote, and a copy of the log.

## Your data

The sheet stays in the browser on your phone. It is not sent to this repo. Safari and the Home Screen icon keep separate sheets, so use one of them.

## How it is made

Plain JavaScript, with no framework and no build step. `core.js` sorts the words. `capture.js` is the typing screen. `progress.js` has the day labels, max weights and popup rules, `muscles.js` has the muscles, and `views.js` has the other pages. `exercises.js` is generated, so do not edit it by hand.

## Credits

- Exercise pictures: [Workout Guide](https://github.com/bryllim/workout-guide), [CC BY-SA 4.0](art/LICENSE-ASSETS). They are changed: redrawn as lines, and shown in one still pose. See [attribution](art/ATTRIBUTION.md).
