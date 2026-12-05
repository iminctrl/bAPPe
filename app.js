(function () {
'use strict';
const API = 'https://script.google.com/macros/s/AKfycbxqCnstBZFuMMFmXIL4SAabJ_pcraGDVCJv5IRwHFTqmVNnI4z3GRDuL6tbkO0pIgJkbQ/exec';
const CLIENT_ID = '621033319685-g0ha3385jt04gvs5ism4esg7v3ibm29s.apps.googleusercontent.com';

const $ = (s, e) => (e || document).querySelector(s), $$ = (s, e) => [...(e || document).querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const S = { token: null, user: null, perms: {}, data: {}, cal: null, sel: null, open: new Set(), linkToken: null, at: 0, gsi: 0 };
const store = {
  get() { try { return localStorage.getItem('bape_t') || sessionStorage.getItem('bape_t'); } catch (e) { return null; } },
  set(t, keep) { try { this.clear(); (keep ? localStorage : sessionStorage).setItem('bape_t', t); } catch (e) {} },
  clear() { try { localStorage.removeItem('bape_t'); sessionStorage.removeItem('bape_t'); } catch (e) {} }
};

async function api(a, d) {
  try {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ a: a, t: S.token, d: d || {} }) });
    const j = await r.json();
    if (j && j.code === 'AUTH') { logout(j.error); return null; }
    return j;
  } catch (e) { toast('Connection problem. Check your internet and try again.', 'error'); return null; }
}
async function act(a, d, msg) {
  const r = await api(a, d);
  if (r && r.ok) { if (r.data) { Object.assign(S.data, r.data); renderAll(); } if (msg) toast(msg); return r; }
  if (r && r.error) toast(r.error, 'error');
  return null;
}

// ---------- formatting ----------
const toD = s => { if (!s) return null; const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + 'T00:00:00') : new Date(s); return isNaN(d) ? null : d; };
const fD = s => { const d = toD(s); return d ? d.toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' }) : String(s || ''); };
const fS = s => { const d = toD(s); return d ? d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }) : String(s || ''); };
const fT = s => { const d = toD(s); return !d ? String(s || '') : String(s).length === 10 ? fD(s) : d.toLocaleString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }); };
const peso = n => '\u20B1' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ymd = (y, m, d) => y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
const today = () => S.data.today;
const dd = s => Math.round((toD(s) - toD(today())) / 864e5);
const dueTxt = n => n === 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days';

let tt;
function toast(m, t) { const e = $('#toast'); e.textContent = m; e.className = 'toast show' + (t === 'error' ? ' error' : ''); clearTimeout(tt); tt = setTimeout(() => { e.className = 'toast'; }, 3800); }
function setBusy(b, on, l) { if (!b) return; if (on) { b.dataset.l = b.textContent; b.textContent = l || 'Working...'; b.disabled = true; } else { if (b.dataset.l) b.textContent = b.dataset.l; b.disabled = false; } }
function modal(html) { const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.innerHTML = html; $('#modalRoot').appendChild(bg); return bg; }
function confirmBox(t, m, ok) {
  return new Promise(res => {
    const bg = modal('<div class="modal" role="dialog" aria-modal="true"><h3>' + esc(t) + '</h3><p>' + esc(m) + '</p><div class="modal-actions"><button class="btn btn-line btn-sm" data-r="0">Cancel</button><button class="btn btn-primary btn-sm" data-r="1">' + esc(ok || 'Confirm') + '</button></div></div>');
    bg.addEventListener('click', e => { const r = e.target.closest('[data-r]'); if (r) { bg.remove(); res(r.dataset.r === '1'); } else if (e.target === bg) { bg.remove(); res(false); } });
    bg.querySelector('[data-r="1"]').focus();
  });
}
function formModal(title, fields, vals, ok) {
  vals = vals || {};
  return new Promise(res => {
    const h = fields.map(f => {
      const id = 'f_' + f.k, v = vals[f.k] == null ? '' : vals[f.k];
      let i;
      if (f.type === 'textarea') i = '<textarea class="input" id="' + id + '" maxlength="' + (f.max || 1000) + '"' + (f.req ? ' required' : '') + '>' + esc(v) + '</textarea>';
      else if (f.type === 'select') i = '<select class="input" id="' + id + '">' + f.opts.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
      else if (f.type === 'check') return '<label class="check"><input type="checkbox" id="' + id + '"' + (v ? ' checked' : '') + '>' + esc(f.l) + '</label>';
      else i = '<input class="input" id="' + id + '" type="' + (f.type || 'text') + '" value="' + esc(v) + '"' + (f.type === 'number' ? ' step="0.01" min="0.01" inputmode="decimal"' : ' maxlength="' + (f.max || 150) + '"') + (f.req ? ' required' : '') + '>';
      return '<div class="field"><label for="' + id + '">' + esc(f.l) + '</label>' + i + '</div>';
    }).join('');
    const bg = modal('<form class="modal" role="dialog" aria-modal="true"><h3>' + esc(title) + '</h3>' + h + '<div class="modal-actions"><button type="button" class="btn btn-line btn-sm" data-x>Cancel</button><button type="submit" class="btn btn-primary btn-sm">' + esc(ok || 'Save') + '</button></div></form>');
    const f = bg.querySelector('form');
    bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-x]')) { bg.remove(); res(null); } });
    f.addEventListener('submit', e => {
      e.preventDefault();
      const o = {};
      fields.forEach(x => { const el = document.getElementById('f_' + x.k); o[x.k] = x.type === 'check' ? el.checked : el.value; });
      bg.remove(); res(o);
    });
    const fi = f.querySelector('input,textarea,select'); if (fi) fi.focus();
  });
}

