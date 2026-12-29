/* ACCTG 230 extras: two practice labs built for this class.
   Statements Lab: the horizontal statements model drill (I / D / NA for each element,
   cash flow section, transaction type), with the journal entry shown after each answer.
   Ratio Lab: a randomly generated company and one Chapter 14 ratio to compute by hand.
   Every event and every ratio is also a question in the daily workout, and both keep one record. */
(function () {
  'use strict';
  var A = window.StudyApp, S = A.S, $ = A.$, md = A.md, fmt = A.fmt, money = A.money, render = A.render;
  var C = A.course, EVENTS = C.events.map(function (e) { var m = e.m.split(' '); return { id: A.hash(e.t), u: e.u, t: e.t, m: m, act: e.act, type: e.type, je: e.je, w: e.w, c: e.c }; });

  var css = document.createElement('style');
  css.textContent =
    '.lab-rows { display: grid; gap: 10px; }' +
    '.lab-row { display: grid; grid-template-columns: 9.5em 1fr; gap: 10px; align-items: center; }' +
    '.lab-row .seg button { padding: 8px 4px; }' +
    '.lab-row.ok .seg { outline: 2px solid var(--good); outline-offset: 1px; }' +
    '.lab-row.no .seg { outline: 2px solid var(--bad); outline-offset: 1px; }' +
    '.lab-row .fix { grid-column: 2; font-size: 0.85rem; color: var(--bad); margin-top: -4px; }' +
    '.lab-sep { border-top: 1px dashed var(--line); margin: 2px 0; }' +
    '.je td:nth-child(2), .je td:nth-child(3), .je th:nth-child(2), .je th:nth-child(3) { text-align: right; font-family: var(--font-mono); font-variant-numeric: tabular-nums; }' +
    '.je td.cr { padding-left: 2em; }' +
    '.fin { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 16px; }' +
    '@media (max-width: 480px) { .lab-row { grid-template-columns: 1fr; gap: 4px; } .lab-row .fix { grid-column: 1; } }';
  document.head.appendChild(css);

  /* ================= STATEMENTS LAB ================= */
  var ROWS = [['a', 'Assets'], ['l', 'Liabilities'], ['e', 'Stk. equity'], ['r', 'Revenue / gain'], ['x', 'Expense / loss'], ['n', 'Net income'], ['c', 'Cash flow']];
  var IDN = [['D', 'Decrease'], ['NA', 'No effect'], ['I', 'Increase']];
  var ACTS = [['OA', 'Operating'], ['IA', 'Investing'], ['FA', 'Financing'], ['NA', 'None']];
  var TYPES = [['AS', 'Asset source'], ['AU', 'Asset use'], ['AE', 'Asset exch.'], ['CE', 'Claims exch.']];
  var TYPE_NAME = { AS: 'Asset source', AU: 'Asset use', AE: 'Asset exchange', CE: 'Claims exchange' };
  var WORD = { I: 'Increase', D: 'Decrease', NA: 'No effect' };

  var L = S.slab = { key: '', order: [], i: 0, ans: {}, checked: false, score: 0, tried: 0, res: null };

  function pool() { return EVENTS.filter(function (e) { return A.inSel(e.u); }); }
  function build() {
    var p = pool(), key = S.sel.join(',');
    // Events for ideas that are not Solid yet come first; anything seen in the last 12 hours comes last.
    function late(e) { return (A.M.recent('e:' + e.id) ? 2 : 0) + (A.M.stage(ideaOf(e)) > 1 ? 1 : 0); }
    L.order = A.shuffle(p).sort(function (x, y) { return late(x) - late(y); }).map(function (e) { return e.id; });
    L.key = key; L.i = 0; L.ans = {}; L.checked = false;
  }
  function ideaOf(e) { return A.M.items['e:' + e.id].idea; }
  // The event as rows to fill in, for the workout. One wrong row out of nine still counts as almost.
  function evRows(e) {
    return ROWS.map(function (r, i) { return { label: r[1], opts: IDN, a: e.m[i] }; }).concat({ label: 'Cash flow section', opts: ACTS, a: e.act }, e.type ? { label: 'Type of transaction', opts: TYPES, a: e.type } : []);
  }
  function evItem(e) {
    return { id: 'e:' + e.id, u: e.u, tag: e.c, name: e.t, app: true, secs: 70, make: function () {
      return { type: 'fields', sit: e.t, q: 'What does this do to the statements?', rows: evRows(e), near: 1, e: e.w, after: '<div class="stack" style="gap:6px"><span class="label">Journal entry</span>' + jeHtml(e.je) + '</div>' };
    } };
  }
  function cur() { var id = L.order[L.i % L.order.length]; return EVENTS.filter(function (e) { return e.id === id; })[0]; }
  function truth(e) { var t = { a: e.m[0], l: e.m[1], e: e.m[2], r: e.m[3], x: e.m[4], n: e.m[5], c: e.m[6], act: e.act }; if (e.type) t.type = e.type; return t; }

  function seg(k, opts, val, done, right) {
    return '<div class="seg" role="group" aria-label="' + k + '">' + opts.map(function (o) {
      return '<button data-a="slpick" data-k="' + k + '" data-v="' + o[0] + '" aria-pressed="' + (val === o[0]) + '"' + (done ? ' disabled' : '') + '>' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function row(k, label, opts, e, t) {
    var val = L.ans[k], cls = '', fix = '';
    if (L.checked) {
      var ok = val === t[k]; cls = ok ? ' ok' : ' no';
      if (!ok) fix = '<div class="fix">Answer: ' + (opts.filter(function (o) { return o[0] === t[k]; })[0] || [0, t[k]])[1] + '</div>';
    }
    return '<div class="lab-row' + cls + '"><span class="label">' + label + '</span>' + seg(k, opts, val, L.checked) + fix + '</div>';
  }
  function jeHtml(je) {
    if (!je.length) return '<p class="small muted">No journal entry: nothing is recorded.</p>';
    var dr = je.filter(function (x) { return x[1] > 0; }), cr = je.filter(function (x) { return x[1] < 0; });
    return '<div class="scroll"><table class="tbl je"><thead><tr><th>Account</th><th>Debit</th><th>Credit</th></tr></thead><tbody>' +
      dr.map(function (x) { return '<tr><td>' + x[0] + '</td><td>' + fmt(x[1]) + '</td><td></td></tr>'; }).join('') +
      cr.map(function (x) { return '<tr><td class="cr">' + x[0] + '</td><td></td><td>' + fmt(-x[1]) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function vLab() {
    if (L.key !== S.sel.join(',')) build();
    var head = '<div class="stack"><h2>Statements Lab</h2><p class="muted" style="max-width:68ch">The horizontal statements model, one event at a time. For each element pick Increase, Decrease, or No effect, then the cash flow section and the type of transaction. This is how your exams test almost every chapter.</p>' + A.picker() + '</div>';
    if (!L.order.length) return head + '<div class="panel"><p class="muted">No events for these chapters yet. Pick other chapters.</p></div>';
    var e = cur(), t = truth(e), keys = Object.keys(t);
    var ideas = pool().map(ideaOf).filter(function (id, i, all) { return all.indexOf(id) === i; }), solid = ideas.filter(function (id) { return A.M.stage(id) > 1; }).length;
    var body = ROWS.map(function (r) { return row(r[0], r[1], IDN, e, t); }).join('') +
      '<div class="lab-sep"></div>' + row('act', 'Cash flow section', ACTS, e, t) +
      (e.type ? row('type', 'Type of transaction', TYPES, e, t) : '');
    var fb;
    if (L.checked) {
      var right = keys.filter(function (k) { return L.ans[k] === t[k]; }).length, all = right === keys.length;
      fb = '<div class="fb ' + (all ? 'ok' : 'no') + '"><b>' + (all ? 'All correct.' : right + ' of ' + keys.length + ' correct.') + '</b> ' + md(e.w) +
        (e.type ? '' : ' <span class="small">(This one is not a single transaction type, so that question is skipped.)</span>') + '</div>' +
        '<div class="stack" style="gap:6px"><span class="label">Journal entry (Chapter 13 format)</span>' + jeHtml(e.je) + '</div>' + A.nextLine(L.res) +
        '<div class="row"><button class="btn" data-a="slnext">Next event (Enter)</button></div>';
    } else {
      var missing = keys.filter(function (k) { return !L.ans[k]; }).length;
      fb = '<div class="row"><button class="btn" data-a="slcheck"' + (missing ? ' disabled' : '') + '>Check</button>' + (missing ? '<span class="small muted">' + missing + ' left to answer</span>' : '') + '</div>';
    }
    return head + '<div class="row small muted"><span class="mono">score ' + L.score + ' / ' + L.tried + '</span><span>' + solid + ' of ' + A.plural(ideas.length, 'idea') + ' here Solid</span></div>' +
      '<div class="panel stack"><span class="label">' + A.unitLabel + ' ' + e.u + ' ' + C.units[e.u] + '</span><h3 style="font-size:1.25rem;line-height:1.35">' + e.t + '</h3>' +
      '<div class="lab-rows">' + body + '</div>' + fb + '</div>' +
      '<p class="small muted">Gains go with revenue and losses with expenses, as in the textbook\'s model.</p>';
  }
  function labCheck() {
    var e = cur(), t = truth(e);
    var keys = Object.keys(t), wrong = keys.filter(function (k) { return L.ans[k] !== t[k]; }).length;
    L.checked = true; L.tried++; if (!wrong) L.score++;
    L.res = A.answer({ item: 'e:' + e.id, ok: wrong < 2, soft: wrong > 0, pick: wrong ? A.rowMiss(evRows(e), keys.map(function (k) { return L.ans[k]; })) : null });
    render();
  }
  function labNext() { L.i++; L.ans = {}; L.checked = false; if (L.i >= L.order.length) build(); render(); window.scrollTo(0, 0); }

  /* ================= RATIO LAB ================= */
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function k(x) { return Math.round(x / 1000) * 1000; }
  function makeCo() {
    var c = {};
    c.sales = k(rnd(500, 1500) * 1000);
    c.cogs = k(c.sales * rnd(0.55, 0.7));
    c.bonds = k(rnd(50, 250) * 1000); c.interest = Math.round(c.bonds * 0.08);
    c.opex = k(c.sales * rnd(0.2, 0.3));
    c.ebt = c.sales - c.cogs - c.opex - c.interest;
    if (c.ebt < c.interest * 2) { c.opex = k(c.sales - c.cogs - c.interest * 4); c.ebt = c.sales - c.cogs - c.opex - c.interest; }
    c.tax = k(c.ebt * 0.25); c.ni = c.ebt - c.tax;
    c.cash = k(c.sales * rnd(0.02, 0.06)); c.ms = k(c.sales * rnd(0, 0.04)); c.prepaid = k(c.sales * rnd(0.003, 0.01));
    c.arE = k(c.sales * rnd(0.05, 0.12)); c.arB = k(c.arE * rnd(0.85, 1.15));
    c.invE = k(c.cogs * rnd(0.08, 0.18)); c.invB = k(c.invE * rnd(0.8, 1.2));
    c.ca = c.cash + c.ms + c.arE + c.invE + c.prepaid;
    c.cl = k(c.ca / rnd(1.3, 3.2));
    c.ppe = k(c.ca * rnd(1.3, 2.6));
    c.taE = c.ca + c.ppe;
    c.pref = Math.random() < 0.5 ? 0 : 50000;
    c.seE = c.taE - c.cl - c.bonds;
    if (c.seE < c.taE * 0.3) { c.ppe += k(c.taE * 0.3 - c.seE) + 50000; c.taE = c.ca + c.ppe; c.seE = c.taE - c.cl - c.bonds; }
    c.taB = k(c.taE * rnd(0.85, 0.98)); c.seB = k(c.seE * rnd(0.85, 0.97));
    c.shE = Math.round(rnd(10, 40)) * 1000; c.shB = Math.round(c.shE * rnd(0.8, 1) / 500) * 500;
    c.prefDiv = c.pref * 0.06;
    c.eps = (c.ni - c.prefDiv) / ((c.shE + c.shB) / 2);
    c.price = Math.max(5, Math.round(c.eps * rnd(10, 25)));
    c.dps = Math.round(rnd(0.2, 1.5) * 100) / 100;
    return c;
  }
  function avg(a, b) { return (a + b) / 2; }
  /* idea: the idea it belongs to. why: how to tell that this is the ratio to use. calc(c): the answer and the work.
     traps(c): what the usual slips give, and what went wrong. c is the made-up company. */
  var RATIOS = [
    { key: 'wc', idea: 'liq-ratios', name: 'Working capital', fam: 'Liquidity', unit: '$', f: 'Current assets - Current liabilities',
      why: 'It asks how many dollars are left after paying everything due within a year, so subtract. A ratio would divide.',
      calc: function (c) { return [c.ca - c.cl, money(c.ca) + ' - ' + money(c.cl)]; },
      traps: function (c) { return [[c.cl - c.ca, 'Upside down. Start from current assets.'], [c.ca / c.cl, 'That is the current ratio. Working capital is in dollars, so subtract.'], [c.taE - c.cl, 'You started from total assets. Use only current assets.']]; } },
    { key: 'cur', idea: 'liq-ratios', name: 'Current ratio', fam: 'Liquidity', unit: ':1', f: 'Current assets / Current liabilities',
      why: 'It asks how many times over the company could pay what is due within a year.',
      calc: function (c) { return [c.ca / c.cl, fmt(c.ca) + ' / ' + fmt(c.cl)]; },
      traps: function (c) { return [[c.cl / c.ca, 'Upside down. Current assets go on top.'], [c.taE / c.cl, 'You used total assets. Use only current assets.'], [(c.cash + c.ms + c.arE) / c.cl, 'That is the quick ratio. The current ratio also counts inventory and prepaid items.']]; } },
    { key: 'quick', idea: 'liq-ratios', name: 'Quick (acid-test) ratio', fam: 'Liquidity', unit: ':1', f: '(Cash + Marketable securities + Accounts receivable) / Current liabilities',
      why: 'Like the current ratio, but only with things that turn into cash fast. Inventory still has to be sold and prepaid items never come back as cash, so leave both out.',
      calc: function (c) { var q = c.cash + c.ms + c.arE; return [q / c.cl, fmt(q) + ' / ' + fmt(c.cl)]; },
      traps: function (c) { return [[c.ca / c.cl, 'That is the current ratio. Leave out inventory and prepaid expenses.'], [(c.ca - c.invE) / c.cl, 'You took out inventory but left prepaid expenses in.'], [(c.cash + c.ms) / c.cl, 'You left out accounts receivable.']]; } },
    { key: 'art', idea: 'liq-ratios', name: 'Accounts receivable turnover', fam: 'Liquidity', unit: 'times', f: 'Net sales / Average accounts receivable',
      why: 'It asks how many times receivables were collected during the year. Sales happen all year, so compare them with the average receivables, not the ending balance.',
      calc: function (c) { var a = avg(c.arB, c.arE); return [c.sales / a, fmt(c.sales) + ' / ((' + fmt(c.arB) + ' + ' + fmt(c.arE) + ') / 2 = ' + fmt(a) + ')']; },
      traps: function (c) { return [[c.sales / c.arE, 'You used the ending balance. Average the beginning and the end.'], [c.sales / c.arB, 'You used the beginning balance. Average the beginning and the end.'], [c.sales / (c.arB + c.arE), 'You added the two balances but did not divide by 2.']]; } },
    { key: 'dc', idea: 'liq-ratios', name: 'Average days to collect receivables', fam: 'Liquidity', unit: 'days', f: '365 / Accounts receivable turnover',
      why: 'Turnover says how many times a year receivables are collected. Dividing 365 by it turns that into days.',
      calc: function (c) { var t = c.sales / avg(c.arB, c.arE); return [365 / t, '365 / ' + t.toFixed(2)]; },
      traps: function (c) { return [[c.sales / avg(c.arB, c.arE), 'That is the turnover. Now divide 365 by it.'], [365 * c.sales / avg(c.arB, c.arE), 'You multiplied by 365. Divide 365 by the turnover.']]; } },
    { key: 'it', idea: 'liq-ratios', name: 'Inventory turnover', fam: 'Liquidity', unit: 'times', f: 'Cost of goods sold / Average inventory',
      why: 'It asks how many times inventory was sold during the year. Inventory is recorded at cost, so compare it with cost of goods sold, not with sales.',
      calc: function (c) { var a = avg(c.invB, c.invE); return [c.cogs / a, fmt(c.cogs) + ' / ((' + fmt(c.invB) + ' + ' + fmt(c.invE) + ') / 2 = ' + fmt(a) + ')']; },
      traps: function (c) { return [[c.sales / avg(c.invB, c.invE), 'You used sales. Inventory is recorded at cost, so use cost of goods sold.'], [c.cogs / c.invE, 'You used the ending balance. Average the beginning and the end.'], [c.cogs / (c.invB + c.invE), 'You added the two balances but did not divide by 2.']]; } },
    { key: 'ds', idea: 'liq-ratios', name: 'Average days to sell inventory', fam: 'Liquidity', unit: 'days', f: '365 / Inventory turnover',
      why: 'Turnover says how many times a year inventory is sold. Dividing 365 by it turns that into days.',
      calc: function (c) { var t = c.cogs / avg(c.invB, c.invE); return [365 / t, '365 / ' + t.toFixed(2)]; },
      traps: function (c) { return [[c.cogs / avg(c.invB, c.invE), 'That is the turnover. Now divide 365 by it.'], [365 * avg(c.invB, c.invE) / c.sales, 'You used sales in the turnover. Use cost of goods sold.']]; } },
    { key: 'dta', idea: 'solv-ratios', name: 'Debt to assets', fam: 'Solvency', unit: '%', f: 'Total liabilities / Total assets',
      why: 'It asks what share of the assets is paid for with debt, so everything the company owes goes on top.',
      calc: function (c) { var tl = c.cl + c.bonds; return [100 * tl / c.taE, fmt(tl) + ' / ' + fmt(c.taE)]; },
      traps: function (c) { return [[100 * c.bonds / c.taE, 'You used only the bonds. Current liabilities are debt too.'], [100 * c.cl / c.taE, 'You used only current liabilities. Add the bonds.'], [100 * (c.cl + c.bonds) / c.seE, 'That is debt to equity. Divide by total assets.']]; } },
    { key: 'dte', idea: 'solv-ratios', name: 'Debt to equity', fam: 'Solvency', unit: ':1', f: 'Total liabilities / Total stockholders\' equity',
      why: 'It compares what lenders put in with what the owners put in.',
      calc: function (c) { var tl = c.cl + c.bonds; return [tl / c.seE, fmt(tl) + ' / ' + fmt(c.seE)]; },
      traps: function (c) { return [[c.seE / (c.cl + c.bonds), 'Upside down. Debt goes on top.'], [(c.cl + c.bonds) / c.taE, 'That is debt to assets. Divide by stockholders\' equity.'], [c.bonds / c.seE, 'You used only the bonds. Current liabilities are debt too.']]; } },
    { key: 'tie', idea: 'leverage', name: 'Times interest earned', fam: 'Solvency', unit: 'times', f: '(Income before taxes + Interest expense) / Interest expense',
      why: 'It asks how many times the company could pay its interest out of what it earned. Interest is paid before tax, so start from income before taxes and add the interest back.',
      calc: function (c) { return [(c.ebt + c.interest) / c.interest, '(' + fmt(c.ebt) + ' + ' + fmt(c.interest) + ') / ' + fmt(c.interest)]; },
      traps: function (c) { return [[c.ebt / c.interest, 'You did not add the interest back. Income before taxes already has it taken out.'], [c.ni / c.interest, 'You used net income. Go back to before interest and taxes.'], [(c.ni + c.interest) / c.interest, 'You added interest back to net income. The taxes have to go back too.']]; } },
    { key: 'pa', idea: 'solv-ratios', name: 'Plant assets to long-term liabilities', fam: 'Solvency', unit: ':1', f: 'Net plant assets / Long-term liabilities',
      why: 'It asks how much plant stands behind the long-term debt. Current liabilities are not long-term, so leave them out.',
      calc: function (c) { return [c.ppe / c.bonds, fmt(c.ppe) + ' / ' + fmt(c.bonds)]; },
      traps: function (c) { return [[c.ppe / (c.cl + c.bonds), 'You used all liabilities. Only the long-term ones count here.'], [c.bonds / c.ppe, 'Upside down. Plant assets go on top.']]; } },
    { key: 'nm', idea: 'prof-ratios', name: 'Net margin', fam: 'Profitability', unit: '%', f: 'Net income / Net sales',
      why: 'It asks how much of each sales dollar is left after every expense.',
      calc: function (c) { return [100 * c.ni / c.sales, fmt(c.ni) + ' / ' + fmt(c.sales)]; },
      traps: function (c) { return [[100 * (c.sales - c.cogs) / c.sales, 'That is the gross margin percentage. Net margin takes out every expense.'], [100 * c.ebt / c.sales, 'You used income before taxes. Take the tax out too.']]; } },
    { key: 'gm', idea: 'gm-periodic', name: 'Gross margin percentage', fam: 'Profitability', unit: '%', f: 'Gross margin / Net sales',
      why: 'It asks how much of each sales dollar is left after paying for the goods, before any other expense. Stop at gross margin.',
      calc: function (c) { return [100 * (c.sales - c.cogs) / c.sales, fmt(c.sales - c.cogs) + ' / ' + fmt(c.sales)]; },
      traps: function (c) { return [[100 * c.cogs / c.sales, 'That is the cost of goods sold percentage. Gross margin is what is left.'], [100 * c.ni / c.sales, 'That is the net margin. Gross margin only takes out the cost of the goods.'], [100 * (c.sales - c.cogs) / c.cogs, 'You divided by cost of goods sold. Divide by sales.']]; } },
    { key: 'at', idea: 'prof-ratios', name: 'Asset turnover', fam: 'Profitability', unit: 'times', f: 'Net sales / Average total assets',
      why: 'It asks how many dollars of sales each dollar of assets brings in. Sales happen all year, so use average assets.',
      calc: function (c) { var a = avg(c.taB, c.taE); return [c.sales / a, fmt(c.sales) + ' / ' + fmt(a)]; },
      traps: function (c) { return [[c.sales / c.taE, 'You used ending assets. Average the beginning and the end.'], [avg(c.taB, c.taE) / c.sales, 'Upside down. Sales go on top.']]; } },
    { key: 'roi', idea: 'prof-ratios', name: 'Return on investment', fam: 'Profitability', unit: '%', f: 'Net income / Average total assets',
      why: 'It asks what the company earned on everything it owns. Income is earned all year, so use average assets.',
      calc: function (c) { var a = avg(c.taB, c.taE); return [100 * c.ni / a, fmt(c.ni) + ' / ' + fmt(a)]; },
      traps: function (c) { return [[100 * c.ni / c.taE, 'You used ending assets. Average the beginning and the end.'], [100 * c.ni / avg(c.seB, c.seE), 'That is return on equity. Divide by average total assets.']]; } },
    { key: 'roe', idea: 'prof-ratios', name: 'Return on equity', fam: 'Profitability', unit: '%', f: 'Net income / Average stockholders\' equity',
      why: 'It asks what the owners earned on their share, so the bottom is stockholders\' equity, not all the assets.',
      calc: function (c) { var a = avg(c.seB, c.seE); return [100 * c.ni / a, fmt(c.ni) + ' / ' + fmt(a)]; },
      traps: function (c) { return [[100 * c.ni / avg(c.taB, c.taE), 'That is return on investment. Divide by average stockholders\' equity.'], [100 * c.ni / c.seE, 'You used ending equity. Average the beginning and the end.']]; } },
    { key: 'eps', idea: 'stock-ratios', name: 'Earnings per share', fam: 'Stock market', unit: '$', f: '(Net income - Preferred dividends) / Average outstanding common shares',
      why: 'It asks how much income belongs to one common share. Preferred dividends come out first, because common stockholders never get that money.',
      calc: function (c) { var a = avg(c.shB, c.shE); return [c.eps, '(' + fmt(c.ni) + ' - ' + fmt(c.prefDiv) + ') / ' + fmt(a)]; },
      traps: function (c) { return [[c.ni / avg(c.shB, c.shE), 'You did not take out the preferred dividends.'], [(c.ni - c.prefDiv) / c.shE, 'You used the ending shares. Average the beginning and the end.']]; } },
    { key: 'bvps', idea: 'stock-ratios', name: 'Book value per share', fam: 'Stock market', unit: '$', f: '(Stockholders\' equity - Preferred stock) / Outstanding common shares',
      why: 'It asks what one common share is worth on the books. Preferred stockholders are paid first, so take their part out.',
      calc: function (c) { return [(c.seE - c.pref) / c.shE, '(' + fmt(c.seE) + ' - ' + fmt(c.pref) + ') / ' + fmt(c.shE)]; },
      traps: function (c) { return [[c.seE / c.shE, 'You did not take out the preferred stock.'], [c.taE / c.shE, 'You used total assets. Lenders are paid first, so start from stockholders\' equity.']]; } },
    { key: 'pe', idea: 'pe', name: 'Price-earnings ratio', fam: 'Stock market', unit: 'times', f: 'Market price per share / Earnings per share',
      why: 'It asks how many dollars investors pay for one dollar of yearly earnings.',
      calc: function (c) { return [c.price / c.eps, money(c.price) + ' / ' + money(c.eps)]; },
      traps: function (c) { return [[c.eps / c.price, 'Upside down. The price goes on top.'], [c.price * avg(c.shB, c.shE) / c.ni, 'You did not take out the preferred dividends when you worked out earnings per share.']]; } },
    { key: 'dy', idea: 'stock-ratios', name: 'Dividend yield', fam: 'Stock market', unit: '%', f: 'Annual dividends per share / Market price per share',
      why: 'It asks what a share pays you in cash each year compared with what the share costs.',
      calc: function (c) { return [100 * c.dps / c.price, money(c.dps) + ' / ' + money(c.price)]; },
      traps: function (c) { return [[100 * c.dps / c.eps, 'That is the share of earnings paid out. Divide by the market price.'], [100 * c.eps / c.price, 'You used earnings per share. Only the dividends are paid to you.']]; } }
  ];
  var FAMS = ['Liquidity', 'Solvency', 'Profitability', 'Stock market'];
  // r: the ratio being asked. q: the question made from it, the same kind the workout uses.
  var R = S.rlab = { fams: FAMS.slice(), r: null, q: null, val: '', res: null, trap: '', rec: null, score: 0, tried: 0 };
  function ratioQ(r) {
    return A.roll(function () {
      var c = makeCo(), v = r.calc(c), a = v[0], u = r.unit, off = r.key === 'pe' ? 0.006 / c.eps : 0.005;   // earnings per share gets rounded on the way
      return { q: 'Compute the ' + r.name.toLowerCase() + '.' + (r.key === 'wc' ? '' : u === 'days' ? ' Round to whole days.' : ' Round to two decimals.'), table: statements(c), a: a, unit: u, hint: unitHint(u), show: show(a, u),
        tol: u === 'days' || r.key === 'wc' ? 1 : Math.max(u === '%' ? 0.051 : 0.011, Math.abs(a) * off), eq: r.name + ' = ' + r.f, cue: r.why, work: v[1] + ' = ' + show(a, u),
        traps: r.traps(c).filter(function (t) { return Math.abs(t[0] - a) > 1e-9; }) };
    });
  }
  function newQ() {
    var list = RATIOS.filter(function (r) { return R.fams.indexOf(r.fam) > -1; });
    R.r = A.pickOne(list); R.q = ratioQ(R.r); R.val = ''; R.res = null; R.trap = '';
  }
  function unitHint(u) { return { '$': 'in dollars, e.g. 1.60', ':1': 'as a number, e.g. 2.04 for 2.04 : 1', 'times': 'as a number, e.g. 10.8', 'days': 'in days, e.g. 34', '%': 'as a percent, e.g. 5.19 for 5.19%' }[u]; }
  function show(v, u) { return u === '$' ? money(v) : u === '%' ? v.toFixed(2) + '%' : u === ':1' ? v.toFixed(2) + ' : 1' : u === 'days' ? Math.round(v) + ' days' : v.toFixed(2) + ' times'; }
  function statements(c) {
    function t(head, rows) { return '<div class="scroll"><table class="tbl"><thead><tr>' + head.map(function (h, i) { return '<th' + (i ? ' class="n"' : '') + '>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (x, i) { return '<td' + (i ? ' class="n"' : '') + '>' + x + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'; }
    var is = t(['Income statement', 'This year'], [['Net sales', fmt(c.sales)], ['Cost of goods sold', '(' + fmt(c.cogs) + ')'], ['Gross margin', fmt(c.sales - c.cogs)], ['Operating expenses', '(' + fmt(c.opex) + ')'], ['Interest expense', '(' + fmt(c.interest) + ')'], ['Income before taxes', fmt(c.ebt)], ['Income tax expense', '(' + fmt(c.tax) + ')'], ['Net income', fmt(c.ni)]]);
    var bs = t(['Balance sheet', 'End', 'Beginning'], [['Cash', fmt(c.cash), ''], ['Marketable securities', fmt(c.ms), ''], ['Accounts receivable', fmt(c.arE), fmt(c.arB)], ['Inventory', fmt(c.invE), fmt(c.invB)], ['Prepaid expenses', fmt(c.prepaid), ''], ['Total current assets', fmt(c.ca), ''], ['Property, plant, and equipment (net)', fmt(c.ppe), ''], ['Total assets', fmt(c.taE), fmt(c.taB)], ['Current liabilities', fmt(c.cl), ''], ['Bonds payable, 8%', fmt(c.bonds), ''], ['Preferred stock, 6%', fmt(c.pref), ''], ['Total stockholders\' equity', fmt(c.seE), fmt(c.seB)]]);
    var mk = t(['Share data', 'Value'], [['Common shares outstanding (end)', fmt(c.shE)], ['Common shares outstanding (beginning)', fmt(c.shB)], ['Market price per share', money(c.price)], ['Annual dividends per share', money(c.dps)]]);
    return '<div class="fin">' + is + bs + '</div>' + mk;
  }
  function vRatio() {
    if (!R.q) newQ();
    var q = R.q;
    var head = '<div class="stack"><h2>Ratio Lab</h2><p class="muted" style="max-width:68ch">A new company every time. Compute the ratio by hand (a four-function calculator is all your exams allow), using averages where the formula says average. This is the skill behind Chapter 14 and Project 3.</p>' +
      '<div class="row" role="group" aria-label="Ratio families">' + FAMS.map(function (f) { return '<button class="chip" data-a="rxfam" data-v="' + f + '" aria-pressed="' + (R.fams.indexOf(f) > -1) + '">' + f + '</button>'; }).join('') + '</div></div>';
    var fb = '';
    if (R.res) {
      fb = '<div class="fb ' + (R.res === 'ok' ? 'ok' : 'no') + '"><b>' + (R.res === 'ok' ? 'Correct.' : R.res === 'shown' ? 'Here is the work.' : 'Not quite.') + '</b> ' + R.trap + '<p><b>Equation:</b> ' + q.eq + '</p><p><b>Why this one:</b> ' + q.cue + '</p><p class="mono">' + q.work + '</p></div>' + A.nextLine(R.rec) +
        '<div class="row"><button class="btn" data-a="rxnew">New company (Enter)</button></div>';
    } else {
      fb = '<div class="row"><input type="number" step="any" id="rx-ans" aria-label="Your answer" placeholder="' + q.hint + '" value="' + R.val + '" style="max-width:240px"><button class="btn" data-a="rxcheck">Check</button><button class="btn ghost" data-a="rxshow">Show the work</button></div>';
    }
    return head + '<div class="row small muted"><span class="mono">score ' + R.score + ' / ' + R.tried + '</span></div>' +
      '<div class="panel stack"><span class="label">' + R.r.fam + ' ratio</span><h3 style="font-size:1.3rem">' + q.q + '</h3>' + fb + '</div>' +
      '<div class="panel stack">' + q.table + '</div>';
  }
  function ratioCheck() {
    var inp = $('#rx-ans'); if (!inp || inp.value === '') return;
    var x = parseFloat(inp.value), ok = Math.abs(x - R.q.a) <= R.q.tol;
    var trap = !ok && R.q.traps.filter(function (t) { return Math.abs(x - t[0]) <= Math.max(R.q.tol, Math.abs(t[0]) * 0.005); })[0];
    R.trap = trap ? trap[1] : ''; R.val = inp.value; R.tried++; if (ok) R.score++;
    R.res = ok ? 'ok' : 'no';
    R.rec = A.answer({ item: 'r:' + R.r.key, ok: ok, pick: ok ? null : inp.value + ' (it was ' + R.q.show + ')' });
    render();
  }

  /* ================= wiring ================= */
  function click(a, v, t) {
    if (a === 'slpick') { if (!L.checked) { L.ans[t.dataset.k] = v; render(); } }
    else if (a === 'slcheck') labCheck();
    else if (a === 'slnext') labNext();
    else if (a === 'rxfam') { var i = R.fams.indexOf(v); if (i > -1) { if (R.fams.length > 1) R.fams.splice(i, 1); } else R.fams.push(v); newQ(); render(); }
    else if (a === 'rxnew') { newQ(); render(); }
    else if (a === 'rxcheck') ratioCheck();
    else if (a === 'rxshow') { R.res = 'shown'; R.tried++; R.rec = A.answer({ item: 'r:' + R.r.key, ok: false }); render(); }
    else return false;
    return true;
  }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || (e.target.closest && e.target.closest('button'))) return;
    if (S.tab === 'slab' && L.checked) { e.preventDefault(); labNext(); }
    else if (S.tab === 'rlab') {
      if (e.target.id === 'rx-ans') { e.preventDefault(); ratioCheck(); }
      else if (R.res) { e.preventDefault(); newQ(); render(); }
    }
  });

  A.register({
    tabs: [
      ['slab', 'Statements Lab', vLab, { note: 'One event at a time: what happens to every part of the statements, with the journal entry.' }],
      ['rlab', 'Ratio Lab', vRatio, { note: 'A new company every time. Compute one ratio by hand.' }]
    ],
    items: EVENTS.map(evItem).concat(RATIOS.map(function (r) {
      return { id: 'r:' + r.key, tag: r.idea, name: r.name + ' from the statements', app: true, gen: true, num: true, secs: 100, make: function () { return ratioQ(r); } };
    })),
    // Before ideas were tracked, this lab counted right answers in a row for each event (0 = last one was wrong).
    old: function (store) { var was = store.get('slab', {}); return Object.keys(was).map(function (id) { return { item: 'e:' + id, r: was[id], w: was[id] ? 0 : 1, missed: !was[id] }; }); },
    click: click
  });
})();
