/* The Today page, the daily workout, and the Progress page. What to ask and when is decided in app/memory.js;
   this file only shows it. */
(function () {
  'use strict';
  var A = window.StudyApp, G = window.GymMemory, M = A.M, S = A.S, C = A.course, $ = A.$, md = A.md, esc = A.esc, plural = A.plural, when = A.when, render = A.render, store = A.store;
  var UL = A.unitLabel, ul = UL.toLowerCase(), UNITS = C.units, STAGES = G.STAGES;
  var MINS = [5, 10, 20, 40];
  var W = null;                                          // the workout in progress
  var T = { mins: store.get('mins', 10), plan: null, key: '', edit: null };   // Today page: chosen length, planned steps (and what they were planned for), exam being edited
  var P = S.progress = { open: null };                   // Progress page: the unit that is folded open

  function idsIn(u) { return M.order.filter(function (id) { return M.ideas[id].u === u; }); }
  function dueOn(day) { return M.order.filter(function (id) { return M.dueDay(id) === day; }).length; }
  function dueBy(day) { return M.order.filter(function (id) { var d = M.dueDay(id); return d !== null && d <= day; }).length; }
  function lessonSecs(id) {
    if (C.pace && C.pace.learn && !M.ideas[id].lessons.length) return C.pace.learn;
    var n = M.ideas[id].lessons.reduce(function (s, k) { var l = A.lessonAt(k); return s + (l ? (l.t.join(' ') + ' ' + (l.ex || '') + ' ' + JSON.stringify(l.tbl || '')).split(/\s+/).length : 0); }, 0);
    return Math.max(30, Math.min(300, n * 0.3));         // about 200 words a minute
  }
  function plan(ahead) { return M.plan(T.mins, { from: store.get('from', null), lesson: lessonSecs, ahead: ahead }); }

  /* ================= TODAY ================= */
  function legend(n) { return '<div class="legend small">' + STAGES.map(function (s, i) { return '<span><i class="sw s' + i + '"></i>' + s + ' <b>' + n[i] + '</b></span>'; }).join('') + '</div>'; }
  function contents(steps) {
    function n(why) { return steps.filter(function (s) { return s.why === why; }).length; }
    return [[n('due'), 'idea to check', 'ideas to check'], [n('fix'), 'mistake to fix', 'mistakes to fix'], [n('new'), 'new idea to learn', 'new ideas to learn'], [n('apply'), 'new situation', 'new situations']]
      .filter(function (x) { return x[0]; }).map(function (x) { return '<b>' + x[0] + '</b> ' + x[x[0] === 1 ? 1 : 2]; }).join(' · ');
  }
  function vToday() {
    if (W) return vWorkout();
    var due = M.dueIdeas().length, did = M.answersToday(), begun = M.order.some(function (id) { return !M.isNew(id); }), tmr = dueOn(M.today() + 1);
    var key = [T.mins, M.today(), M.stats().answers].join();
    if (!T.plan || T.key !== key) { T.plan = plan(); T.key = key; }
    var steps = T.plan.steps, any = steps.length > 0;
    var title, text, go = 'Start today\'s workout';
    if (!begun) { title = 'Your first workout'; text = 'It teaches you a few ideas and checks them. After that, this page tells you each day what is worth checking again.'; }
    else if (due) { title = plural(due, 'idea') + (due === 1 ? ' is' : ' are') + ' ready to check'; text = 'The wait is up on these, so they are the ones most worth pulling out of your head now.'; if (did) go = 'Keep going'; }
    else {
      title = did ? 'You\'re caught up for today' : 'Nothing to check today';
      text = (did ? 'You answered ' + plural(did, 'question') + '. ' : '') + (tmr ? plural(tmr, 'idea') + (tmr === 1 ? ' comes' : ' come') + ' back tomorrow.' : 'Nothing comes back tomorrow.') + (any ? ' You can stop here, or add a little.' : '');
      go = any ? 'Do a little more' : 'Work ahead';
    }
    var hero = '<div class="panel stack hero"><span class="label">Today · ' + new Date(Date.now() - 4 * 36e5).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) + '</span><h2>' + title + '</h2><p class="muted" style="max-width:60ch">' + text + '</p>' +
      '<div class="row" role="group" aria-label="How long">' + MINS.map(function (n) { return '<button class="chip" data-a="wkmin" data-v="' + n + '" aria-pressed="' + (T.mins === n) + '">' + n + ' min</button>'; }).join('') + '</div>' +
      '<div class="row"><button class="btn big-btn" data-a="wkstart"' + (any ? '' : ' data-v="ahead"') + '>' + go + '</button></div>' +
      (any ? '<p class="small muted">' + contents(steps) + '</p>' : '') + '</div>';
    return hero + '<div class="grid2">' + examPanel() + mistakePanel() + '</div>' + standing() + path() + backupNudge();
  }
  function mistakePanel() {
    var n = M.mistakes().length;
    if (!n) return '';
    return '<div class="panel stack"><h3>' + plural(n, 'open mistake') + '</h3><p class="muted small">From every mode. Each one stays open until you get that question right on a later day.</p><div class="row"><button class="btn ghost" data-a="wkfix">Work on ' + (n === 1 ? 'it' : 'them') + ' now</button><button class="btn ghost" data-a="tab" data-v="progress">See the list</button></div></div>';
  }
  function standing() {
    var all = A.stageCounts(M.order), days = M.stats().days;
    var rows = A.units.map(function (u) {
      var ids = idsIn(u); if (!ids.length) return '';
      var due = ids.filter(function (id) { var d = M.dueDay(id); return d !== null && d <= M.today(); }).length;
      return '<button class="unit-row" data-a="pgunit" data-v="' + u + '"><span><b>' + u + '. ' + UNITS[u] + '</b></span>' + A.stageBar(A.stageCounts(ids)) + '<span class="small muted">' + (due ? due + ' to check' : '') + '</span></button>';
    }).join('');
    var fresh = M.newIdeas().length, from = store.get('from', null) || A.units[0];
    return '<div class="panel stack"><h3>Where you stand</h3>' + A.stageBar(all) + legend(all) +
      '<p class="small muted" style="max-width:68ch"><b>Solid</b> means right on three different days, once after a week or more away, on two different questions. <b>Applied</b> adds a right answer on a new situation.' + (days ? ' You practiced on ' + days + ' of the last 7 days.' : '') + '</p>' +
      '<div>' + rows + '</div>' +
      (fresh && A.units.length > 1 ? '<label class="row small"><span>Take new ideas from</span><select data-i="wkfrom">' + A.units.map(function (u) { return '<option value="' + u + '"' + (u === from ? ' selected' : '') + '>' + UL + ' ' + u + ' ' + UNITS[u] + '</option>'; }).join('') + '</select><span class="muted">onward (ideas on your next exam always come first)</span></label>' : '') + '</div>';
  }
  // C.plan: optional suggested path through the class, [[label, text], ...].
  function path() {
    if (!C.plan || !C.plan.length) return '';
    return '<div class="stack"><h3>' + (C.planTitle || 'Suggested path') + '</h3><div class="plan">' + C.plan.map(function (p) { return '<div><div class="label">' + p[0] + '</div><div class="small">' + p[1] + '</div></div>'; }).join('') + '</div></div>';
  }

  /* ---------- exams ---------- */
  function niceDate(iso) { return new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); }
  function examPanel() {
    if (T.edit) return examForm();
    var list = M.upcoming();
    if (!list.length) return '<div class="panel stack"><h3>Next exam</h3><p class="muted small">None set. Add the date and what it covers, and the workout will teach what is on it first and check all of it again in the last five days.</p><div class="row"><button class="btn ghost" data-a="edadd">Add an exam</button></div></div>';
    return '<div class="panel stack">' + list.slice(0, 3).map(function (e) {
      var p = M.examPlan(e), todo = p.stages[0];
      return '<div class="stack" style="gap:8px"><div class="row" style="justify-content:space-between"><h3>' + esc(e.label) + '</h3><span class="small muted">' + niceDate(e.date) + ' · ' + (p.left ? plural(p.left, 'day') + ' left' : 'today') + '</span></div>' + A.stageBar(p.stages) +
        '<p class="small muted">' + p.ready + ' of ' + p.total + ' ideas Solid or better' + (todo ? ', ' + todo + ' not started' : '') + '. ' +
        (p.left ? 'About <b>' + p.minutes + ' minutes a day</b> covers the rest' + (todo ? ' (' + plural(p.newPerDay, 'new idea') + ' a day)' : '') + '.' : 'Do a short warm-up, then go.') + '</p>' +
        '<div class="row"><button class="btn ghost" data-a="edopen" data-v="' + esc(e.id) + '">Change</button></div></div>';
    }).join('') + '<div class="row"><button class="textbtn" data-a="edadd">Add another exam</button></div></div>';
  }
  function examForm() {
    var e = T.edit;
    return '<div class="panel stack"><h3>' + (e.old ? 'Change this exam' : 'Add an exam') + '</h3>' +
      '<label class="stack" style="gap:4px"><span class="small">Name</span><input type="text" id="ed-name" data-i="edname" maxlength="60" value="' + esc(e.label) + '" placeholder="Exam 1"></label>' +
      '<label class="stack" style="gap:4px"><span class="small">Date</span><input type="date" id="ed-date" data-i="eddate" value="' + esc(e.date) + '"></label>' +
      '<div class="stack" style="gap:8px"><span class="small">What it covers</span>' +
      ((C.groups || []).length ? '<div class="row" role="group" aria-label="Quick picks">' + C.groups.map(function (g, i) { return '<button class="chip" data-a="edgroup" data-v="' + i + '" aria-pressed="' + (String(g.units) === String(e.units)) + '">' + g.label + '</button>'; }).join('') + '</div>' : '') +
      '<div class="row" role="group" aria-label="' + UL + 's">' + A.units.map(function (u) { return '<button class="chip" data-a="edunit" data-v="' + u + '" aria-pressed="' + (e.units.indexOf(u) > -1) + '">' + u + '. ' + UNITS[u] + '</button>'; }).join('') + '</div></div>' +
      (e.msg ? '<p class="small" role="alert"><b>' + e.msg + '</b></p>' : '') +
      '<div class="row"><button class="btn" data-a="edsave">Save</button><button class="btn ghost" data-a="edcancel">Cancel</button>' + (e.old ? '<button class="btn ghost" data-a="eddel">Remove exam</button>' : '') + '</div></div>';
  }
  function examClick(a, v) {
    var e = T.edit;
    if (a === 'edadd') T.edit = { id: 'u' + Date.now(), label: '', date: '', units: A.units.slice() };
    else if (a === 'edopen') { var x = M.exams().filter(function (y) { return y.id === v; })[0]; T.edit = { id: x.id, label: x.label, date: x.date, units: (x.units && x.units.length ? x.units : A.units).slice(), old: true }; }
    else if (a === 'edcancel') T.edit = null;
    else if (a === 'edunit') e.units = A.units.filter(function (u) { return (e.units.indexOf(u) > -1) !== (u === +v); });
    else if (a === 'edgroup') e.units = C.groups[+v].units.slice();
    else if (a === 'eddel') { M.dropExam(e.id); T.edit = null; }
    else if (a === 'edsave') {
      e.msg = !/^\d{4}-\d\d-\d\d$/.test(e.date) ? 'Pick the date.' : G.dayOfDate(e.date) < M.today() ? 'That date has passed.' : !e.units.length ? 'Pick at least one ' + ul + '.' : '';
      if (!e.msg) { M.saveExam({ id: e.id, label: e.label.trim() || 'Exam', date: e.date, units: e.units }); T.edit = null; }
    } else return false;
    T.plan = null; A.countdown(); A.publish(); render(); return true;
  }

  /* ================= THE WORKOUT ================= */
  var WHY = { due: 'Still know it?', fix: 'Fix a mistake', 'new': 'New idea', apply: 'New situation', exit: 'One more time', again: 'Try again', pick: 'Practice' };
  function start(steps) {
    if (!steps.length) return;
    W = { steps: steps, i: 0, right: 0, n: 0, before: {}, asked: {}, again: {}, missed: {} };
    begin();
  }
  // Set up the current step. A new idea starts with its lesson, or straight with a question for someone who has seen it.
  function begin() {
    var s = W.steps[W.i];
    if (s.why === 'new' && M.isNew(s.idea)) { W.phase = 'intro'; return; }
    ask();
  }
  function ask() {
    var s = W.steps[W.i], id = s.idea, asked = W.asked[id] || (W.asked[id] = []);
    var x = s.item && M.items[s.item]; if (x && !x.gen && asked.indexOf(x.id) > -1) x = null;
    // Straight after a lesson on a calculation, the first try is that calculation with the equation still showing.
    if (s.taught && s.why === 'new') x = M.ideas[id].items.filter(function (y) { return y.num; })[0] || x;
    if (!x) x = M.choose(id, s.why === 'apply' ? { app: true } : null, asked);
    if (!x) { W.steps.splice(W.i, 1); if (W.i >= W.steps.length) W.phase = 'end'; else begin(); return; }
    asked.push(x.id);
    W.x = x; W.q = x.make(); W.phase = 'ask'; W.pick = null; W.val = ''; W.vals = {}; W.flip = false; W.res = null; W.msg = W.trap = ''; W.t = Date.now();
    W.hint = !!(W.q.eq && s.taught && s.why === 'new'); W.shown = W.hint;
  }
  // Reads "$1,250", "4.2%" or "7.5T", and works out a typed calculation like (120-110)/110*100.
  function parseNum(v) {
    var s = String(v).replace(/[$,%\s]/g, '').replace(/[−–]/g, '-').replace(/[×x]/g, '*').replace(/÷/g, '/').replace(/[a-z]+$/i, ''), n = s === '' ? NaN : +s;
    if (isNaN(n) && /^[\d.+\-*\/^()]+$/.test(s)) { try { n = Function('return ' + s.replace(/\^/g, '**'))(); } catch (e) {} }   // only digits and + - * / ^ ( ) get this far
    return typeof n === 'number' && isFinite(n) ? n : null;
  }
  // give: true for "I don't know". Returns { ok, soft, pick } or null when the answer is not complete yet.
  function grade(give) {
    var q = W.q;
    if (q.type === 'mc') return give ? { ok: false } : W.pick === null ? null : { ok: !!q.o[W.pick].ok, pick: q.o[W.pick].t };
    if (q.type === 'fields') {
      var wrong = q.rows.filter(function (r, i) { return W.vals[i] !== r.a; }).length;
      if (!give && q.rows.some(function (r, i) { return W.vals[i] === undefined; })) return null;
      return { ok: !give && wrong <= (q.near || 0), soft: wrong > 0, pick: give ? null : A.rowMiss(q.rows, W.vals) };
    }
    var val = W.val.trim();
    if (give) return { ok: false };
    if (!val) return null;
    if (q.type === 'cloze') return { ok: A.clozeOk(val, q.a), pick: esc(val) };
    if (q.type === 'list') { W.found = q.items.map(function (it) { return A.hit(val, it[1]); }); var p = A.partial(W.found.filter(Boolean).length, q.items.length); return { ok: p.ok, soft: p.soft, pick: esc(val) }; }
    var n = parseNum(val); if (n === null) { W.msg = 'Type a number.'; return null; }
    var near = function (a) { return Math.abs(n - a) <= q.tol; }, asDecimal = q.unit === '%' && Math.abs(n) < 1 && Math.abs(n * 100 - q.a) <= q.tol;
    var ok = near(q.a) || asDecimal, trap = !ok && (q.traps || []).filter(function (t) { return Math.abs(n - t[0]) <= Math.max(q.tol, Math.abs(t[0]) * 0.005); })[0];
    W.trap = asDecimal ? 'As a percent that is ' + q.show + '.' : trap ? trap[1] : '';
    return { ok: ok, pick: esc(val) };
  }
  function rightText(q) { return q.show || (q.type === 'mc' ? q.o.filter(function (o) { return o.ok; })[0].t : ''); }
  function submit(conf, give) {
    var g = grade(give); if (!g) { render(); return; }
    if (W.q.type === 'list' && give) W.found = W.q.items.map(function () { return false; });
    settle(g, conf, give);
  }
  function settle(g, conf, give) {
    var s = W.steps[W.i], x = W.x, id = s.idea;
    if (!(id in W.before)) W.before[id] = M.stage(id);
    W.g = g; W.conf = conf; W.give = give;
    // New numbers next time, so the right answer to this one has to be kept with the miss.
    if (x.gen && !g.ok && g.pick) g.pick = A.plain(g.pick) + ' (it was ' + A.plain(rightText(W.q)) + ')';
    W.res = A.answer({ item: x.id, ok: g.ok, soft: !!(g.soft || W.shown), conf: conf, pick: g.ok ? null : g.pick });
    if (!give) M.timed(x.secs || 35, (Date.now() - W.t) / 1000);
    W.n++; if (g.ok) W.right++; else {
      W.missed[id] = 1;
      if ((W.again[id] || 0) < 2) { W.again[id] = (W.again[id] || 0) + 1; W.steps.splice(Math.min(W.steps.length, W.i + 4), 0, { idea: id, item: null, why: 'again' }); }
    }
    W.phase = 'done'; T.plan = null;
    render();
    var fb = $('#wk-fb'), nx = $('#wk-next'); if (fb) fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); if (nx) nx.focus({ preventScroll: true });
  }
  function next() { W.i++; if (W.i >= W.steps.length) W.phase = 'end'; else begin(); render(); window.scrollTo(0, 0); }

  function vWorkout() {
    if (W.phase === 'end') return vEnd();
    var s = W.steps[W.i], idea = M.ideas[s.idea], body;
    var head = '<div class="wk-head"><div class="bar" role="img" aria-label="' + W.i + ' of ' + W.steps.length + ' done"><i style="width:' + Math.round(100 * W.i / W.steps.length) + '%"></i></div><span class="mono small muted">' + (W.i + 1) + ' / ' + W.steps.length + '</span><button class="textbtn" data-a="wkend">End</button></div>';
    if (W.phase === 'intro') {
      body = '<span class="label">New idea · ' + UL + ' ' + idea.u + '</span><h2>' + idea.name + '</h2><p class="muted">Learn it first, or try a question cold if you have seen it before.</p>' +
        '<div class="row"><button class="btn" data-a="wkteach">Teach me</button><button class="btn ghost" data-a="wktest">I know this, test me</button></div>';
    } else if (W.phase === 'teach') {
      body = '<span class="label">New idea · ' + UL + ' ' + idea.u + '</span><h2>' + idea.name + '</h2>' + A.teachHtml(s.idea) + example() +
        '<div class="row"><button class="btn" data-a="wktest">Got it, ask me</button></div>';
    } else body = '<span class="label">' + WHY[s.why] + '</span>' + vQuestion() + (W.phase === 'done' ? vFeedback() : '');
    return head + '<div class="panel stack wk">' + body + '</div>';
  }
  // One problem of this kind worked all the way through, with new numbers each time.
  function example() {
    var x = M.ideas[W.steps[W.i].idea].items.filter(function (y) { return y.num; })[0];
    if (!x) return '';
    if (!W.ex) W.ex = x.make();
    return '<div class="box lbody"><span class="label">Worked example</span><p>' + (W.ex.sit ? W.ex.sit + ' ' : '') + W.ex.q + '</p>' + (W.ex.table || '') + solution(W.ex) + '</div>';
  }
  function solution(q) { return '<p><b>Equation:</b> ' + q.eq + '</p>' + (q.cue ? '<p><b>Why this one:</b> ' + q.cue + '</p>' : '') + '<p>' + A.rich(q.work) + '</p><p><b>Answer: ' + q.show + '</b></p>'; }

  function vQuestion() {
    var q = W.q, done = W.phase === 'done', html = (q.sit ? '<p class="situation">' + q.sit + '</p>' : '') + (q.type === 'cloze' || q.type === 'card' ? '' : '<h3 class="wk-q">' + q.q + '</h3>') + (q.table || '');
    var give = done ? '' : '<button class="textbtn" data-a="wkgive">I don\'t know</button>';
    if (q.type === 'card') {
      return '<h3 class="wk-q">' + q.q + '</h3>' + (W.flip || done ? '<div class="box"><span class="label">Answer</span>' + q.a + '</div>' : '') +
        (done ? '' : W.flip ? '<div class="stack" style="gap:8px"><span class="small muted">How close was the answer in your head?</span><div class="row"><button class="btn ghost" data-a="wkrate" data-v="0">Missed it</button><button class="btn ghost" data-a="wkrate" data-v="1">Shaky</button><button class="btn ghost" data-a="wkrate" data-v="2">Knew it</button></div></div>'
          : '<p class="small muted">Say the full answer out loud or in your head first.</p><div class="row"><button class="btn" data-a="wkflip">Show the answer</button></div>');
    }
    if (q.type === 'mc') {
      return html + q.o.map(function (o, i) {
        var cls = 'opt' + (done ? (o.ok ? ' right' : W.pick === i ? ' wrong' : '') : W.pick === i ? ' sel' : '');
        return '<button class="' + cls + '" data-a="wkpick" data-v="' + i + '" aria-pressed="' + (W.pick === i) + '"' + (done ? ' disabled' : '') + '><span class="k">' + (i + 1) + '</span><span>' + o.t + (done && o.ok ? ' <b>(correct)</b>' : '') + (done && W.pick === i && !o.ok ? ' <b>(your answer)</b>' : '') + '</span></button>';
      }).join('') + (done ? '' : W.pick === null ? '<div>' + give + '</div>' :
        '<div class="stack" style="gap:8px"><span class="small muted">How sure are you?</span><div class="row"><button class="btn ghost" data-a="wksub" data-v="2">Sure</button><button class="btn ghost" data-a="wksub" data-v="1">Not sure</button><button class="btn ghost" data-a="wksub" data-v="0">Guessing</button></div></div>');
    }
    if (q.type === 'fields') {
      return html + '<div class="fields">' + q.rows.map(function (r, i) {
        return '<div class="field"><span>' + r.label + '</span><div class="row" role="group" aria-label="' + esc(r.label.replace(/<[^>]+>/g, '')) + '">' + r.opts.map(function (o) {
          var on = W.vals[i] === o[0], cls = 'chip' + (done ? (o[0] === r.a ? ' right' : on ? ' wrong' : '') : '');
          return '<button class="' + cls + '" data-a="wkset" data-k="' + i + '" data-v="' + esc(o[0]) + '" aria-pressed="' + on + '"' + (done ? ' disabled' : '') + '>' + o[1] + (done && o[0] === r.a ? ' ✓' : done && on ? ' ✗' : '') + '</button>';
        }).join('') + '</div></div>';
      }).join('') + '</div>' + (done ? '' : '<div class="row"><button class="btn" data-a="wksub">Check</button>' + give + (W.msg ? '<span class="small" role="alert">' + W.msg + '</span>' : '') + '</div>');
    }
    var buttons = '<div class="row"><button class="btn" data-a="wksub">Check</button>' + (q.eq && !W.hint ? '<button class="btn ghost" data-a="wkhint">Show me the equation</button>' : '') + give + (W.msg ? '<span class="small" role="alert">' + W.msg + '</span>' : '') + '</div>';
    if (q.type === 'cloze') return html + '<h3 class="wk-q">' + A.blankHtml(q.q, done && q.a[0]) + '</h3>' + (done ? '' : '<input type="text" id="wk-in" data-i="wkin" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="The missing word" placeholder="Type the missing word" value="' + esc(W.val) + '">' + buttons);
    if (q.type === 'list') return html + (done ? A.listHtml(q.items, W.found) : '<p class="small muted">Type everything you remember, separated by commas or new lines. There are ' + q.items.length + '.</p><textarea id="wk-in" data-i="wkin" rows="4" aria-label="Your list">' + esc(W.val) + '</textarea>' + buttons);
    return html + (W.hint && !done ? '<div class="box"><span class="label">Equation</span>' + q.eq + '</div>' : '') +
      (done ? '' : '<input type="text" id="wk-in" data-i="wkin" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Your answer" placeholder="' + (q.hint || (q.unit === '%' ? 'percent, like 4.2' : q.unit === '$' ? 'dollars' : q.unit)) + '" value="' + esc(W.val) + '"><p class="small muted">You can type the whole calculation, like (120-110)/110, and it gets worked out for you.</p>' + buttons);
  }
  function vFeedback() {
    var q = W.q, g = W.g, res = W.res, id = W.steps[W.i].idea, picked = q.type === 'mc' && W.pick !== null ? q.o[W.pick] : null, why = '';
    if (q.type === 'mc') why = q.e ? q.e : q.o.filter(function (o) { return o.ok; })[0].why || '';
    if (picked && !picked.ok && picked.why) why = '<b>Your answer:</b> ' + md(picked.why) + '<br><b>The right one:</b> ' + md(why);
    if (q.type === 'cloze') why = 'The answer is "' + q.a[0] + '".' + (g.pick && !g.ok ? ' You wrote "' + g.pick + '".' : '');
    if (q.type === 'num') why = (W.trap ? '<p>' + W.trap + '</p>' : '') + solution(q);
    if (q.type === 'fields') why = md(q.e || '');
    if (q.type === 'list' && !W.give) why = 'You got ' + W.found.filter(Boolean).length + ' of ' + q.items.length + '.';
    var word = g.ok ? (g.soft ? 'Almost.' : W.conf === 0 ? 'Right, by guessing.' : W.shown ? 'Correct, with the equation showing.' : 'Correct.') : W.give ? 'Here it is.' : 'Not quite.';
    var others = q.type === 'mc' && q.o.some(function (o) { return o.why; }) ? '<details class="chk"><summary>Why the other options don\'t work</summary><ul class="tight">' + q.o.filter(function (o) { return !o.ok && o !== picked; }).map(function (o) { return '<li><b>' + o.t + '</b>: ' + md(o.why || '') + '</li>'; }).join('') + '</ul></details>' : '';
    var hook = !g.ok && A.hooks.filter(function (h) { return String(h.c || '').replace('*', '') === id; })[0];
    var moved = res && res.after > res.before && res.after >= 2 ? '<p><b>' + M.ideas[id].name + ' is now ' + STAGES[res.after] + '.</b></p>' : '';
    return '<div id="wk-fb" class="stack" aria-live="polite">' +
      (q.type === 'card' ? '' : '<div class="fb ' + (g.ok ? 'ok' : 'no') + '"><b>' + word + '</b> ' + why + '</div>') + (q.after || '') +
      (!g.ok && W.conf === 2 ? '<p class="small">You were sure about this one. Those are the most useful to catch, so it stays at the top of your mistakes until you get it right on another day.</p>' : '') +
      moved + others + (g.ok ? '' : A.mixHtml(id)) + (hook ? '<div class="box"><span class="label">Memory hook</span><b>' + hook.h + '</b><br>' + md(hook.w) + '</div>' : '') +
      '<details class="chk"><summary>' + (g.ok ? 'Read the lesson' : 'Re-read the lesson') + ': ' + M.ideas[id].name + '</summary>' + A.teachHtml(id) + '</details>' + A.nextLine(res) +
      (q.from ? '<p class="small muted">' + q.from + (W.x.own ? '. The answer key is unofficial, so trust your notes if they disagree.' : '.') + '</p>' : '') +
      '<div class="row"><button class="btn" id="wk-next" data-a="wknext">' + (W.i + 1 >= W.steps.length ? 'Finish' : 'Next') + ' (Enter)</button>' +
      (!g.ok && !W.give && q.type === 'cloze' ? '<button class="btn ghost" data-a="wkcount">My answer was right, count it</button>' : '') + '</div></div>';
  }
  function vEnd() {
    var ids = Object.keys(W.before), up = ids.filter(function (id) { return M.stage(id) > W.before[id] && M.stage(id) >= 2; }), weak = Object.keys(W.missed), met = ids.filter(function (id) { return !W.before[id]; });
    function names(list) { var all = list.map(function (id) { return M.ideas[id].name; }); return all.join(/,/.test(all.join('')) ? '; ' : ', '); }
    var t = M.today(), tmr = dueOn(t + 1), week = dueBy(t + 7);
    return '<div class="panel stack hero"><span class="label">Workout done</span><h2>' + W.right + ' of ' + W.n + ' right</h2>' +
      (up.length ? '<p><b>Moved up:</b> ' + up.map(function (id) { return M.ideas[id].name + ' is now ' + STAGES[M.stage(id)]; }).join(', ') + '.</p>' : '') +
      (met.length ? '<p><b>New today:</b> ' + names(met) + '. ' + (met.length === 1 ? 'It comes' : 'They come') + ' back soon to see whether ' + (met.length === 1 ? 'it' : 'they') + ' stuck.</p>' : '') +
      (weak.length ? '<p><b>Needs another look:</b> ' + names(weak) + '. ' + (weak.length === 1 ? 'It is' : 'They are') + ' in tomorrow\'s workout.</p>' : '') +
      '<p class="muted">' + (tmr ? plural(tmr, 'idea') + ' to check tomorrow' : 'Nothing to check tomorrow') + ', ' + week + ' over the next week.</p>' +
      '<div class="row"><button class="btn" data-a="wkend">Done</button><button class="btn ghost" data-a="wkmore">Keep going</button></div></div>';
  }

  /* ================= CALCULATIONS ================= */
  // Every calculation in the class with its equation: a sheet to read, and new numbers to practice with.
  var sheet = {};
  function calcs() { return M.order.reduce(function (out, id) { return A.inSel(M.ideas[id].u) ? out.concat(M.ideas[id].items.filter(function (x) { return x.num; })) : out; }, []); }
  function vCalc() {
    var list = calcs();
    return '<div class="stack"><h2>Calculations</h2><p class="muted" style="max-width:68ch">New numbers every time. After each one you get the equation, how to tell it is the right one, and every step.</p>' + A.picker() + '</div>' +
      (!list.length ? '<div class="panel"><p class="muted">No calculations in these ' + ul + 's.</p></div>' :
        '<div class="row"><button class="btn" data-a="wkcalc">Start ' + plural(Math.min(10, list.length), 'mixed problem') + '</button></div>' +
        '<div class="panel stack"><h3>The equations</h3><div class="ideas">' + list.map(function (x) {
          return '<div class="idea"><div><b>' + x.name + '</b><div class="small">' + (sheet[x.id] || (sheet[x.id] = x.make().eq)) + '</div></div>' + A.stageTag(x.idea) + '<button class="btn ghost" data-a="wkcalc" data-v="' + x.id + '" aria-label="Practice: ' + esc(x.name) + '">Practice</button></div>';
        }).join('') + '</div></div>');
  }

  /* ================= PROGRESS ================= */
  function tile(label, a, note) {
    var enough = a[1] >= 5;
    return '<div class="tile"><span class="small">' + label + '</span><span class="num">' + (enough ? G.pct(a) + '%' : '–') + '</span><span class="small muted">' + (enough ? a[0] + ' of ' + a[1] + ' ' + note : 'Shows after 5 ' + note + ' (' + a[1] + ' so far)') + '</span></div>';
  }
  function vProgress() {
    var s = M.stats(), all = A.stageCounts(M.order), miss = M.mistakes();
    var units = A.units.map(function (u) {
      var ids = idsIn(u); if (!ids.length) return '';
      return '<details class="pg-unit" data-u="' + u + '"' + (P.open === u ? ' open' : '') + '><summary><span>' + u + '. ' + UNITS[u] + '</span>' + A.stageBar(A.stageCounts(ids)) + '</summary><div class="ideas">' + ids.map(function (id) {
        var st = M.stage(id), d = M.dueDay(id), need = M.complete(id) ? '' : st ? 'Still needs: ' + M.missing(id).join(', ') + '.' : '';
        return '<div class="idea"><div><b>' + M.ideas[id].name + '</b><div class="small muted">' + (d === null ? 'Not started.' : 'Next check ' + when(d) + '. ') + need + '</div></div>' + A.stageTag(id) + '<button class="btn ghost" data-a="wkidea" data-v="' + id + '" aria-label="Practice ' + esc(M.ideas[id].name) + '">Practice</button></div>';
      }).join('') + '</div></details>';
    }).join('');
    var list = miss.slice(0, 40).map(function (k) {
      var x = M.items[k], it = M.itemRec(k);
      return '<li><b>' + x.name + '</b><div class="small">' + (it.pick ? 'You said: ' + it.pick + '<br>' : '') + (x.ans ? 'Right answer: ' + x.ans : '') + '</div><div class="small muted">' + M.ideas[x.idea].name + (it.sure ? ' · you were sure' : '') + '</div></li>';
    }).join('');
    return '<div class="stack"><h2>Progress</h2><p class="muted" style="max-width:68ch">What you still know after time away, not how many questions you have clicked through.</p></div>' +
      '<div class="tiles">' + tile('Still knew it after a week', s.week, 'checks') + tile('After a month', s.month, 'checks') + tile('New situations, first try', s.unseen, 'problems') + tile('Right when you said Sure', s.sure, 'answers') + '</div>' +
      (s.solid[1] >= 5 ? '<p class="small" style="max-width:68ch">Is Solid honest? Of the ideas marked Solid, you still knew <b>' + G.pct(s.solid) + '%</b> when they came back a week or more later (' + s.solid[0] + ' of ' + s.solid[1] + ').</p>' : '') +
      (s.sure[1] >= 20 && G.pct(s.sure) < 80 ? '<p class="small" style="max-width:68ch">When you say Sure you are right ' + G.pct(s.sure) + '% of the time. Aim for about 90%: before you tap Sure, try to say why the other options are wrong.</p>' : '') +
      '<div class="panel stack"><h3>Ideas</h3>' + A.stageBar(all) + legend(all) + '<div>' + units + '</div></div>' +
      '<div class="panel stack" id="pg-miss"><h3>Open mistakes (' + miss.length + ')</h3>' + (miss.length ? '<div class="row"><button class="btn" data-a="wkfix">Work on them now</button></div><ul class="misses">' + list + '</ul>' + (miss.length > 40 ? '<p class="small muted">And ' + (miss.length - 40) + ' more.</p>' : '') : '<p class="muted">None. When you get something wrong in any mode, it shows up here with what you said and the right answer.</p>') + '</div>' +
      backupPanel() + shelfPanel();
  }

  /* ---------- backup, finished classes, reset ---------- */
  // Every class keeps its record under its own prefix; "gym_" holds what they share.
  function prefixes() { return window.CLASSES.map(function (c) { return c.prefix || c.id + '_'; }).concat('gym_', A.prefix); }
  function shared(k, d) { try { return JSON.parse(localStorage.getItem('gym_' + k)) || d; } catch (e) { return d; } }
  function share(k, v) { try { localStorage.setItem('gym_' + k, JSON.stringify(v)); } catch (e) {} }
  function backupPanel() {
    var at = shared('backup', 0);
    return '<div class="panel stack"><h3>Backup and moving to another device</h3><p class="small muted" style="max-width:68ch">Your record is saved in this browser only. Save a backup file, send it to your other device, and load it there. Loading adds to what is already on that device: the newest answer for each idea wins, so nothing is lost.</p>' +
      '<div class="row"><button class="btn ghost" data-a="bksave">Save a backup file</button><label class="btn ghost" style="cursor:pointer">Load a backup file<input type="file" id="bk-file" accept=".json,application/json" hidden></label><span class="small muted">' + (P.bkmsg || (at ? 'Last saved ' + new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Never saved')) + '</span></div></div>';
  }
  function backupNudge() {
    var at = shared('backup', 0);
    return M.stats().answers >= 100 && Date.now() - at > 14 * 864e5 ? '<p class="small muted">Your record lives only in this browser, and it was ' + (at ? 'last backed up more than two weeks ago' : 'never backed up') + '. <button class="textbtn" data-a="bksave">Save a backup file</button></p>' : '';
  }
  function saveBackup() {
    var file = G.exportAll(localStorage, prefixes(), new Date().toISOString()), text = JSON.stringify(file), name = 'study-gym-backup-' + new Date().toLocaleDateString('en-CA') + '.json', send = null;
    function done(msg) { share('backup', Date.now()); P.bkmsg = msg; render(); }
    function download() {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      done('Saved to your downloads.');
    }
    // A phone can hand the file straight to another device (AirDrop, email). Canceling that saves nothing.
    try { send = window.matchMedia('(pointer: coarse)').matches && { files: [new File([text], name, { type: 'application/json' })] }; } catch (e) {}
    if (send && navigator.canShare && navigator.canShare(send)) navigator.share(send).then(function () { done('Backup file sent.'); }, function (e) { if (e.name !== 'AbortError') download(); });
    else download();
  }
  function loadBackup(f) {
    f.text().then(function (t) { return G.importAll(localStorage, prefixes(), JSON.parse(t)); }).then(function () { location.reload(); }, function () { P.bkmsg = 'That file is not a Study Gym backup.'; render(); });
  }
  function shelfPanel() {
    var on = shared('shelf', []).indexOf(C.id) > -1;
    return '<div class="panel stack"><h3>This class</h3><div class="row"><button class="btn ghost" data-a="shelf">' + (on ? 'Bring this class back' : 'I finished this class') + '</button><button class="btn ghost" data-a="reset">Erase all progress</button></div><p class="small muted">' + (on ? 'It is under Finished classes on the front page. Your record is kept.' : 'Finishing a class only moves it out of the way on the front page. Your record is kept.') + '</p></div>';
  }

  /* ================= events ================= */
  function click(a, v, t) {
    if (a.slice(0, 2) === 'ed') return examClick(a, v);
    switch (a) {
      case 'wkmin': T.mins = +v; store.set('mins', T.mins); T.plan = null; render(); break;
      case 'wkstart': start(v === 'ahead' ? plan(true).steps : (T.plan || plan()).steps); A.go('today'); break;
      case 'wkmore': { var keep = T.mins; T.mins = 5; var p = plan(); if (!p.steps.length) p = plan(true); T.mins = keep; W = null; start(p.steps); A.go('today'); break; }
      case 'wkidea': {
        var isNew = M.isNew(v), some = M.ideas[v].items.filter(function (x) { return !x.spare; }).length, read = S.tab === 'learn';
        if (read) M.taught(v);                           // the lesson is right above the button they tapped
        start(['pick', 'pick', 'pick'].slice(0, Math.max(1, some)).map(function (w, i) { return { idea: v, item: null, why: isNew && !i ? 'new' : w, taught: read && !i }; }));
        if (isNew && read) W.before[v] = 0;
        A.go('today'); break;
      }
      case 'wkcalc': start((v ? [v, v, v] : A.fresh(calcs().map(function (x) { return x.id; }), String).slice(0, 10)).map(function (k) { return { idea: M.items[k].idea, item: k, why: 'pick' }; })); A.go('today'); break;
      case 'wkfix': start(M.mistakes().slice(0, 12).map(function (k) { return { idea: M.items[k].idea, item: k, why: 'fix' }; })); A.go('today'); break;
      case 'wkteach': W.phase = 'teach'; W.ex = null; M.taught(W.steps[W.i].idea); W.steps[W.i].taught = true; W.before[W.steps[W.i].idea] = 0; render(); window.scrollTo(0, 0); break;
      case 'wktest': ask(); render(); window.scrollTo(0, 0); break;
      case 'wkpick': W.pick = +v; render(); break;
      case 'wkset': { var r = W.q.rows[+t.dataset.k]; W.vals[+t.dataset.k] = r.opts.filter(function (o) { return String(o[0]) === v; })[0][0]; W.msg = ''; render(); break; }
      case 'wkflip': W.flip = true; render(); break;
      case 'wkrate': settle({ ok: v !== '0', soft: v === '1' }, null); if (v !== '0') next(); break;
      case 'wksub': W.msg = W.q.type === 'fields' ? 'Answer every row first.' : W.q.type === 'mc' ? '' : 'Type an answer first.'; submit(v === undefined ? null : +v); break;
      case 'wkgive': submit(null, true); break;
      case 'wkhint': W.hint = W.shown = true; render(); break;
      case 'wkcount': W.res = A.amend({ ok: true, pick: null }); W.g = { ok: true }; W.right++; delete W.missed[W.steps[W.i].idea]; W.steps = W.steps.filter(function (s, i) { return i <= W.i || s.why !== 'again' || s.idea !== W.steps[W.i].idea; }); render(); break;
      case 'wknext': next(); break;
      case 'wkend': W = null; T.plan = null; render(); window.scrollTo(0, 0); break;
      case 'pgunit': P.open = +v; A.go('progress'); { var el = document.querySelector('[data-u="' + v + '"]'); if (el) el.scrollIntoView({ block: 'center' }); } break;
      case 'bksave': saveBackup(); break;
      case 'shelf': { var s = shared('shelf', []), i = s.indexOf(C.id); if (i > -1) s.splice(i, 1); else s.push(C.id); share('shelf', s); render(); break; }
      case 'reset':
        if (t.dataset.armed) { M.reset(); T.plan = null; A.publish(); render(); window.scrollTo(0, 0); }
        else { t.dataset.armed = '1'; t.textContent = 'Tap again to erase all progress'; }
        break;
      default: return false;
    }
    return true;
  }
  function input(i, t) {
    if (i === 'wkin') W.val = t.value;
    else if (i === 'edname') T.edit.label = t.value;
    else if (i === 'eddate') T.edit.date = t.value;
    else if (i === 'wkfrom') { store.set('from', +t.value); T.plan = null; render(); }
    else return false;
    return true;
  }
  document.addEventListener('change', function (e) { if (e.target.id === 'bk-file' && e.target.files[0]) loadBackup(e.target.files[0]); });
  // Remember which units are folded open so a redraw does not close them.
  document.addEventListener('toggle', function (e) { var u = e.target.dataset && e.target.dataset.u; if (u) P.open = e.target.open ? +u : P.open === +u ? null : P.open; }, true);
  // Keys: numbers pick an answer, then S / N / G for sure, not sure, guessing. Enter checks and moves on. Space turns a card.
  document.addEventListener('keydown', function (e) {
    if (S.tab !== 'today' || !W || e.metaKey || e.ctrlKey || e.altKey) return;
    var tag = e.target.tagName, onButton = e.target.closest && e.target.closest('button, summary'), k = e.key.toLowerCase(), q = W.q;
    if (e.key === 'Enter') {
      if (tag === 'TEXTAREA' || onButton) return;
      e.preventDefault();
      if (W.phase === 'done') next();
      else if (W.phase === 'ask' && q.type === 'card') { if (!W.flip) click('wkflip'); }
      else if (W.phase === 'ask' && q.type !== 'mc') click('wksub');
      return;
    }
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || W.phase !== 'ask') return;
    if (q.type === 'mc') {
      if (/^[1-9]$/.test(k) && q.o[k - 1]) click('wkpick', k - 1);
      else if (W.pick !== null && 'sng'.indexOf(k) > -1) submit({ s: 2, n: 1, g: 0 }[k]);
    } else if (q.type === 'card') {
      if (k === ' ' && !W.flip && !onButton) { e.preventDefault(); click('wkflip'); }
      else if (W.flip && /^[123]$/.test(k)) click('wkrate', String(k - 1));
    }
  });

  A.views.today = vToday; A.views.progress = vProgress;
  A.register({
    tabs: (C.problems || []).length ? [['calc', 'Calculations', vCalc, { note: 'Every equation in one place, and new numbers to practice with.' }]] : [],
    click: click, input: input
  });
  A.startWorkout = function () { click('wkstart'); };
})();
