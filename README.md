# Study Gym

A study app built around one button: **Start today's workout**. It works out which ideas you are about to forget,
which mistakes are still open and what is new, and turns that into 5 to 40 minutes of questions.
Plain HTML and JavaScript, no build step. Progress is saved in your browser, separately for each class.

## Using it

Live at **https://sheppardmiles12-star.github.io/study-app/** (GitHub Pages, deployed from this branch).
Works on phone and laptop; add it to your home screen to use it like an app.

- **Today**: the workout, your next exam (add the date and what it covers) and where you stand in each unit.
- **Learn**: the lessons.
- **Practice**: flashcards, quiz, practice exam, calculations with new numbers every time, labs. Extra work when you want it.
- **Progress**: what you still knew after a week and after a month, open mistakes, and the backup file.

Without a website: download the repo as a ZIP and open `index.html`.

## How it decides what to ask

Every card and question belongs to an **idea** ("opportunity cost"), and every mode writes to the same record of that idea.

| Stage | What it takes |
|---|---|
| New | Not taught yet |
| Learning | Taught or answered at least once |
| Solid | Right on 3 different days, at least once after a week or more away, on 2 different questions, with no "I was sure" mistake still open |
| Applied | Solid, plus a right answer on a new situation |

- An idea comes back after 1, 3, 7, 14, 30, then 60 days. Only the first answer of the day can move it up.
- A miss sends it halfway back down and into tomorrow's workout. A guess also comes back tomorrow.
- Multiple choice asks how sure you are, because those can be guessed. Being sure and wrong is worth the most attention.
- An exam pulls checks forward: everything on it gets one last look in the five days before.
- The same question does not come back within 12 hours while there is another one to ask.
- Games and look-ups (Match, True or false, Memory hooks) never move an idea up.

The idea behind it, spaced recall, is well supported by research. The exact waits are a sensible choice, not a law.
All of these rules are in `app/memory.js`.

## Adding a class

1. Copy `classes/_template/` to `classes/<id>/` (for example `classes/bio101/`).
2. Fill in `classes/<id>/content.js`. Set `id` to the folder name. The comments explain every field;
   anything you leave out just doesn't show up.
3. Add the class to `classes/index.js`:
   ```js
   { id: 'bio101', title: 'Bio 101', subtitle: 'Cells, genetics, evolution' }
   ```
4. Check it: `node tools/check-content.js bio101`

The new class appears on the front page.

Tip: you can give Claude your lecture notes or slides and ask it to fill in `content.js` in this format.

## Layout

```
index.html              front page: pick a class, see what is due
app.html                the app; loads one class from ?c=<id>
app/memory.js           the memory rules: stages, waits, today's plan, exam plan, backup (no screen code)
app/engine.js           tabs, lessons and every practice mode; hands each answer to memory.js
app/workout.js          the Today page, the workout, Calculations and the Progress page
app/style.css           shared styles
app/version.js          version number, changelog, and the loader that keeps old and new files apart
app/offline.js, sw.js   saves the gym on the device
classes/index.js        list of classes
classes/<id>/content.js all study content for one class
classes/<id>/extras.js  optional: class-only labs and lesson diagrams
                        (macro: Shock Lab, Tools and graphs; airports: Full test and All codes)
tests/memory.js         tests for the memory rules:       node tests/memory.js
tools/check-content.js  finds mistakes in class content:  node tools/check-content.js
```

## Custom labs (optional)

A class can add its own interactive pages with an `extras.js` and `extras: true` in `classes/index.js`.
It runs after the engine and calls:

```js
var A = window.StudyApp;
A.register({
  // Listed under Practice. { top: true } gives it its own tab, { warm: true } lists it with the warm-ups.
  tabs: [['mylab', 'My Lab', function view() { return '<div class="panel">...</div>'; }, { note: 'One line about it.' }]],
  // Questions the daily workout can ask too. The types are listed above addItem() in app/engine.js.
  items: [{ id: 'lab:1', u: 1, tag: 'opp-cost*', name: 'Short name', make: function () { return { type: 'card', q: '...', a: '...' }; } }],
  viz: function (key) { return { svg: '<svg>...</svg>', cap: 'caption' }; },   // for lessons with viz: 'key'
  click: function (action, value, el) { /* handle data-a="action" buttons; return true if handled */ },
  input: function (key, el) { /* handle inputs with data-i="key"; return true if handled */ }
});
```

When someone answers in the lab, call `A.answer({ item: 'lab:1', ok: true })` so it counts toward the same record.
Pick action names that `app/engine.js` does not already use. See `classes/macro/extras.js` for a full example.

## Versions

`app/version.js` holds the changelog. Each update adds one entry to the top of `GYM_CHANGES`; the version
number (shown on the front page and in each class's header) is the number of entries.

Pages always ask for `app/version.js` fresh, then load every other file under that number (`app/engine.js?v=22`).
So an update reaches everyone on their next visit, and old files never mix with new ones.

## Offline, and moving to another device

The gym works without internet. `sw.js` saves every file (all classes) on the device the first time the
site loads online, and saves a new copy whenever a new version is published. On a phone, use
"Add to Home Screen" to get it as an app (`manifest.webmanifest`, icons in the repo root).

There are no accounts, so progress stays in the browser you used. To move it, or to keep it safe, use
**Save a backup file** on the Progress page and load it on the other device. Loading merges: for each idea,
whichever device practiced it last wins.
