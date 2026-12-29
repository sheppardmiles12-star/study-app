/* Checks every class before it goes live:   node tools/check-content.js [class id ...]
   Loads each class the way the app does, on a pretend page, and looks for mistakes a reader would trip over: ideas or
   lessons that do not exist, ideas with nothing to ask, the same question twice, answers that cannot be picked, and
   generated problems that come out broken. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), ROLLS = 300;

function load(id, extras) {
  const saved = {}, el = () => ({ style: {}, dataset: {}, appendChild() {} });
  const box = {
    console, setTimeout, navigator: {}, location: {},
    localStorage: { getItem: k => (k in saved ? saved[k] : null), setItem: (k, v) => { saved[k] = v; }, key: i => Object.keys(saved)[i], get length() { return Object.keys(saved).length; } },
    document: { querySelector: () => null, getElementById: () => null, addEventListener() {}, createElement: el, head: el(), body: el() }
  };
  box.window = box; vm.createContext(box);
  ['classes/index.js', `classes/${id}/content.js`, 'app/memory.js', 'app/engine.js', 'app/workout.js'].concat(extras ? `classes/${id}/extras.js` : [])
    .forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), box, { filename: f }));
  return box;
}

function check(cls) {
  const box = load(cls.id, cls.extras), C = box.COURSE, M = box.StudyApp.M, bad = [], units = Object.keys(C.units).map(Number);
  const say = (where, what) => bad.push(`${where}: ${what}`);
  const short = t => String(t).replace(/<[^>]+>/g, '').slice(0, 70);

  // Ideas, lessons, notes, look-alikes.
  const ideas = C.concepts || [], ids = ideas.map(c => c[0]);
  ideas.forEach(([id, u, name, lessons = [], also = []]) => {
    if (ids.filter(x => x === id).length > 1) say(id, 'two ideas share this id');
    [u].concat(also).forEach(x => { if (!units.includes(x)) say(id, `unit ${x} does not exist`); });
    lessons.forEach(k => { const [a, b] = k.split('.'); if (!C.lessons[a] || !C.lessons[a].items[b - 1]) say(id, `lesson ${k} does not exist`); });
  });
  if (ideas.length) units.forEach(u => (((C.lessons || {})[u] || {}).items || []).forEach((l, i) => { if (!ideas.some(c => (c[3] || []).includes(`${u}.${i + 1}`))) say(`lesson ${u}.${i + 1}`, `no idea points to "${l.h}"`); }));
  Object.keys(C.notes || {}).forEach(id => { if (!ids.includes(id)) say('notes', `no idea called ${id}`); });
  (C.mixups || []).forEach(p => p.slice(0, 2).forEach(id => { if (!ids.includes(id)) say('mixups', `no idea called ${id}`); }));
  M.order.forEach(id => { if (!M.ideas[id].items.some(x => !x.spare)) say(id, 'nothing to ask about this idea'); });

  // Rows as written: a unit that exists, and an idea that exists.
  const E = (C.exam || {}).questions || [];
  const rows = [['card', C.cards, r => [r[0], r[3], r[1]]], ['question', C.questions, r => [r[0], r[4], r[1]]], ['true/false', C.tf, r => [r[0], r[4], r[1]]], ['blank', C.cloze, r => [r[0], r[3], r[1]]], ['match', C.match, r => [r[0], r[3], r[1]]],
    ['sort', C.sorts, r => [r.u, r.c, r.title]], ['list', C.lists, r => [r.u, r.c, r.title]], ['hook', C.hooks, r => [r.u, r.c, r.t]], ['exam', E, r => [null, r[6], `${r[0]} ${r[1]}`]], ['problem', C.problems, r => [null, r.c, r.name]]];
  rows.forEach(([kind, list, get]) => (list || []).forEach(r => {
    const [u, tag, text] = get(r), at = `${kind} "${short(text)}"`;
    if (u !== null) [].concat(u).forEach(x => { if (!units.includes(x)) say(at, `unit ${x} does not exist`); });
    if (ids.length && !ids.includes(String(tag || '').replace(/[*?]/g, ''))) say(at, tag ? `no idea called ${tag}` : 'names no idea');
  }));
  E.forEach(r => { if (r[2][r[3]] === undefined) say(`exam ${r[0]}`, 'the answer is not one of the choices'); });
  ((C.exam || {}).sets || []).forEach(s => { if (!E.some(r => (r[5] || 'main') === s.id)) say(`exam set ${s.id}`, 'has no questions'); });
  const prefix = C.storagePrefix || C.id + '_';
  if ((cls.prefix || cls.id + '_') !== prefix) say('classes/index.js', `prefix should be '${prefix}'`);

  // Questions as the workout asks them.
  const items = [].concat(...M.order.map(id => M.ideas[id].items)), seen = {};
  items.forEach(x => { if (seen[x.id]) say(`${x.id} "${short(x.name)}"`, 'the same question is in there twice'); seen[x.id] = 1; });
  items.forEach(x => {
    const at = `${x.idea} "${short(x.name)}"`, found = new Set();
    for (let i = 0; i < (x.gen ? ROLLS : 1); i++) { let q; try { q = x.make(); } catch (e) { found.add(`make() failed: ${e.message}`); break; } inspect(q, x).forEach(m => found.add(m)); }
    found.forEach(m => say(at, m));
  });
  return { bad, ideas: M.order.length, items: items.length, gens: items.filter(x => x.gen).length };
}

// One question: what is wrong with it?
function inspect(q, x) {
  const out = [], text = JSON.stringify(q), need = (ok, m) => { if (!ok) out.push(m); };
  const at = text.search(/undefined|\bNaN\b|\[object|Infinity/); if (at > -1) out.push(`broken text: ${text.slice(Math.max(0, at - 40), at + 30)}`);
  if (q.type === 'mc') {
    need(q.o.filter(o => o.ok).length === 1, 'needs exactly one right option');
    need(new Set(q.o.map(o => o.t)).size === q.o.length, 'two options are the same');
  } else if (q.type === 'fields') {
    q.rows.forEach(r => need(r.opts.some(o => o[0] === r.a), `"${short(r.label)}" has an answer that is not one of its choices`));
  } else if (q.type === 'cloze') {
    need(q.q.split('___').length === 2, 'needs exactly one ___');
    need(q.a.length && q.a.every(Boolean), 'has an empty answer');
  } else if (q.type === 'list') {
    need(q.items.every(i => i[1] && i[1].length), 'has a list item with no keywords');
  } else if (q.type === 'num') {
    ['q', 'unit', 'eq', 'cue', 'work', 'show'].forEach(k => need(q[k], `no ${k}`));
    need(Number.isFinite(q.a) && q.tol > 0, 'the answer is not a number');
    const typed = +String(q.show).replace(/[$,\s]/g, '').replace('−', '-').replace(/[%:a-z].*$/i, '');
    need(Math.abs(typed - q.a) <= q.tol, `typing the shown answer (${q.show}) would be marked wrong`);
    (q.traps || []).forEach(t => { need(Number.isFinite(t[0]) && t[1], 'has a common slip with no number or no words'); need(Math.abs(t[0] - q.a) > q.tol, `a common slip equals the right answer (${t[1]})`); });
  } else if (q.type !== 'card' || !q.a) out.push(`unknown or empty question (${q.type})`);
  return out;
  function short(t) { return String(t).replace(/<[^>]+>/g, '').slice(0, 40); }
}

const index = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'classes/index.js'), 'utf8'), index);
const want = process.argv.slice(2), list = index.window.CLASSES.filter(c => !want.length || want.includes(c.id));
let total = 0;
list.forEach(c => {
  const r = check(c); total += r.bad.length;
  console.log(`${c.id}: ${r.ideas} ideas, ${r.items} questions (${r.gens} with new numbers or details every time). ${r.bad.length ? r.bad.length + ' to fix:' : 'All good.'}`);
  r.bad.slice(0, 60).forEach(m => console.log('  - ' + m));
});
process.exit(total ? 1 : 0);