// ---------- entity forms (UI only; the server re-validates everything) ----------
const T = (k, l, max, req) => ({ k, l, max, req }), A = (k, l, max, req) => ({ k, l, max, req, type: 'textarea' });
const D = (k, l, req) => ({ k, l, type: 'date', req }), N = (k, l) => ({ k, l, type: 'number', req: 1 });
const F = {
  announcements: { w: 'announcement', f: () => [T('title', 'Title', 120, 1), A('message', 'Message', 3000, 1), { k: 'important', l: 'Mark as important', type: 'check' }], v: r => ({ title: r.Title, message: r.Message, important: r.Important === 'Yes' }) },
  todos: { w: 'to-do', f: () => [T('title', 'Title', 150, 1), A('details', 'Details (optional)', 1000), D('deadline', 'Deadline', 1)], v: r => ({ title: r.Title, details: r.Details, deadline: r.Deadline }) },
  events: { w: 'event', f: () => [T('title', 'Title', 150, 1), D('date', 'Date', 1), { k: 'time', l: 'Time (optional)', type: 'time' }, A('notes', 'Notes (optional)', 800)], v: r => ({ title: r.Title, date: r.Date, time: r.Time, notes: r.Notes }) },
  expenses: { w: 'expense', f: () => [D('date', 'Date', 1), T('item', 'Item', 150, 1), N('amount', 'Amount (PHP)'), A('details', 'Details (optional)', 500)], v: r => ({ date: r.Date, item: r.Item, amount: r.Amount, details: r.Details }) },
  contributions: { w: 'contribution', f: () => [T('title', 'What is it for?', 150, 1), N('amount', 'Amount per student (PHP)'), D('deadline', 'Deadline (optional)'), A('details', 'Details (optional)', 800)], v: r => ({ title: r.Title, amount: r.AmountPerStudent, deadline: r.Deadline, details: r.Details }) },
  extra: { w: 'extra contribution', f: () => [{ k: 'student', l: 'Student', type: 'select', opts: S.data.roster.map((n, i) => [i, n]) }, N('amount', 'Amount given (PHP)'), T('note', 'Note (optional)', 300)], v: r => ({ student: S.data.roster.indexOf(r.StudentName), amount: r.Amount, note: r.Note }) }
};
async function openForm(ent, id, pre) {
  const sp = F[ent], row = id ? (S.data[ent] || []).find(r => String(r.ID) === String(id)) : null;
  const r = await formModal((row ? 'Edit ' : 'Add ') + sp.w, sp.f(), row ? sp.v(row) : pre);
  if (r) await act('save', { entity: ent, id: id || undefined, data: r }, row ? 'Saved.' : 'Added.');
}

// ---------- shared html ----------
const empty = (t, p) => '<div class="empty"><h4>' + esc(t) + '</h4><p>' + esc(p) + '</p></div>';
const acts = (ent, id) => '<button class="textbtn" type="button" data-edit="' + ent + ':' + esc(id) + '">Edit</button><button class="textbtn danger" type="button" data-del="' + ent + ':' + esc(id) + '">Delete</button>';
const dateBox = s => { const d = toD(s); return d ? '<div class="datebox"><span class="day">' + d.getDate() + '</span><span class="mon">' + esc(d.toLocaleDateString('en-PH', { month: 'short', year: 'numeric' })) + '</span></div>' : '<div></div>'; };
const glance = it => it.map(i => '<div class="glance-item"><span class="glance-label">' + esc(i.l) + '</span><span class="glance-value' + (i.neg ? ' neg' : '') + '">' + esc(i.v) + '</span><span class="glance-sub">' + esc(i.s || '') + '</span></div>').join('');
const tile = (n, c, s) => '<div class="tile ' + c + '"><span class="tile-name">' + esc(n) + '</span><span class="tile-state">' + s + '</span></div>';
function dueInfo(dl, done) {
  if (done) return { l: 'Done', c: 'green' };
  const d = dd(dl);
  if (d < 0) return { l: 'Overdue by ' + (-d) + (d === -1 ? ' day' : ' days'), c: 'red' };
  if (d === 0) return { l: 'Due today', c: 'red' };
  if (d <= 3) return { l: 'Due in ' + d + (d === 1 ? ' day' : ' days'), c: 'gold' };
  return { l: 'Due ' + fS(dl), c: 'gray' };
}
function table(heads, rows, label, total, can) {
  return '<div class="table-wrap"><table><thead><tr><th>' + heads[0] + '</th><th>' + heads[1] + '</th><th>' + heads[2] + '</th><th class="num">Amount</th>' + (can ? '<th></th>' : '') + '</tr></thead><tbody>' +
    rows.map(r => '<tr><td>' + esc(r[0]) + '</td><td class="item">' + esc(r[1]) + '</td><td class="det">' + esc(r[2]) + '</td><td class="num">' + peso(r[3]) + '</td>' + (can ? '<td class="num">' + r[4] + '</td>' : '') + '</tr>').join('') +
    '</tbody><tfoot><tr><td colspan="3">' + label + '</td><td class="num">' + peso(total) + '</td>' + (can ? '<td></td>' : '') + '</tr></tfoot></table></div>';
}

