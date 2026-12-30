// Study Gym version. Every update adds one entry to the TOP of this list; the version number is its length.
window.GYM_CHANGES = [
  ['2026-12-30', 'Airport Codes: study by three groups (first three letters, letters in order, needs a story or an extra letter), alone or mixed'],
  ['2026-12-30', 'New class: Airport Codes. All 125 codes from the Alaska Airlines sheet, a memory trick for each, and a full test you type and grade'],
  ['2026-12-28', 'Start today\'s workout: one button that picks what to check, fix, and learn each day. Every mode now shares one record, so mistakes and learned ideas come back on their own schedule. Add your exam dates, see what you really still know on the Progress page, practice calculations with new numbers every time, and save a backup file'],
  ['2026-12-14', 'Macro: Practice Final added (173 of the professor\'s 187 questions, with explanations)'],
  ['2026-12-13', 'Macro: study plan for the night before the final'],
  ['2026-12-14', 'Macro: final exam day. Countdown, today\'s plan, a Final (Units 1–16) quick-pick, and a full notecard formula list'],
  ['2026-12-14', 'Macro: Units 14 (The Macro Model), 15 (Monetary Policy), 16 (Fiscal Policy), with detailed quiz explanations and a shock-type drill'],
  ['2026-12-01', 'Macro: every quiz explanation rewritten in detail (why the answer is right, step-by-step math, and the common wrong answers)'],
  ['2026-12-01', 'Macro: movement vs shift explained step by step with graphs; Shock Lab adds a loanable funds market and a Move or shift? drill'],
  ['2026-11-30', 'Macro: Units 11 (IS-MP), 12 (Phillips Curve), 13 (Trade & Financial Flows); tractor example finished with the class spreadsheet'],
  ['2026-11-24', 'Install the app button (Mac: Safari File → Add to Dock, or Chrome); updates now show up right away'],
  ['2026-11-24', 'Works offline: the whole gym is saved on your device, and it can be added to your home screen as an app'],
  ['2026-11-05', 'Macro: Exam 2 prep. Unit 10 Investment, 102 questions from Practice Exam 2, notecard formula list, countdown to Friday'],
  ['2026-10-28', 'Version number and changelog; Practice Lab questions no longer repeat within 12 hours'],
  ['2026-10-28', 'Business 2025: Endless mode that generates new practice situations'],
  ['2026-10-28', 'Business 2025: Practice Lab with situations, agency math, and Explain It'],
  ['2026-10-28', 'Macro: Unit 8 Unemployment and Unit 9 Inflation'],
  ['2026-10-28', 'Macro: Unit 7 Economic Growth'],
  ['2026-10-25', 'Business 2025: question inflection and danger-zone details'],
  ['2026-10-25', 'New class: Business 2025'],
  ['2026-10-10', 'New class: Intro to Financial Accounting (ACCTG 230)'],
  ['2026-10-10', 'Macro: Unit 6 GDP; renamed to Macro Economics Study'],
  ['2026-10-10', 'Live site link'],
  ['2026-10-10', 'Study Gym launched with Macro and multi-class setup']
];
window.GYM_VERSION = window.GYM_CHANGES.length;
// Every other file is loaded under the version number (app/engine.js?v=22). Browsers may reuse a file for 10 minutes
// without asking, so without this an update could mix old files with new ones and break the page.
window.gymFile = function (f) { return f + '?v=' + window.GYM_VERSION; };
window.gymLoad = function () {
  Array.prototype.forEach.call(arguments, function (f) {
    document.write(/\.css$/.test(f) ? '<link rel="stylesheet" href="' + window.gymFile(f) + '">' : '<script src="' + window.gymFile(f) + '"></script>');
  });
};
window.gymVersionText = function () {
  var d = new Date(window.GYM_CHANGES[0][0] + 'T12:00:00');
  return 'Version ' + window.GYM_VERSION + ' · updated ' + d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};
