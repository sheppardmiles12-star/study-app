/* Airport Codes extras.
   Full test: a blank copy of the sheet. Type a code next to every city, then grade it all at once.
   All codes: the finished sheet, with the memory trick for each one.
   The test counts toward the same record as the daily workout: each box is that airport's "type the code" question. */
(function () {
  'use strict';
  var A = window.StudyApp, S = A.S, C = A.course, M = A.M, md = A.md, esc = A.esc, render = A.render, LIST = C.airports;

  var css = document.createElement('style');
  css.textContent =
    '.at-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr)); gap: 4px 24px; }' +
    '.at-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 4px 0; border-bottom: 1px solid var(--line); }' +
    '.at-row input[type="text"] { width: 5.5em; flex: none; font-family: var(--font-mono); font-size: 1rem; text-transform: uppercase; }' +
    '.at-code { font-family: var(--font-mono); font-weight: 600; }';
  document.head.appendChild(css);

  function chosen() { return LIST.filter(function (x) { return A.inSel(x.u); }); }
  function typed(x) { return M.ideas[x.id].items.filter(function (y) { return y.id.indexOf('z:') === 0 && !y.app; })[0]; }
  // key: 'u' (group) or 'region'
  function panels(list, key, names, one) {
    return Object.keys(names).map(function (n) {
      var rows = list.filter(function (x) { return x[key] === +n; });
      return rows.length ? '<div class="panel stack"><h3>' + (key === 'u' ? 'Group ' + n + ': ' : '') + names[n] + ' (' + rows.length + ')</h3>' + one(rows) + '</div>' : '';
    }).join('');
  }

  /* ---------- full test ---------- */
  function vTest() {
    var t = S.P.at, n = chosen().length;
    if (!t) {
      return '<div class="stack"><h2>Full test</h2><p class="muted" style="max-width:68ch">A blank copy of the sheet. Type the code for every city, then grade it all at once. Pick one group while you are learning it, and all three to test yourself for real.</p></div>' +
        '<div class="panel stack">' + A.picker() + '<div class="row"><button class="btn" data-a="atstart">Start with ' + A.plural(n, 'code') + '</button></div></div>';
    }
    if (t.wrong) {
      var right = t.list.length - t.wrong.length;
      return '<div class="stack"><h2>Result</h2></div><div class="panel stack"><div class="mono" style="font-size:2.4rem;font-weight:600">' + right + ' / ' + t.list.length + '</div>' +
        '<p class="muted">' + Math.floor(100 * right / t.list.length) + '% correct.' + (t.wrong.length ? ' Codes you got wrong come back in your workouts. A box left blank only counts if you have started that code.' : ' Every one right.') + '</p>' +
        (t.wrong.length ? '<div class="scroll"><table class="tbl"><thead><tr><th>City</th><th>You typed</th><th>Code</th><th>How to remember it</th></tr></thead><tbody>' + t.wrong.map(function (x) {
          return '<tr><td>' + x.full + '</td><td class="at-code">' + (esc(t.vals[x.id] || '').toUpperCase() || '–') + '</td><td class="at-code">' + x.code + '</td><td>' + md(x.trick) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '') +
        '<div class="row">' + (t.wrong.length ? '<button class="btn" data-a="atagain">Test me on these ' + t.wrong.length + '</button>' : '') + '<button class="btn ghost" data-a="atnew">New test</button></div></div>';
    }
    return '<div class="stack"><h2>Full test</h2><p class="muted">Press Enter to jump to the next box.</p></div>' +
      panels(t.list, 'region', C.regions, function (rows) {
        return '<div class="at-grid">' + rows.map(function (x) {
          return '<label class="at-row"><span>' + x.full + '</span><input type="text" class="at-in" data-i="atin" data-k="' + x.id + '" maxlength="3" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" value="' + esc(t.vals[x.id] || '') + '"></label>';
        }).join('') + '</div>';
      }) +
      '<div class="panel stack">' + (t.warn ? '<p role="alert"><b>' + A.plural(t.warn, 'box is', 'boxes are') + ' still blank.</b> Blank boxes are marked wrong.</p>' : '') +
      '<div class="row"><button class="btn" id="at-grade" data-a="atgrade">' + (t.warn ? 'Grade it anyway' : 'Grade my test') + '</button><button class="btn ghost" data-a="atnew">Quit</button></div></div>';
  }
  function begin(list) { S.P.at = { list: list, vals: {}, wrong: null, warn: 0 }; render(); window.scrollTo(0, 0); }
  function grade() {
    var t = S.P.at, val = function (x) { return (t.vals[x.id] || '').trim().toUpperCase(); };
    var blank = t.list.filter(function (x) { return !val(x); }).length;
    if (blank && !t.warn) { t.warn = blank; render(); document.getElementById('at-grade').focus(); return; }
    t.wrong = t.list.filter(function (x) { return val(x) !== x.code; });
    t.list.forEach(function (x) {
      var v = val(x), ok = v === x.code;
      // A blank on a code never studied is not a mistake, it is just new.
      if (v || !M.isNew(x.id)) A.answer({ item: typed(x).id, ok: ok, pick: ok || !v ? null : esc(v) });
    });
    render(); window.scrollTo(0, 0);
  }

  /* ---------- all codes ---------- */
  function vCodes() {
    return '<div class="stack"><h2>All codes</h2><p class="muted" style="max-width:68ch">From the Alaska Airlines sheet revised October 13, 2025. The memory tricks were added here. If you have a newer sheet, go by that one.</p>' + A.picker() + '</div>' +
      panels(chosen(), 'u', C.units, function (rows) {
        return '<div class="scroll"><table class="tbl"><thead><tr><th>Code</th><th>City</th><th>How to remember it</th></tr></thead><tbody>' + rows.map(function (x) {
          return '<tr><td class="at-code">' + x.code + '</td><td>' + x.full + '</td><td>' + md(x.trick) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      });
  }

  function click(a) {
    if (a === 'atstart') begin(chosen());
    else if (a === 'atagain') begin(S.P.at.wrong);
    else if (a === 'atnew') { S.P.at = null; render(); window.scrollTo(0, 0); }
    else if (a === 'atgrade') grade();
    else return false;
    return true;
  }
  function input(i, el) { if (i !== 'atin') return false; S.P.at.vals[el.dataset.k] = el.value; return true; }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !e.target.classList || !e.target.classList.contains('at-in')) return;
    e.preventDefault();
    var all = Array.prototype.slice.call(document.querySelectorAll('.at-in')), nx = all[all.indexOf(e.target) + 1] || document.getElementById('at-grade');
    nx.focus();
  });

  A.register({
    tabs: [
      ['codes', 'All codes', vCodes, { top: true }],
      ['test', 'Full test', vTest, { note: 'A blank copy of the sheet. Type every code, then grade it all at once.' }]
    ],
    click: click,
    input: input
  });
})();