// ---------- render ----------
function annHtml(r) {
  return '<article class="notice">' + dateBox(r.Timestamp) + '<div><h3>' + esc(r.Title) + (r.Important === 'Yes' ? '<span class="pill gold">Important</span>' : '') + '</h3><p class="body">' + esc(r.Message) + '</p><div class="notice-foot"><span>Posted ' + esc(fT(r.Timestamp)) + ' by ' + esc(r.PostedBy) + '</span>' + (S.perms.announce ? acts('announcements', r.ID) : '') + '</div></div></article>';
}
function upcoming() {
  const t = today(), mine = new Set(S.data.myDone || []), st = S.perms.student;
  const a = (S.data.todos || []).filter(x => x.Deadline >= t && !(st && mine.has(String(x.ID)))).map(x => ({ d: x.Deadline, t: x.Title, k: 'To-do' }));
  const b = (S.data.events || []).filter(x => x.Date >= t).map(x => ({ d: x.Date, tm: x.Time, t: x.Title, k: 'Event' }));
  return a.concat(b).sort((p, q) => p.d.localeCompare(q.d) || String(p.tm || '').localeCompare(String(q.tm || '')));
}
function renderHome() {
  const d = S.data, up = upcoming(), n = up[0], an = (d.announcements || [])[0];
  $('#homeGreeting').textContent = 'Hello, ' + S.user.given + '.';
  const g = [{ l: 'Next deadline', v: n ? n.t : 'Nothing due', s: n ? fD(n.d) + (n.tm ? ' at ' + n.tm : '') : 'You are all caught up.' }, { l: 'Latest announcement', v: an ? an.Title : 'None yet', s: an ? 'Posted ' + fD(an.Timestamp) : '' }];
  if (d.fund) g.push({ l: 'Fund balance', v: peso(d.fund.balance), s: 'Collected minus expenses.', neg: d.fund.balance < 0 });
  $('#homeGlance').innerHTML = glance(g);
  $('#homeDeadlines').innerHTML = up.length ? '<div class="panel">' + up.slice(0, 5).map(x => '<div class="agenda-row"><strong>' + esc(x.t) + '</strong><span class="pill ' + (x.k === 'Event' ? 'red' : 'gold') + '">' + x.k + '</span><div class="hint">' + esc(fD(x.d)) + (x.tm ? ' at ' + esc(x.tm) : '') + ' &middot; ' + dueTxt(dd(x.d)) + '</div></div>').join('') + '</div>' : empty('Nothing coming up', 'New to-dos and events will show up here.');
  $('#homeAnn').innerHTML = an ? '<div class="notices">' + annHtml(an) + '</div>' : empty('No announcements yet', 'New announcements will appear here.');
}
function renderAnn() {
  const r = S.data.announcements || [];
  $('#annList').innerHTML = r.length ? '<div class="notices">' + r.map(annHtml).join('') + '</div>' : empty('No announcements yet', S.perms.announce ? 'Use "Post announcement" to share the first one.' : 'New announcements will appear here.');
}
function renderTodos() {
  const st = S.perms.student, mine = new Set(S.data.myDone || []), pr = S.data.progress || {};
  const list = (S.data.todos || []).slice();
  if (st) list.sort((a, b) => mine.has(String(a.ID)) - mine.has(String(b.ID)) || a.Deadline.localeCompare(b.Deadline));
  $('#todoNote').hidden = !st;
  $('#todoList').innerHTML = list.length ? '<div class="todos">' + list.map(t => {
    const done = st && mine.has(String(t.ID)), di = dueInfo(t.Deadline, done), p = pr[t.ID], key = 'pr:' + t.ID;
    const prog = p ? '<details class="tracker" data-key="' + key + '"' + (S.open.has(key) ? ' open' : '') + '><summary><span class="tracker-title">Class progress</span><span class="tracker-count">' + p.done.length + ' of ' + (p.done.length + p.not.length) + ' done</span><span class="chev" aria-hidden="true"></span></summary><div class="tracker-body"><div class="tracker-grid">' + p.done.map(n => tile(n, 'paid', 'Done')).join('') + p.not.map(n => tile(n, 'unpaid', 'Not yet')).join('') + '</div></div></details>' : '';
    return '<div class="todo' + (st ? '' : ' static') + (done ? ' done' : '') + '">' + (st ? '<button type="button" class="tick" data-tick="' + esc(t.ID) + '" aria-pressed="' + done + '" aria-label="Mark ' + esc(t.Title) + ' as done"></button>' : '') +
      '<div><div class="todo-title">' + esc(t.Title) + '<span class="pill ' + di.c + '">' + esc(di.l) + '</span></div>' + (t.Details ? '<p class="body">' + esc(t.Details) + '</p>' : '') +
      '<div class="notice-foot"><span>Deadline ' + esc(fD(t.Deadline)) + '</span><span>By ' + esc(t.PostedBy) + '</span></div>' + (S.perms.plan ? '<div class="todo-actions">' + acts('todos', t.ID) + '</div>' : '') + prog + '</div></div>';
  }).join('') + '</div>' : empty('No to-dos yet', S.perms.plan ? 'Use "Add to-do" to post the first one.' : 'Class to-dos will appear here.');
}
function itemsOn(ds) {
  const mine = new Set(S.data.myDone || []);
  return (S.data.events || []).filter(e => e.Date === ds).map(e => ({ k: 'ev', t: (e.Time ? e.Time + ' ' : '') + e.Title, e: e }))
    .concat((S.data.todos || []).filter(t => t.Deadline === ds).map(t => ({ k: 'td', t: 'Due: ' + t.Title, o: t, done: S.perms.student && mine.has(String(t.ID)) })));
}
function renderCal() {
  const y = S.cal.y, m = S.cal.m, first = new Date(y, m, 1), dim = new Date(y, m + 1, 0).getDate(), lead = first.getDay(), total = Math.ceil((lead + dim) / 7) * 7, t = today();
  let cells = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(x => '<div class="cal-dow">' + x + '</div>').join('');
  for (let k = 0; k < total; k++) {
    const dt = new Date(y, m, 1 - lead + k), ds = ymd(dt.getFullYear(), dt.getMonth(), dt.getDate()), it = itemsOn(ds);
    cells += '<button type="button" class="cal-cell' + (dt.getMonth() !== m ? ' other' : '') + (ds === t ? ' today' : '') + (ds === S.sel ? ' sel' : '') + '" data-day="' + ds + '" aria-label="' + esc(fD(ds)) + ', ' + it.length + ' items"><span class="cal-num">' + dt.getDate() + '</span>' +
      it.slice(0, 3).map(x => '<span class="cal-chip ' + x.k + (x.done ? ' done' : '') + '">' + esc(x.t) + '</span>').join('') + (it.length > 3 ? '<span class="cal-more">+' + (it.length - 3) + '</span>' : '') + '</button>';
  }
  let panel = '';
  if (S.sel) {
    const it = itemsOn(S.sel);
    panel = '<div class="panel daypanel"><h4>' + esc(fD(S.sel)) + '</h4>' + (it.length ? it.map(x => x.k === 'ev'
      ? '<div class="agenda-row"><strong>' + esc(x.e.Title) + '</strong><span class="pill red">Event</span><div class="hint">' + (x.e.Time ? esc(x.e.Time) : 'All day') + '</div>' + (x.e.Notes ? '<p class="body">' + esc(x.e.Notes) + '</p>' : '') + (S.perms.plan ? '<div class="todo-actions">' + acts('events', x.e.ID) + '</div>' : '') + '</div>'
      : '<div class="agenda-row"><strong>' + esc(x.o.Title) + '</strong><span class="pill gold">To-do deadline</span>' + (x.o.Details ? '<p class="body">' + esc(x.o.Details) + '</p>' : '') + '</div>').join('') : '<p class="muted">Nothing on this day.</p>') +
      (S.perms.plan ? '<p style="margin-top:12px"><button class="btn btn-gold btn-sm" type="button" data-add="events" data-date="' + S.sel + '">Add event on this day</button></p>' : '') + '</div>';
  }
  $('#calBody').innerHTML = '<div class="cal-head"><h3>' + esc(first.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })) + '</h3><div class="cal-nav"><button class="btn btn-line btn-sm" type="button" data-nav="-1">Prev</button><button class="btn btn-line btn-sm" type="button" data-nav="0">Today</button><button class="btn btn-line btn-sm" type="button" data-nav="1">Next</button></div></div><div class="cal">' + cells + '</div><div class="legend"><span><i></i>Event</span><span><i class="td"></i>To-do deadline</span></div>' + panel;
}
function renderPlan() { renderTodos(); renderCal(); }

