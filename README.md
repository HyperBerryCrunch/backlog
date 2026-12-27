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

## Your data

The sheet stays in the browser on your phone. It is not sent to this repo. Safari and the Home Screen icon keep separate sheets, so use one of them.

## How it is made

Plain JavaScript, with no framework and no build step. `core.js` sorts the words. `capture.js` is the typing screen. `exercises.js` is generated, so do not edit it by hand.

## Credits

- Exercise pictures: [Workout Guide](https://github.com/bryllim/workout-guide), [CC BY-SA 4.0](art/LICENSE-ASSETS). They are changed: redrawn as lines that move between poses. See [attribution](art/ATTRIBUTION.md).
