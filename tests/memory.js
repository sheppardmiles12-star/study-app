/* Tests for the memory rules, with a pretend clock. Run: node tests/memory.js */
'use strict';
require('../app/memory.js');
const G = globalThis.GymMemory;
let clock, failed = 0, ran = 0;
const at = (day, h = 20) => { clock = new Date(2026, 8, 1 + day, h, 0).getTime(); };   // day 0 = Sep 1, 8 pm
function test(name, fn) { ran++; try { fn(); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message); } }
function is(got, want, what) { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error((what || 'value') + ': got ' + JSON.stringify(got) + ', expected ' + JSON.stringify(want)); }
function fakeStore() { const d = {}; return { d, get: (k, def) => k in d ? JSON.parse(d[k]) : def, set: (k, v) => { d[k] = JSON.stringify(v); } }; }
// Ideas a, b, c, d: two recall questions and one application question each. e has a single recall question.
function gym(opts = {}) {
  at(0);
  const ideas = ['a', 'b', 'c', 'd', 'e'].map((id, i) => ({ id, u: Math.floor(i / 2) + 1, name: id, lessons: [], also: id === 'a' ? [3] : [] }));
  const M = G.create(Object.assign({ store: fakeStore(), ideas, now: () => clock, rand: () => 0.5 }, opts));
  M.add(['a', 'b', 'c', 'd'].flatMap(i => [{ id: i + 1, idea: i, secs: 30 }, { id: i + 2, idea: i, secs: 30 }, { id: i + 'x', idea: i, app: true, secs: 45 }, { id: i + 't', idea: i, spare: true }]));
  M.add([{ id: 'e1', idea: 'e', secs: 30 }]);
  return M;
}
const yes = (M, item, more) => M.record(Object.assign({ item, ok: true, conf: 2 }, more));
const no = (M, item, more) => M.record(Object.assign({ item, ok: false, conf: 1 }, more));
const dueIn = (M, id) => M.dueDay(id) - M.today();