function contribStatus(c) {
  if (!c.Deadline) return { l: 'Open', c: 'gold', a: 1 };
  const d = dd(c.Deadline);
  return d < 0 ? { l: 'Past deadline', c: 'gray', a: 0 } : d <= 7 ? { l: 'Due soon', c: 'red', a: 1 } : { l: 'Open', c: 'gold', a: 1 };
}
function trackerHtml(c) {
  const ro = S.data.roster || [];
  if (!S.perms.payView || !ro.length) return '';
  const edit = S.perms.finance, paid = new Set((S.data.payments || {})[c.ID] || []), key = 'pay:' + c.ID, pct = Math.round(paid.size / ro.length * 100);
  const tiles = ro.map((n, i) => {
    const p = paid.has(i), inner = '<span class="tile-name">' + esc(n) + '</span><span class="tile-state">' + (p ? 'Paid' : 'Not yet paid') + '</span>', cl = 'tile ' + (p ? 'paid' : 'unpaid') + (i === S.data.me ? ' me' : '');
    return edit ? '<button type="button" class="' + cl + '" data-pay="' + esc(c.ID) + ':' + i + '" aria-pressed="' + p + '">' + inner + '</button>' : '<div class="' + cl + '">' + inner + '</div>';
  }).join('');
  return '<details class="tracker" data-key="' + key + '"' + (S.open.has(key) ? ' open' : '') + '><summary><span class="tracker-title">Payment tracker</span><span class="tracker-count">' + paid.size + ' of ' + ro.length + ' paid</span><span class="tracker-bar"><span style="width:' + pct + '%"></span></span><span class="chev" aria-hidden="true"></span></summary><div class="tracker-body">' +
    (edit ? '<div class="tracker-tools"><span>Select a name to switch it between paid and not yet paid.</span><button class="textbtn" type="button" data-payall="' + esc(c.ID) + ':1">Mark everyone as paid</button><button class="textbtn danger" type="button" data-payall="' + esc(c.ID) + ':0">Reset everyone</button></div>' : '<div class="tracker-tools"><span>View only. The Treasurer keeps this up to date.</span></div>') +
    '<div class="tracker-grid">' + tiles + '</div></div></details>';
}
function renderFinance() {
  const d = S.data, f = d.fund, can = S.perms.finance, cons = d.contributions || [], exps = d.expenses || [], ex = d.extra || [];
  const eTot = exps.reduce((s, r) => s + r.Amount, 0), xTot = ex.reduce((s, r) => s + r.Amount, 0), act = cons.filter(c => contribStatus(c).a).length;
  const g = [];
  if (f) g.push({ l: 'Funds collected', v: peso(f.collected), s: 'Based on who has paid so far.' }, { l: 'Net balance on hand', v: peso(f.balance), s: 'Collected minus expenses.', neg: f.balance < 0 });
  g.push({ l: 'Total expenses', v: peso(eTot), s: exps.length + (exps.length === 1 ? ' expense recorded' : ' expenses recorded') }, { l: 'Open contributions', v: String(act), s: act ? 'Still collecting.' : 'Nothing being collected.' });
  $('#finGlance').innerHTML = glance(g);
  $('#conList').innerHTML = cons.length ? '<div class="ledger">' + cons.map(c => {
    const s = contribStatus(c);
    return '<article class="ledger-item"><div class="ledger-row"><div class="ledger-main"><h4>' + esc(c.Title) + '<span class="pill ' + s.c + '">' + s.l + '</span></h4>' + (c.Details ? '<p class="body">' + esc(c.Details) + '</p>' : '') +
      '<div class="notice-foot"><span>' + (c.Deadline ? 'Deadline: ' + esc(fD(c.Deadline)) : 'No deadline set') + '</span><span>Posted by ' + esc(c.PostedBy) + '</span>' + (can ? acts('contributions', c.ID) : '') + '</div></div>' +
      '<div class="ledger-amount"><strong>' + peso(c.AmountPerStudent) + '</strong><span>per student</span></div></div>' + trackerHtml(c) + '</article>';
  }).join('') + '</div>' : empty('No contributions yet', can ? 'Use "Add contribution" to post what the class needs to pay.' : 'Contributions will appear here.');
  $('#expList').innerHTML = exps.length ? table(['Date', 'Item', 'Details'], exps.map(r => [fD(r.Date), r.Item, r.Details, r.Amount, acts('expenses', r.ID)]), 'Total expenses', eTot, can) : empty('No expenses yet', can ? 'Use "Add expense" to record the first one.' : 'Recorded expenses will appear here.');
  $('#extraList').innerHTML = ex.length ? table(['Date', 'Student', 'Note'], ex.map(r => [fT(r.Timestamp), r.StudentName, r.Note, r.Amount, acts('extra', r.ID)]), 'Total extra given', xTot, can) : empty('No extra contributions', can ? 'Record it when a student gives more than the set amount.' : 'Extra amounts given will appear here.');
  const i = d.donationInfo || {}, rows = d.donations || [];
  $('#donAccount').textContent = i.accountInfo || '';
  $('#donNote').textContent = i.note || ''; $('#donNote').hidden = !i.note;
  $('#donUpdated').textContent = i.updatedAt ? 'Last updated ' + fT(i.updatedAt) + (i.updatedBy ? ' by ' + i.updatedBy : '') : '';
  $('#donInbox').innerHTML = S.perms.donMgr ? '<div class="sub-head"><h3>Donation requests</h3></div>' + (rows.length ? '<div class="notices">' + rows.map(r => {
    const res = r.Status === 'Resolved';
    return '<article class="notice">' + dateBox(r.Timestamp) + '<div><h3>' + (r.Amount ? peso(r.Amount) : 'Amount not stated') + '<span class="pill ' + (res ? 'green' : 'gold') + '">' + esc(r.Status) + '</span>' + (r.ReceiptNumber ? '<span class="pill green">Receipt confirmed</span>' : '') + '</h3><p class="body">' + esc(r.Message) + '</p>' +
      (r.ReceiptNumber ? '<p class="hint">Receipt number: ' + esc(r.ReceiptNumber) + '</p>' : '') + '<div class="notice-foot"><span>Ticket ' + esc(r.TicketCode) + '</span><button class="textbtn" type="button" data-don="' + (res ? 'reopen' : 'resolve') + ':' + esc(r.ID) + '">' + (res ? 'Reopen' : 'Mark as resolved') + '</button><button class="textbtn danger" type="button" data-don="delete:' + esc(r.ID) + '">Delete</button></div></div></article>';
  }).join('') + '</div>' : empty('No donation requests', 'Requests students submit will appear here.')) : '';
}
function renderSug() {
  const st = S.perms.student, rows = S.data.suggestions || [];
  $('#sugTitle').textContent = st ? 'Suggestion box' : 'Suggestion inbox';
  $('#sugIntro').textContent = st ? 'Have an idea or a concern? Send it to your class officers.' : 'Suggestions from students, newest first. Anonymous ones show no name.';
  $('#sugInbox').innerHTML = S.perms.sugView ? (rows.length ? '<div class="notices">' + rows.map(r => '<article class="notice">' + dateBox(r.Timestamp) + '<div><h3>' + esc(r.Category) + '</h3><p class="body">' + esc(r.Message) + '</p><div class="notice-foot"><span>From ' + esc(r.From) + ', ' + esc(fT(r.Timestamp)) + '</span>' + (S.perms.sugDel ? '<button class="textbtn danger" type="button" data-sdel="' + esc(r.ID) + '">Delete</button>' : '') + '</div></div></article>').join('') + '</div>' : empty('No suggestions yet', 'Suggestions will appear here.')) : '';
}
function renderProfile() {
  const u = S.user, p = S.perms;
  let h = '<div class="panel narrow"><h4>' + esc(u.name) + '</h4><p class="muted">' + esc(u.label) + (u.student ? ' &middot; signed in with Google' : '') + '</p>' +
    (u.student ? '<p class="hint" style="margin-top:10px">You get one daily email with upcoming deadlines and new updates.</p>' : '') + '<p style="margin-top:14px"><button class="btn btn-line btn-sm" type="button" data-act="logout">Log out</button></p></div>';
  if (p.unlink) {
    const ro = S.data.roster || [], L = new Set(S.data.linked || []);
    h += '<div class="panel narrow"><h4>Linked Google accounts</h4><p class="hint">' + L.size + ' of ' + ro.length + ' students linked. Unlinking lets that student link a different Google account.</p>' +
      ro.map((n, i) => '<div class="member"><span class="member-name">' + esc(n) + '</span>' + (L.has(i) ? '<span><span class="pill green">Linked</span> <button class="textbtn danger" type="button" data-unlink="' + i + '">Unlink</button></span>' : '<span class="pill gray">Not linked</span>') + '</div>').join('') + '</div>';
  }
  $('#profileBody').innerHTML = h;
}
function renderAll() {
  $$('[data-perm]').forEach(el => { el.hidden = !S.perms[el.dataset.perm]; });
  renderHome(); renderAnn(); renderPlan(); renderFinance(); renderSug(); renderProfile();
}

