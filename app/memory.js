/* The memory model: one record per idea, shared by every mode in the gym. There is no screen code in here,
   so the rules can be tested on their own with a pretend clock (node tests/memory.js).

   The rules in plain words:
   - Each idea climbs a ladder of waits: 1, 3, 7, 14, 30, 60 days. A clean right answer when it is due moves it up.
   - Only the first answer of the day on an idea can move it up. Ten right answers tonight prove tonight, not next month.
   - Right but unsure, or with a hint: asked again sooner, and it does not count as a recall. A guess comes back tomorrow.
   - Wrong: halfway back down the ladder, and back tomorrow. Right again a minute later does not undo that.
   - Solid = right on 3 different days, at least once after a week or more away, on at least 2 different questions,
     with no "I was sure" mistake still open. Applied = Solid plus a right answer on a new-situation problem.
   The exact waits are a sensible default, not a law: research backs spacing, not these particular numbers. */
(function (root) {
  'use strict';
  var LADDER = [1, 3, 7, 14, 30, 60];
  var WEEK = 7, MONTH = 30, RECALLS = 3, QUESTIONS = 2;
  var NO_REPEAT = 12 * 60;      // minutes before the same question may come back
  var NEW_A_DAY = 8;            // new ideas a day, unless an exam needs more
  var LEARN = 150, ASK = 35;    // rough seconds to learn a new idea, and to answer one question about it
  var LOG_MAX = 5000;
  var STAGES = ['New', 'Learning', 'Solid', 'Applied'];
  // Flags in the answer log. UNSEEN: a question met for the first time, and not right after the lesson or a miss.
  var TEST = 1, APPLY = 2, WAS_SOLID = 4, HELPED = 8, UNSEEN = 16;

  // Study days are whole numbers. A day ends at 4 am, so a 1 am session still belongs to the evening before.
  function dayOf(ms) { var d = new Date(ms - 4 * 36e5); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
  function dayOfDate(iso) { var p = iso.split('-'); return Math.round(Date.UTC(+p[0], p[1] - 1, +p[2]) / 864e5); }
  function dateOfDay(day) { return new Date(day * 864e5).toISOString().slice(0, 10); }
  function pct(a) { return a[1] ? Math.round(100 * a[0] / a[1]) : null; }
  function spreadOf(id, n) { var x = 0; for (var i = 0; i < id.length; i++) x = (x * 31 + id.charCodeAt(i)) >>> 0; return x % n; }

  /* store: { get(key, default), set(key, value) }.  ideas: [{ id, u, name, lessons, also }].  now(): milliseconds.
     Items are added with add() and look like { id, idea, app, secs, gen, num, spare, exam, own }:
       app    needs the idea in a new situation          gen    new numbers or a new situation every time
       num    a calculation
       secs   rough seconds to answer                    spare  only asked to fix a mistake made on it (true/false)
       exam   from a practice exam                       own    no official answer key, so a confident miss is not called a misconception
     pace: { perDay, learn, ask }, optional, for a class of single facts: new ideas a day, seconds to learn one, seconds to answer. */
  function create(o) {
    var store = o.store, now = o.now || function () { return Date.now(); }, rand = o.rand || Math.random;
    var ideas = {}, order = [], items = {}, pace = o.pace || {}, perDay = pace.perDay || NEW_A_DAY, learn = pace.learn || LEARN, ask = pace.ask || ASK;
    o.ideas.forEach(function (c) { ideas[c.id] = c; c.items = []; c.app = false; order.push(c.id); });
    var m = store.get('mem', null) || { v: 1, ideas: {}, items: {}, pace: 1 }, log = store.get('memlog', []);
    // Exams come from the class file and from what was typed in. An edited or deleted one is stored under the same id.
    var own = store.get('exams', []);
    function exams() {
      return (o.exams || []).filter(function (e) { return !own.some(function (x) { return x.id === e.id; }); }).concat(own.filter(function (e) { return !e.gone; }));
    }
    function saveExam(e) { own = own.filter(function (x) { return x.id !== e.id; }).concat(e); store.set('exams', own); }

    function today() { return dayOf(now()); }
    function minute() { return Math.round(now() / 6e4); }
    function save() { store.set('mem', m); store.set('memlog', log); }
    function add(list) {
      list.forEach(function (x) {
        if (!ideas[x.idea]) return;
        items[x.id] = x; ideas[x.idea].items.push(x); if (x.app) ideas[x.idea].app = true;
      });
    }

    /* ---------- where an idea stands ---------- */
    function rec(id) { return m.ideas[id]; }
    function isNew(id) { var r = m.ideas[id]; return !r || (!r.n && !r.taught); }
    function open(id) { return m.ideas[id] || (m.ideas[id] = { l: 0, iv: 0, due: 0, ok: 0, n: 0, w: 0 }); }
    // Different questions answered cleanly. A generator makes a new problem every time, so two rights there count as two.
    function variety(id) {
      return ideas[id].items.reduce(function (s, x) { var it = m.items[x.id]; return s + (it && it.r ? (x.gen ? Math.min(it.r, QUESTIONS) : 1) : 0); }, 0);
    }
    function sureMiss(id) { return ideas[id].items.some(function (x) { var it = m.items[x.id]; return it && it.miss && it.sure; }); }
    function varietyNeeded(id) { return Math.min(QUESTIONS, ideas[id].items.reduce(function (s, x) { return s + (x.spare ? 0 : x.gen ? QUESTIONS : 1); }, 0)); }
    function stage(id) {
      var r = m.ideas[id];
      if (isNew(id)) return 0;
      if (r.ok < RECALLS || !r.lg || variety(id) < varietyNeeded(id) || sureMiss(id)) return 1;
      return r.ap ? 3 : 2;
    }
    // Ideas with no new-situation problems top out at Solid.
    function complete(id) { var s = stage(id); return s === 3 || (s === 2 && !ideas[id].app); }
    // What is still missing before this idea counts as Solid (or Applied), in words.
    function missing(id) {
      var r = m.ideas[id], out = [];
      if (!r || !r.n) return ['a first answer'];
      if (r.ok < RECALLS) out.push(r.ok + ' of ' + RECALLS + ' right answers on different days');
      if (!r.lg) out.push('a right answer after a week or more away');
      if (variety(id) < varietyNeeded(id)) out.push('a right answer on a second question');
      if (sureMiss(id)) out.push('fix a mistake you were sure about');
      if (!out.length && ideas[id].app && !r.ap) out.push('a right answer on a new situation');
      return out;
    }

    /* ---------- recording an answer ---------- */
    function wait(r, day, days) { r.iv = days; r.due = day + days; }
    /* a: { item, ok, conf, soft, weak, pick, idea, app }
       conf  2 sure, 1 not sure, 0 guessed, null when the mode does not ask
       soft  right, but with help or only partly (a hint, a shaky card, most of a list)
       weak  an easy format where being right proves little (true/false): a miss counts, a right answer only fixes that miss
       pick  what they answered when wrong, to show next to the right answer later
       Returns { idea, before, after, due, undo() }. */
    function record(a) {
      var x = items[a.item] || a, id = x.idea, day = today(), t = minute();
      if (!ideas[id]) return null;
      var had = [m.ideas[id] ? JSON.stringify(m.ideas[id]) : null, m.items[a.item] ? JSON.stringify(m.items[a.item]) : null];
      var r = open(id), it = m.items[a.item] || (m.items[a.item] = { n: 0, r: 0, w: 0 });
      var conf = a.conf === undefined ? null : a.conf, before = stage(id), counts = !a.ok || !a.weak;
      if (counts && isNew(id)) r.start = day;
      var clean = a.ok && !a.soft && (conf === null || conf === 2);
      var first = r.last !== day, fresh = r.taught === day, missedToday = r.miss === day, gap = r.seen ? day - r.seen : null;

      if (!a.ok) {
        r.w++;
        // An idea that is already Solid does not collapse because one new-situation problem went wrong; it loses Applied and comes back soon.
        if (before >= 2 && x.app) { if (r.am !== day) { r.l = Math.max(0, r.l - 1); r.ap = 0; r.am = day; wait(r, day, 2); } }
        else if (!missedToday) { r.l = Math.floor(r.l / 2); r.ok = Math.min(r.ok, 1); r.lg = r.ap = 0; r.re = 1; r.miss = day; wait(r, day, 1); }
      } else if (!a.weak && first && !missedToday) {
        if (conf === 0 || (fresh && r.n && r.due <= day)) { r.re = 1; wait(r, day, 1); }   // a guess, or the lesson was just re-read: ask again tomorrow
        else if (fresh && r.n) { }                                                  // re-read before it was due: the date it had still stands
        else if (!clean) wait(r, day, Math.max(1, Math.round(LADDER[r.l] / 2)));
        else {
          if (!r.n) r.l = fresh ? 0 : 1;                                            // knew it with no lesson: start at 3 days
          else if (r.re) r.re = 0;                                                  // back on track after a miss: stay on this step
          else if (!r.last || day - r.last >= 0.75 * r.iv) {
            r.l = Math.min(LADDER.length - 1, r.l + 1);
            while (gap !== null && r.l < LADDER.length - 1 && LADDER[r.l] <= gap) r.l++;   // still there after a long break: skip ahead
          }
          r.ok++;
          if (gap !== null && gap >= WEEK) r.lg = 1;
          wait(r, day, LADDER[r.l]);
        }
      }
      if (clean && x.app && !missedToday && !fresh && r.am !== day) r.ap = day;
      var entry = [t, a.item, a.ok ? 1 : 0, conf === null ? -1 : conf, gap === null ? -1 : gap,
        (first && !fresh && !missedToday && !a.weak ? TEST : 0) | (x.app ? APPLY : 0) | (before >= 2 ? WAS_SOLID : 0) | (a.soft ? HELPED : 0) | ((!it.n || x.gen) && !fresh && !missedToday ? UNSEEN : 0)];
      log.push(entry);
      if (log.length > LOG_MAX) log.splice(0, log.length - LOG_MAX);
      if (counts) { r.n++; r.last = r.seen = day; }

      it.n++; it.t = t;
      if (!a.ok) {
        it.w++; it.miss = day; if (conf === 2 && !x.own) it.sure = 1;
        if (a.pick) it.pick = String(a.pick).slice(0, 200); else delete it.pick;
      } else if (clean) {
        it.r++;
        if (it.miss && it.miss < day) { delete it.miss; delete it.sure; delete it.pick; }   // fixed: right again on a later day
      }
      save();
      return {
        idea: id, before: before, after: stage(id), due: dueDay(id),
        undo: function () {
          if (had[0]) m.ideas[id] = JSON.parse(had[0]); else delete m.ideas[id];
          if (had[1]) m.items[a.item] = JSON.parse(had[1]); else delete m.items[a.item];
          var i = log.lastIndexOf(entry); if (i > -1) log.splice(i, 1);
          save();
        }
      };
    }
    // The lesson was just read. A right answer straight after shows understanding, not memory, so it is noted.
    function taught(id) {
      var r = open(id); if (isNew(id)) r.start = today();
      r.taught = r.seen = today(); if (!r.n) wait(r, r.taught, 1); save();
    }

    /* ---------- mistakes ---------- */
    // Newest first, with the ones they were sure about on top. A mistake also closes once its whole idea is Solid.
    function mistakes() {
      return Object.keys(m.items).filter(function (k) { var x = items[k], it = m.items[k]; return x && it.miss && (it.sure || stage(x.idea) < 2); })
        .sort(function (a, b) { var p = m.items[a], q = m.items[b]; return (q.sure || 0) - (p.sure || 0) || q.miss - p.miss || q.t - p.t; });
    }
    function itemRec(k) { return m.items[k]; }
    // Same question within 12 hours?
    function recent(k) { var it = m.items[k]; return !!(it && it.t && minute() - it.t < NO_REPEAT); }

    /* ---------- exams ---------- */
    function upcoming() { var d = today(); return exams().filter(function (e) { return dayOfDate(e.date) >= d; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }); }
    function inScope(id, e) { var c = ideas[id]; return !e.units || !e.units.length || e.units.indexOf(c.u) > -1 || (c.also || []).some(function (u) { return e.units.indexOf(u) > -1; }); }
    function examFor(id) { return upcoming().filter(function (e) { return inScope(id, e); })[0]; }
    // An exam pulls checks forward: everything on it gets one last look, spread over the five days before.
    function dueDay(id) {
      if (isNew(id)) return null;
      var r = m.ideas[id], e = examFor(id), d = r.due;
      if (e) { var last = dayOfDate(e.date) - 1 - spreadOf(id, 5); if (last > (r.last || 0) && d > last) d = last; }
      return d;
    }
    function examPlan(e) {
      var left = dayOfDate(e.date) - today(), n = [0, 0, 0, 0], ready = 0, secs = 0;
      var list = order.filter(function (id) { return inScope(id, e); });
      list.forEach(function (id) {
        var s = stage(id), r = m.ideas[id]; n[s]++; if (s >= 2) ready++;
        secs += s === 0 ? learn + 3 * ask : s === 1 ? ask * Math.max(1, RECALLS + 1 - r.ok) : ask;
      });
      return { left: left, total: list.length, stages: n, ready: ready, newPerDay: Math.ceil(n[0] / Math.max(1, left - 2)), minutes: Math.max(5, Math.ceil(secs * m.pace / 60 / Math.max(1, left))) };
    }

    /* ---------- what to do today ---------- */
    function dueIdeas() {
      var d = today();
      return order.filter(function (id) { var x = dueDay(id); return x !== null && x <= d; });
    }
    function newIdeas(from) {
      var e = upcoming()[0], list = order.filter(isNew);
      // Ideas on the next exam come first, then the unit they are on now, then the rest in order.
      function rank(id) { var u = ideas[id].u; return (e && inScope(id, e) ? 0 : 2) + (from && u < from ? 1 : 0); }
      return list.map(function (id, i) { return [rank(id), i, id]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
    }
    function newToday() { var d = today(); return order.filter(function (id) { return !isNew(id) && m.ideas[id].start === d; }).length; }

    /* The best question for an idea right now: an open mistake first, then something never seen, then the one seen longest ago.
       Early on it asks for the idea itself; once that sticks it asks for the idea in a new situation.
       want: { app: true } insists on a new situation. avoid: item ids to leave out if there is anything else. */
    function choose(id, want, avoid) {
      want = want || {}; avoid = avoid || [];
      var r = m.ideas[id] || { ok: 0, n: 0 }, d = today(), e = examFor(id), soon = e && dayOfDate(e.date) - d <= 7;
      var pool = ideas[id].items.filter(function (x) {
        var it = m.items[x.id];
        return want.app ? x.app && !x.spare : !x.spare || (it && it.miss && it.miss < d);
      });
      if (!pool.length) return null;
      function score(x) {
        var it = m.items[x.id], s = rand();
        if (avoid.indexOf(x.id) > -1) s -= 200;
        if (!x.gen && recent(x.id)) s -= 100;
        if (it && it.miss && it.miss < d) s += 50 + (it.sure ? 5 : 0);
        if (!it || x.gen) s += 12; else s += Math.min(10, (minute() - (it.t || 0)) / 1440 / 7);
        if (x.app && r.ok >= 2 && !r.ap) s += 15;            // the last step to Applied
        else if (x.num || r.ap) s += x.app ? 0.5 : 0;         // a calculation is the skill itself, so it can come up from the start
        else if (x.app) s -= r.ok ? 5 : 15;
        if (soon && x.exam) s += 8;
        return s;
      }
      return pool.map(function (x) { return [score(x), x]; }).sort(function (a, b) { return b[0] - a[0]; })[0][1];
    }

    // How the minutes are split. Whatever a part does not need goes to the next one down the list.
    var SPLIT = { 5: { due: 1 }, 10: { due: 0.6, fix: 0.2, apply: 0.2 }, 20: { due: 0.5, 'new': 0.25, apply: 0.25 }, 40: { due: 0.5, 'new': 0.25, apply: 0.25 } };
    function secsFor(x) { return (x.secs || 35) * m.pace; }
    /* Today's workout: [{ idea, item, why }]. why: due, fix (an open mistake), new, apply (new situation), exit (last look at a new idea).
       o.from: the unit they are on in class.  o.lesson(id): seconds the lesson takes.
       o.ahead: fill what is left with ideas that are not due yet. */
    function plan(mins, o) {
      o = o || {};
      var split = SPLIT[mins] || SPLIT[20], total = mins * 60, spent = 0, used = {}, steps = [], d = today();
      var waiting = dueIdeas(), e = upcoming()[0];
      function urgency(id) { var r = m.ideas[id]; return (d - dueDay(id) + 1) / Math.max(1, r.iv || 1) + (e && inScope(id, e) ? 5 : 0) + (sureMiss(id) ? 3 : 0); }
      waiting.sort(function (a, b) { return urgency(b) - urgency(a); });
      var wrong = {}; mistakes().forEach(function (k) { if (m.items[k].miss < d) wrong[items[k].idea] = 1; });
      var lists = {
        due: waiting,
        fix: Object.keys(wrong).filter(function (id) { return waiting.indexOf(id) < 0; }),
        'new': newIdeas(o.from),
        apply: order.filter(function (id) { var r = m.ideas[id]; return r && r.ok >= 2 && !r.ap && r.last !== d && ideas[id].app && waiting.indexOf(id) < 0; })
          .sort(function (a, b) { return m.ideas[b].ok - m.ideas[a].ok; })
      };
      // Every new idea brings reviews with it, so there is a limit per day. A close exam can raise it.
      var cap = Math.max(e ? examPlan(e).newPerDay : 0, perDay) - newToday(), fresh = 0;
      if (o.ahead) lists.ahead = order.filter(function (id) { return !isNew(id) && m.ideas[id].last !== d; }).sort(function (a, b) { return dueDay(a) - dueDay(b); });
      function take(kind, budget) {
        var room = Math.min(budget, total - spent);
        lists[kind].some(function (id) {
          if (used[id]) return false;
          if (kind === 'new' && fresh >= cap) return true;
          var x = choose(id, kind === 'apply' ? { app: true } : null); if (!x) return false;
          var s = secsFor(x) + (kind === 'new' ? ((o.lesson ? o.lesson(id) : 90) + ask) * m.pace : 0);
          if (s * 0.5 > room) return true;                                       // stop once less than half of it would fit
          used[id] = 1; room -= s; spent += s; if (kind === 'new') fresh++;
          steps.push({ idea: id, item: x.id, why: kind });
          return false;
        });
      }
      ['due', 'fix', 'new', 'apply'].forEach(function (k) { if (split[k]) take(k, split[k] * total); });
      ['due', 'fix', 'new', 'apply'].concat(o.ahead ? 'ahead' : []).forEach(function (k) { if (total - spent > 20) take(k, total - spent); });
      return { steps: arrange(steps), secs: Math.round(spent) };
    }
    // Mix the units, but keep ideas that are easy to confuse side by side so the difference has to be spotted.
    // New ideas wait until after a warm-up and get one more look at the very end.
    function arrange(steps) {
      var old = steps.filter(function (s) { return s.why !== 'new'; }), fresh = steps.filter(function (s) { return s.why === 'new'; }), out = [];
      while (old.length) {
        var prev = out[out.length - 1], i = -1;
        if (prev) {
          i = old.findIndex(function (s) { return mixed(prev.idea, s.idea); });
          if (i < 0) i = old.findIndex(function (s) { return ideas[s.idea].u !== ideas[prev.idea].u; });
        }
        out.push(old.splice(Math.max(0, i), 1)[0]);
      }
      fresh.forEach(function (s, k) { out.splice(Math.min(out.length, 2 + k * 3), 0, s); });
      fresh.forEach(function (s) { out.push({ idea: s.idea, item: null, why: 'exit' }); });
      return out;
    }
    function mixed(a, b) { return (o.mixups || []).some(function (p) { return (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a); }); }

    /* ---------- how it is going ---------- */
    // Right answers with no help and no guessing, out of all answers, for the moments that say something about memory.
    function stats() {
      var s = { week: [0, 0], month: [0, 0], unseen: [0, 0], sure: [0, 0], solid: [0, 0], answers: log.length, days: 0 }, days = {}, d = today();
      function count(a, good) { a[1]++; if (good) a[0]++; }
      log.forEach(function (e) {
        var f = e[5], good = e[2] && e[3] !== 0 && !(f & HELPED), day = dayOf(e[0] * 6e4);
        if (f & TEST) {
          if (e[4] >= WEEK) count(s.week, good);
          if (e[4] >= MONTH) count(s.month, good);
          if (e[4] >= WEEK && f & WAS_SOLID) count(s.solid, good);
        }
        if (f & APPLY && f & UNSEEN) count(s.unseen, good);
        if (e[3] === 2) count(s.sure, e[2]);
        if (day > d - 7) days[day] = 1;
      });
      s.days = Object.keys(days).length;
      return s;
    }
    function answersToday() { var d = today(), n = 0; for (var i = log.length - 1; i >= 0 && dayOf(log[i][0] * 6e4) === d; i--) n++; return n; }
    // How long answers really take compared with the estimate, learned slowly.
    function timed(estimate, actual) { if (actual > 2 && actual < estimate * 6) { m.pace = Math.max(0.5, Math.min(2.5, m.pace * 0.93 + 0.07 * actual / estimate)); save(); } }
    // For the class picker: how many ideas come due on each of the next days, and where everything stands.
    function summary() {
      var d = today(), due = {}, n = [0, 0, 0, 0], e = upcoming()[0];
      order.forEach(function (id) { n[stage(id)]++; var x = dueDay(id); if (x !== null && x < d + 60) { x = Math.max(d, x); due[x] = (due[x] || 0) + 1; } });
      return { due: due, stages: n, exam: e ? { label: e.label, date: e.date } : null, answers: log.length };
    }

    /* ---------- progress from before this model existed ---------- */
    // list: [{ item, r, w, missed }] with counts but no dates. Everything seen before counts as Learning, never as Solid,
    // and the first checks are spread out (weakest first) so they do not all land on one day.
    function seed(list) {
      var d = today(), by = {};
      list.forEach(function (x) {
        var meta = items[x.item]; if (!meta || !(x.r + x.w)) return;
        var b = by[meta.idea] || (by[meta.idea] = [0, 0]); b[0] += x.r; b[1] += x.w;
        m.items[x.item] = { n: x.r + x.w, r: x.r, w: x.w }; if (x.missed) m.items[x.item].miss = d - 1;
      });
      Object.keys(by).sort(function (a, b) { return by[a][0] / (by[a][0] + by[a][1]) - by[b][0] / (by[b][0] + by[b][1]) || by[a][0] - by[b][0]; }).forEach(function (id, i) {
        if (m.ideas[id]) return;
        var r = by[id][0], w = by[id][1];
        m.ideas[id] = { l: 0, iv: 1, due: d + Math.floor(i / 12), ok: r >= 2 && r / (r + w) >= 0.7 ? 1 : 0, n: r + w, w: w };
      });
      save();
    }

    return {
      ideas: ideas, order: order, items: items, add: add, today: today, rec: rec, stage: stage, complete: complete, missing: missing, isNew: isNew,
      record: record, taught: taught, mistakes: mistakes, itemRec: itemRec, recent: recent, dueDay: dueDay, dueIdeas: dueIdeas, newIdeas: newIdeas,
      choose: choose, plan: plan, stats: stats, answersToday: answersToday, timed: timed, summary: summary, seed: seed, mixed: mixed,
      exams: exams, saveExam: saveExam, dropExam: function (id) { saveExam({ id: id, gone: true }); }, upcoming: upcoming, inScope: inScope, examPlan: examPlan, pace: function () { return m.pace; },
      isEmpty: function () { return !Object.keys(m.ideas).length; },
      reset: function () { m = { v: 1, ideas: {}, items: {}, pace: 1 }; log = []; save(); }
    };
  }

  /* ---------- backup ---------- */
  // Two copies of the same class (say laptop and phone): for each idea and question keep whichever was practiced last, and keep both answer logs.
  function mergeMem(a, b) {
    if (!a) return b; if (!b) return a;
    function newer(p, q, key) { return !p ? q : !q ? p : (q[key] || 0) > (p[key] || 0) || ((q[key] || 0) === (p[key] || 0) && q.n > p.n) ? q : p; }
    var out = { v: 1, ideas: {}, items: {}, pace: a.pace || b.pace || 1 };
    ['ideas', 'items'].forEach(function (k) {
      Object.keys(a[k]).concat(Object.keys(b[k])).forEach(function (id) { out[k][id] = newer(a[k][id], b[k][id], k === 'ideas' ? 'last' : 't'); });
    });
    return out;
  }
  function mergeLog(a, b) {
    var seen = {};
    return (a || []).concat(b || []).filter(function (e) { var k = e[0] + e[1]; if (seen[k]) return false; seen[k] = 1; return true; })
      .sort(function (x, y) { return x[0] - y[0]; }).slice(-LOG_MAX);
  }
  // Everything else (weekly reps, old counts): keep the larger number, and the union of lists.
  function blend(a, b) {
    if (a === undefined || a === null) return b;
    if (b === undefined || b === null) return a;
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length === b.length && a.concat(b).every(function (x) { return typeof x === 'number'; })) return a.map(function (x, i) { return Math.max(x, b[i]); });
      var seen = {}; return a.concat(b).filter(function (x) { var k = JSON.stringify(x && x.id ? x.id : x); if (seen[k]) return false; seen[k] = 1; return true; });
    }
    if (typeof a === 'object' && typeof b === 'object') { var o = {}; Object.keys(a).concat(Object.keys(b)).forEach(function (k) { o[k] = blend(a[k], b[k]); }); return o; }
    if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b);
    return a === '' ? b : a;
  }
  function newerSummary(a, b) { var o = {}; Object.keys(a || {}).concat(Object.keys(b)).forEach(function (k) { var p = (a || {})[k], q = b[k]; o[k] = !p || (q && q.answers > p.answers) ? q : p; }); return o; }
  // storage: localStorage. prefixes: one per class. Only the gym's own keys are read or written.
  function exportAll(storage, prefixes, when) {
    var data = {};
    for (var i = 0; i < storage.length; i++) { var k = storage.key(i); if (prefixes.some(function (p) { return k.indexOf(p) === 0; })) data[k] = storage.getItem(k); }
    return { app: 'study-gym', saved: when, data: data };
  }
  function importAll(storage, prefixes, file) {
    if (!file || file.app !== 'study-gym' || !file.data) throw new Error('not a Study Gym backup');
    var n = 0;
    Object.keys(file.data).forEach(function (k) {
      if (!prefixes.some(function (p) { return k.indexOf(p) === 0; })) return;
      var theirs = JSON.parse(file.data[k]), mine = storage.getItem(k); mine = mine ? JSON.parse(mine) : undefined;
      var out = k === 'gym_summary' ? newerSummary(mine, theirs) : /_mem$/.test(k) ? mergeMem(mine, theirs) : /_memlog$/.test(k) ? mergeLog(mine, theirs) : /_sel$/.test(k) ? (mine || theirs) : blend(mine, theirs);
      storage.setItem(k, JSON.stringify(out)); n++;
    });
    return n;
  }

  root.GymMemory = { create: create, LADDER: LADDER, STAGES: STAGES, dayOf: dayOf, dayOfDate: dayOfDate, dateOfDay: dateOfDay, pct: pct, exportAll: exportAll, importAll: importAll };
})(typeof window === 'undefined' ? globalThis : window);
