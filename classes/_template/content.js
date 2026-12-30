/* TEMPLATE for a new class. Copy this folder to classes/<your-id>/, fill it in,
   then add { id: '<your-id>', title: '...' } to classes/index.js.
   Check it with:  node tools/check-content.js <your-id>

   Only `id`, `title` and `units` are required. Every other list is optional:
   leave it out (or empty) and its tab or practice mode simply won't show.

   Text can use **bold**. Most strings are inserted as HTML, so you can also use <b>, <i>, etc.

   IDEAS. The gym tracks what you know per idea, not per question. List the ideas in `concepts`, then end every card,
   question, blank and so on with the id of the idea it tests ('opp-cost'). After the id you can add:
     *   a new situation: you have to use the idea, not repeat it ('opp-cost*')
     ?   the right answer is not certain: shown with a warning, and it never counts ('opp-cost?')
   Give each idea at least two different questions, and at least one with a * or a calculation in `problems`.
   An idea needs two different questions to become Solid, and a new situation to become Applied. */
(function () {

window.COURSE = {
  id: 'example',               // must match the folder name and the id in classes/index.js
  title: 'Example Class',
  unitLabel: 'Unit',           // optional: 'Chapter', 'Week', 'Module'...

  // Unit number -> name. Every item below starts with (or has a `u` for) one of these numbers.
  units: { 1: 'Choices', 2: 'Markets' },

  // The ideas: [id, unit, name, [lessons that teach it], [other units it also shows up in]].
  // '1.2' is the second lesson of unit 1. The last two lists are optional. New ideas are taught in this order.
  // Without `concepts` the class still works: each lesson counts as one idea.
  concepts: [
    ['opp-cost', 1, 'Opportunity cost', ['1.1']],
    ['sunk', 1, 'Sunk costs', ['1.2']],
    ['demand', 2, 'The law of demand', ['2.1'], [1]]
  ],

  // Only for a class of single facts (codes, vocabulary): more new ones a day, and seconds to learn and to answer each.
  // Leave it out for anything that needs explaining.
  // pace: { perDay: 20, learn: 15, ask: 12 },
  // Practice modes that make no sense for this class: hide: ['write'],
  // If a unit's name gives answers away, hideUnits: true leaves it off the questions in mixed practice.

  // Ideas that are easy to confuse: [idea, idea, how to tell them apart]. The workout asks them close together.
  mixups: [
    ['opp-cost', 'sunk', 'An **opportunity cost** is still ahead of you, so it counts. A **sunk cost** is already spent, so it does not.']
  ],

  // Things the exam asks that no lesson covers: { idea: text }. Shown with the lesson as "Also know".
  notes: {
    'demand': 'The exam also calls this the **inverse relationship** between price and quantity demanded.'
  },

  // Exams: the workout teaches what is on the next one first and checks all of it again in the last five days.
  // Dates can also be added in the app, on the Today page.
  exams: [
    { label: 'Exam 1', date: '2030-02-12', units: [1, 2] }
  ],

  // Calculations with new numbers every time. c = the idea, name = a short title.
  // r rolls the numbers: r.int(from, to, step), r.pick([...]), r.money(n), r.fmt(n), r.table([heads], [[cells], ...]).
  // make returns:
  //   q      the question
  //   a      the right answer, as a number
  //   unit   '%', '$', 'years', 'units', 'trillion dollars', ...
  //   eq     the equation in words
  //   cue    how to tell from the question that this is the equation to use
  //   work   the steps with these numbers, one per line (\n)
  //   traps  [[wrong number, which mistake gives it], ...], so a wrong answer can be explained
  // Optional: table (r.table(...), shown under the question), hint (what to type, if the unit does not say it),
  //   tol (how far off still counts). secs, next to c and name: seconds it takes (80 if left out).
  problems: [
    { c: 'opp-cost', name: 'What the evening really costs', make: r => {
      const t = r.int(12, 30), h = r.int(3, 5), w = r.int(15, 22);
      return { q: `A concert ticket costs $${t}. Going means missing a ${h}-hour shift that pays $${w} an hour. What is the opportunity cost of the concert?`, a: t + h * w, unit: '$',
        eq: 'Opportunity cost = money you pay + what you give up',
        cue: 'You are asked what one choice really costs, and the question lists something you would miss.',
        work: `Pay you miss: ${h} × $${w} = $${h * w}\n$${t} + $${h * w} = $${t + h * w}`,
        traps: [[t, 'That is only the ticket. The pay you miss is a real cost too.'], [h * w, 'That is only the pay you miss. The ticket counts too.']] };
    } }
  ],

  // Flashcards: [unit, front, back, idea]. Also used by Practice > Write it.
  cards: [
    [1, 'Opportunity cost', 'The value of the next best thing you give up.', 'opp-cost'],
    [1, 'Sunk cost', 'Money or time already spent that you cannot get back.', 'sunk'],
    [2, 'Law of demand', 'When the price rises, people buy less of it.', 'demand']
  ],

  // Quiz (multiple choice): [unit, question, [CORRECT answer first, wrong, wrong, wrong], explanation, idea].
  // Options are shuffled when shown, so always put the right one first here.
  // A good explanation says why the answer is right, how to tell which rule or equation applies, the steps (\n starts
  // a new line), and why the tempting wrong answers are wrong.
  questions: [
    [1, 'You paid $15 for a movie and hate it after 20 minutes. What should decide whether you stay?', ['What you would enjoy more from here on', 'The $15 you paid', 'How long the movie is', 'What the ticket is worth now'],
      'The $15 is a **sunk cost**: it is gone if you stay and gone if you leave.\nSo compare only what is still ahead of you: the rest of the movie, or something better.\n**The $15 you paid** is the tempting answer. It feels like leaving wastes it, but staying does not bring it back.', 'sunk*'],
    [2, 'The price of coffee goes up and nothing else changes. What happens?', ['People buy less coffee', 'People buy more coffee', 'People want coffee at every price', 'Nothing'],
      'Only the price changed, so use the **law of demand**: a higher price means a smaller quantity bought.', 'demand*']
  ],

  // Learn. One entry per unit. Lesson fields:
  //   h: title   t: paragraphs (start a line with "- " for a bullet; "[[tbl]]" / "[[viz]]" place the table / diagram)
  //   tbl: { head: [...], rows: [[...], ...] }   viz: key handled by extras.js
  //   ex: example box   exam: "On the exam" box   chk: [question, answer] collapsible self-check
  lessons: {
    1: { intro: 'What this unit is about.', items: [
      { h: 'What a choice really costs', t: ['A paragraph.', '- a bullet', '- another bullet'], ex: 'An example.', chk: ['A question?', 'The answer.'] },
      { h: 'Money you cannot get back', t: ['A paragraph.'], exam: 'What the exam likes to ask.' }
    ] },
    2: { intro: 'What this unit is about.', items: [
      { h: 'Price and how much people buy', t: ['A paragraph.', '[[tbl]]', 'Another paragraph.'], tbl: { head: ['Price', 'Cups'], rows: [['$2', '10'], ['$3', '6']] } }
    ] }
  },

  // Practice > Fill in the blank: [unit, sentence with ___, [accepted answers], idea]
  cloze: [
    [1, 'Money that is already spent and cannot come back is a ___ cost.', ['sunk'], 'sunk'],
    [2, 'When the price rises, the quantity demanded ___.', ['falls', 'decreases', 'goes down'], 'demand']
  ],

  // Practice > Sort it: u = units it belongs to, b = group names, items = [text, which group (0 is the first)], c = idea
  sorts: [
    { u: [1], title: 'Still ahead of you, or already gone?', b: ['Counts', 'Sunk'], items: [['The shift you would miss tonight', 0], ['Last month\'s gym fee', 1]], c: 'sunk' }
  ],

  // Practice > Recall lists: items = [text shown, [words that count as remembering it]], c = idea
  lists: [
    { u: [1], title: 'The two parts of opportunity cost', items: [['Money you pay', ['money', 'pay']], ['What you give up', ['give up', 'miss']]], c: 'opp-cost' }
  ],

  // Warm-ups: easy to get right without knowing the idea, so a right answer here never moves an idea up.
  // Match: [unit, term, short meaning, idea]. Needs at least 2 per selected unit set.
  match: [
    [1, 'Opportunity cost', 'What you give up', 'opp-cost'],
    [1, 'Sunk cost', 'Already spent', 'sunk']
  ],
  // True or false: [unit, statement, true/false, explanation, idea]
  tf: [
    [1, 'A sunk cost should change what you do next.', false, 'It is gone either way, so it cannot matter now.', 'sunk']
  ],
  // Memory hooks: u = unit, t = topic, h = the hook, w = what it unpacks to, c = idea. Shown after a miss as a reminder.
  hooks: [
    { u: 1, t: 'Sunk costs', h: 'Sunk ships do not steer', w: 'What is already spent should not decide where you go next.', c: 'sunk' }
  ],

  // Quick-pick buttons above the unit list, e.g. one per exam.
  groups: [
    { label: 'Exam 1', units: [1, 2] }
  ],

  // A suggested path, shown at the bottom of the Today page: [[label, text], ...]
  planTitle: 'Suggested path',
  plan: [],

  // Study tips shown under Memory hooks.
  tips: [],

  // Practice exam. questions: [number, question, [options], index of the right option, explanation, set, idea].
  // Several exams: sets: [{ id: 'e1', label: 'Practice Exam 1', intro: '...' }], and each question names its set.
  // With only one, leave `sets` out and use 'main'.
  exam: {
    title: 'Practice exam',
    intro: 'Where these questions came from.',
    ownKey: false,             // true if the answers were worked out for this app, not taken from an official key
    questions: [
      [1, 'You skip a $60 shift to go to a free festival. What does the festival cost you?', ['Nothing, it is free', '$60', '$120', 'It depends on the band'], 1, '**$60**. The festival is free, but going means giving up the shift, and what you give up is the cost.', 'main', 'opp-cost*']
    ],
    gapsTitle: 'Extra topics',   // optional notes to fold open under the exam
    gapsNote: 'One line about these notes.',
    gaps: [{ h: 'Topic', t: ['A paragraph of notes.'] }]
  }
};

})();