// ---------- session + navigation ----------
function show(n) {
  $$('.view').forEach(v => { v.hidden = v.id !== 'view-' + n; });
  $$('.tab').forEach(t => { const on = t.dataset.view === n; t.classList.toggle('active', on); if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
  window.scrollTo(0, 0);
  if (Date.now() - S.at > 60000) refresh(true);
}
function apply(r) {
  S.user = r.user; S.perms = r.perms; S.data = r.data; S.at = Date.now();
  if (!S.cal) { const t = toD(S.data.today); S.cal = { y: t.getFullYear(), m: t.getMonth() }; }
}
function enter() {
  $('#splash').hidden = true; $('#loginView').hidden = true; $('#appView').hidden = false;
  $('#userName').textContent = S.user.student ? S.user.name : '';
  $('#userRole').textContent = S.user.label;
  renderAll(); show('home');
}
function start(r) { S.token = r.token; store.set(r.token, r.user.student); apply(r); enter(); }
function setErr(m) { const b = $('#loginError'); b.textContent = m || ''; b.hidden = !m; }
function step(id) { ['stepGoogle', 'stepLink', 'stepStaff'].forEach(x => { $('#' + x).hidden = x !== id; }); setErr(''); }
function showLogin() {
  $('#splash').hidden = true; $('#appView').hidden = true; $('#loginView').hidden = false;
  $$('#loginView form').forEach(f => f.reset());
  step('stepGoogle'); initGsi();
}
function logout(msg) {
  store.clear(); S.token = null; S.user = null; S.data = {}; S.perms = {}; S.sel = null; S.linkToken = null;
  try { if (window.google && google.accounts) google.accounts.id.disableAutoSelect(); } catch (e) {}
  showLogin(); if (msg) setErr(msg);
}
async function refresh(silent) {
  const b = $('#refreshBtn');
  if (!silent) setBusy(b, 1, 'Refreshing');
  const r = await api('me');
  if (!silent) setBusy(b, 0);
  if (r && r.ok) { apply(r); renderAll(); if (!silent) toast('Up to date.'); } else if (r && !silent) toast(r.error, 'error');
}
function initGsi() {
  if (!(window.google && google.accounts && google.accounts.id)) { window.gsiReady = initGsi; return; }
  if (!S.gsi) { google.accounts.id.initialize({ client_id: CLIENT_ID, callback: onCred }); S.gsi = 1; }
  const el = $('#gBtn'); el.innerHTML = '';
  google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', width: Math.max(200, Math.min(300, el.clientWidth || 300)) });
}
async function onCred(resp) {
  setErr('');
  const r = await api('googleAuth', { credential: resp.credential });
  if (!r) return;
  if (r.ok && r.needLink) { S.linkToken = r.linkToken; step('stepLink'); } else if (r.ok && r.token) start(r); else setErr(r.error || 'Sign in failed.');
}

// ---------- forms ----------
const val = id => document.getElementById(id).value;
$('#showStaff').addEventListener('click', () => step('stepStaff'));
$('#backStudent').addEventListener('click', () => step('stepGoogle'));
$('#linkCancel').addEventListener('click', () => { S.linkToken = null; step('stepGoogle'); });
$$('.pw-toggle').forEach(b => b.addEventListener('click', () => { const i = document.getElementById(b.dataset.target), s = i.type === 'password'; i.type = s ? 'text' : 'password'; b.textContent = s ? 'Hide' : 'Show'; }));
$('#linkForm').addEventListener('submit', async e => {
  e.preventDefault(); setErr('');
  const b = e.target.querySelector('[type=submit]'); setBusy(b, 1, 'Linking');
  const r = await api('linkAccount', { linkToken: S.linkToken, name: val('lName'), number: val('lNum') });
  setBusy(b, 0);
  if (r && r.ok && r.token) start(r); else if (r) setErr(r.error || 'Could not link.');
});
$('#staffForm').addEventListener('submit', async e => {
  e.preventDefault(); setErr('');
  const b = e.target.querySelector('[type=submit]'); setBusy(b, 1, 'Signing in');
  const r = await api('staffLogin', { user: val('uName'), password: val('uPass') });
  setBusy(b, 0);
  if (r && r.ok && r.token) start(r); else if (r) setErr(r.error || 'Sign in failed.');
});
$('#logoutBtn').addEventListener('click', () => logout());
$('#refreshBtn').addEventListener('click', () => refresh(false));
$('#sugMsg').addEventListener('input', e => { $('#sugCount').textContent = e.target.value.length + ' of 2000 characters'; });
$('#sugForm').addEventListener('submit', async e => {
  e.preventDefault();
  const b = e.target.querySelector('[type=submit]'); setBusy(b, 1, 'Sending');
  const r = await api('suggest', { category: val('sugCat'), message: val('sugMsg'), anonymous: $('#sugAnon').checked });
  setBusy(b, 0);
  if (r && r.ok) { e.target.reset(); $('#sugCount').textContent = '0 of 2000 characters'; toast('Suggestion sent. Thank you!'); } else if (r) toast(r.error, 'error');
});
$('#donForm').addEventListener('submit', async e => {
  e.preventDefault();
  const b = e.target.querySelector('[type=submit]'); setBusy(b, 1, 'Sending');
  const r = await api('donate', { message: val('donMessage'), amount: val('donAmount') || null });
  setBusy(b, 0);
  if (r && r.ok) { e.target.reset(); $('#donCode').textContent = r.ticketCode; $('#donTicket').hidden = false; $('#donTicket').scrollIntoView({ block: 'nearest' }); toast('Request submitted anonymously. Save your ticket code!'); } else if (r) toast(r.error, 'error');
});
$('#donReceiptForm').addEventListener('submit', async e => {
  e.preventDefault();
  const b = e.target.querySelector('[type=submit]'); setBusy(b, 1, 'Submitting');
  const r = await api('donateReceipt', { ticketCode: val('donCodeIn'), receiptNumber: val('donReceiptNo') });
  setBusy(b, 0);
  if (r && r.ok) { e.target.reset(); toast('Receipt submitted. Thank you!'); } else if (r) toast(r.error, 'error');
});

// ---------- clicks ----------
document.addEventListener('toggle', e => { const d = e.target; if (d && d.matches && d.matches('details[data-key]')) { if (d.open) S.open.add(d.dataset.key); else S.open.delete(d.dataset.key); } }, true);
document.addEventListener('click', async e => {
  const g = x => e.target.closest(x);
  let b;
  if ((b = g('[data-view]'))) return show(b.dataset.view);
  if ((b = g('[data-goto]'))) return show(b.dataset.goto);
  if ((b = g('[data-add]'))) {
    const k = b.dataset.add;
    return openForm(k, null, b.dataset.date ? { date: b.dataset.date } : k === 'events' ? { date: S.sel || today() } : k === 'expenses' ? { date: today() } : {});
  }
  if ((b = g('[data-edit]'))) { const p = b.dataset.edit.split(':'); return openForm(p[0], p[1]); }
  if ((b = g('[data-del]'))) {
    const p = b.dataset.del.split(':');
    if (await confirmBox('Delete this entry?', 'It will be removed for everyone and cannot be undone.', 'Delete')) await act('del', { entity: p[0], id: p[1] }, 'Deleted.');
    return;
  }
  if ((b = g('[data-tick]'))) {
    const id = b.dataset.tick, mine = new Set(S.data.myDone || []), was = mine.has(id);
    if (was) mine.delete(id); else mine.add(id);
    S.data.myDone = [...mine]; renderPlan(); renderHome();
    const r = await api('setDone', { id: id, done: !was });
    if (!(r && r.ok)) { if (was) mine.add(id); else mine.delete(id); S.data.myDone = [...mine]; renderPlan(); renderHome(); if (r) toast(r.error, 'error'); }
    return;
  }
  if ((b = g('[data-nav]'))) {
    const n = Number(b.dataset.nav);
    if (n === 0) { const t = toD(today()); S.cal = { y: t.getFullYear(), m: t.getMonth() }; } else { const d = new Date(S.cal.y, S.cal.m + n, 1); S.cal = { y: d.getFullYear(), m: d.getMonth() }; }
    return renderCal();
  }
  if ((b = g('[data-day]'))) {
    const ds = b.dataset.day; S.sel = ds === S.sel ? null : ds;
    const d = toD(ds); if (d.getMonth() !== S.cal.m || d.getFullYear() !== S.cal.y) S.cal = { y: d.getFullYear(), m: d.getMonth() };
    return renderCal();
  }
  if ((b = g('[data-pay]'))) {
    const p = b.dataset.pay.split(':'), cid = p[0], i = Number(p[1]);
    S.data.payments = S.data.payments || {};
    const set = new Set(S.data.payments[cid] || []), was = set.has(i);
    if (was) set.delete(i); else set.add(i);
    S.data.payments[cid] = [...set]; renderFinance();
    const r = await api('pay', { id: cid, index: i, paid: !was });
    if (r && r.ok) { Object.assign(S.data, r.data); renderFinance(); renderHome(); }
    else { if (was) set.add(i); else set.delete(i); S.data.payments[cid] = [...set]; renderFinance(); if (r) toast(r.error, 'error'); }
    return;
  }
  if ((b = g('[data-payall]'))) {
    const p = b.dataset.payall.split(':'), cid = p[0], paid = p[1] === '1', ro = S.data.roster || [];
    if (!await confirmBox(paid ? 'Mark everyone as paid?' : 'Reset everyone to not yet paid?', paid ? 'All ' + ro.length + ' students will be marked as paid.' : 'All students will be marked as not yet paid.', paid ? 'Mark all' : 'Reset all')) return;
    const before = (S.data.payments[cid] || []).slice();
    S.data.payments[cid] = paid ? ro.map((_, i) => i) : []; renderFinance();
    const r = await api('pay', { id: cid, index: 'all', paid: paid });
    if (r && r.ok) { Object.assign(S.data, r.data); renderFinance(); renderHome(); toast(paid ? 'Everyone is marked as paid.' : 'Everyone is reset.'); }
    else { S.data.payments[cid] = before; renderFinance(); if (r) toast(r.error, 'error'); }
    return;
  }
  if ((b = g('[data-don]'))) {
    const p = b.dataset.don.split(':');
    if (p[0] === 'delete' && !await confirmBox('Delete this request?', 'This cannot be undone.', 'Delete')) return;
    await act('donationSet', { op: p[0], id: p[1] });
    return;
  }
  if ((b = g('[data-sdel]'))) {
    if (await confirmBox('Delete this suggestion?', 'This cannot be undone.', 'Delete')) await act('delSuggestion', { id: b.dataset.sdel }, 'Deleted.');
    return;
  }
  if ((b = g('[data-unlink]'))) {
    const i = Number(b.dataset.unlink);
    if (await confirmBox('Unlink this account?', (S.data.roster[i] || 'This student') + ' will need to sign in with Google and link again.', 'Unlink')) await act('unlink', { index: i }, 'Unlinked.');
    return;
  }
  if ((b = g('[data-act]'))) {
    if (b.dataset.act === 'logout') return logout();
    if (b.dataset.act === 'donInfo') {
      const i = S.data.donationInfo || {};
      const r = await formModal('Update donation info', [T('accountInfo', 'Donation account', 300, 1), A('note', 'Fundraising note (optional)', 500)], { accountInfo: i.accountInfo, note: i.note });
      if (r) await act('donationInfo', r, 'Donation info updated.');
    }
  }
});

setInterval(() => {
  const a = document.activeElement;
  if (S.token && !document.hidden && !$('.modal-bg') && !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) refresh(true);
}, 300000);

(function init() {
  const t = store.get();
  if (!t) { showLogin(); return; }
  S.token = t; $('#splash').hidden = false;
  api('me').then(r => { if (r && r.ok) { apply(r); enter(); } else if (S.token) { $('#splash').hidden = true; showLogin(); } });
})();
})();
