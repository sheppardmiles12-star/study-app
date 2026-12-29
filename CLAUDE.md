# Study Gym

Static study app (no build step). See README.md for the layout, how the daily workout decides what to ask, and how
classes work.

## Versioning (required on every update)

Every change pushed to the site is a new version. Before committing, add one entry to the TOP of
`window.GYM_CHANGES` in `app/version.js`: `['YYYY-MM-DD', 'short, plain description of what changed']`.
The version number is the list's length, so it goes up by one automatically. One entry per update
(one push the user sees), not per file. Mention the new version number when reporting the update.

Without a new entry nobody gets the change: browsers load and save every file under the version number.

## Before pushing

Both take a few seconds and must pass:

```
node tests/memory.js            the memory rules
node tools/check-content.js     every class: ideas, answers, generated problems
```

## Loading files and offline mode

Load the gym's own scripts and styles with `gymLoad()` / `gymFile()` (`app/version.js`), never with a plain
`<script src>` or `<link>`. A plain address can hand someone an old copy next to new files and leave the page blank.

`sw.js` (service worker) saves the whole gym on the device. It reads `classes/index.js` and `app/version.js`
itself, so new classes and version bumps need no change there. If you add a new shared file (anything other
than a class's `content.js` / `extras.js`), add it to `FILES` in `sw.js` or it will be missing offline.

## Content

- Progress is tracked per idea. Every card and question ends with the id of its idea (`concepts` in `content.js`);
  `*` after it means a new situation, `?` means the answer is not certain. `classes/_template/content.js` explains the format.
- Do not reword a card front or a question, or change an exam question's number, without a reason: that text is its key in
  the saved progress, so its history is lost.
- Explanations are for someone learning it for the first time, in plain words: why the answer is right, how to tell from
  the question which equation or rule applies, the steps, and why the tempting wrong answers are wrong.
- Prefer questions that need the idea in a new situation, and problems with new numbers, over more questions to memorize.

## Memory rules

The rules live only in `app/memory.js`, with a test for each in `tests/memory.js`. Every mode records through
`StudyApp.answer()`; do not add a mode with its own idea of "mastered". The gym shows what is still known after time away,
so no points, streaks or badges.
