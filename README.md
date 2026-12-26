# Back(log)

A gym log you talk to. Tap **Log a set**, say what you did, and it writes the sheet.

Open it: https://hyperberrycrunch.github.io/backlog/

## What it understands

- Sets: "Leg press, 3 sets of 12 at 90."
- Slips: "3 sets of 12 at 80, no wait, 90."
- Later fixes: "The chest press was 45."
- Starting weights: "My starting weight on leg press is 80."
- Everyday names: "the inner thigh machine", "the butt machine".

Every entry can also be changed by hand.

## Your data

The sheet stays in the browser on your phone. It is not sent to this repo. Safari and the Home Screen icon keep separate sheets, so use one of them.
The browser turns speech into text. It may send the sound to its maker (Apple or Google) for that.

## How it is made

Plain JavaScript, with no framework and no build step. `core.js` sorts the words. `voice.js` listens. `exercises.js` is generated, so do not edit it by hand. `voice-test.html` is the first voice test page.

## Credits

- Exercise pictures: [Workout Guide](https://github.com/bryllim/workout-guide), [CC BY-SA 4.0](art/LICENSE-ASSETS). They are changed: redrawn as lines that move between poses. See [attribution](art/ATTRIBUTION.md).
- Microphone icon: [Phosphor Icons](https://github.com/phosphor-icons/core), MIT.
