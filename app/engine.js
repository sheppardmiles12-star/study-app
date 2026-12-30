/* Study app engine. Shared by every class. All class content comes from window.COURSE (classes/<id>/content.js).
   What you know is tracked per idea in app/memory.js; the Today page, the daily workout and the Progress page are in
   app/workout.js. Optional class-specific tabs register via StudyApp.register() (classes/<id>/extras.js).
   Nothing in here should mention a particular class. */
(function () {
  'use strict';
  // A page saved before version 22 does not load app/memory.js. Fetch a new copy of the page instead of showing a blank one.
  if (!window.GymMemory) {
    if (!/[?&]fresh=/.test(location.search)) location.replace(location.pathname + location.search + '&fresh=' + Date.now() + location.hash);
    else document.getElementById('main').innerHTML = '<div class="panel"><p>An update is still coming out. Try again in a few minutes. Your progress is safe.</p></div>';
    return;
  }
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var C = window.COURSE;
  var UNITS = C.units;
  var UIDS = Object.keys(UNITS).map(Number).sort(function (a, b) { return a - b; });
  var UL = C.unitLabel || 'Unit';
  var RAW_CARDS = C.cards || [], RAW_QS = C.questions || [], LESSONS = C.lessons || {};
  var RAW_TF = C.tf || [], RAW_CLOZE = C.cloze || [], RAW_MATCH = C.match || [];
  var RAW_SORTS = C.sorts || [], RAW_LISTS = C.lists || [], HOOKS = C.hooks || [];
  var EXAM = C.exam || { questions: [] }, GAPS = EXAM.gaps || [];
  var PREFIX = C.storagePrefix || (C.id + '_');
  var EXT = [];
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(PREFIX + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch (e) {} }
  };
  function hash(s) { var x = 5381; for (var i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return 'k' + (x >>> 0).toString(36); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function md(s) { return s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>'); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function fmt(n) { return Number(n).toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 0 }); }
  function money(n) { return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many || one + 's'); }
  // Explanations may use **bold** and line breaks (\n) for step-by-step work.
  function rich(t) { return md(t || '').replace(/\n/g, '<br>'); }

  /* ---------- ideas ---------- */
  // C.concepts lists the ideas a class teaches. Without it the class still works: each lesson becomes an idea.
  function lessonAt(key) { var p = key.split('.'), U = LESSONS[p[0]]; return U && U.items[p[1] - 1]; }
  var IDEAS = (C.concepts || UIDS.reduce(function (out, u) {
    var L = LESSONS[u] ? LESSONS[u].items : [];
    return out.concat(L.length ? L.map(function (l, i) { return [u + '.' + (i + 1), u, l.h, [u + '.' + (i + 1)]]; }) : [['u' + u, u, UNITS[u], []]]);
  }, [])).map(function (c) { return { id: c[0], u: c[1], name: c[2], lessons: c[3] || [], also: c[4] || [] }; });
  var M = window.GymMemory.create({
    store: store, ideas: IDEAS, mixups: C.mixups, pace: C.pace,
    exams: (C.exams || []).map(function (e) { return { id: 'c:' + e.label, label: e.label, date: e.date, units: e.units }; })
  });

  /* ---------- questions ---------- */
  // Every card and question names the idea it tests (its last field, or `c`). After the id, * means a new-situation problem
  // and ? means the answer is not certain, so it is shown with a warning and never counts.
  // One with no idea goes to the idea in its unit that shares the most words with it.
  function words(t) { return String(t).toLowerCase().replace(/<[^>]+>/g, ' ').match(/[a-z]{4,}/g) || []; }
  function place(u, text) {
    var w = words(text), best = null, top = -1;
    IDEAS.forEach(function (c) {
      if (u && c.u !== u) return;
      if (!c.words) c.words = words(c.name + ' ' + c.lessons.map(function (k) { var l = lessonAt(k); return l ? l.h + ' ' + l.t.join(' ') + ' ' + (l.ex || '') : ''; }).join(' '));
      var n = w.filter(function (x) { return c.words.indexOf(x) > -1; }).length;
      if (n > top) { top = n; best = c.id; }
    });
    return best;
  }
  /* x: { id, u, tag, name, secs, make }. make() returns the question for the workout, one of:
       { type: 'card', q, a }                          reveal and rate yourself
       { type: 'mc', q, o: [{ t, ok, why }], e }       pick one
       { type: 'cloze', q: 'a ___ b', a: [accepted] }  type the missing word
       { type: 'list', q, items: [[text, keywords]] }  type everything you remember
       { type: 'num', q, a, unit, eq, cue, work, traps }  a calculation, see num() below
       { type: 'fields', q, rows: [{ label, opts: [[value, text]], a }], near, e, after }   near: rows that may be wrong and still count as almost
     Optional on any: sit (the situation, above the question), table (HTML under it), from (where it comes from). */
  function addItem(x) {
    var t = String(x.tag || ''), id = t.replace(/[*?]/g, '');
    if (t.indexOf('?') > -1) return;
    if (t.indexOf('*') > -1) x.app = true;
    x.idea = M.ideas[id] ? id : place(Array.isArray(x.u) ? x.u[0] : x.u, x.name);
    if (x.idea) M.add([x]);
  }
  /* A calculation: a is the answer, unit is %, $, 'trillion dollars', 'years', ...; eq the equation in words; cue how to tell
     that this is the equation to use; work the steps, one per line; traps [[wrong number, which mistake gives it]].
     show (the answer as text) and tol (how far off still counts) are filled in unless given. hint: what to type, if the unit does not say it. */
  function num(p) {
    var big = Math.abs(p.a), m = String(p.unit).match(/^(\w+illion) dollars$/), n = fmt(Math.round(big * 100) / 100), sign = p.a < 0 && big >= 0.005 ? '−' : '';
    p.type = 'num';
    if (p.show === undefined) p.show = sign + (p.unit === '%' ? fmt(Math.round(big * 10) / 10) + '%' : p.unit === '$' ? (big % 1 && big < 1000 ? money(big) : '$' + fmt(Math.round(big))) : m ? '$' + n + ' ' + m[1] : n + ' ' + p.unit);
    if (p.tol === undefined) p.tol = p.unit === '%' ? 0.1 : p.unit === 'years' ? 0.5 : p.unit === '$' && big >= 100 ? Math.max(0.5, big / 2000) : 0.011;
    // A wrong method that lands close by must not slip through as a rounding difference.
    (p.traps || []).forEach(function (t) { var gap = Math.abs(t[0] - p.a); if (gap > 1e-6) p.tol = Math.min(p.tol, gap / 2); });
    return p;
  }
  // Numbers where a wrong method gives nearly the right answer teach nothing, so those are rolled again.
  var CLOSE = { '%': 0.1, years: 1, days: 2 };
  function roll(make) {
    for (var i = 0, q; i < 50; i++) {
      q = num(make());
      if (!(q.traps || []).some(function (t) { return Math.abs(t[0] - q.a) < (CLOSE[q.unit] || 0.011); })) break;
    }
    return q;
  }
  function mc(right, wrong, e) { return { type: 'mc', o: shuffle([{ t: right, ok: true }].concat(wrong.map(function (t) { return { t: t, ok: false }; }))), e: e }; }

  // Two units can have a card with the same front, so a repeat gets its unit in the id.
  var fronts = {};
  var CARDS = RAW_CARDS.map(function (c) {
    var h = hash(c[1]); if (fronts[h]) h = hash(c[1] + '|' + c[0]); fronts[h] = 1;
    return { id: 'c:' + h, u: c[0], f: c[1], b: c[2], tag: c[3] };
  });
  var QS = RAW_QS.map(function (q) { return { id: 'q:' + hash(q[1]), u: q[0], q: q[1], o: q[2], e: rich(q[3]), tag: q[4] }; });
  // Optional EXAM.sets: [{ id, label, intro }]. A question's 6th field names its set; without one it is in set 'main'.
  var EXQ = EXAM.questions.map(function (r) { return { id: 'x:' + r[0], n: r[0], q: r[1], o: r[2], a: r[3], e: rich(r[4]), set: r[5] || 'main', tag: r[6], doubt: /\?/.test(r[6] || '') }; });
  var SETS = EXAM.sets || [];
  var idTF = function (r) { return 't:' + hash(r[1]); }, idCloze = function (r) { return 'z:' + hash(r[1]); }, idSet = function (k, s) { return k + ':' + hash(s.title); };

  CARDS.forEach(function (c) { addItem({ id: c.id, u: c.u, tag: c.tag, name: c.f, ans: c.b, secs: 20, make: function () { return { type: 'card', q: c.f, a: c.b }; } }); });
  QS.forEach(function (q) { addItem({ id: q.id, u: q.u, tag: q.tag, name: q.q, ans: q.o[0], secs: /\*/.test(q.tag) ? 50 : 35, make: function () { var x = mc(q.o[0], q.o.slice(1), q.e); x.q = q.q; return x; } }); });
  RAW_CLOZE.forEach(function (r) { addItem({ id: idCloze(r), u: r[0], tag: r[3], name: r[1].replace('___', '____'), ans: r[2][0], secs: 25, make: function () { return { type: 'cloze', q: r[1], a: r[2] }; } }); });
  RAW_LISTS.forEach(function (s) { addItem({ id: idSet('l', s), u: s.u, tag: s.c, name: 'List: ' + s.title, ans: s.items.map(function (i) { return i[0]; }).join(', '), secs: 20 + 8 * s.items.length, make: function () { return { type: 'list', q: s.title, items: s.items }; } }); });
  // In the workout a sorting set asks for 5 of its examples at once.
  RAW_SORTS.forEach(function (s) {
    addItem({ id: idSet('s', s), u: s.u, tag: s.c, name: 'Sort: ' + s.title, secs: 45, make: function () {
      return { type: 'fields', q: s.title, near: 1, rows: shuffle(s.items).slice(0, 5).map(function (it) { return { label: it[0], opts: s.b.map(function (b, i) { return [i, b]; }), a: it[1] }; }) };
    } });
  });
  // True/false is a coin flip, so the workout only uses it to fix one you got wrong.
  RAW_TF.forEach(function (r) { addItem({ id: idTF(r), u: r[0], tag: r[4], name: 'True or false: ' + r[1], ans: r[2] ? 'True' : 'False', spare: true, secs: 15, make: function () { return { type: 'mc', q: 'True or false? ' + r[1], o: [{ t: 'True', ok: r[2] }, { t: 'False', ok: !r[2] }], e: r[3] }; } }); });
  EXQ.forEach(function (q) {
    addItem({ id: q.id, u: null, tag: q.tag, name: q.q, ans: q.o[q.a], exam: true, own: EXAM.ownKey, secs: 45, make: function () {
      return { type: 'mc', q: q.q, o: q.o.map(function (t, i) { return { t: t, ok: i === q.a }; }), e: q.e, from: 'Practice exam question ' + q.n };
    } });
  });

  // C.problems: [{ c: idea, name, make(r) }], calculations with new numbers every time. r gives random numbers and tables.
  function randInt(a, b, step) { step = step || 1; return a + step * Math.floor(Math.random() * (Math.floor((b - a) / step) + 1)); }
  function pickOne(list) { return list[Math.floor(Math.random() * list.length)]; }
  var DICE = { int: randInt, pick: pickOne, money: function (n) { return n % 1 ? money(n) : '$' + fmt(n); }, fmt: fmt, table: function (head, rows) { return tblHtml({ head: head, rows: rows }); } };
  (C.problems || []).forEach(function (p) {
    addItem({ id: 'n:' + hash(p.c + p.name), tag: p.c, name: p.name, secs: p.secs || 80, app: true, gen: true, num: true, make: function () { return roll(function () { return p.make(DICE); }); } });
  });

  /* ---------- one record for every mode ---------- */
  var latest = null;
  function plain(html) { return String(html).replace(/<sup>/g, '^').replace(/<[^>]+>/g, ''); }
  // For a question with several rows: what they picked in the rows they got wrong.
  function rowMiss(rows, vals) {
    function say(r, v) { var o = r.opts.filter(function (x) { return x[0] === v; })[0]; return o ? o[1] : 'nothing'; }
    return rows.map(function (r, i) { return vals[i] === r.a ? '' : r.label + ': ' + say(r, vals[i]) + ' (it was ' + say(r, r.a) + ')'; }).filter(Boolean).join('. ');
  }
  // a: see record() in memory.js. Every mode calls this, so a miss anywhere brings the idea back in the next workout.
  function answer(a) {
    if (a.pick) a.pick = plain(a.pick);
    var res = M.record(a);
    latest = res && { a: a, res: res };
    publish(); keepStorage();
    return res;
  }
  // "I guessed" and "count it as right": take the last answer back and record the corrected one.
  function amend(change) { if (!latest) return null; latest.res.undo(); Object.keys(change).forEach(function (k) { latest.a[k] = change[k]; }); return answer(latest.a); }
  // The class picker shows how much is due without loading every class.
  function publish() {
    try { var all = JSON.parse(localStorage.getItem('gym_summary') || '{}'); all[C.id] = M.summary(); localStorage.setItem('gym_summary', JSON.stringify(all)); } catch (e) {}
  }
  // Ask the browser not to clear this site's data when space runs low.
  function keepStorage() { keepStorage = function () {}; if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); }
  // First visit since ideas were tracked: carry over what the old per-mode counters knew.
  function carryOver() {
    if (store.get('mem', null)) return;
    var box = store.get('box', {}), qs = store.get('qstat', {}), old = [];
    CARDS.forEach(function (c) { var b = c.id === 'c:' + hash(c.f) ? box[hash(c.f)] : undefined; if (b !== undefined) old.push({ item: c.id, r: b, w: b ? 0 : 1, missed: !b }); });
    QS.forEach(function (q) { var s = qs[hash(q.q)]; if (s) old.push({ item: q.id, r: s.r, w: s.w, missed: s.last === 0 }); });
    store.get('exwrong', []).forEach(function (n) { old.push({ item: 'x:' + n, r: 0, w: 1, missed: true }); });
    EXT.forEach(function (x) { if (x.old) old = old.concat(x.old(store)); });
    M.seed(old);
  }
  // Shuffled, with anything seen in the last 12 hours moved to the back so questions do not repeat too soon.
  function fresh(list, id) { var a = shuffle(list), seen = function (x) { return M.recent(id(x)); }; return a.filter(function (x) { return !seen(x); }).concat(a.filter(seen)); }

  /* ---------- small shared pieces of screen ---------- */
  function when(day) {
    var n = day - M.today(), d = new Date(window.GymMemory.dateOfDay(day) + 'T12:00:00');
    return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : n < 7 ? 'on ' + d.toLocaleDateString('en-US', { weekday: 'long' }) : 'on ' + d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' (' + n + ' days)';
  }
  var STAGES = window.GymMemory.STAGES;
  function stageTag(id) { var s = M.stage(id); return '<span class="stage"><i class="sw s' + s + '"></i>' + STAGES[s] + '</span>'; }
  // One thin bar split into New / Learning / Solid / Applied. n: the four counts.
  function stageBar(n) {
    var sum = n[0] + n[1] + n[2] + n[3] || 1, say = STAGES.map(function (s, i) { return n[i] + ' ' + s; }).join(', ');
    return '<div class="sbar" role="img" aria-label="' + say + '" title="' + say + '">' + [3, 2, 1, 0].map(function (i) { return n[i] ? '<i class="s' + i + '" style="flex:' + n[i] / sum + '"></i>' : ''; }).join('') + '</div>';
  }
  function stageCounts(list) { var n = [0, 0, 0, 0]; list.forEach(function (id) { n[M.stage(id)]++; }); return n; }
  // Shown under the feedback in every mode: which idea it was and when it comes back.
  function nextLine(res) { return res ? '<p class="small muted">Idea: <b>' + M.ideas[res.idea].name + '</b>. Next check ' + when(res.due) + '.</p>' : ''; }
  function guessBtn(z, ok) { return !ok || !z.res ? '' : z.guessed ? '<span class="small muted">Counted as a guess, so it comes back tomorrow.</span>' : '<button class="btn ghost" data-a="guessed">I guessed</button>'; }

  var S = {
    tab: 'today',
    cs: null,
    sel: store.get('sel', UIDS).filter(function (u) { return UNITS[u]; }),
    P: {}, hookTest: false, hookOpen: {},
    learnUnit: store.get('learnUnit', null),
    qz: { phase: 'setup', n: 10, exam: false },
    ex: { phase: 'setup', n: 25, exam: true, set: SETS.length ? SETS[0].id : null }
  };
  if (!S.sel.length) S.sel = UIDS.slice();

  /* ---------- pages ---------- */
  // Built in start(), after any extras have registered. Modes with no content for this class are left out.
  // warm: games and look-ups. Fine for getting started, but being right there says little, so it is not counted.
  var TABS, MODES, VIEWS = {};
  function buildTabs() {
    MODES = [
      { id: 'cards', name: 'Flashcards', note: 'Say the answer, then check it.', view: vCards, has: CARDS.length },
      { id: 'quiz', name: 'Quiz', note: 'Multiple choice, one ' + UL.toLowerCase() + ' or mixed.', view: vQuiz, has: QS.length },
      { id: 'exam', name: EXAM.title || 'Practice Exam', note: 'Exam questions with a score at the end.', view: vExam, has: EXQ.length },
      { id: 'cloze', name: 'Fill in the blank', note: 'Type the missing word.', view: vCloze, has: RAW_CLOZE.length },
      { id: 'write', name: 'Write it', note: 'Explain an idea in your own words, then compare.', view: vWrite, has: CARDS.length },
      { id: 'lists', name: 'Recall lists', note: 'Type everything you remember.', view: vLists, has: RAW_LISTS.length },
      { id: 'sort', name: 'Sort it', note: 'Put each example in the right group.', view: vSort, has: RAW_SORTS.length }
    ];
    var warm = [
      { id: 'hooks', name: 'Memory hooks', note: 'Short phrases that unpack into the full idea.', view: vHooks, has: HOOKS.length, warm: true },
      { id: 'match', name: 'Match', note: 'Pair each term with its meaning.', view: vMatch, has: RAW_MATCH.length, warm: true },
      { id: 'tf', name: 'True or false', note: 'Half of these you could get right by luck.', view: vTF, has: RAW_TF.length, warm: true }
    ];
    TABS = [['today', 'Today'], ['learn', 'Learn'], ['practice', 'Practice'], ['progress', 'Progress']].filter(function (t) { return t[0] !== 'learn' || Object.keys(LESSONS).length; });
    VIEWS.learn = vLearn; VIEWS.practice = vPractice;
    EXT.forEach(function (x) {
      (x.tabs || []).forEach(function (t) {
        var o = t[3] || {}, mode = { id: t[0], name: t[1], note: o.note || '', view: t[2], has: 1, warm: o.warm };
        if (o.top) { TABS.splice(TABS.length - 1, 0, [t[0], t[1]]); VIEWS[t[0]] = t[2]; } else (o.warm ? warm : MODES).push(mode);
      });
    });
    MODES = MODES.concat(warm).filter(function (m) { return m.has && (C.hide || []).indexOf(m.id) < 0; });
    MODES.forEach(function (m) { VIEWS[m.id] = function () { return '<div><button class="textbtn" data-a="tab" data-v="practice">&larr; All practice</button></div>' + m.view(); }; });
  }
  function isMode(id) { return MODES.some(function (m) { return m.id === id; }); }
  function renderTabs() {
    var cur = isMode(S.tab) ? 'practice' : S.tab;
    $('#tabs').innerHTML = TABS.map(function (t) { return '<button class="tab" data-a="tab" data-v="' + t[0] + '"' + (cur === t[0] ? ' aria-current="page"' : '') + '>' + t[1] + '</button>'; }).join('');
  }
  // The next exam, in the header.
  function countdown() {
    var e = M.upcoming()[0], d = e && window.GymMemory.dayOfDate(e.date) - M.today();
    $('#countdown').textContent = !e ? '' : d === 0 ? 'Today: ' + e.label : plural(d, 'day') + ' to ' + e.label;
  }
  function vPractice() {
    function grid(list) { return '<div class="modes">' + list.map(function (m) { return '<button class="mode" data-a="tab" data-v="' + m.id + '"><b>' + m.name + '</b><span class="small muted">' + m.note + '</span></button>'; }).join('') + '</div>'; }
    var main = MODES.filter(function (m) { return !m.warm; }), warm = MODES.filter(function (m) { return m.warm; });
    return '<div class="stack"><h2>Practice</h2><p class="muted" style="max-width:68ch">Extra work when you want it. Everything here counts toward the same record as Today\'s workout, so anything you miss comes back there.</p></div>' + grid(main) +
      (warm.length ? '<div class="stack"><h3>Warm-ups and look-ups</h3><p class="muted small" style="max-width:68ch">Good for getting started. A right answer in these does not prove you know it, so it does not move you forward.</p></div>' + grid(warm) : '');
  }

  /* ---------- LEARN ---------- */
  function paras(arr) {
    var out = '', list = [];
    function flush() { if (list.length) { out += '<ul class="tight">' + list.map(function (x) { return '<li>' + md(x) + '</li>'; }).join('') + '</ul>'; list = []; } }
    arr.forEach(function (p) {
      if (p === '[[tbl]]' || p === '[[viz]]') { flush(); out += p; }
      else if (p.indexOf('- ') === 0) list.push(p.slice(2));
      else { flush(); out += '<p>' + md(p) + '</p>'; }
    });
    flush(); return out;
  }
  function tblHtml(t) {
    return '<div class="scroll"><table class="tbl"><thead><tr>' + t.head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
      t.rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  // Lesson diagrams come from a class's extras.js: viz(key) returns { svg, cap } or null.
  function vizHtml(k) {
    for (var i = 0; i < EXT.length; i++) {
      var r = EXT[i].viz && EXT[i].viz(k);
      if (r) return '<figure class="viz">' + r.svg + '<figcaption class="small muted">' + r.cap + '</figcaption></figure>';
    }
    return '';
  }
  function lessonBody(l) {
    var body = paras(l.t), hasT = body.indexOf('[[tbl]]') > -1, hasV = body.indexOf('[[viz]]') > -1;
    body = body.replace('[[tbl]]', l.tbl ? tblHtml(l.tbl) : '').replace('[[viz]]', l.viz ? vizHtml(l.viz) : '');
    if (l.tbl && !hasT) body += tblHtml(l.tbl);
    if (l.viz && !hasV) body += vizHtml(l.viz);
    if (l.ex) body += '<div class="box"><span class="label">Example</span>' + md(l.ex) + '</div>';
    if (l.exam) body += '<div class="box"><span class="label">On the exam</span>' + md(l.exam) + '</div>';
    if (l.chk) body += '<details class="chk"><summary>Check yourself: ' + l.chk[0] + '</summary><p>' + md(l.chk[1]) + '</p></details>';
    return body;
  }
  // C.notes: { idea: text } for things the exams test that no lesson covers. C.mixups: [idea, idea, how to tell them apart].
  function noteHtml(id) { return C.notes && C.notes[id] ? '<div class="box"><span class="label">Also know</span>' + md(C.notes[id]) + '</div>' : ''; }
  function mixHtml(id) {
    return (C.mixups || []).filter(function (p) { return p[0] === id || p[1] === id; }).map(function (p) {
      return '<div class="box"><span class="label">Easy to mix up: ' + M.ideas[p[0]].name + ' and ' + M.ideas[p[1]].name + '</span>' + md(p[2]) + '</div>';
    }).join('');
  }
  // Everything the gym can teach about one idea. With no lesson, its flashcards stand in.
  function teachHtml(id) {
    var L = M.ideas[id].lessons.map(lessonAt).filter(Boolean);
    var body = L.map(function (l) { return '<h3>' + l.h + '</h3>' + lessonBody(l); }).join('') || CARDS.filter(function (c) { return M.items[c.id] && M.items[c.id].idea === id; }).slice(0, 5).map(function (c) { return '<p><b>' + c.f + '</b><br>' + c.b + '</p>'; }).join('');
    return '<div class="lbody">' + body + noteHtml(id) + mixHtml(id) + '</div>';
  }
  function ideaLines(key) {
    return IDEAS.filter(function (c) { return c.lessons.indexOf(key) > -1 && c.items.length; }).map(function (c) {
      return '<div class="idea-line">' + stageTag(c.id) + '<button class="btn ghost" data-a="wkidea" data-v="' + c.id + '">Practice: ' + c.name + '</button></div>';
    }).join('');
  }
  function vLearn() {
    var LU = UIDS.filter(function (k) { return LESSONS[k]; });
    var u = LESSONS[S.learnUnit] ? S.learnUnit : LU[0], U = LESSONS[u], items = U.items, next = LU[LU.indexOf(u) + 1];
    var chips = LU.map(function (k) { return '<button class="chip" data-a="learnunit" data-v="' + k + '" aria-pressed="' + (k === u) + '">' + k + '. ' + UNITS[k] + '</button>'; }).join('');
    var toc = items.map(function (l, i) { return '<button class="chip" data-a="jump" data-v="l' + i + '">' + (i + 1) + '. ' + l.h + '</button>'; }).join('');
    return '<div class="stack"><h2>Learn</h2><div class="row">' + chips + '</div>' + (U.intro ? '<p class="muted" style="max-width:68ch">' + U.intro + '</p>' : '') + '<details><summary style="font-size:1rem;font-family:var(--font-body)">Jump to a lesson (' + items.length + ')</summary><div class="toc" style="margin-top:8px">' + toc + '</div></details></div>' +
      items.map(function (l, i) {
        return '<article class="panel lesson stack" id="l' + i + '"><span class="label">Lesson ' + (i + 1) + ' of ' + items.length + '</span><h3>' + l.h + '</h3><div class="lbody">' + lessonBody(l) + '</div>' + ideaLines(u + '.' + (i + 1)) + '</article>';
      }).join('') +
      '<div class="panel stack"><h3>Done with ' + UL + ' ' + u + '?</h3><div class="row"><button class="btn" data-a="cardsunit" data-v="' + u + '">Flashcards for this ' + UL.toLowerCase() + '</button><button class="btn ghost" data-a="quizunit" data-v="' + u + '">Quiz this ' + UL.toLowerCase() + '</button>' + (next ? '<button class="btn ghost" data-a="learnunit" data-v="' + next + '">Next: ' + UL + ' ' + next + '</button>' : '') + '</div></div>';
  }

  /* ---------- FLASHCARDS ---------- */
  // which: 'due' (cards for ideas that are ready to check) or 'all'. Cards never leave for good: the schedule brings them back.
  function cardPool(which) { var due = which === 'due' ? M.dueIdeas() : null; return CARDS.filter(function (c) { var x = M.items[c.id]; return inSel(c.u) && (!due || (x && due.indexOf(x.idea) > -1)); }); }
  function startCards(which) {
    which = which || (cardPool('due').length ? 'due' : 'all');
    var pool = fresh(cardPool(which), function (c) { return c.id; });
    S.cs = { which: which, queue: pool, flipped: false, got: 0, missed: 0, total: pool.length };
  }
  function vCards() {
    if (!S.cs) startCards();
    var cs = S.cs;
    var head = '<div class="stack"><h2>Flashcards</h2>' + picker() + '<div class="row"><button class="chip" data-a="cardset" data-v="due" aria-pressed="' + (cs.which === 'due') + '">Ready to check (' + cardPool('due').length + ')</button><button class="chip" data-a="cardset" data-v="all" aria-pressed="' + (cs.which === 'all') + '">All (' + cardPool('all').length + ')</button></div></div>';
    if (!cs.queue.length) {
      return head + '<div class="panel stack"><h3>' + (cs.total ? 'Deck finished' : 'Nothing is ready to check here') + '</h3>' +
        '<p class="muted">' + (cs.total ? 'You got ' + cs.got + ' right and missed ' + cs.missed + '. The ones you missed come back tomorrow, the rest later.' : 'Go through all the cards instead, or come back when some are due.') + '</p>' +
        '<div class="row"><button class="btn" data-a="cardset" data-v="all">Go through all of them</button><button class="btn ghost" data-a="tab" data-v="quiz">Take a quiz</button></div></div>';
    }
    var c = cs.queue[0];
    var back = cs.flipped ? '<div class="a">' + c.b + '</div>' : '<div class="small muted">Say the answer first. Then tap or press space.</div>';
    return head + '<div class="row small muted"><span class="mono">' + cs.queue.length + ' left</span><span class="mono">right ' + cs.got + '</span><span class="mono">missed ' + cs.missed + '</span></div>' +
      '<button class="fc" data-a="flip" aria-label="Flashcard. Activate to reveal the answer"><span class="tag label">' + unitTag(c.u) + '</span><div class="q">' + c.f + '</div>' + back + '</button>' +
      (cs.flipped ? '<div class="row"><button class="btn bad" data-a="missed">Missed it (left arrow)</button><button class="btn good" data-a="got">Got it (right arrow)</button></div>' : '');
  }
  function cardAnswer(ok) {
    var cs = S.cs, c = cs.queue.shift();
    answer({ item: c.id, ok: ok });
    if (ok) cs.got++; else { cs.missed++; cs.queue.splice(Math.min(3, cs.queue.length), 0, c); }
    cs.flipped = false;
    render();
  }

  /* ---------- QUIZ ---------- */
  function mkQ(q) { return { id: q.id, u: q.u, q: q.q, e: q.e, o: shuffle(q.o.map(function (t, i) { return { t: t, ok: i === 0 }; })) }; }
  function isMissed(id) { var r = M.itemRec(id); return !!(r && r.miss); }
  function missedQs() { return QS.filter(function (q) { return inSel(q.u) && isMissed(q.id); }); }
  function startQuiz(pool, n, exam) {
    pool = fresh(pool, function (q) { return q.id; }); if (n !== 'all') pool = pool.slice(0, n);
    if (pool.length) S.qz = { phase: 'q', n: n, exam: !!exam, list: pool.map(mkQ), i: 0, picked: null, score: 0, missed: [], byU: {} };
  }
  function vQuiz() {
    var z = S.qz;
    if (z.phase === 'setup') {
      var avail = QS.filter(function (q) { return inSel(q.u); }).length, miss = missedQs().length;
      return '<div class="stack"><h2>Quiz</h2><p class="muted">' + QS.length + ' multiple choice questions. Choose one ' + UL.toLowerCase() + ' or mix several. Mixing is the best exam prep.</p></div>' +
        '<div class="panel stack">' + picker() + '<p class="small muted">' + plural(avail, 'question') + ' in your selected ' + UL.toLowerCase() + 's.</p>' +
        '<div class="label">Length</div><div class="row">' + [10, 20, 'all'].map(function (n) { return '<button class="chip" data-a="qn" data-v="' + n + '" aria-pressed="' + (String(z.n) === String(n)) + '">' + (n === 'all' ? 'Everything in set' : n + ' questions') + '</button>'; }).join('') + '</div>' +
        '<div class="label">Mode</div><div class="row"><button class="chip" data-a="qmode" data-v="0" aria-pressed="' + !z.exam + '">Learn (feedback after each)</button><button class="chip" data-a="qmode" data-v="1" aria-pressed="' + !!z.exam + '">Exam (score at the end)</button></div>' +
        '<div class="row"><button class="btn" data-a="qstart">Start quiz</button>' + (miss ? '<button class="btn ghost" data-a="quizweak">Only the ' + miss + ' I missed</button>' : '') + '</div></div>';
    }
    if (z.phase === 'done') {
      var pct = Math.round(100 * z.score / z.list.length);
      return '<div class="stack"><h2>Result</h2></div><div class="panel stack"><div class="mono" style="font-size:2.4rem;font-weight:600">' + z.score + ' / ' + z.list.length + '</div><p class="muted">' + pct + '% correct.' + (z.missed.length ? ' Review what you missed below. These come back in tomorrow\'s workout.' : ' Clean run.') + '</p>' +
        (z.missed.length ? '<div class="stack">' + z.missed.map(function (m) { return '<div class="fb no"><div class="label">' + UL + ' ' + m.u + '</div><p><b>' + m.q + '</b></p><p>Answer: ' + m.a + '</p><p class="small">' + m.e + '</p></div>'; }).join('') + '</div>' : '') +
        '<div class="stack" style="gap:4px"><span class="label">By ' + UL.toLowerCase() + '</span>' + Object.keys(z.byU).sort(function (a, b) { return a - b; }).map(function (u) { var r = z.byU[u]; return '<div class="small mono">' + UL + ' ' + u + ' ' + UNITS[u] + ': ' + r[0] + ' / ' + r[1] + (r[0] < r[1] ? '  (review this ' + UL.toLowerCase() + ')' : '') + '</div>'; }).join('') + '</div>' +
        '<div class="row">' + (z.missed.length ? '<button class="btn" data-a="qretry">Retry missed questions</button>' : '') + '<button class="btn ghost" data-a="qsetup">New quiz</button></div></div>';
    }
    var q = z.list[z.i], answered = z.picked !== null;
    var opts = q.o.map(function (o, i) {
      var cls = 'opt';
      if (answered) { if (z.exam) { if (z.picked === i) cls += ' sel'; } else if (o.ok) cls += ' right'; else if (z.picked === i) cls += ' wrong'; }
      return '<button class="' + cls + '" data-a="pick" data-v="' + i + '"' + (answered ? ' disabled' : '') + '><span class="k">' + (i + 1) + '</span><span>' + o.t + (answered && !z.exam && o.ok ? ' <b>(correct)</b>' : '') + (answered && !z.exam && z.picked === i && !o.ok ? ' <b>(your answer)</b>' : '') + '</span></button>';
    }).join('');
    var fb = '';
    if (answered) {
      var ok = q.o[z.picked].ok, last = z.i + 1 === z.list.length;
      fb = (z.exam ? '' : '<div class="fb ' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? 'Correct.' : 'Not quite.') + '</b> ' + q.e + '</div>' + nextLine(z.res)) +
        '<div class="row"><button class="btn" data-a="qnext">' + (last ? (z.exam ? 'Finish exam' : 'See result') : 'Next question') + ' (Enter)</button>' + guessBtn(z, z.exam || ok) + '</div>';
    }
    return '<div class="row" style="justify-content:space-between"><h2>Quiz</h2><span class="mono muted">' + (z.i + 1) + ' / ' + z.list.length + '</span></div>' +
      '<div class="bar"><i style="width:' + Math.round(100 * z.i / z.list.length) + '%"></i></div>' +
      '<div class="panel stack"><span class="label">' + unitTag(q.u) + '</span><h3 style="font-size:1.25rem">' + q.q + '</h3>' + opts + fb + '</div>';
  }
  function quizPick(i) {
    var z = S.qz; if (z.picked !== null) return;
    var q = z.list[z.i]; if (!q.o[i]) return;
    var ok = q.o[i].ok;
    z.picked = i; z.guessed = false;
    var bu = z.byU[q.u] || (z.byU[q.u] = [0, 0]); bu[1]++; if (ok) bu[0]++;
    z.res = answer({ item: q.id, ok: ok, pick: ok ? null : q.o[i].t });
    if (ok) z.score++; else z.missed.push({ id: q.id, u: q.u, q: q.q, e: q.e, a: q.o.filter(function (o) { return o.ok; })[0].t });
    render();
  }
  function quizNext() {
    var z = S.qz; if (z.picked === null) return;
    if (z.i + 1 >= z.list.length) { z.phase = 'done'; } else { z.i++; z.picked = null; z.res = null; }
    render(); window.scrollTo(0, 0);
  }

  /* ---------- shared unit picker ---------- */
  function inSel(u) { return S.sel.indexOf(u) > -1; }
  function uOk(u) { return Array.isArray(u) ? u.some(inSel) : inSel(u); }
  // C.groups: optional quick picks, e.g. [{ label: 'Exam 1', units: [1, 2, 3, 4] }].
  function sameSel(units) { return units.length === S.sel.length && units.every(inSel); }
  function picker() {
    var groups = (C.groups || []).map(function (g, i) { return '<button class="chip" data-a="ugroup" data-v="' + i + '" aria-pressed="' + sameSel(g.units) + '">' + g.label + '</button>'; }).join('');
    var chips = '<div class="row" role="group" aria-label="' + UL + 's to study">' +
      UIDS.map(function (u) { return '<button class="chip" data-a="utoggle" data-v="' + u + '" aria-pressed="' + inSel(u) + '">' + u + '. ' + UNITS[u] + '</button>'; }).join('') +
      '<button class="chip" data-a="uall" aria-pressed="' + (S.sel.length === UIDS.length) + '">All</button></div>';
    // With many units, keep the individual chips folded away behind a toggle so the content stays near the top.
    if (UIDS.length > 8) {
      var summary = S.sel.length === UIDS.length ? 'all' : S.sel.length === 1 ? UL.toLowerCase() + ' ' + S.sel[0] : S.sel.length + ' ' + UL.toLowerCase() + 's';
      chips = '<div class="row"><button class="chip" data-a="upick" aria-expanded="' + !!S.pickOpen + '">' + (S.pickOpen ? 'Hide ' : 'Choose ') + UL.toLowerCase() + 's (' + summary + ')</button></div>' + (S.pickOpen ? chips : '');
    }
    return '<div class="stack" style="gap:6px"><span class="label">' + UL + 's</span>' + (groups ? '<div class="row" role="group" aria-label="Quick picks">' + groups + '</div>' : '') + chips + '</div>';
  }
  // C.hideUnits: for a class where the unit gives the answer away, so it is only shown when studying one unit.
  function unitTag(u) { return C.hideUnits && S.sel.length > 1 ? '&nbsp;' : UL + ' ' + u + ' ' + UNITS[u]; }
  function setSel(units) { S.sel = units; store.set('sel', S.sel); S.cs = null; S.P = {}; }
  function norm(s) { return String(s).toLowerCase().replace(/[%$.,;:!?"'()]/g, function (c) { return c === '.' ? '.' : ''; }).replace(/\s+/g, ' ').trim(); }
  function hit(text, kws) {
    var t = String(text).toLowerCase();
    return kws.some(function (k) {
      if (/^\d+$/.test(k)) return new RegExp('(^|[^0-9])' + k + '([^0-9]|$)').test(t);
      return t.indexOf(k) > -1;
    });
  }
  // How a partly right answer counts: everything right is right, 80% is almost (soft), less is a miss.
  function partial(got, of) { return { ok: got >= 0.8 * of, soft: got < of }; }
  function doneBox(title, body, again, againLabel) {
    return '<div class="panel stack"><h3>' + title + '</h3>' + body + '<div class="row"><button class="btn" data-a="' + again + '">' + againLabel + '</button></div></div>';
  }
  function modeHead(title, note) { return '<div class="stack"><h2>' + title + '</h2>' + (note ? '<p class="muted" style="max-width:68ch">' + note + '</p>' : '') + picker() + '</div>'; }

  /* ---------- PRACTICE MODES ---------- */
  /* match */
  function startMatch() {
    var pool = RAW_MATCH.filter(function (r) { return inSel(r[0]); });
    var pick = shuffle(pool).slice(0, 6).map(function (r, i) { return { id: i, term: r[1], def: r[2] }; });
    S.P.m = { pairs: pick, L: shuffle(pick.map(function (p) { return p.id; })), R: shuffle(pick.map(function (p) { return p.id; })), sl: null, sr: null, done: {}, wrong: 0, t0: Date.now(), t1: 0, msg: '' };
  }
  function vMatch() {
    if (!S.P.m) startMatch();
    var m = S.P.m, n = m.pairs.length, head = modeHead('Match', 'A warm-up. Tap a term, then tap its meaning.');
    if (n < 2) return head + '<div class="panel"><p class="muted">Not enough terms in these ' + UL.toLowerCase() + 's. Select another one.</p></div>';
    var cnt = Object.keys(m.done).length;
    if (cnt === n) {
      return head + doneBox('Round cleared', '<p>You matched all ' + n + ' pairs in ' + Math.max(1, Math.round((m.t1 - m.t0) / 1000)) + ' seconds with ' + m.wrong + ' wrong ' + (m.wrong === 1 ? 'try' : 'tries') + '.</p>', 'mnew', 'Next round');
    }
    function col(ids, side, key) {
      return '<div class="stack" style="gap:8px">' + ids.map(function (id) {
        var p = m.pairs[id], d = m.done[id], sel = (side === 'l' ? m.sl : m.sr) === id;
        return '<button class="pbtn' + (d ? ' done' : '') + '" data-a="mpick" data-side="' + side + '" data-v="' + id + '" aria-pressed="' + sel + '"' + (d ? ' disabled' : '') + '>' + p[key] + '</button>';
      }).join('') + '</div>';
    }
    return head + '<div class="row small muted"><span class="mono">' + cnt + ' / ' + n + ' matched</span><span class="mono">wrong ' + m.wrong + '</span><span aria-live="polite">' + m.msg + '</span></div>' +
      '<div class="pairs">' + col(m.L, 'l', 'term') + col(m.R, 'r', 'def') + '</div>';
  }

  /* true or false */
  function startTF() { S.P.tf = { q: fresh(RAW_TF.filter(function (r) { return inSel(r[0]); }), idTF).slice(0, 15), i: 0, score: 0, ans: null }; }
  function vTF() {
    if (!S.P.tf) startTF();
    var t = S.P.tf, head = modeHead('True or false', 'A warm-up. You can get half of these right by luck, so only a miss counts.');
    if (!t.q.length) return head + '<div class="panel"><p class="muted">No statements for these ' + UL.toLowerCase() + 's.</p></div>';
    if (t.i >= t.q.length) return head + doneBox('Done', '<div class="mono" style="font-size:2rem;font-weight:600">' + t.score + ' / ' + t.q.length + '</div>', 'tfnew', 'New set');
    var r = t.q[t.i], a = t.ans, fb = '';
    if (a !== null) { var ok = (a === r[2]); fb = '<div class="fb ' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? 'Correct.' : 'Not quite.') + '</b> It is ' + (r[2] ? 'true' : 'false') + '. ' + r[3] + '</div><div class="row"><button class="btn" data-a="tfnext">' + (t.i + 1 === t.q.length ? 'See result' : 'Next') + '</button></div>'; }
    return head + '<div class="row small muted"><span class="mono">' + (t.i + 1) + ' / ' + t.q.length + '</span><span class="mono">score ' + t.score + '</span></div>' +
      '<div class="panel stack"><span class="label">' + unitTag(r[0]) + '</span><h3 style="font-size:1.3rem">' + r[1] + '</h3>' +
      '<div class="row"><button class="btn ghost" data-a="tfans" data-v="1"' + (a !== null ? ' disabled' : '') + '>True</button><button class="btn ghost" data-a="tfans" data-v="0"' + (a !== null ? ' disabled' : '') + '>False</button></div>' + fb + '</div>';
  }

  /* fill in the blank */
  function startCloze() { S.P.cl = { q: fresh(RAW_CLOZE.filter(function (r) { return inSel(r[0]); }), idCloze).slice(0, 12), i: 0, score: 0, res: null, val: '' }; }
  function clozeOk(val, answers) {
    var n = norm(val);
    return n !== '' && answers.some(function (a) { var na = norm(a); return n === na || (' ' + n + ' ').indexOf(' ' + na + ' ') > -1; });
  }
  function blankHtml(q, word) { return q.replace('___', '<span class="blank">' + (word || '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;') + '</span>'); }
  function vCloze() {
    if (!S.P.cl) startCloze();
    var c = S.P.cl, head = modeHead('Fill in the blank');
    if (!c.q.length) return head + '<div class="panel"><p class="muted">No sentences for these ' + UL.toLowerCase() + 's.</p></div>';
    if (c.i >= c.q.length) return head + doneBox('Done', '<div class="mono" style="font-size:2rem;font-weight:600">' + c.score + ' / ' + c.q.length + '</div>', 'clnew', 'New set');
    var r = c.q[c.i], res = c.res, fb = '';
    if (res) {
      fb = '<div class="fb ' + (res === 'ok' ? 'ok' : 'no') + '"><b>' + (res === 'ok' ? 'Correct.' : res === 'shown' ? 'Answer shown.' : 'Not quite.') + '</b> The answer is "' + r[2][0] + '".</div><div class="row">' +
        (res !== 'ok' ? '<button class="btn ghost" data-a="clcount">My answer was right, count it</button>' : '') + '<button class="btn" data-a="clnext">' + (c.i + 1 === c.q.length ? 'See result' : 'Next') + '</button></div>';
    }
    return head + '<div class="row small muted"><span class="mono">' + (c.i + 1) + ' / ' + c.q.length + '</span><span class="mono">score ' + c.score + '</span></div>' +
      '<div class="panel stack"><span class="label">' + unitTag(r[0]) + '</span><h3 style="font-size:1.3rem;line-height:1.4">' + blankHtml(r[1], res && r[2][0]) + '</h3>' +
      (res ? '' : '<div class="row"><input type="text" id="cl-in" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Your answer" placeholder="Type the missing word"><button class="btn" data-a="clcheck">Check</button><button class="btn ghost" data-a="clshow">Show answer</button></div>') + fb + '</div>';
  }

  /* sort it */
  function pickSort(avoid) {
    var pool = RAW_SORTS.filter(function (s) { return uOk(s.u); });
    var alt = pool.filter(function (s) { return s !== avoid; });
    if (alt.length) pool = alt;
    return pool.length ? sortSet(pool[Math.floor(Math.random() * pool.length)]) : null;
  }
  function sortSet(s) { return { set: s, order: shuffle(s.items.map(function (_, i) { return i; })).slice(0, 10), i: 0, score: 0, ans: null }; }
  function vSort() {
    if (!S.P.so) S.P.so = pickSort(null);
    var o = S.P.so, head = modeHead('Sort it');
    if (!o) return head + '<div class="panel"><p class="muted">No sorting sets for these ' + UL.toLowerCase() + 's.</p></div>';
    var s = o.set;
    if (o.i >= o.order.length) {
      return head + '<div class="panel stack"><span class="label">' + s.title + '</span><h3>Set done</h3><div class="mono" style="font-size:2rem;font-weight:600">' + o.score + ' / ' + o.order.length + '</div>' + nextLine(o.res) + '<div class="row"><button class="btn" data-a="sonew">Another set</button><button class="btn ghost" data-a="sosame">Repeat this set</button></div></div>';
    }
    var it = s.items[o.order[o.i]], fb = '';
    if (o.ans !== null) { var ok = o.ans === it[1]; fb = '<div class="fb ' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? 'Correct.' : 'Not quite.') + '</b> It goes in "' + s.b[it[1]] + '".</div><div class="row"><button class="btn" data-a="sonext">' + (o.i + 1 === o.order.length ? 'See result' : 'Next') + '</button></div>'; }
    return head + '<div class="row small muted"><span class="mono">' + (o.i + 1) + ' / ' + o.order.length + '</span><span class="mono">score ' + o.score + '</span></div>' +
      '<div class="panel stack"><span class="label">' + s.title + '</span><h3 style="font-size:1.3rem">' + it[0] + '</h3>' +
      '<div class="buckets">' + s.b.map(function (b, i) {
        var cls = 'opt';
        if (o.ans !== null) { if (i === it[1]) cls += ' right'; else if (i === o.ans) cls += ' wrong'; }
        return '<button class="' + cls + '" data-a="soans" data-v="' + i + '"' + (o.ans !== null ? ' disabled' : '') + '><span>' + b + '</span></button>';
      }).join('') + '</div>' + fb + '</div>';
  }

  /* write it (explain from memory) */
  function startWrite() {
    var pool = CARDS.filter(function (c) { return inSel(c.u); });
    // Ideas that are not Solid yet come first.
    var early = pool.filter(function (c) { var x = M.items[c.id]; return x && M.stage(x.idea) < 2; });
    S.P.wr = { q: fresh(early.length >= 5 ? early : pool, function (c) { return c.id; }).slice(0, 10), i: 0, shown: false, text: '', n: 0, p: 0, m: 0 };
  }
  function vWrite() {
    if (!S.P.wr) startWrite();
    var w = S.P.wr, head = modeHead('Write it');
    if (!w.q.length) return head + '<div class="panel"><p class="muted">No cards for these ' + UL.toLowerCase() + 's.</p></div>';
    if (w.i >= w.q.length) return head + doneBox('Done', '<p>Nailed it: <b>' + w.n + '</b>. Partly: <b>' + w.p + '</b>. Missed: <b>' + w.m + '</b>. What you missed comes back tomorrow.</p>', 'wrnew', 'New set');
    var c = w.q[w.i];
    var body;
    if (!w.shown) {
      body = '<label class="stack" style="gap:6px"><span class="muted small">Write the answer in your own words, from memory. Do not look at the Learn tab.</span><textarea id="wr-in" rows="4" placeholder="Type what you remember"></textarea></label><div class="row"><button class="btn" data-a="wrshow">Reveal the answer</button></div>';
    } else {
      body = '<div class="box"><span class="label">You wrote</span>' + (w.text.trim() ? esc(w.text) : '(nothing)') + '</div><div class="box"><span class="label">Model answer</span>' + c.b + '</div><p class="muted small">How did you do? Be honest: this decides when it comes back.</p>' +
        '<div class="row"><button class="btn bad" data-a="wrrate" data-v="m">Missed</button><button class="btn ghost" data-a="wrrate" data-v="p">Partly</button><button class="btn good" data-a="wrrate" data-v="n">Nailed it</button></div>';
    }
    return head + '<div class="row small muted"><span class="mono">' + (w.i + 1) + ' / ' + w.q.length + '</span></div><div class="panel stack"><span class="label">' + UL + ' ' + c.u + ' ' + UNITS[c.u] + '</span><h3 style="font-size:1.3rem">' + c.f + '</h3>' + body + '</div>';
  }

  /* recall lists */
  function startLists() { S.P.rl = { sets: fresh(RAW_LISTS.filter(function (s) { return uOk(s.u); }), function (s) { return idSet('l', s); }), i: 0, res: null, text: '' }; }
  function listHtml(items, found) { return '<ul class="tight" style="list-style:none;padding:0">' + items.map(function (it, i) { return '<li>' + (found[i] ? '✓ ' : '<b>Missed:</b> ') + it[0] + '</li>'; }).join('') + '</ul>'; }
  function vLists() {
    if (!S.P.rl) startLists();
    var L = S.P.rl, head = modeHead('Recall lists');
    if (!L.sets.length) return head + '<div class="panel"><p class="muted">No lists for these ' + UL.toLowerCase() + 's.</p></div>';
    var s = L.sets[L.i % L.sets.length];
    var body;
    if (!L.res) {
      body = '<label class="stack" style="gap:6px"><span class="muted small">Type everything you remember. Separate items with commas or new lines. There are ' + s.items.length + ' to find.</span><textarea id="rl-in" rows="5" placeholder="Type your list">' + esc(L.text) + '</textarea></label><div class="row"><button class="btn" data-a="rlcheck">Check my list</button><button class="btn ghost" data-a="rlgive">Show the list</button></div>';
    } else {
      body = '<div class="mono" style="font-size:1.6rem;font-weight:600">' + L.res.filter(Boolean).length + ' / ' + s.items.length + '</div>' + listHtml(s.items, L.res) + nextLine(L.rec) +
        '<div class="row"><button class="btn" data-a="rlretry">Try this list again</button><button class="btn ghost" data-a="rlnext">Next list</button></div>';
    }
    return head + '<div class="row small muted"><span class="mono">list ' + ((L.i % L.sets.length) + 1) + ' of ' + L.sets.length + '</span></div><div class="panel stack"><span class="label">' + UL + ' ' + s.u.join(', ') + '</span><h3 style="font-size:1.3rem">' + s.title + '</h3>' + body + '</div>';
  }

  /* ---------- HOOKS ---------- */
  function vHooks() {
    var list = HOOKS.filter(function (h) { return inSel(h.u); });
    var test = S.hookTest;
    var cards = list.map(function (h, i) {
      var key = h.t, open = !test || S.hookOpen[key];
      return '<div class="panel stack hook"><span class="label">' + UL + ' ' + h.u + ' ' + UNITS[h.u] + '</span><h3>' + h.t + '</h3>' +
        (open ? '<div class="hookline">' + h.h + '</div><p class="small">' + md(h.w) + '</p>' : '<div class="row"><button class="btn ghost" data-a="hookshow" data-v="' + i + '">Show the hook</button></div>') + '</div>';
    }).join('');
    var tips = C.tips && C.tips.length ? '<div class="panel stack"><h3>How to get this into memory</h3><ul class="tight">' + C.tips.map(function (x) { return '<li>' + md(x) + '</li>'; }).join('') + '</ul></div>' : '';
    return modeHead('Memory hooks', 'Short phrases and acronyms that unpack into the full idea. A hook helps you find the idea; it is not the idea, so these are not counted.') +
      '<div class="row"><button class="chip" data-a="hooktest" data-v="0" aria-pressed="' + !test + '">Show hooks</button><button class="chip" data-a="hooktest" data-v="1" aria-pressed="' + !!test + '">Test me (hooks hidden)</button></div>' + cards + tips;
  }

  function handleNew(a, v, t) {
    var P = S.P;
    switch (a) {
      case 'utoggle': { var sel = inSel(+v) ? S.sel.filter(function (u) { return u !== +v; }) : S.sel.concat(+v); if (sel.length) setSel(sel.sort(function (a, b) { return a - b; })); render(); return true; }
      case 'upick': S.pickOpen = !S.pickOpen; render(); return true;
      case 'ugroup': setSel(C.groups[+v].units.slice()); render(); return true;
      case 'uall': setSel(UIDS.slice()); render(); return true;
      case 'mnew': startMatch(); render(); return true;
      case 'mpick': {
        var m = P.m, id = +v;
        if (t.dataset.side === 'l') m.sl = id; else m.sr = id;
        if (m.sl !== null && m.sr !== null) {
          if (m.sl === m.sr) { m.done[id] = true; m.msg = 'Match.'; if (Object.keys(m.done).length === m.pairs.length) m.t1 = Date.now(); }
          else { m.wrong++; m.msg = 'Not a match. Try again.'; }
          m.sl = null; m.sr = null;
        }
        render(); return true;
      }
      case 'tfnew': startTF(); render(); return true;
      case 'tfans': {
        var tf = P.tf; if (tf.ans !== null) return true;
        var row = tf.q[tf.i]; tf.ans = (v === '1'); var tok = tf.ans === row[2]; if (tok) tf.score++;
        answer({ item: idTF(row), ok: tok, weak: true, pick: tok ? null : tf.ans ? 'True' : 'False' });
        render(); return true;
      }
      case 'tfnext': P.tf.i++; P.tf.ans = null; render(); return true;
      case 'clnew': startCloze(); render(); return true;
      case 'clcheck': {
        var c = P.cl, val = ($('#cl-in') || {}).value || ''; if (!val.trim()) return true;
        var r = c.q[c.i], cok = clozeOk(val, r[2]); c.res = cok ? 'ok' : 'no'; if (cok) c.score++;
        answer({ item: idCloze(r), ok: cok, pick: cok ? null : esc(val) }); render(); return true;
      }
      case 'clshow': P.cl.res = 'shown'; answer({ item: idCloze(P.cl.q[P.cl.i]), ok: false }); render(); return true;
      case 'clcount': { var c2 = P.cl; if (c2.res !== 'ok') { c2.res = 'ok'; c2.score++; amend({ ok: true, pick: null }); } render(); return true; }
      case 'clnext': P.cl.i++; P.cl.res = null; render(); return true;
      case 'soans': { var o = P.so; if (o.ans !== null) return true; o.ans = +v; if (o.ans === o.set.items[o.order[o.i]][1]) o.score++; render(); return true; }
      case 'sonext': {
        var so = P.so; so.i++; so.ans = null;
        if (so.i === so.order.length) { var p = partial(so.score, so.order.length); so.res = answer({ item: idSet('s', so.set), ok: p.ok, soft: p.soft }); }
        render(); return true;
      }
      case 'sonew': P.so = pickSort(P.so ? P.so.set : null); render(); return true;
      case 'sosame': P.so = sortSet(P.so.set); render(); return true;
      case 'wrnew': startWrite(); render(); return true;
      case 'wrshow': P.wr.text = ($('#wr-in') || {}).value || ''; P.wr.shown = true; render(); return true;
      case 'wrrate': {
        var w = P.wr; w[v]++;
        answer({ item: w.q[w.i].id, ok: v !== 'm', soft: v === 'p', pick: v === 'm' && w.text.trim() ? esc(w.text) : null });
        w.i++; w.shown = false; w.text = '';
        render(); return true;
      }
      case 'rlcheck': {
        var L = P.rl, set = L.sets[L.i % L.sets.length]; L.text = ($('#rl-in') || {}).value || '';
        L.res = set.items.map(function (it) { return hit(L.text, it[1]); });
        var got = partial(L.res.filter(Boolean).length, set.items.length); L.rec = answer({ item: idSet('l', set), ok: got.ok, soft: got.soft });
        render(); return true;
      }
      case 'rlgive': { var L2 = P.rl, s2 = L2.sets[L2.i % L2.sets.length]; L2.res = s2.items.map(function () { return false; }); L2.rec = answer({ item: idSet('l', s2), ok: false }); render(); return true; }
      case 'rlretry': P.rl.res = null; P.rl.text = ''; render(); return true;
      case 'rlnext': P.rl.i++; P.rl.res = null; P.rl.text = ''; render(); return true;
      case 'hooktest': S.hookTest = (v === '1'); S.hookOpen = {}; render(); return true;
      case 'hookshow': { var list = HOOKS.filter(function (h) { return inSel(h.u); }); S.hookOpen[list[+v].t] = true; render(); return true; }
    }
    return false;
  }

  /* ---------- PRACTICE EXAM ---------- */
  function exPool() { var z = S.ex; return EXQ.filter(function (q) { return !z.set || q.set === z.set; }); }
  function exSet() { var z = S.ex; return SETS.filter(function (x) { return x.id === z.set; })[0] || {}; }
  function vExam() {
    var z = S.ex;
    if (z.phase === 'setup') {
      var gaps = GAPS.map(function (g) { return '<details class="chk"><summary>' + g.h + '</summary><div class="lbody">' + g.t.map(function (p) { return '<p>' + md(p) + '</p>'; }).join('') + '</div></details>'; }).join('');
      var intro = exSet().intro || EXAM.intro, pool = exPool();
      var missedN = pool.filter(function (q) { return isMissed(q.id); }).length;
      var setRow = SETS.length ? '<div class="label">Which exam</div><div class="row">' + SETS.map(function (x) { return '<button class="chip" data-a="exset" data-v="' + x.id + '" aria-pressed="' + (z.set === x.id) + '">' + x.label + '</button>'; }).join('') + '</div>' : '';
      return '<div class="stack"><h2>' + (EXAM.title || 'Practice exam') + '</h2>' + (intro ? '<p class="muted" style="max-width:68ch">' + intro + '</p>' : '') + '</div>' +
        '<div class="panel stack">' + setRow + '<div class="label">Length</div><div class="row">' + [25, 50, 'all'].map(function (n) { return '<button class="chip" data-a="exn" data-v="' + n + '" aria-pressed="' + (String(z.n) === String(n)) + '">' + (n === 'all' ? 'All ' + pool.length : n + ' questions') + '</button>'; }).join('') + '</div>' +
        '<div class="label">Mode</div><div class="row"><button class="chip" data-a="exmode" data-v="1" aria-pressed="' + z.exam + '">Exam (score at the end)</button><button class="chip" data-a="exmode" data-v="0" aria-pressed="' + !z.exam + '">Learn (feedback after each)</button></div>' +
        '<div class="row"><button class="btn" data-a="exstart">Start</button>' + (missedN ? '<button class="btn ghost" data-a="exmissed">Redo my ' + missedN + ' missed</button>' : '') + '</div></div>' +
        (GAPS.length ? '<div class="panel stack"><h3>' + (EXAM.gapsTitle || 'Extra topics') + '</h3>' + (EXAM.gapsNote ? '<p class="muted small">' + EXAM.gapsNote + '</p>' : '') + gaps + '</div>' : '');
    }
    if (z.phase === 'done') {
      var pct = Math.round(100 * z.score / z.list.length);
      return '<div class="stack"><h2>Result</h2></div><div class="panel stack"><div class="mono" style="font-size:2.4rem;font-weight:600">' + z.score + ' / ' + z.list.length + '</div><p class="muted">' + pct + '% correct.' + (z.missed.length ? ' Review what you missed below. These come back in tomorrow\'s workout.' : ' Clean run.') + '</p>' +
        z.missed.map(function (m) { return '<div class="fb no"><div class="label">Practice exam Q' + m.n + '</div><p><b>' + m.q + '</b></p><p>Answer: ' + m.ans + '</p><p class="small">' + m.e + '</p></div>'; }).join('') +
        '<div class="row"><button class="btn" data-a="exsetup">Back</button>' + (z.missed.length ? '<button class="btn ghost" data-a="exretry">Retry missed</button>' : '') + '</div></div>';
    }
    var q = z.list[z.i], answered = z.picked !== null;
    var opts = q.o.map(function (t, i) {
      var cls = 'opt';
      if (answered) { if (z.exam) { if (z.picked === i) cls += ' sel'; } else if (i === q.a) cls += ' right'; else if (z.picked === i) cls += ' wrong'; }
      return '<button class="' + cls + '" data-a="expick" data-v="' + i + '"' + (answered ? ' disabled' : '') + '><span class="k">' + (i + 1) + '</span><span>' + t + '</span></button>';
    }).join('');
    var fb = '';
    if (answered) {
      var last = z.i + 1 === z.list.length, ok = z.picked === q.a;
      fb = z.exam ? '' : '<div class="fb ' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? 'Correct.' : 'Not quite.') + '</b> ' + q.e + '</div>' + nextLine(z.res);
      fb += '<div class="row"><button class="btn" data-a="exnext">' + (last ? 'See result' : 'Next question') + ' (Enter)</button>' + guessBtn(z, z.exam || ok) + '</div>';
    }
    return '<div class="row" style="justify-content:space-between"><h2>' + (EXAM.title || 'Practice exam') + '</h2><span class="mono muted">' + (z.i + 1) + ' / ' + z.list.length + '</span></div><div class="bar"><i style="width:' + Math.round(100 * z.i / z.list.length) + '%"></i></div>' +
      '<div class="panel stack"><span class="label">Question ' + q.n + '</span>' + (q.doubt ? '<p class="small muted">The answer to this one is not certain, so it does not count. Check your notes.</p>' : '') + '<h3 style="font-size:1.2rem;line-height:1.4">' + q.q + '</h3>' + opts + fb + '</div>';
  }
  function exStart(pool, n, exam) {
    pool = fresh(pool, function (q) { return q.id; }); if (n !== 'all') pool = pool.slice(0, n);
    S.ex = { phase: 'q', n: n, exam: exam, set: S.ex.set, list: pool, i: 0, picked: null, score: 0, missed: [] };
  }
  function exPick(i) {
    var z = S.ex; if (z.picked !== null) return;
    var q = z.list[z.i], ok = i === q.a; if (q.o[i] === undefined) return;
    z.picked = i; z.guessed = false;
    z.res = answer({ item: q.id, ok: ok, pick: ok ? null : q.o[i] });
    if (ok) z.score++; else z.missed.push({ n: q.n, q: q.q, ans: q.o[q.a], e: q.e, id: q.id });
    render();
  }
  function exNext() { var z = S.ex; if (z.picked === null) return; if (z.i + 1 >= z.list.length) z.phase = 'done'; else { z.i++; z.picked = null; z.res = null; } render(); window.scrollTo(0, 0); }
  function handleExam(a, v) {
    var z = S.ex;
    switch (a) {
      case 'exn': z.n = v === 'all' ? 'all' : +v; render(); return true;
      case 'exmode': z.exam = (v === '1'); render(); return true;
      case 'exset': z.set = v; render(); return true;
      case 'exstart': exStart(exPool(), z.n, z.exam); render(); return true;
      case 'exmissed': exStart(exPool().filter(function (q) { return isMissed(q.id); }), 'all', false); render(); return true;
      case 'expick': exPick(+v); return true;
      case 'exnext': exNext(); return true;
      case 'exsetup': S.ex = { phase: 'setup', n: z.n, exam: z.exam, set: z.set }; render(); return true;
      case 'exretry': { var ids = z.missed.map(function (m) { return m.id; }); exStart(EXQ.filter(function (q) { return ids.indexOf(q.id) > -1; }), 'all', false); render(); return true; }
    }
    return false;
  }

  /* ---------- render + events ---------- */
  function render() {
    renderTabs();
    $('#main').innerHTML = (VIEWS[S.tab] || VIEWS.today)();
    var f = $('#cl-in') || $('#wr-in') || $('#wk-in'); if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} }
  }
  function go(tab) { S.tab = tab; render(); window.scrollTo(0, 0); }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-a]'); if (!t) return;
    var a = t.dataset.a, v = t.dataset.v;
    if (a === 'tab') go(v);
    else if (a === 'learnunit') { S.learnUnit = +v; store.set('learnUnit', S.learnUnit); go('learn'); }
    else if (a === 'jump') { var el = document.getElementById(v); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else if (a === 'cardsunit') { setSel([+v]); startCards('all'); go('cards'); }
    else if (a === 'cardset') { startCards(v); render(); }
    else if (a === 'flip') { S.cs.flipped = !S.cs.flipped; render(); }
    else if (a === 'got') cardAnswer(true);
    else if (a === 'missed') cardAnswer(false);
    else if (a === 'quizunit') { setSel([+v]); S.qz = { phase: 'setup', n: 10, exam: false }; go('quiz'); }
    else if (a === 'quizweak') { startQuiz(missedQs(), 'all', false); render(); }
    else if (a === 'qmode') { S.qz.exam = (v === '1'); render(); }
    else if (a === 'qn') { S.qz.n = v === 'all' ? 'all' : +v; render(); }
    else if (a === 'qstart') { startQuiz(QS.filter(function (q) { return inSel(q.u); }), S.qz.n, S.qz.exam); render(); }
    else if (a === 'pick') quizPick(+v);
    else if (a === 'qnext') quizNext();
    else if (a === 'qsetup') { S.qz = { phase: 'setup', n: 10, exam: false }; render(); }
    else if (a === 'qretry') { var ids = S.qz.missed.map(function (m) { return m.id; }); startQuiz(QS.filter(function (q) { return ids.indexOf(q.id) > -1; }), 'all', false); render(); }
    else if (a === 'guessed') { var z = S.tab === 'exam' ? S.ex : S.qz; z.guessed = true; z.res = amend({ conf: 0 }); render(); }
    else if (handleNew(a, v, t)) { }
    else if (handleExam(a, v)) { }
    else EXT.some(function (x) { return x.click && x.click(a, v, t); });
  });
  document.addEventListener('input', function (e) {
    var t = e.target, i = t.dataset && t.dataset.i; if (!i) return;
    EXT.some(function (x) { return x.input && x.input(i, t); });
  });
  // Holding Enter down must not check an answer and skip past its explanation in one go. This runs before every other key handler.
  document.addEventListener('keydown', function (e) { if (e.repeat && e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  document.addEventListener('keydown', function (e) {
    if (e.target.id === 'cl-in' && e.key === 'Enter') { e.preventDefault(); handleNew('clcheck', null, e.target); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ''))) return;
    var onButton = e.target.closest && e.target.closest('button');
    if (S.tab === 'cloze' && S.P.cl && S.P.cl.res && e.key === 'Enter' && !onButton) { e.preventDefault(); handleNew('clnext', null, e.target); return; }
    if (S.tab === 'cards' && S.cs && S.cs.queue.length) {
      if (e.key === ' ' || e.key === 'Enter') { if (onButton) return; e.preventDefault(); S.cs.flipped = !S.cs.flipped; render(); }
      else if (S.cs.flipped && e.key === 'ArrowRight') cardAnswer(true);
      else if (S.cs.flipped && e.key === 'ArrowLeft') cardAnswer(false);
    } else if (S.tab === 'exam' && S.ex.phase === 'q') {
      if (/^[1-9]$/.test(e.key)) exPick(+e.key - 1);
      else if (e.key === 'Enter' && S.ex.picked !== null && !onButton) { e.preventDefault(); exNext(); }
    } else if (S.tab === 'quiz' && S.qz.phase === 'q') {
      if (/^[1-9]$/.test(e.key)) quizPick(+e.key - 1);
      else if (e.key === 'Enter' && S.qz.picked !== null && !onButton) { e.preventDefault(); quizNext(); }
    }
  });

  /* ---------- public API for workout.js and extras.js + boot ---------- */
  window.StudyApp = {
    course: C, S: S, store: store, $: $, md: md, rich: rich, esc: esc, fmt: fmt, money: money, plural: plural, shuffle: shuffle, hash: hash, fresh: fresh, randInt: randInt, pickOne: pickOne, roll: roll, render: render, go: go,
    picker: picker, inSel: inSel, unitLabel: UL, units: UIDS, views: VIEWS, prefix: PREFIX,
    // The memory record. extras.js calls answer({ item, ok, ... }) so its own labs count too.
    M: M, answer: answer, amend: amend, rowMiss: rowMiss, plain: plain, partial: partial, publish: publish, countdown: countdown,
    when: when, stageTag: stageTag, stageBar: stageBar, stageCounts: stageCounts, nextLine: nextLine,
    teachHtml: teachHtml, mixHtml: mixHtml, lessonAt: lessonAt, hooks: HOOKS, clozeOk: clozeOk, blankHtml: blankHtml, listHtml: listHtml, hit: hit,
    /* ext: { tabs: [[id, label, viewFn, { top, warm, note }]]   top: its own tab; warm: listed under warm-ups; note: one line about it
              items: [{ id, u, tag, name, secs, make }]          questions the workout can use (see addItem above)
              old: fn(store) -> [{ item, r, w, missed }]         progress saved before ideas were tracked
              viz: fn(key) -> { svg, cap } | null, click: fn(action, value, el) -> handled?, input: fn(dataI, el) -> handled? } */
    register: function (ext) { EXT.push(ext); (ext.items || []).forEach(addItem); },
    start: function () {
      document.title = C.title;
      $('#brand').textContent = C.title;
      carryOver();
      publish();
      buildTabs();
      countdown();
      render();
    }
  };
})();