test('the day ends at 4 am, not midnight', () => {
  is(G.dayOf(new Date(2026, 8, 2, 1).getTime()), G.dayOf(new Date(2026, 8, 1, 20).getTime()));
  is(G.dayOf(new Date(2026, 8, 2, 5).getTime()) - G.dayOf(new Date(2026, 8, 1, 20).getTime()), 1);
  is(G.dayOf(new Date(2026, 8, 1, 12).getTime()), G.dayOfDate('2026-09-01'));
});
test('waits climb 3, 7, 14, 30, 60 and stop there', () => {
  const M = gym(); let day = 0; const waits = [];
  for (let i = 0; i < 7; i++) { at(day); yes(M, i % 2 ? 'a1' : 'a2'); waits.push(dueIn(M, 'a')); day += dueIn(M, 'a'); }
  is(waits, [3, 7, 14, 30, 60, 60, 60]);
});
test('right after the lesson: back tomorrow, not in 3 days', () => { const M = gym(); M.taught('a'); is(M.stage('a'), 1); yes(M, 'a1'); is(dueIn(M, 'a'), 1); });
test('re-reading the lesson: early keeps the date it had, when due it is asked again tomorrow', () => {
  const M = gym(); yes(M, 'a1'); at(3); yes(M, 'a2'); is(dueIn(M, 'a'), 7);
  at(5); M.taught('a'); yes(M, 'a1'); is(dueIn(M, 'a'), 5, 're-read early'); is(M.rec('a').ok, 2);
  at(10); M.taught('a'); yes(M, 'a2'); is(dueIn(M, 'a'), 1, 're-read when due'); is(M.rec('a').ok, 2);
  at(11); yes(M, 'a1'); is(dueIn(M, 'a'), 7, 'stays on its step'); is(M.rec('a').ok, 3);
});
test('ten right answers in one night do not make an idea Solid', () => {
  const M = gym(); for (let i = 0; i < 10; i++) yes(M, ['a1', 'a2', 'ax'][i % 3]);
  is(M.stage('a'), 1); is(M.rec('a').ok, 1); is(dueIn(M, 'a'), 3);
});
test('studying every single day is not enough either: Solid needs a week away', () => {
  const M = gym(); for (let d = 0; d < 6; d++) { at(d); yes(M, d % 2 ? 'a1' : 'a2'); }
  is(M.rec('a').ok, 6); is(M.stage('a'), 1); is(M.missing('a'), ['a right answer after a week or more away']);
});
test('3 days right, one after a week, 2 questions: Solid. A new situation: Applied', () => {
  const M = gym(); yes(M, 'a1'); at(3); yes(M, 'a2'); is(M.stage('a'), 1); at(10); yes(M, 'a1'); is(M.stage('a'), 2); is(M.complete('a'), false);
  at(24); yes(M, 'ax'); is(M.stage('a'), 3); is(M.complete('a'), true);
});
test('the same question over and over is not enough', () => {
  const M = gym(); [0, 3, 10, 24].forEach(d => { at(d); yes(M, 'a1'); });
  is(M.stage('a'), 1); is(M.missing('a'), ['a right answer on a second question']);
});
test('an idea with one question and no new situations can still be finished', () => {
  const M = gym(); [0, 3, 10].forEach(d => { at(d); yes(M, 'e1'); }); is(M.stage('e'), 2); is(M.complete('e'), true);
});
test('wrong: half the ladder, back tomorrow, and a retry the same night does not undo it', () => {
  const M = gym(); [0, 3, 10, 24].forEach(d => { at(d); yes(M, d % 2 ? 'a1' : 'a2'); }); is(M.stage('a'), 2); is(M.rec('a').l, 4);
  at(54); no(M, 'a1'); is(M.stage('a'), 1); is(M.rec('a').l, 2); is(dueIn(M, 'a'), 1);
  yes(M, 'a2'); is(dueIn(M, 'a'), 1); is(M.rec('a').ok, 1);
  at(55); yes(M, 'a1'); is(dueIn(M, 'a'), 7, 'stays on its step after recovering');
});
test('right, then wrong later the same day: the miss counts', () => { const M = gym(); yes(M, 'a1'); no(M, 'a2'); is(dueIn(M, 'a'), 1); });
test('one bad application problem does not collapse a Solid idea', () => {
  const M = gym(); [0, 3, 10].forEach(d => { at(d); yes(M, d % 2 ? 'a1' : 'a2'); }); yes(M, 'ax'); is(M.stage('a'), 3);
  at(24); no(M, 'ax'); is(M.stage('a'), 2); is(dueIn(M, 'a'), 2); yes(M, 'ax'); is(M.stage('a'), 2, 'a retry right after the answer was shown is not proof');
  at(26); yes(M, 'ax'); is(M.stage('a'), 3);
});
test('not sure: sooner, and not a recall. A guess: tomorrow', () => {
  const M = gym(); yes(M, 'a1'); at(3); yes(M, 'a2'); at(10); yes(M, 'a1', { conf: 1 }); is(M.rec('a').ok, 2); is(dueIn(M, 'a'), 4);
  yes(M, 'b1', { conf: 0 }); is(dueIn(M, 'b'), 1); is(M.rec('b').ok, 0);
  yes(M, 'c1', { conf: null, soft: true }); is(M.rec('c').ok, 0);
});
test('sure and wrong blocks Solid until that question is right on a later day', () => {
  const M = gym(); no(M, 'a1', { conf: 2, pick: 'wrong idea' }); is(M.itemRec('a1').pick, 'wrong idea');
  yes(M, 'a1'); is(!!M.itemRec('a1').miss, true, 'still open the same day');
  [1, 4, 11, 25].forEach((d, i) => { at(d); yes(M, i % 2 ? 'ax' : 'a2'); }); is(M.stage('a'), 1); is(M.missing('a'), ['fix a mistake you were sure about']);
  at(26); yes(M, 'a1'); is(M.itemRec('a1').miss, undefined); is(M.stage('a'), 3);
});
test('mistakes: sure ones first, closed once the idea is Solid', () => {
  const M = gym(); no(M, 'a1'); no(M, 'b1', { conf: 2 }); is(M.mistakes(), ['b1', 'a1']);
  [1, 4, 11].forEach((d, i) => { at(d); yes(M, i % 2 ? 'ax' : 'a2'); }); is(M.stage('a'), 3); is(M.mistakes(), ['b1']);
});
test('early review counts as a day but does not climb; a long break climbs further', () => {
  const M = gym(); yes(M, 'a1'); at(3); yes(M, 'a2'); at(4); yes(M, 'a1'); is(M.rec('a').l, 2); is(M.rec('a').ok, 3); is(dueIn(M, 'a'), 7);
  at(44); yes(M, 'a2'); is(dueIn(M, 'a'), 60, 'still knew it after 40 days');
});
test('true/false: a right answer proves nothing, a miss counts, and it can fix its own miss', () => {
  const M = gym(); M.record({ item: 'at', ok: true, weak: true }); is(M.stage('a'), 0); is(M.isNew('a'), true);
  M.record({ item: 'at', ok: false, weak: true }); is(M.stage('a'), 1); is(M.mistakes(), ['at']);
  at(1); M.record({ item: 'at', ok: true, weak: true }); is(M.mistakes(), []); is(M.rec('a').ok, 0);
});
test('undo puts everything back', () => {
  const M = gym(); yes(M, 'a1'); at(3); const before = JSON.stringify([M.rec('a'), M.itemRec('a2') || null, M.stats().answers]);
  yes(M, 'a2').undo(); is(JSON.stringify([M.rec('a'), M.itemRec('a2') || null, M.stats().answers]), before);
  yes(M, 'b1').undo(); is(M.isNew('b'), true);
});
test('an exam pulls checks into the last five days, only for what is on it', () => {
  const M = gym(); [0, 3, 10, 24].forEach(d => { at(d); ['a1', 'b1', 'c1'].forEach(q => yes(M, q)); }); is(dueIn(M, 'c'), 30);
  M.saveExam({ id: 1, label: 'Exam', date: '2026-10-10', units: [1, 3] });   // 15 days away
  ['a', 'b'].forEach(i => { const left = 15 - dueIn(M, i); if (left < 1 || left > 5) throw new Error(i + ' is checked ' + left + ' days before'); });
  is(dueIn(M, 'c'), 30); is(M.inScope('a', { units: [3] }), true, 'counts for its other unit too');
  at(40); is(M.upcoming(), [], 'gone once it has passed');
});
test('exams from the class file can be edited or removed, and stay that way', () => {
  const st = fakeStore(), mk = () => G.create({ store: st, now: () => clock, ideas: [{ id: 'a', u: 1, name: 'a', lessons: [] }], exams: [{ id: 'c1', label: 'Midterm', date: '2026-09-20', units: [1] }] });
  at(0); let M = mk(); is(M.upcoming().length, 1); M.saveExam({ id: 'c1', label: 'Midterm', date: '2026-09-22', units: [1] }); M.saveExam({ id: 'u1', label: 'Final', date: '2026-12-01', units: [] });
  M = mk(); is(M.upcoming().map(e => e.date), ['2026-09-22', '2026-12-01']); M.dropExam('c1'); is(mk().upcoming().map(e => e.id), ['u1']);
});
test('workout: what is due comes first, and it respects the minutes', () => {
  const M = gym(); ['a1', 'b1', 'c1'].forEach(q => yes(M, q)); at(3);
  const p = M.plan(5); is(p.steps.filter(s => s.why === 'due').length, 3); is(p.steps.some(s => s.why === 'new'), true); is(p.steps[p.steps.length - 1].why, 'exit');
  at(30); const many = G.create({ store: fakeStore(), now: () => clock, rand: () => 0.5, ideas: Array.from({ length: 80 }, (_, i) => ({ id: 'i' + i, u: 1 + i % 8, name: 'i' + i, lessons: [] })) });
  many.add(Array.from({ length: 160 }, (_, i) => ({ id: 'q' + i, idea: 'i' + (i % 80), app: i > 79, secs: 30 })));
  for (let i = 0; i < 60; i++) many.record({ item: 'q' + i, ok: true, conf: 2 });
  at(34); [5, 10, 20, 40].forEach(n => { const q = many.plan(n); if (q.secs > n * 60 * 1.3 || q.secs < n * 60 * 0.6) throw new Error(n + ' min planned as ' + q.secs + ' s'); });
  is(many.plan(5).steps.some(s => s.why === 'new'), false, 'no new ideas in 5 minutes while checks are waiting');
  is(many.plan(20).steps.some(s => s.why === 'new'), true);
  const u = many.plan(10).steps.map(s => many.ideas[s.idea].u); is(u.some((x, i) => i && x === u[i - 1]), false, 'units are mixed');
});
test('workout: an open mistake is asked again before anything else on that idea', () => {
  const M = gym(); no(M, 'a2'); at(1); is(M.plan(5).steps.filter(s => s.idea === 'a')[0].item, 'a2');
  no(M, 'bt', { weak: true }); at(2); is(M.choose('b').id, 'bt');
});
test('workout: recall first, new situations once it sticks', () => {
  const M = gym(); is(M.choose('a').app, undefined); yes(M, 'a1'); at(3); yes(M, 'a2'); at(10); is(M.choose('a').id, 'ax');
});
test('the same question is not picked twice within 12 hours', () => { const M = gym(); yes(M, 'a1'); is(M.recent('a1'), true); is(M.choose('a').id, 'a2'); clock += 13 * 36e5; is(M.recent('a1'), false); });
test('a calculation can come up from the start and never runs out of fresh numbers', () => {
  const M = gym(); M.add([{ id: 'dn', idea: 'd', app: true, gen: true, num: true }]);
  is(M.choose('d').id, 'dn', 'new numbers count as unseen'); yes(M, 'dn'); is(M.recent('dn'), true);
  is(M.choose('d', null, ['dn']).id === 'dn', false, 'not twice in one workout'); yes(M, 'dx'); is(M.choose('d', { app: true }).id, 'dn', 'but fine again the same day, unlike a written question');
});
test('easily confused ideas are asked back to back', () => {
  const M = gym({ mixups: [['a', 'd']] }); ['a1', 'b1', 'c1', 'd1'].forEach(q => yes(M, q)); at(3);
  const o = M.plan(5).steps.filter(s => s.why === 'due').map(s => s.idea).join(''); if (!/ad|da/.test(o)) throw new Error(o);
});
test('new ideas: next exam first, then the unit they are on, then the rest', () => {
  const M = gym(); is(M.newIdeas(), ['a', 'b', 'c', 'd', 'e']); is(M.newIdeas(2), ['c', 'd', 'e', 'a', 'b']);
  M.saveExam({ id: 1, label: 'x', date: '2026-09-20', units: [2] }); is(M.newIdeas(), ['c', 'd', 'a', 'b', 'e']);
});
test('no more than 8 new ideas a day, unless an exam needs more', () => {
  at(0); const ideas = Array.from({ length: 40 }, (_, i) => ({ id: 'i' + i, u: 1, name: 'i' + i, lessons: [] }));
  const M = G.create({ store: fakeStore(), ideas, now: () => clock }); M.add(ideas.map(c => ({ id: c.id + 'q', idea: c.id, secs: 30 })));
  const n = () => M.plan(40).steps.filter(s => s.why === 'new').length; is(n(), 8); for (let i = 0; i < 8; i++) M.taught('i' + i); is(n(), 0); at(1); is(n() > 0, true);
  M.saveExam({ id: 1, label: 'x', date: '2026-09-05', units: [1] }); is(M.examPlan(M.upcoming()[0]).newPerDay, 32); is(n() > 8, true);
});
test('a class of single facts can take more new ones a day, and its exam plan asks for less time', () => {
  at(0); const ideas = Array.from({ length: 40 }, (_, i) => ({ id: 'i' + i, u: 1, name: 'i' + i, lessons: [] })), day = { lesson: () => 15 };
  const make = pace => { const M = G.create({ store: fakeStore(), ideas, now: () => clock, pace }); M.add(ideas.map(c => ({ id: c.id + 'q', idea: c.id, secs: 20 }))); return M; };
  const M = make({ perDay: 20, learn: 15, ask: 12 }), old = make(); is(M.plan(40, day).steps.filter(s => s.why === 'new').length, 20); is(old.plan(40, day).steps.filter(s => s.why === 'new').length, 8);
  const e = { id: 1, label: 'x', date: '2026-09-11', units: [1] }; M.saveExam(e); old.saveExam(e);
  is(M.examPlan(e).minutes, 5); is(old.examPlan(e).minutes, 17);
});
test('nothing due and nothing new: it says so, and only works ahead when asked', () => {
  const M = gym(); ['a1', 'b1', 'c1', 'd1', 'e1'].forEach(q => yes(M, q)); at(1); is(M.plan(10).steps, []); is(M.plan(5, { ahead: true }).steps.length, 5);
});
test('a confident miss on an unofficial answer key is not called a misconception', () => { const M = gym(); M.add([{ id: 'ex', idea: 'a', own: true }]); no(M, 'ex', { conf: 2 }); is(M.itemRec('ex').sure, undefined); });
test('retention numbers only count real tests of memory', () => {
  const M = gym(); yes(M, 'a1'); yes(M, 'a2'); at(8); no(M, 'a1', { conf: 2 }); yes(M, 'a2'); yes(M, 'b1');
  at(20); yes(M, 'b2', { conf: 0 }); at(45); yes(M, 'b1');
  const s = M.stats(); is(s.week, [1, 3], 'a miss, a guess, a recall'); is(s.month, [0, 0]); is(s.sure, [5, 6]);
});
test('new-situation numbers leave out the guided try after a lesson and the retry after a miss', () => {
  const M = gym(); M.add([{ id: 'calc', idea: 'a', app: true, gen: true, num: true }]);
  M.taught('a'); yes(M, 'calc', { soft: true }); is(M.stats().unseen, [0, 0], 'the equation was showing');
  at(1); no(M, 'calc'); yes(M, 'calc'); is(M.stats().unseen, [0, 1], 'the miss counts, the retry does not');
  at(2); yes(M, 'calc', { soft: true }); at(3); yes(M, 'calc'); is(M.stats().unseen, [1, 3], 'needing the equation is not a clean first try');
});
test('it checks its own claim: how many Solid ideas were still known a week later', () => {
  const M = gym(); ['a', 'b'].forEach(i => { at(0); yes(M, i + '1'); at(3); yes(M, i + '2'); at(10); yes(M, i + '1'); }); is([M.stage('a') > 1, M.stage('b') > 1], [true, true]);
  is(M.stats().solid, [0, 0], 'nothing tested since'); at(24); yes(M, 'a2'); no(M, 'b2'); is(M.stats().solid, [1, 2]);
});
test('old progress becomes Learning, never Solid, weakest first', () => {
  const M = gym(); M.seed([{ item: 'a1', r: 9, w: 0 }, { item: 'b1', r: 0, w: 3, missed: true }]);
  is([M.stage('a'), M.stage('b'), M.stage('c')], [1, 1, 0]); is(M.dueIdeas().length, 2); is(M.mistakes(), ['b1']);
  yes(M, 'a1'); is(dueIn(M, 'a'), 3); is(M.stats().week, [0, 0]);
});
test('backup: two devices merge, newest record wins, both logs kept', () => {
  const box = o => { const d = Object.assign({}, o); return { d, get length() { return Object.keys(d).length; }, key: i => Object.keys(d)[i], getItem: k => k in d ? d[k] : null, setItem: (k, v) => { d[k] = v; } }; };
  const one = gym(), two = gym(); const s1 = fakeStore(), s2 = fakeStore();
  const mk = s => { const M = G.create({ store: s, now: () => clock, ideas: ['a', 'b'].map(id => ({ id, u: 1, name: id, lessons: [] })) }); M.add([{ id: 'a1', idea: 'a' }, { id: 'b1', idea: 'b' }]); return M; };
  at(0); mk(s1).record({ item: 'a1', ok: true }); at(1); const M2 = mk(s2); M2.record({ item: 'a1', ok: false }); M2.record({ item: 'b1', ok: true });
  const pre = s => box({ x_mem: s.d.mem, x_memlog: s.d.memlog, x_reps: '{"w":{"convos":3}}', other_app: '"private"' });
  const L = pre(s1), P = pre(s2), file = G.exportAll(P, ['x_', 'gym_'], 'now'); is(Object.keys(file.data).sort(), ['x_mem', 'x_memlog', 'x_reps']);
  G.importAll(L, ['x_', 'gym_'], JSON.parse(JSON.stringify(file))); const m = JSON.parse(L.getItem('x_mem'));
  is(m.ideas.a.w, 1); is(!!m.ideas.b, true); is(JSON.parse(L.getItem('x_memlog')).length, 3);
  G.importAll(L, ['x_', 'gym_'], file); is(JSON.parse(L.getItem('x_memlog')).length, 3, 'loading it twice changes nothing');
  let threw = 0; try { G.importAll(L, ['x_'], { hello: 1 }); } catch (e) { threw = 1; } is(threw, 1);
});
test('a semester of daily 10-minute workouts ends with most ideas Solid and few forgotten', () => {
  // A pretend student whose memory fades with time and gets steadier with each spaced recall.
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ideas = Array.from({ length: 60 }, (_, i) => ({ id: 'i' + i, u: 1 + Math.floor(i / 6), name: 'i' + i, lessons: [] }));
  const M = G.create({ store: fakeStore(), ideas, now: () => clock, rand: rnd }); M.add(ideas.flatMap(c => [0, 1, 2].map(k => ({ id: c.id + '-' + k, idea: c.id, app: k === 2, secs: 30 }))));
  const strength = {}, last = {}; let most = 0;
  for (let d = 0; d < 100; d++) {
    at(d); const p = M.plan(10); most = Math.max(most, p.secs);
    p.steps.forEach(s => { const id = s.idea, x = s.item ? { id: s.item } : M.choose(id, null, []); if (s.why === 'new') { M.taught(id); strength[id] = 2; last[id] = d; }
      const ok = rnd() < Math.exp(-(d - last[id]) / (strength[id] * 6)); if (ok) strength[id] *= d > last[id] ? 2 : 1; else strength[id] = Math.max(1, strength[id] / 2); last[id] = d; M.record({ item: x.id, ok, conf: ok ? 2 : 1 }); });
  }
  const n = [0, 0, 0, 0]; ideas.forEach(c => n[M.stage(c.id)]++); if (n[0] > 0 || n[2] + n[3] < 45) throw new Error('stages after 100 days: ' + n);
  if (most > 780) throw new Error('a 10-minute workout was planned as ' + most + ' s');
});
console.log(failed ? failed + ' of ' + ran + ' tests failed' : 'All ' + ran + ' memory tests pass');
process.exit(failed ? 1 : 0);
