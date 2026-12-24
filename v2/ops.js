'use strict';
// AdtreeGO One, the pages on real data: payouts, leaderboards, databank, bound cash, agencies, content QC, campaigns,
// task boards, activity log, data map.
// Every number comes from the local API (api.py). The payout rules are in evalVip() below.

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const nf = n => Math.round(+n || 0).toLocaleString('en-US');
const rp = n => 'Rp' + nf(n);
const dash = '<span class="muted">–</span>';
const rpz = n => +n ? rp(n) : dash;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fd = s => { if (!s) return ''; const [y, m, d] = String(s).slice(0, 10).split('-'); return `${+d} ${MON[m - 1]} ${y}`; };
const fm = s => { const [y, m] = s.split('-'); return MONTHS[m - 1] + ' ' + y; };
const dayGap = (a, b) => Math.round((Date.parse(String(b).slice(0, 10)) - Date.parse(String(a).slice(0, 10))) / 864e5);
const plural = (n, w) => `${nf(n)} ${w}${n === 1 ? '' : 's'}`;
const sumOf = (L, f) => L.reduce((t, r) => t + (+f(r) || 0), 0);
const opts = (L, cur) => L.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${String(v) === String(cur ?? '') ? ' selected' : ''}>${esc(t)}</option>`; }).join('');
const seg = (act, L, cur) => `<span class="seg" role="group">${L.map(([v, t]) => `<button type="button" data-act="${act}" data-v="${esc(v)}" aria-pressed="${v === cur}">${esc(t)}</button>`).join('')}</span>`;

async function api(path, send) {
  if (window.OPS_SAMPLE_API) return window.OPS_SAMPLE_API(path, send); // sample build: answers come from data/sample-api.js, nothing is sent
  const r = await fetch('/api/' + path, send && {method: send.method || 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(send.body)});
  const j = await r.json().catch(() => ({error: 'The server answer could not be read'}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j;
}
// an open dialog covers the page, so the message goes inside it
function toast(msg) { document.querySelector('.toast')?.remove(); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; ($('#dlg').open ? $('#dlg') : document.body).append(t); setTimeout(() => t.remove(), 3200); }
function csv(name, head, rows) {
  const cell = v => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const text = [head, ...rows].map(r => r.map(cell).join(',')).join('\n');
  // a page on claude.ai cannot start a download, so the sample build copies the rows instead
  if (window.OPS_SAMPLE) return void OPS_SAMPLE_COPY(text, toast);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], {type: 'text/csv'}));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function dlg(title, sub, body, foot) {
  const d = $('#dlg');
  d.innerHTML = `<div class="dh"><h2 id="dlg-t">${title}${sub ? `<span>${sub}</span>` : ''}</h2><button class="btn" data-act="close">Close</button></div><div class="dbody">${body}</div>${foot ? `<div class="df">${foot}</div>` : ''}`;
  if (!d.open) d.showModal();
}

const st = {page: 'Payout run', month: '', src: 'db', vq: '', vf: '', rw: null, lf: null, runView: 'lines', runType: '', runQ: '',
            lbm: '', lbp: 0, lbPeriod: 0, bs: 'Linked', bq: '', bl: '', bc: '', ba: '', bf: '', bsort: 'gmv', bdir: -1, bpage: 0, nq: '',
            dq: '', qm: '', qq: '', qf: '', cq: '', cp: '', kb: 0, lq: '', bdq: '', bds: ''};
const PAGES = {'Payout run': runPage, 'VIP payout': vipPage, 'Creator deals': dealPage, 'Leaderboard': lbPage, 'Creator databank': bankPage, 'New active rate': narPage,
  'Partner agencies': agencyPage, 'Content QC': qcPage, 'Campaign results': campPage, 'Team boards': boardPage, 'Activity log': logPage, 'Data map': mapPage, 'BD pipeline': bdPage};
// a page head: the title, one short line, the controls, and the longer "how it is counted" one tap away
const head = (title, text, tools = '', how = '') => `<div class="ph"><div><h1>${title}</h1><p>${text}</p>${how ? `<details class="how"><summary>How it is counted</summary><p>${how}</p></details>` : ''}</div>${tools ? `<div class="pt">${tools}</div>` : ''}</div>`;
const monthSel = months => `<select data-on="month" aria-label="Month">${opts(months.map(m => [m, fm(m)]), st.month)}</select>`;
async function needMonths() { if (!st.months) st.months = (await api('months?month=' + st.month)).months; }
const pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '';
const tail = (n, shown, what) => n > shown ? `<p class="empty">Showing the first ${nf(shown)} of ${nf(n)} ${what}. Search to narrow the list, or ${window.OPS_SAMPLE ? 'copy' : 'download'} the CSV for all of them.</p>` : '';

async function render() {
  const m = $('#main');
  m.innerHTML = '<p class="empty">Loading…</p>';
  try { await PAGES[st.page](); }
  catch (e) { m.innerHTML = `<div class="empty"><b>${esc(st.page)} could not load.</b><br>${esc(e.message)}<br>${window.OPS_SAMPLE ? 'This part is not in the sample.' : 'Check that the local server and Postgres are running, then'} <button class="link" data-act="retry">try again</button>.</div>`; }
}
function nav(p, keep) { if (!PAGES[p]) p = 'Payout run'; if ($('#dlg').open) $('#dlg').close(); if (!keep) st.bh = ''; st.page = p; try { history.replaceState(null, '', '#' + encodeURIComponent(p)); } catch (e) {} if (parent !== window) parent.postMessage({ttlsAt: p}, '*'); return render(); }

// ------------------------------------------------------------------ VIP payout
const OWN = {'Accommodation VIP': ['acc'], 'Things to Do VIP': ['ttd'], 'Dining SV VIP': ['dining', 'live'], 'Dining LS VIP': ['dining', 'live']};
const LINES = ['acc', 'ttd', 'dining', 'live'], LINE_NAME = {acc: 'Accommodation', ttd: 'Things to Do', dining: 'Dining', live: 'Dining LIVE'};
const METRIC = {posts: 'Valid posts, all industries', acc: 'Valid posts, Accommodation', dining: 'Valid posts, Dining', ttd: 'Valid posts, Things to Do',
  invalid: 'Invalid posts', live: 'Valid LIVE sessions', sessions: 'LIVE sessions', gmv: 'Redeemed GMV (Rp)', sales: 'Sales GMV (Rp)', orders: 'Orders',
  redeemed_orders: 'Redeemed orders', views: 'Video views', share: 'Share of GMV from own industry (%)', gmv_pct: 'GMV as % of target'};
const RES = {Met: 'good', 'Not met': 'bad', Rejected: 'bad', 'No target': ''};
const FX = 16500; // rupiah per US dollar, the fixed rate from dbt_project.yml; money is kept in rupiah and a USD field shows it divided by this
const LV = l => +String(l || '').replace(/\D/g, '') || 0;
const money = (idr, ccy) => ccy === 'USD' ? 'US$' + (idr / FX).toLocaleString('en-US', {maximumFractionDigits: 2}) : rp(idr);

// The payout rule. c = SPK contract, a = the month's actual numbers, R = rule set, dec = the saved decision for the month.
function evalVip(c, a, R, dec, month, T, lines = []) {
  if (T) R = {...R, share_check: T.share_check, share_min: T.share_min, partial: T.near_miss}; // a creator with own terms uses them, others use the payout rules
  const [y, mo] = month.split('-').map(Number), dim = new Date(y, mo, 0).getDate(), mStart = month + '-01', mEnd = month + '-' + dim;
  const posts = a.acc + a.dining + a.ttd, gmv = R.gmv_basis === 'sales' && a.sales != null ? a.sales : a.gmv, gmvMin = +c.gmv_min || 0;
  const val = {...a, posts, gmv_pct: gmvMin ? gmv / gmvMin * 100 : null};
  // a creator whose SPK sets no target stays "No target", whatever extra conditions exist
  const hasTarget = !!(gmvMin || c.t_acc || c.t_dining || c.t_ttd || c.t_posts || c.t_live), checks = [];
  if (R.check_gmv && gmvMin) checks.push({k: 'gmv', ok: gmv >= gmvMin * (T ? T.gmv_reach_pct : 100) / 100});
  if (R.check_posts && (c.t_acc || c.t_dining || c.t_ttd || c.t_posts)) checks.push({k: 'posts', ok: a.acc >= c.t_acc && a.dining >= c.t_dining && a.ttd >= c.t_ttd && posts >= c.t_posts});
  if (R.check_live && c.t_live) checks.push({k: 'live', ok: a.live >= c.t_live});
  if (R.share_check === 'required' && gmvMin && a.share != null) checks.push({k: 'share', ok: a.share >= R.share_min});
  if (hasTarget) R.extra.forEach((x, i) => { const v = val[x.metric]; if ((!x.grp || x.grp === c.grp) && v != null) checks.push({k: 'x' + i, ok: x.op === '>=' ? v >= x.value : v <= x.value}); });
  const low = !!(T && T.min_level_fee && LV(c.level) < LV(T.min_level_fee)), no = !checks.length ? 'No target' : checks.every(k => k.ok) ? 'Met' : 'Not met';
  const auto = T && (low || no === 'Not met') ? 'Rejected' : no;
  let result = dec.override || auto; if (T && result === 'Not met') result = 'Rejected'; // own terms: a miss is an auto reject
  let due, why;
  if (result === 'Met') { due = +c.fee + (R.met_pay === 'fee' ? 0 : +c.transport); why = 'Every target met: monthly fee' + (R.met_pay === 'fee' ? '' : ' + transport'); }
  else if (result === 'Rejected') {
    due = T.reject_pay === 'transport' ? +c.transport : 0;
    why = 'Auto reject: ' + (low ? `${c.level} is below ${T.min_level_fee}` : 'a target is missed') + ', no salary' + ({transport: ', transport only', nothing: ', nothing paid', hold: ', held for review'})[T.reject_pay];
    if (!low && R.partial.on && gmvMin && val.gmv_pct >= R.partial.gmv_pct) { due += c.fee * R.partial.fee_pct / 100; why += `; GMV at ${Math.round(val.gmv_pct)}% of target: ${R.partial.fee_pct}% of the fee`; }
  }
  else {
    const byLevel = R.notmet_levels.includes(c.level), noTarget = R.notmet_no_gmv_target && !gmvMin;
    due = byLevel || noTarget ? +c.transport : 0;
    why = (result === 'No target' ? 'No target set' : 'Target missed') + (byLevel ? `, ${c.level}: transport only` : noTarget ? ', no GMV target: transport only' : `, ${c.level} with a GMV target: nothing`);
    if (result === 'Not met' && R.partial.on && gmvMin && val.gmv_pct >= R.partial.gmv_pct) { due += c.fee * R.partial.fee_pct / 100; why += `; GMV at ${Math.round(val.gmv_pct)}% of target: ${R.partial.fee_pct}% of the fee`; }
  }
  // extra pay lines (bonus, allowance, other): each says when it is paid
  const used = lines.filter(l => (l.repeat !== 'once' || l.month === month) && (l.when === 'always' || (l.when === 'met' && result === 'Met') || (l.when === 'rejected' && result === 'Rejected') || (l.when === 'gmv_over' && val.gmv_pct != null && val.gmv_pct >= l.over_pct)));
  for (const l of used) due += +l.amount;
  if (used.length) why += '; plus ' + used.map(l => l.label || l.kind).join(', ');
  const flags = [], end = c.contract_end;
  let hold = !!dec.hold || !!(T && result === 'Rejected' && T.reject_pay === 'hold');
  if (end && end < mStart) { due = 0; why = `Contract ended ${fd(end)}, before this month: nothing`; flags.push('Contract ended ' + fd(end)); }
  else if (end && end < mEnd) {
    flags.push('Contract ends ' + fd(end));
    if (R.ends_in_month === 'prorate') { due = Math.round(due * +end.slice(8) / dim); why += `; paid for ${+end.slice(8)} of ${dim} days`; }
    if (R.ends_in_month === 'hold') hold = true;
  }
  return {checks: Object.fromEntries(checks.map(k => [k.k, k.ok])), auto, result, due, why, hold, payout: hold ? 0 : due, flags, posts, gmvUsed: gmv, gmvPct: val.gmv_pct, low, used};
}

function vipBuild(R = st.vip.rules, src = st.src) {
  const d = st.vip, M = {}, S = {}, D = {};
  for (const r of d.metrics_rows) if (r.month === d.month) (M[r.handle] ||= {})[r.line] = r;
  for (const s of d.sheet) S[s.handle] = s;
  for (const x of d.decisions) D[x.handle] = x;
  const TM = Object.fromEntries((d.terms || []).map(t => [t.handle, t])), LN = {}; for (const l of d.pay_lines || []) (LN[l.handle] ||= []).push(l);
  return d.contracts.filter(c => c.active).map(c => {
    const L = M[c.handle] || {}, g = (k, f) => +(L[k] || {})[f] || 0, all = f => LINES.reduce((t, k) => t + g(k, f), 0);
    const db = {acc: g('acc', 'valid_posts'), dining: g('dining', 'valid_posts'), ttd: g('ttd', 'valid_posts'), invalid: all('invalid_posts'), live: g('live', 'valid_sessions'),
      sessions: g('live', 'sessions'), gmv: all('redemption'), sales: all('sales'), orders: all('orders'), redeemed_orders: all('redeemed_orders'), views: all('views')};
    db.share = db.gmv ? OWN[c.grp].reduce((t, k) => t + g(k, 'redemption'), 0) / db.gmv * 100 : null;
    const sh = S[c.handle], sheet = sh ? {acc: sh.a_acc, dining: sh.a_dining, ttd: sh.a_ttd, invalid: sh.a_invalid, live: sh.a_live, gmv: +sh.a_gmv, sales: null, sessions: null, orders: null, redeemed_orders: null, views: null, share: null} : null;
    const dec = D[c.handle] || {}, r = {c, db, sheet, sh, dec, a: src === 'sheet' && sheet ? sheet : db};
    r.term = TM[c.handle]; Object.assign(r, evalVip(c, r.a, R, dec, d.month, r.term, LN[c.handle]));
    r.diff = !!sh && ((r.result === 'Rejected' ? 'Not met' : r.result) !== sh.result || r.payout !== +sh.payout);
    return r;
  });
}

// what has been paid against the month's payout: nothing due, unpaid, partly paid, paid or overpaid
function payState(h, payout, month = st.month) {
  const paid = sumOf((st.vip.payments || []).filter(p => p.handle === h && p.month === month), p => p.amount);
  return {paid, left: Math.max(0, payout - paid), tag: payout <= 0 ? ['Nothing due', ''] : paid <= 0 ? ['Unpaid', 'warn'] : paid + 0.5 < payout ? ['Partly paid', 'warn'] : paid > payout + 0.5 ? ['Overpaid', 'bad'] : ['Paid', 'good']};
}

async function vipPage() { st.vip = await api('vip?month=' + st.month); st.month = st.vip.month; if (!st.vip.sheet.length) st.src = 'db'; if (st.page === 'VIP payout') vipDraw(); }

function vipRow(r) {
  const c = r.c, a = r.a, gmvMin = +c.gmv_min || 0;
  const tg = [['ACC', a.acc, c.t_acc], ['Dining', a.dining, c.t_dining], ['TTD', a.ttd, c.t_ttd], ['All', r.posts, c.t_posts]].filter(x => x[2]);
  const posts = tg.length ? tg.map(([n, v, t]) => `<span class="${v >= t ? '' : 'bad'}">${n} ${nf(v)}/${nf(t)}</span>`).join(' · ') : `<span class="muted">${nf(r.posts)} · no target</span>`;
  return `<tr class="row" tabindex="0" data-act="vopen" data-h="${esc(c.handle)}">
    <td class="who"><b>${esc(c.handle)}</b><span>${esc(c.full_name || '')}${r.term ? ' · own terms' : ''}${r.flags.length ? ` · <span class="warnc">${esc(r.flags.join(' · '))}</span>` : ''}</span></td>
    <td>${esc(c.level || '')}</td>
    <td class="who"><b>${rp(r.gmvUsed)}</b>${gmvMin ? `<span>of ${rp(gmvMin)} · ${Math.round(r.gmvPct)}%</span><span class="meter ${r.gmvPct >= 100 ? 'ok' : ''}"><i style="width:${Math.min(100, r.gmvPct)}%"></i></span>` : '<span>no minimum</span>'}</td>
    <td class="w">${posts}${a.invalid ? `<span class="muted small"> · ${nf(a.invalid)} invalid</span>` : ''}</td>
    <td>${c.t_live ? `<span class="${a.live >= c.t_live ? '' : 'bad'}">${nf(a.live)}/${nf(c.t_live)}</span>` : a.live ? `<span class="muted">${nf(a.live)}</span>` : dash}</td>
    <td><span class="tag ${RES[r.result]}">${r.result}</span>${r.dec.override ? '<span class="tag">set by hand</span>' : ''}${r.diff ? `<span class="tag warn" title="Sheet: ${esc(r.sh.result)}, ${rp(r.sh.payout)}">differs from sheet</span>` : ''}</td>
    <td class="n">${rpz(c.fee)}<span class="sub">${+c.transport ? 'transport ' + rp(c.transport) : 'no transport'}</span></td><td class="n">${rpz(r.due)}</td>
    <td class="n pay"><label class="hold" title="Hold keeps the amount out of the payout"><input type="checkbox" data-on="vhold" data-h="${esc(c.handle)}"${r.hold ? ' checked' : ''}> Hold</label><b>${rpz(r.payout)}</b>${(ps => `<span class="sub"><span class="tag ${ps.tag[1]}" title="${esc(ps.paid ? rp(ps.paid) + ' paid, ' + rp(ps.left) + ' left' : 'Nothing paid yet')}">${ps.tag[0]}</span></span>`)(payState(c.handle, r.payout))}</td></tr>`;
}

function vipDraw() {
  const d = st.vip, rows = vipBuild(), hasSheet = d.sheet.length > 0, q = st.vq.trim().toLowerCase();
  const show = rows.filter(r => (!q || (r.c.handle + ' ' + (r.c.full_name || '')).toLowerCase().includes(q)) && (!st.vf || (st.vf === 'hold' ? r.hold : st.vf === 'diff' ? r.diff : r.result === st.vf)));
  const due = sumOf(rows, r => r.due), pay = sumOf(rows, r => r.payout), nd = rows.filter(r => r.diff).length;
  const say = [];
  if (d.data_to < d.month + '-' + new Date(d.month.slice(0, 4), d.month.slice(5), 0).getDate())
    say.push(`Data for ${fm(d.month)} runs to ${fd(d.data_to)}, so these results are not final.`);
  if (hasSheet) say.push(st.src === 'sheet'
    ? `With the sheet's own numbers these rules give the sheet's result and payout for ${rows.length - nd} of ${rows.length} creators.`
    : `The ${fm(d.month)} sheet pays ${rp(sumOf(rows, r => r.sh && r.sh.payout))}. On database numbers the result or payout differs for ${plural(nd, 'creator')}.${nd ? ' <button class="link" data-act="vf" data-v="diff">Show them</button>' : ''}`);
  let body = '';
  for (const g of d.groups) {
    const G = show.filter(r => r.c.grp === g);
    if (!G.length) continue;
    body += `<tr class="grp"><td colspan="6">${esc(g)} <span class="muted">· ${plural(G.length, 'creator')} · ${G.filter(r => r.result === 'Met').length} met</span></td><td class="n">${rp(sumOf(G, r => r.c.fee))}<span class="sub">transport ${rp(sumOf(G, r => r.c.transport))}</span></td><td class="n">${rp(sumOf(G, r => r.due))}</td><td class="n pay">${rp(sumOf(G, r => r.payout))}</td></tr>` + G.map(vipRow).join('');
  }
  $('#main').innerHTML = head('VIP payout', `Who gets paid for ${fm(d.month)}, how much, and why.`,
      `${monthSel(d.months)}${hasSheet ? seg('vsrc', [['db', 'Database numbers'], ['sheet', 'Sheet numbers']], st.src) : ''}<button class="btn" data-act="vrules">Payout rules</button><button class="btn" data-act="vadd">Add creator</button>`,
      'Targets and fees come from each creator\u2019s SPK. Actual numbers come from the database: valid posts dated in the month, valid LIVE sessions (2 hours or more) and redeemed GMV, video plus LIVE. Sheet numbers apply the same rules to what was typed in the payout sheet. Open a creator to see every check.')
    + `<div class="sum"><span class="big"><span class="lab">Payout, ${fm(d.month)}</span><b>${rp(pay)}</b></span>
        <span><span class="lab">VIP creators</span><b>${rows.length}</b></span><span><span class="lab">Met every target</span><b>${rows.filter(r => r.result === 'Met').length}</b></span>
        <span><span class="lab">Due</span><b>${rp(due)}</b></span><span><span class="lab">On hold</span><b>${rp(due - pay)}</b></span><span><span class="lab">Paid so far</span><b>${rp(sumOf(rows, r => Math.min(r.payout, payState(r.c.handle, r.payout).paid)))}</b></span>
        ${say.map(s => `<span class="say">${s}</span>`).join('')}</div>
      <div class="tools"><input type="search" data-on="vq" value="${esc(st.vq)}" placeholder="Search creator" aria-label="Search creator">
        <select data-on="vf" aria-label="Show">${opts([['', 'All results'], ['Met', 'Met'], ['Not met', 'Not met'], ['Rejected', 'Rejected'], ['No target', 'No target'], ['hold', 'On hold'], ...(hasSheet ? [['diff', 'Differs from sheet']] : [])], st.vf)}</select>
        <span class="sp"></span><button class="btn" data-act="vcsv">Download CSV</button></div>`
    + (body ? `<div class="tbl"><table class="vipt"><thead><tr><th>Creator</th><th>Level</th><th>Redeemed GMV of minimum</th><th>Valid posts of target</th><th>Valid LIVE of target</th><th>Result</th><th class="n">Monthly fee</th><th class="n">Due</th><th class="n pay">Payout</th></tr></thead><tbody>${body}</tbody></table></div>`
      : `<div class="tbl"><p class="empty">${rows.length ? 'No creator matches this search or filter. <button class="link" data-act="vclear">Clear it</button>' : 'No VIP contract yet. Use Add creator to enter the first SPK.'}</p></div>`);
}

function contractForm(c) {
  const d = st.vip, n = (k, lab, step = 1) => `<label><span>${lab}</span><input type="number" id="c-${k}" min="0" step="${step}" value="${esc(c[k] ?? 0)}"></label>`;
  return `<div class="form">${c.handle ? '' : '<label><span>TikTok username</span><input type="text" id="c-handle" placeholder="username, no @" autocomplete="off"></label>'}
    <label><span>Full name</span><input type="text" id="c-full_name" value="${esc(c.full_name || '')}"></label>
    <label><span>VIP group</span><select id="c-grp">${opts(d.groups, c.grp)}</select></label><label><span>Level</span><select id="c-level">${opts(d.levels, c.level || 'Lv.2')}</select></label>
    <label><span>Contract end</span><input type="date" id="c-contract_end" value="${esc(c.contract_end || '')}"></label>
    <label><span>GMV minimum (Rp), empty = none</span><input type="number" id="c-gmv_min" min="0" step="1000000" value="${esc(c.gmv_min ?? '')}"></label>
    ${n('t_acc', 'Posts target, Accommodation')}${n('t_dining', 'Posts target, Dining')}${n('t_ttd', 'Posts target, Things to Do')}${n('t_posts', 'Posts target, any industry')}${n('t_live', 'LIVE sessions target')}
    ${n('fee', 'Monthly fee (Rp)', 50000)}${n('transport', 'Transport (Rp)', 50000)}
    <label><span>In the VIP list</span><select id="c-active">${opts([['1', 'Yes'], ['', 'No, contract closed']], c.active === false ? '' : '1')}</select></label>
    <label class="wide"><span>Note</span><textarea id="c-note" rows="2">${esc(c.note || '')}</textarea></label></div>`;
}

function vipOpen(h) {
  const d = st.vip, r = vipBuild().find(x => x.c.handle === h), c = r.c, R = d.rules, hs = d.sheet.length > 0, v = (o, k, money) => o && o[k] != null ? (money ? rp(o[k]) : nf(o[k])) : '';
  const res = ok => ok == null ? '<span class="muted">not a condition</span>' : ok ? '<span class="tag good">Pass</span>' : '<span class="tag bad">Fail</span>';
  const line = (name, target, k, ok, money) => `<tr><td>${name}</td><td class="n">${target || dash}</td><td class="n">${v(r.db, k, money)}</td>${hs ? `<td class="n muted">${v(r.sheet, k, money)}</td>` : ''}<td>${res(ok)}</td></tr>`;
  const mrows = d.metrics_rows.filter(x => x.handle === h);
  dlg(esc(c.handle), `${esc(c.full_name || '')} · ${esc(c.grp)} · ${esc(c.level || '')}`,
    `<h3>${fm(d.month)}: <span class="tag ${RES[r.result]}">${r.result}</span> · payout ${rp(r.payout)}</h3>
     <p class="note">${esc(r.why)}. Monthly fee ${rp(c.fee)}, transport ${rp(c.transport)}, due ${rp(r.due)}${r.hold ? ', on hold' : ''}.${r.flags.length ? ' ' + esc(r.flags.join('. ')) + '.' : ''}${r.diff ? ` The sheet says ${esc(r.sh.result)}, ${rp(r.sh.payout)}.` : ''}</p>
     <div class="tbl"><table><thead><tr><th>Check</th><th class="n">Target (SPK)</th><th class="n">Database</th>${hs ? '<th class="n">Sheet</th>' : ''}<th>Result on ${st.src === 'sheet' && hs ? 'sheet' : 'database'} numbers</th></tr></thead><tbody>
       ${line(R.gmv_basis === 'sales' ? 'Sales GMV' : 'Redeemed GMV', +c.gmv_min ? rp(c.gmv_min) : '', R.gmv_basis === 'sales' ? 'sales' : 'gmv', r.checks.gmv, true)}
       ${line('Valid posts, Accommodation', c.t_acc, 'acc')}${line('Valid posts, Dining', c.t_dining, 'dining')}${line('Valid posts, Things to Do', c.t_ttd, 'ttd')}
       <tr><td>Valid posts, all industries</td><td class="n">${c.t_posts || dash}</td><td class="n">${nf(r.db.acc + r.db.dining + r.db.ttd)}</td>${hs ? `<td class="n muted">${r.sheet ? nf(r.sheet.acc + r.sheet.dining + r.sheet.ttd) : ''}</td>` : ''}<td>${res(r.checks.posts)}</td></tr>
       ${line('Invalid posts', '', 'invalid')}${line('Valid LIVE sessions', c.t_live, 'live', r.checks.live)}
       <tr><td>Share of GMV from own industry</td><td class="n">${R.share_check === 'off' ? dash : R.share_min + '%'}</td><td class="n">${r.db.share == null ? '' : Math.round(r.db.share) + '%'}</td>${hs ? '<td></td>' : ''}<td>${R.share_check === 'required' ? res(r.checks.share) : '<span class="muted">shown only</span>'}</td></tr>
       ${R.extra.map((x, i) => (!x.grp || x.grp === c.grp) ? `<tr><td>${esc(METRIC[x.metric])}</td><td class="n">${x.op === '>=' ? 'at least' : 'at most'} ${nf(x.value)}</td><td class="n"></td>${hs ? '<td></td>' : ''}<td>${res(r.checks['x' + i])}</td></tr>` : '').join('')}
     </tbody></table></div>
     <h3>Decision for ${fm(d.month)}</h3>
     <div class="form"><label><span>Hold</span><select id="d-hold">${opts([['', 'No, pay'], ['1', 'Yes, keep out of the payout']], r.dec.hold ? '1' : '')}</select></label>
       <label><span>Result</span><select id="d-over">${opts([['', `Automatic (${r.auto})`], 'Met', 'Not met', 'No target'], r.dec.override || '')}</select></label>
       <label class="wide"><span>Note</span><textarea id="d-note" rows="2">${esc(r.dec.note || '')}</textarea></label></div>
     <p style="margin:10px 0 0"><button class="btn primary" data-act="dsave" data-h="${esc(h)}">Save decision</button> <button class="btn" data-act="bopen" data-h="${esc(h)}">Edit terms in the Creator databank</button></p>
     <h3>All metrics from the databank</h3>
     ${mrows.length ? `<div class="tbl"><table><thead><tr><th>Month</th><th>Line</th><th class="n">Posts</th><th class="n">Valid</th><th class="n">Invalid</th><th class="n">Views</th><th class="n">Orders</th><th class="n">Redeemed orders</th><th class="n">Sales</th><th class="n">Redeemed GMV</th><th class="n">LIVE sessions</th><th class="n">Valid sessions</th></tr></thead><tbody>
       ${mrows.map(x => `<tr class="${x.month === d.month ? 'on' : ''}"><td>${fm(x.month)}</td><td>${LINE_NAME[x.line]}</td><td class="n">${nf(x.posts)}</td><td class="n">${nf(x.valid_posts)}</td><td class="n">${nf(x.invalid_posts)}</td><td class="n">${nf(x.views)}</td><td class="n">${nf(x.orders)}</td><td class="n">${nf(x.redeemed_orders)}</td><td class="n">${rp(x.sales)}</td><td class="n">${rp(x.redemption)}</td><td class="n">${nf(x.sessions)}</td><td class="n">${nf(x.valid_sessions)}</td></tr>`).join('')}</tbody></table></div>`
       : '<p class="note">No post, sale or LIVE session in the database for this username since 1 October 2026. Check the spelling against TikTok.</p>'}
     <h3>Contract (SPK)</h3>${contractForm(c)}`,
    `<span class="sp">Roster: ${esc(c.link_status || 'not on the roster')}${c.roster_level && c.roster_level !== c.level ? `, level now ${esc(c.roster_level)}` : ''}</span><button class="btn primary" data-act="csave" data-h="${esc(h)}">Save contract</button>`);
}

async function contractSave(h) {
  const g = k => $('#c-' + k).value.trim(), handle = (h || g('handle').replace(/^@/, '').toLowerCase());
  const b = {full_name: g('full_name'), grp: g('grp'), level: g('level'), contract_end: g('contract_end'), gmv_min: g('gmv_min'), fee: g('fee') || 0, transport: g('transport') || 0, note: g('note'), active: !!g('active')};
  for (const k of ['t_acc', 't_dining', 't_ttd', 't_posts', 't_live']) b[k] = g(k) || 0;
  await api('vip/contract/' + encodeURIComponent(handle), {body: b});
  $('#dlg').close(); toast('Contract saved for ' + handle); await vipPage();
}

function rulesForm() {
  const R = st.rw, d = st.vip, ck = (id, on, text) => `<label><input type="checkbox" id="${id}"${on ? ' checked' : ''}> ${text}</label>`;
  return `<p class="note">These rules decide the result and the amount for VIP creators who have no terms of their own. A creator with own terms (set in the Creator databank) uses those instead. The starting rules are the ones written on the November 2026 sheet. Change them, read the preview at the bottom, then save.</p>
    <div class="rule"><b>GMV counted as</b><select id="r-basis">${opts([['redemption', 'Redeemed GMV'], ['sales', 'Sales GMV']], R.gmv_basis)}</select></div>
    <div class="rule"><b>Targets that must be met</b>${ck('r-gmv', R.check_gmv, 'GMV minimum')}${ck('r-posts', R.check_posts, 'Post targets')}${ck('r-live', R.check_live, 'LIVE sessions')}</div>
    <div class="rule"><b>Share of GMV from own industry</b><select id="r-share">${opts([['off', 'Not used'], ['info', 'Shown only'], ['required', 'Must reach the minimum']], R.share_check)}</select><label>Minimum <input type="number" id="r-sharemin" min="0" max="100" value="${R.share_min}"> %</label></div>
    <div class="rule"><b>When every target is met</b><select id="r-met">${opts([['fee_transport', 'Pay monthly fee + transport'], ['fee', 'Pay monthly fee only']], R.met_pay)}</select></div>
    <div class="rule"><b>When a target is missed</b><span>Pay transport only to</span>${d.levels.map(l => `<label><input type="checkbox" class="r-lv" value="${l}"${R.notmet_levels.includes(l) ? ' checked' : ''}> ${l}</label>`).join('')}${ck('r-nogmv', R.notmet_no_gmv_target, 'creators without a GMV target')}</div>
    <div class="rule"><b>Part of the fee on a near miss</b>${ck('r-part', R.partial.on, 'When GMV reaches')}<label><input type="number" id="r-partgmv" min="0" max="100" value="${R.partial.gmv_pct}"> % of the minimum, pay</label><label><input type="number" id="r-partfee" min="0" max="100" value="${R.partial.fee_pct}"> % of the fee</label></div>
    <div class="rule"><b>Contract ends inside the month</b><select id="r-end">${opts([['full', 'Pay in full'], ['prorate', 'Pay for the days under contract'], ['hold', 'Put on hold']], R.ends_in_month)}</select><span class="muted">A contract that ended before the month pays nothing.</span></div>
    <h3>Extra conditions</h3><p class="muted small" style="margin:0 0 4px">Any databank metric can be a condition. Each one must pass for the result to be Met.</p>
    ${R.extra.map((x, i) => `<div class="rule x-row"><select class="x-m" aria-label="Metric">${opts(d.metrics.map(m => [m, METRIC[m]]), x.metric)}</select><select class="x-o" aria-label="Comparison">${opts([['>=', 'at least'], ['<=', 'at most']], x.op)}</select><input type="number" class="x-v" value="${x.value}" aria-label="Value" style="width:130px"><select class="x-g" aria-label="Group">${opts([['', 'All VIP groups'], ...d.groups], x.grp)}</select><button class="btn" data-act="rdel" data-i="${i}">Remove</button></div>`).join('')}
    <p style="margin:10px 0 0"><button class="btn" data-act="radd">Add condition</button></p>`;
}
function rulesRead() {
  const on = id => $('#' + id).checked, num = id => +$('#' + id).value || 0;
  st.rw = {defaults: st.vip.rules.defaults || {}, gmv_basis: $('#r-basis').value, check_gmv: on('r-gmv'), check_posts: on('r-posts'), check_live: on('r-live'), share_check: $('#r-share').value, share_min: num('r-sharemin'),
    met_pay: $('#r-met').value, notmet_levels: [...document.querySelectorAll('.r-lv:checked')].map(e => e.value), notmet_no_gmv_target: on('r-nogmv'),
    partial: {on: on('r-part'), gmv_pct: num('r-partgmv'), fee_pct: num('r-partfee')}, ends_in_month: $('#r-end').value,
    extra: [...document.querySelectorAll('.x-row')].map(e => ({metric: $('.x-m', e).value, op: $('.x-o', e).value, value: +$('.x-v', e).value || 0, grp: $('.x-g', e).value}))};
}
function rulesPreview() {
  const A = vipBuild(st.vip.rules), B = vipBuild(st.rw), met = L => L.filter(r => r.result === 'Met').length, pay = L => sumOf(L, r => r.payout);
  $('#r-prev').textContent = `With these rules, ${fm(st.vip.month)}: ${met(B)} met, payout ${rp(pay(B))}. Saved rules: ${met(A)} met, ${rp(pay(A))}.`;
}
function rulesOpen(keep) {
  if (!keep) st.rw = structuredClone(st.vip.rules);
  dlg('Payout rules', 'how a VIP creator gets paid', rulesForm(), '<span class="sp" id="r-prev"></span><button class="btn" data-act="rreset">Back to the sheet rules</button><button class="btn primary" data-act="rsave">Save rules</button>');
  rulesPreview();
}

// ------------------------------------------------------------------ Payout run
async function runPage() {
  st.vip = await api('vip?month=' + st.month); st.month = st.vip.month; if (!st.vip.sheet.length) st.src = 'db';
  st.pay = await api('payout?month=' + st.month); if (st.page === 'Payout run') runDraw();
}
function runLines() {
  const L = [];
  for (const r of vipBuild()) if (r.due > 0) L.push({type: 'VIP', program: r.c.grp, handle: r.c.handle, name: r.c.full_name || '', basis: r.why, amount: r.due, held: r.hold, prov: false});
  for (const w of st.pay.prizes) L.push({type: 'Leaderboard', program: w.program + (w.period && w.period !== st.month ? ' · ' + w.period : ''), handle: w.handle, name: w.name || '',
    basis: `Rank ${w.rank_no}${w.tier_label ? ' · ' + w.tier_label : ''}${w.prize_label ? ' · ' + w.prize_label : ''}`, amount: +w.amount || 0, held: false, prov: !w.frozen});
  return L;
}
function runDraw() {
  const d = st.vip, all = runLines(), payable = all.filter(l => !l.held), q = st.runQ.trim().toLowerCase(), hasSheet = d.sheet.length > 0;
  const show = all.filter(l => (!st.runType || l.type === st.runType) && (!q || (l.handle + ' ' + l.name + ' ' + l.program).toLowerCase().includes(q)));
  const part = t => payable.filter(l => l.type === t), prov = payable.filter(l => l.prov);
  let table;
  if (st.runView === 'creator') {
    const M = new Map();
    for (const l of show) { const o = M.get(l.handle) || M.set(l.handle, {handle: l.handle, name: l.name, n: 0, pay: 0, held: 0, progs: new Set()}).get(l.handle); o.n++; o.progs.add(l.program); l.held ? o.held += l.amount : o.pay += l.amount; }
    table = `<thead><tr><th>Creator</th><th class="n">Lines</th><th>Programs</th><th class="n">On hold</th><th class="n">To pay</th></tr></thead><tbody>${[...M.values()].sort((a, b) => b.pay - a.pay).map(o => `<tr><td class="who"><b>${esc(o.handle)}</b><span>${esc(o.name)}</span></td><td class="n">${o.n}</td><td class="w">${esc([...o.progs].join(', '))}</td><td class="n muted">${rpz(o.held)}</td><td class="n"><b>${rpz(o.pay)}</b></td></tr>`).join('')}</tbody>`;
  } else table = `<thead><tr><th>Creator</th><th>Type</th><th>Program</th><th data-note="Why the line is paid: the result of the VIP rules, or the program and rank.">Basis</th><th data-note="Ready = can be paid. On hold = kept out of the total. Not frozen yet = the prize can still change until its period is frozen.">Status</th><th class="n">Amount</th></tr></thead><tbody>${show.map(l => `<tr class="${l.held ? 'off' : ''}"><td class="who"><b>${esc(l.handle)}</b><span>${esc(l.name)}</span></td><td>${l.type}</td><td>${esc(l.program)}</td><td class="w">${esc(l.basis)}</td><td>${l.held ? '<span class="tag warn">On hold</span>' : l.prov ? '<span class="tag">Not frozen yet</span>' : '<span class="tag good">Ready</span>'}</td><td class="n"><b>${rp(l.amount)}</b></td></tr>`).join('')}</tbody>`;
  const runs = st.pay.runs;
  $('#main').innerHTML = head('Payout run', `Everything to pay for ${fm(st.month)}, in one list.`,
      `${monthSel(d.months)}${hasSheet ? seg('vsrc', [['db', 'VIP from database'], ['sheet', 'VIP from sheet']], st.src) : ''}<button class="btn primary" data-act="freeze"${payable.length ? '' : ' disabled'}>Freeze this run</button>`,
      'VIP amounts come from the VIP payout rules, prizes from the leaderboards. A prize is listed once its period has a winner and is final when the period is frozen. Freeze the run to keep a copy that later changes cannot alter.')
    + `<div class="sum"><span class="big"><span class="lab">To pay, ${fm(st.month)}</span><b>${rp(sumOf(payable, l => l.amount))}</b></span>
        <span><span class="lab">VIP, ${plural(part('VIP').length, 'creator')}</span><b>${rp(sumOf(part('VIP'), l => l.amount))}</b></span>
        <span><span class="lab">Leaderboard, ${plural(part('Leaderboard').length, 'prize')}</span><b>${rp(sumOf(part('Leaderboard'), l => l.amount))}</b></span>
        <span><span class="lab">On hold</span><b>${rp(sumOf(all.filter(l => l.held), l => l.amount))}</b></span>
        ${prov.length ? `<span class="say">${plural(prov.length, 'prize')} (${rp(sumOf(prov, l => l.amount))}) come from leaderboard periods that are not frozen yet, so they can still change.</span>` : ''}
        <span class="say">Not in this list: salaries, bound cash and allowances. Bank details stay in the finance sheet.</span></div>
      <div class="tools">${seg('runview', [['lines', 'Lines'], ['creator', 'By creator']], st.runView)}<select data-on="runtype" aria-label="Type">${opts([['', 'All types'], 'VIP', 'Leaderboard'], st.runType)}</select>
        <input type="search" data-on="runq" value="${esc(st.runQ)}" placeholder="Search creator or program" aria-label="Search creator or program"><span class="sp"></span><button class="btn" data-act="runcsv">Download CSV</button></div>
      <div class="tbl">${show.length ? `<table>${table}</table>` : `<p class="empty">${all.length ? 'No line matches this search or filter.' : `Nothing to pay for ${fm(st.month)} yet: no VIP amount is due and no leaderboard period of this month has a winner.`}</p>`}</div>
      <h3>Frozen runs, ${fm(st.month)}</h3>`
    + (runs.length ? `<div class="tbl"><table><thead><tr><th>Run</th><th>Frozen</th><th class="n">Lines</th><th class="n">Total</th><th>Note</th><th></th></tr></thead><tbody>${runs.map(r => `<tr><td>#${r.id}</td><td>${fd(r.frozen_at)} ${esc(String(r.frozen_at).slice(11, 16))}</td><td class="n">${nf(r.n)}</td><td class="n"><b>${rp(r.total)}</b></td><td class="w">${esc(r.note || '')}</td><td><button class="link" data-act="runget" data-id="${r.id}">Download CSV</button></td></tr>`).join('')}</tbody></table></div>`
      : '<p class="note">No frozen run for this month yet. Freeze this run when the amounts are agreed.</p>');
}
const RUN_HEAD = ['Type', 'Program', 'Username', 'Name', 'Basis', 'Amount (IDR)'], runCsvRow = l => [l.type, l.program, l.handle, l.name, l.basis, l.amount];

// ------------------------------------------------------------------ Leaderboards
const LB_METRIC = {post_count: 'valid posts', poi_count: 'places covered', video_views: 'video views', min_views_per_post: 'lowest views of a post', avg_views_per_post: 'average views per post',
  gmv_idr: 'GMV (Rp)', min_gmv_per_post: 'lowest GMV of a post (Rp)', avg_gmv_per_post: 'average GMV per post (Rp)', sales_value: 'sales (Rp)', min_sales_per_post: 'lowest sales of a post (Rp)',
  avg_sales_per_post: 'average sales per post (Rp)', orders: 'orders', best_poi_orders: 'orders at the best place', redeemed_orders: 'redeemed orders', video_distinct_days: 'days with a video post',
  industry_share_pct: '% of GMV from the industry', live_valid_sessions: 'valid LIVE sessions', live_hours: 'LIVE hours', live_distinct_days: 'days with a LIVE', live_redemption: 'LIVE redeemed GMV (Rp)',
  live_sales: 'LIVE sales (Rp)', live_orders: 'LIVE orders', live_viewers: 'LIVE viewers', live_avg_aov: 'LIVE average order value (Rp)', live_best_session_gmv: 'GMV of the best LIVE session (Rp)',
  active_days: 'active days', campaign_participation_count: 'programs joined', days_since_onboarding: 'days since onboarding'};
const lbm = k => LB_METRIC[k] || String(k || '').replace(/_/g, ' ');
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const OPW = {'>=': 'at least', '<=': 'at most', '>': 'more than', '<': 'less than', '==': 'exactly'};
const LB_TAG = {active: 'good', paused: 'warn'}, PERIOD = {monthly: 'monthly', weekly: 'weekly', one_time: 'one time'};
const perName = x => /^\d{4}-\d{2}$/.test(x.label || '') ? fm(x.label) : x.label || fd(x.start);
// winner slots a program offers in one period, from its prize rule
const slots = c => { const z = c && c.prize; return !z ? 0 : z.mode === 'tiered' ? sumOf(z.tiers || [], t => t.quota) : +z.quota || 0; };
function ruleWords(c) {
  if (!c) return ['No rule is stored for this program.'];
  const w = [], pz = c.prize || {}, nr = c.new_creator_onboarding_range, cond = k => `${lbm(k.metric)} ${OPW[k.op] || k.op} ${nf(k.value)}`;
  w.push(`Counts ${c.content_type === 'live' ? 'LIVE' : c.content_type === 'video' ? 'video' : 'video and LIVE'}${(c.levels || []).length ? ', creators at ' + c.levels.join(', ') : ', every level'}.`);
  for (const k of c.conditions || []) w.push(`To qualify: ${cond(k)}.`);
  for (const k of c.prior_period_conditions || []) w.push(`In the ${k.lookback_days ? k.lookback_days + ' days' : 'period'} before the start: ${cond(k)}.`);
  if (nr && nr.from && nr.to) w.push(`Only creators onboarded ${fd(nr.from)} to ${fd(nr.to)}${nr.source === 'acquisition' ? ', recruited by the CA team' : ''}${nr.province ? ', home province ' + nr.province : ''}.`);
  if (c.daily_reward) for (const t of c.daily_reward.tiers || []) w.push(`Daily reward${t.label ? ' ' + t.label : ''}: ${rp(t.prize_amount)} for each day with ${nf(t.min_count)} ${lbm(c.daily_reward.metric)} or more.`);
  if (c.rank_by && !c.daily_reward && !c.poi_ownership_mode) w.push(c.rank_by.mode === 'fcfs' ? `Winners: the first to qualify, on ${lbm(c.rank_by.metric)}.` : `Ranked by the highest ${lbm(c.rank_by.metric)}.`);
  if (pz.mode === 'tiered') for (const t of pz.tiers || []) w.push(`${t.label || 'Tier'}: ${plural(+t.quota || 0, 'winner')}, ${nf(t.min_value)}${t.max_value ? ' to ' + nf(t.max_value) : ' and above'}, prize ${t.prize_label || rp(t.prize_amount)}${(t.levels || []).length ? ', ' + t.levels.join(', ') + ' only' : ''}${(t.conditions || []).length ? ', when ' + t.conditions.map(cond).join(' and ') : ''}${(t.allowed_creators || []).length ? `, ${plural(t.allowed_creators.length, 'named creator')} only` : ''}.`);
  else if (!c.daily_reward && (+pz.prize_amount || pz.prize_label)) w.push(`Prize: ${pz.prize_label || rp(pz.prize_amount)} each, ${plural(+pz.quota || 0, 'winner')} at most.`);
  if (c.level_up) w.push(`The creator must move up ${plural(+c.level_up.steps || 1, 'level')}.`);
  if (c.streak && c.streak.enabled) w.push(`Streak: at least ${c.streak.min_count} ${lbm(c.streak.metric)} every ${c.streak.granularity}.`);
  if (c.sow_routing) w.push(`Each creator is judged on video or on LIVE, decided from ${({last_3_months: 'the last 3 months', this_period: 'this period'})[c.sow_routing.basis] || 'last month'}.`);
  if ((c.merchants || []).length) w.push(`Only these merchants count: ${c.merchants.join(', ')}.`);
  if (c.product_strategy_only) w.push('Only places on the TikTok direction list count.');
  if (c.product_strategy_exclude) w.push('Places on the TikTok direction list do not count.');
  if (c.poi_ownership_mode) w.push(`Place ownership: winners are decided per place${c.order_threshold ? `, from ${nf(c.order_threshold)} orders at the place` : ''}${c.target_region ? `, ${cap(String(c.target_region))} only` : c.require_city_match ? ', in the creator\u2019s own city' : ''}.`);
  if (c.live_min_session_hours) w.push(`A LIVE session counts from ${c.live_min_session_hours} hours.`);
  return w;
}
async function lbPage() {
  const d = await api('leaderboard'); st.lb = d.programs; st.lbo = d.options;
  const months = [...new Set(st.lb.map(p => (p.start_date || '').slice(0, 7)).filter(Boolean))].sort().reverse();
  if (!months.includes(st.lbm)) st.lbm = months.includes(st.month) ? st.month : months[0] || '';
  st.lbMonths = months;
  const L = st.lb.filter(p => (p.start_date || '').startsWith(st.lbm));
  await lbPick((L.find(p => p.id === st.lbp) || L.find(p => p.periods.some(x => x.rows)) || L[0] || {}).id);
}
async function lbPick(id, period, show) {
  st.lbp = id || 0;
  const p = st.lb.find(x => x.id === st.lbp), per = p && (p.periods.find(x => x.id === period) || p.periods[p.periods.length - 1]);
  st.lbPeriod = per ? per.id : 0; st.lbRows = per ? (await api('leaderboard/period/' + per.id)).rows : [];
  if (st.page !== 'Leaderboard') return;
  lbDraw(); if (show) below('.panel');
}
// on a narrow screen the detail sits under the list: bring it into view after a pick
// (after the next frame: on a phone the tables have turned into cards by then, so the place is final)
function below(sel) { if (matchMedia('(max-width:1000px)').matches) requestAnimationFrame(() => { const e = $(sel); if (e) e.scrollIntoView({block: 'start'}); }); }
const BACK = '<button class="link back" data-act="up">Back to the list</button>';
function lbDraw() {
  const L = st.lb.filter(p => (p.start_date || '').startsWith(st.lbm)), pers = L.flatMap(p => p.periods), p = L.find(x => x.id === st.lbp);
  const per = p && p.periods.find(x => x.id === st.lbPeriod), rk = p && p.config && p.config.rank_by ? lbm(p.config.rank_by.metric) : 'score';
  const offered = sumOf(L, x => slots(x.config) * x.periods.length), won = sumOf(pers, x => x.winners);
  $('#main').innerHTML = head('Leaderboard admin', 'Programs, rules, standings and winners.',
      `${st.lbMonths.length ? `<select data-on="lbm" aria-label="Month">${opts(st.lbMonths.map(m => [m, fm(m)]), st.lbm)}</select>` : ''}<button class="btn primary" data-act="lfnew">New program</button>`,
      'Standings and winners are worked out by the leaderboard engine on the server and copied here. A prize goes into the payout run once its period has a winner, and is final when the period is frozen. ' + (window.OPS_SAMPLE ? LB_SAVED : 'Programs set up or changed here are saved on this computer only, until the app is launched on the server.'))
    + `<div class="sum"><span class="big"><span class="lab">Prizes won, ${st.lbm ? fm(st.lbm) : 'no month'}</span><b>${rp(sumOf(pers, x => x.prize))}</b></span>
        <span><span class="lab">Programs</span><b>${L.length}</b></span><span><span class="lab">Winners</span><b>${nf(won)}</b></span>
        <span data-m="Winner slots filled" data-note="Winners ÷ the slots the prize rules offer, over the periods that exist"><span class="lab">Winner slots filled</span><b>${offered ? `${nf(won)} of ${nf(offered)}` : dash}</b></span>
        <span><span class="lab">Periods frozen</span><b>${pers.filter(x => x.frozen).length} of ${pers.length}</b></span>
        ${L.some(x => !x.periods.length) ? `<span class="say">${plural(L.filter(x => !x.periods.length).length, 'program')} of this month ${L.filter(x => !x.periods.length).length === 1 ? 'has' : 'have'} no period yet. The leaderboard engine creates a period when it first runs the program.</span>` : ''}</div>
      <div class="two"><div class="tbl"><table><thead><tr><th>Program</th><th data-note="Draft = being set up. Active = running. Paused = stopped for now. Completed = ended.">Status</th><th class="n">Winners</th><th class="n">Prizes</th></tr></thead><tbody>
        ${L.map(x => `<tr class="row${x.id === st.lbp ? ' on' : ''}" tabindex="0" data-act="lbpick" data-id="${x.id}"><td class="who w"><b>${esc(x.name)}</b><span>${esc([(x.industries || []).join(', '), PERIOD[x.period_type] || x.period_type, x.is_hidden ? 'hidden from creators' : '', x.local ? 'changed in this app' : ''].filter(Boolean).join(' · '))}</span></td><td><span class="tag ${LB_TAG[x.status] || ''}">${esc(cap(x.status || ''))}</span></td><td class="n">${nf(sumOf(x.periods, y => y.winners))}</td><td class="n">${rpz(sumOf(x.periods, y => y.prize))}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No program starts in this month. Use New program to set one up.</td></tr>'}
      </tbody></table></div>
      <div class="panel">${p ? `${BACK}<h3>${esc(p.name)} <span class="muted" style="font-weight:400">· ${fd(p.start_date)} to ${fd(p.end_date)}</span></h3>
        <div class="acts"><button class="btn" data-act="lfedit">Edit</button><button class="btn" data-act="lbdup">Duplicate</button><select data-on="lbstatus" aria-label="Status">${opts(st.lbo.status.map(s => [s, cap(s)]), p.status)}</select>
          ${p.status === 'completed' ? `<button class="btn" data-act="lbhide" data-v="${p.is_hidden ? '' : '1'}">${p.is_hidden ? 'Show to creators' : 'Hide from creators'}</button>` : ''}
          <button class="btn" data-act="lblists">Excluded ${nf(p.excluded)} · always eligible ${nf(p.forced)}</button><button class="btn danger" data-act="lbdel">Delete</button></div>
        ${p.description ? `<p class="muted" style="margin:0 0 8px">${esc(p.description)}</p>` : ''}<ul class="plain">${ruleWords(p.config).map(w => `<li>${esc(w)}</li>`).join('')}</ul>
        <p class="muted small" style="margin:8px 0 0">${p.version_no ? `Rule version ${p.version_no}, saved ${fd(p.rule_saved)}.` : ''} Key ${esc(p.activation_key || '')}.</p>
        ${p.periods.length > 1 ? `<p style="margin:14px 0 0">${seg('lbper', p.periods.map(x => [String(x.id), perName(x)]), String(st.lbPeriod))}</p>` : ''}
        ${per ? `<h3>Standing, ${esc(perName(per))} <span class="tag ${per.frozen ? 'good' : ''}">${per.frozen ? 'Frozen' : 'Not frozen yet'}</span></h3>` : ''}
        ${st.lbRows.length ? `<div class="tbl"><table><thead><tr><th class="n">Rank</th><th>Creator</th><th>Level</th><th class="n">${esc(cap(rk))}</th><th>Winner</th><th class="n">Prize</th></tr></thead><tbody>
          ${st.lbRows.map(r => `<tr><td class="n">${r.rank_no ?? ''}</td><td class="who"><b>${esc(r.creator_id)}</b><span>${esc(r.creator_name || '')}</span></td><td>${esc(r.creator_level || '')}</td><td class="n">${nf(r.metric_value)}</td><td>${r.is_winner ? `<span class="tag good">Winner</span>${r.tier_label ? `<span class="tag">${esc(r.tier_label)}</span>` : ''}` : ''}</td><td class="n">${r.is_winner ? (+r.prize_amount ? rp(r.prize_amount) : esc(r.prize_label || '')) : ''}</td></tr>`).join('')}</tbody></table></div>`
          : `<p class="note" style="margin-top:12px">${per ? 'No creator is on this standing yet.' : 'No period yet, so there is no standing. The leaderboard engine creates the first period when it runs this program.'}</p>`}`
        : '<p class="empty">Pick a program to read its rule and standing.</p>'}</div></div>`;
}

// where a set-up change goes: the sample build keeps none
const LB_SAVED = window.OPS_SAMPLE ? 'The sample does not save leaderboard set-up.' : 'Saved on this computer only.';
// ---- set-up: the fields, defaults and checks of the leaderboard admin. st.lf is the form; lfBody() turns it into the rule.
const LF_KNOWN = ['content_type', 'levels', 'live_min_session_hours', 'conditions', 'new_creator_onboarding_range', 'prior_period_conditions', 'streak', 'level_up', 'sow_routing', 'merchants',
  'product_strategy_only', 'product_strategy_exclude', 'poi_ownership_mode', 'order_threshold', 'target_region', 'require_city_match', 'daily_reward', 'rank_by', 'prize'];
const rowsOf = L => (L || []).map(x => ({metric: x.metric, op: x.op, value: x.value, lookback_days: x.lookback_days ?? 30}));
function lfFrom(p) {
  const c = (p && p.config) || {}, z = c.prize || {}, nr = c.new_creator_onboarding_range || {}, s = c.streak || {}, sw = c.sow_routing || {}, dr = c.daily_reward || {}, rb = c.rank_by || {};
  return {id: p ? p.id : 0, name: p ? p.name : '', icon: (p && p.icon) || '', status: p ? p.status : 'draft', period_type: p ? p.period_type : 'monthly', industries: p ? [...(p.industries || [])] : [],
    start_date: p ? String(p.start_date || '').slice(0, 10) : '', end_date: p ? String(p.end_date || '').slice(0, 10) : '', title_main: (p && p.title_main) || '', title_accent: (p && p.title_accent) || '', description: (p && p.description) || '',
    keep: Object.fromEntries(Object.entries(c).filter(([k]) => !LF_KNOWN.includes(k))), // rule keys this form does not know stay as they are
    content_type: c.content_type || 'video', levels: c.levels || [], live_hours: c.live_min_session_hours || '', conditions: rowsOf(c.conditions),
    cohort: {on: !!c.new_creator_onboarding_range, from: nr.from || '', to: nr.to || '', ca: nr.source === 'acquisition', province: nr.province || ''},
    winback: {on: (c.prior_period_conditions || []).length > 0, rows: rowsOf(c.prior_period_conditions)},
    streak: {on: !!s.enabled, metric: s.metric || 'post_count', min_count: s.min_count || 1, granularity: s.granularity || 'week'},
    levelup: {on: !!c.level_up, steps: (c.level_up || {}).steps || 1},
    sow: {on: !!c.sow_routing, basis: sw.basis || 'last_month', video: rowsOf((sw.video || {}).conditions), live: rowsOf((sw.live || {}).conditions)},
    merchants: c.merchants || [], ps_only: !!c.product_strategy_only, ps_exclude: !!c.product_strategy_exclude,
    poi: {on: !!c.poi_ownership_mode, threshold: c.order_threshold || 0, region: c.target_region || '', city: p ? !!c.require_city_match : true},
    daily: {on: !!c.daily_reward, metric: dr.metric || 'live_valid_sessions', tiers: (dr.tiers || []).map(t => ({min_count: t.min_count, prize_amount: t.prize_amount, label: t.label || ''}))},
    rank: {metric: rb.metric || 'gmv_idr', mode: rb.mode || 'fcfs'},
    tiered: z.mode === 'tiered', quota: z.quota ?? 10, prize_amount: z.prize_amount ?? '', prize_label: z.prize_label || '',
    tiers: (z.tiers || []).map(t => ({label: t.label || '', min_value: t.min_value ?? 0, max_value: t.max_value ?? '', quota: t.quota ?? 1, prize_amount: t.prize_amount ?? '', prize_label: t.prize_label || '',
      levels: t.levels || [], conditions: rowsOf(t.conditions), allowed: t.allowed_creators || []}))};
}
const filled = L => L.filter(x => x.value !== '' && x.value != null);
const condOut = L => filled(L).map(x => ({metric: x.metric, op: x.op, value: +x.value}));
function lfBody(f) {
  const video = f.content_type !== 'live';
  const c = {...f.keep, content_type: f.content_type, levels: f.levels, live_min_session_hours: f.content_type !== 'video' ? f.live_hours : '', conditions: condOut(f.conditions),
    new_creator_onboarding_range: f.cohort.on ? {from: f.cohort.from, to: f.cohort.to, ...(f.cohort.ca ? {source: 'acquisition', province: f.cohort.province} : {})} : null,
    prior_period_conditions: f.winback.on ? filled(f.winback.rows).map(x => ({metric: x.metric, op: x.op, value: +x.value, lookback_days: +x.lookback_days})) : [],
    streak: {enabled: f.streak.on, metric: f.streak.metric, min_count: +f.streak.min_count || 1, granularity: f.streak.granularity},
    level_up: f.levelup.on ? {steps: +f.levelup.steps} : null,
    sow_routing: f.content_type === 'both' && f.sow.on ? {enabled: true, basis: f.sow.basis, video: {conditions: condOut(f.sow.video)}, live: {conditions: condOut(f.sow.live)}} : null,
    merchants: f.content_type === 'video' && !f.ps_only && !f.ps_exclude ? f.merchants : [], product_strategy_only: video && f.ps_only, product_strategy_exclude: video && f.ps_exclude};
  if (f.daily.on) c.daily_reward = {metric: f.daily.metric, tiers: f.daily.tiers};
  else Object.assign(c, {poi_ownership_mode: f.poi.on, order_threshold: f.poi.threshold, target_region: f.poi.region, require_city_match: f.poi.city, rank_by: {metric: f.rank.metric, mode: f.rank.mode},
    prize: f.tiered && !f.poi.on ? {mode: 'tiered', tiers: f.tiers.map(t => ({label: t.label, min_value: t.min_value, max_value: t.max_value, quota: t.quota, prize_amount: t.prize_amount, prize_label: t.prize_label, levels: t.levels, conditions: condOut(t.conditions), allowed_creators: t.allowed}))}
      : {mode: 'flat', quota: f.quota, prize_amount: f.prize_amount, prize_label: f.prize_label}});
  return {name: f.name, icon: f.icon, status: f.status, period_type: f.period_type, industries: f.industries, start_date: f.start_date, end_date: f.end_date,
    title_main: f.title_main, title_accent: f.title_accent, description: f.description, config: c};
}
const fin = (path, v, type = 'text', extra = '') => `<input type="${type}" data-f="${path}"${type === 'number' ? ' data-t="num" min="0" inputmode="decimal"' : ''} value="${esc(v ?? '')}"${extra}>`;
const fsel = (path, L, v, extra = '') => `<select data-f="${path}"${extra}>${opts(L, v)}</select>`;
const fck = (path, on, text, redraw = true) => `<label><input type="checkbox" data-f="${path}" data-t="bool"${redraw ? ' data-on="lf"' : ''}${on ? ' checked' : ''}> ${text}</label>`;
const fset = (path, L, cur) => `<span class="checks" data-f="${path}" data-t="set">${L.map(v => `<label><input type="checkbox" value="${esc(v)}"${cur.includes(v) ? ' checked' : ''}> ${esc(v)}</label>`).join('')}</span>`;
// the metric list follows what the program counts; a metric already chosen stays even when it is outside the list
const lbMetrics = (ct, cur) => { const o = st.lbo, L = [...(ct !== 'live' ? o.video : []), ...(ct !== 'video' ? o.live : []), ...o.always]; if (cur && !L.includes(cur)) L.push(cur); return L.map(k => [k, cap(lbm(k))]); };
const crows = (path, L, ct, look) => L.map((x, i) => `<div class="crow">${fsel(`${path}.${i}.metric`, lbMetrics(ct, x.metric), x.metric, ' aria-label="Metric"')}${fsel(`${path}.${i}.op`, st.lbo.ops.map(o => [o, OPW[o]]), x.op, ' aria-label="Comparison"')}${fin(`${path}.${i}.value`, x.value, 'number', ' aria-label="Value"')}${look ? `<label class="lk">in the ${fin(`${path}.${i}.lookback_days`, x.lookback_days, 'number', ' aria-label="Days before the start"')} days before the start</label>` : ''}<button class="btn" data-act="lfdel" data-p="${path}" data-i="${i}">Remove</button></div>`).join('')
  + `<button class="btn" data-act="lfadd" data-p="${path}" data-ct="${ct}"${look ? ' data-kind="look"' : ''}>Add condition</button>`;
function lfForm() {
  const f = st.lf, o = st.lbo, ct = f.content_type;
  const opt = (path, on, title, hint, inner) => `<div class="opt">${fck(path, on, title)}<span class="hint">${hint}</span>${on ? `<div class="in">${inner}</div>` : ''}</div>`;
  const tier = (t, i) => `<div class="tier"><div class="form">
      <label><span>Tier name</span>${fin(`tiers.${i}.label`, t.label, 'text', ' maxlength="60"')}</label><label><span>From value</span>${fin(`tiers.${i}.min_value`, t.min_value, 'number')}</label><label><span>To value, empty = no cap</span>${fin(`tiers.${i}.max_value`, t.max_value, 'number')}</label>
      <label><span>Winner slots</span>${fin(`tiers.${i}.quota`, t.quota, 'number')}</label><label><span>Prize amount (Rp)</span>${fin(`tiers.${i}.prize_amount`, t.prize_amount, 'number')}</label><label><span>Prize label</span>${fin(`tiers.${i}.prize_label`, t.prize_label, 'text', ' maxlength="60" placeholder="Rp50.000"')}</label></div>
    <details${t.levels.length || t.conditions.length || t.allowed.length ? ' open' : ''}><summary>Rules for this tier only</summary><div><span class="muted small">Levels</span><br>${fset(`tiers.${i}.levels`, o.levels, t.levels)}</div><div>${crows(`tiers.${i}.conditions`, t.conditions, ct)}</div>
      <div class="form"><label class="wide"><span>Only these creators, one username per line</span><textarea data-f="tiers.${i}.allowed" data-t="lines" rows="2">${esc(t.allowed.join('\n'))}</textarea></label></div></details>
    <p style="margin:10px 0 0"><button class="btn" data-act="lfdel" data-p="tiers" data-i="${i}">Remove tier</button></p></div>`;
  return `<p class="note">${LB_SAVED}${window.OPS_SAMPLE ? '' : ' The live leaderboard changes when this app is launched on the server.'}</p>
  <fieldset class="fs"><legend>Program</legend><div class="form">
    <label class="wide"><span>Program name</span>${fin('name', f.name, 'text', ' maxlength="120"')}</label>
    <label><span>Status</span>${fsel('status', o.status.map(s => [s, cap(s)]), f.status)}</label>
    <label><span>Period</span>${fsel('period_type', [['monthly', 'Monthly'], ['weekly', 'Weekly'], ['one_time', 'One time']], f.period_type)}</label>
    <label><span>Start date</span>${fin('start_date', f.start_date, 'date')}</label><label><span>End date</span>${fin('end_date', f.end_date, 'date')}</label>
    <label><span>Counts</span>${fsel('content_type', [['video', 'Video'], ['live', 'LIVE'], ['both', 'Video and LIVE']], ct, ' data-on="lf"')}</label>
    ${ct !== 'video' ? `<label><span>Shortest LIVE that counts (hours)</span>${fin('live_hours', f.live_hours, 'number', ' placeholder="Any length"')}</label>` : ''}
    <label><span>Icon</span>${fin('icon', f.icon, 'text', ' maxlength="8"')}</label>
    <div class="wide"><span class="muted small">Industries</span><br>${fset('industries', o.industries, f.industries)}</div>
    <div class="wide"><span class="muted small">Creator levels. None ticked = every level${f.levelup.on ? '. With Level up: the level a creator starts from' : ''}</span><br>${fset('levels', o.levels, f.levels)}</div>
  </div></fieldset>
  <fieldset class="fs"><legend>Text creators see</legend><div class="form">
    <label><span>Title, first part</span>${fin('title_main', f.title_main, 'text', ' maxlength="120"')}</label><label><span>Title, highlighted part</span>${fin('title_accent', f.title_accent, 'text', ' maxlength="120"')}</label>
    <label class="wide"><span>Description</span><textarea data-f="description" rows="2" maxlength="2000">${esc(f.description)}</textarea></label></div></fieldset>
  <fieldset class="fs"><legend>Who can win</legend>
    <div class="opt flat"><label>Conditions</label><span class="hint">A creator must pass every one.</span><div class="in">${crows('conditions', f.conditions, ct)}</div></div>
    ${opt('cohort.on', f.cohort.on, 'New creators only', 'Creators onboarded between two dates.', `<div class="form"><label><span>Onboarded from</span>${fin('cohort.from', f.cohort.from, 'date')}</label><label><span>Onboarded to</span>${fin('cohort.to', f.cohort.to, 'date')}</label></div>
      <p style="margin:10px 0 0">${fck('cohort.ca', f.cohort.ca, 'Only creators recruited by the CA team')}</p>${f.cohort.ca ? `<div class="form" style="margin-top:10px"><label><span>Home province, empty = any</span>${fin('cohort.province', f.cohort.province, 'text', ' maxlength="60"')}</label></div>` : ''}`)}
    ${opt('winback.on', f.winback.on, 'Win-back', 'Judge what the creator did before the program started.', crows('winback.rows', f.winback.rows, ct, true))}
    ${opt('streak.on', f.streak.on, 'Streak', 'The creator must keep a minimum every day or week.', `<div class="crow">${fsel('streak.metric', [['post_count', 'Valid posts'], ['live_valid_sessions', 'Valid LIVE sessions']], f.streak.metric, ' aria-label="Metric"')}<label class="lk">at least ${fin('streak.min_count', f.streak.min_count, 'number', ' aria-label="Minimum"')} every</label>${fsel('streak.granularity', [['week', 'week'], ['day', 'day']], f.streak.granularity, ' aria-label="Every"')}</div>`)}
    ${opt('levelup.on', f.levelup.on, 'Level up', 'The creator must move up from the levels ticked above.', `<div class="crow"><label class="lk">Levels to move up ${fsel('levelup.steps', [1, 2, 3], f.levelup.steps)}</label></div>`)}
    ${ct === 'both' ? opt('sow.on', f.sow.on, 'Video or LIVE per creator', 'Each creator is judged on one channel, decided from their past activity.', `<div class="crow"><label class="lk">Channel decided from ${fsel('sow.basis', [['last_month', 'Last month'], ['last_3_months', 'Last 3 months'], ['this_period', 'This period']], f.sow.basis)}</label></div>
      <p class="muted small" style="margin:0 0 6px">Video creators must pass</p>${crows('sow.video', f.sow.video, 'video')}<p class="muted small" style="margin:12px 0 6px">LIVE creators must pass</p>${crows('sow.live', f.sow.live, 'live')}`) : ''}
    ${ct !== 'live' ? `<div class="opt flat"><label>Places that count</label><div class="in"><span class="checks">${fck('ps_only', f.ps_only, 'Only places on the TikTok direction list')}${fck('ps_exclude', f.ps_exclude, 'Leave out places on the TikTok direction list')}</span>
      ${ct === 'video' && !f.ps_only && !f.ps_exclude ? `<div class="form" style="margin-top:10px"><label class="wide"><span>Only these merchants, one per line. Empty = every merchant</span><textarea data-f="merchants" data-t="lines" rows="3">${esc(f.merchants.join('\n'))}</textarea></label></div>` : ''}</div></div>` : ''}
    ${f.daily.on ? '' : opt('poi.on', f.poi.on, 'Place ownership', 'Winners are decided per place. One flat prize, no ranking.', `<div class="form"><label><span>Orders a place needs</span>${fin('poi.threshold', f.poi.threshold, 'number')}</label><label><span>Region</span>${fsel('poi.region', [['', 'All cities'], ...o.regions.map(r => [r, cap(r)])], f.poi.region, ' data-on="lf"')}</label></div>
      ${f.poi.region ? '' : `<p style="margin:10px 0 0">${fck('poi.city', f.poi.city, 'The creator’s city must match the place’s city', false)}</p>`}`)}
  </fieldset>
  <fieldset class="fs"><legend>Reward</legend>
    ${f.poi.on ? '' : opt('daily.on', f.daily.on, 'Daily reward', 'Pays for every day a creator reaches a count. Replaces ranking and prize slots.', `<div class="crow"><label class="lk">Counted on ${fsel('daily.metric', [['live_valid_sessions', 'Valid LIVE sessions'], ['post_count', 'Valid posts']], f.daily.metric)}</label></div>
      ${f.daily.tiers.map((t, i) => `<div class="crow"><label class="lk">From ${fin(`daily.tiers.${i}.min_count`, t.min_count, 'number', ' aria-label="Count per day"')} a day, pay Rp ${fin(`daily.tiers.${i}.prize_amount`, t.prize_amount, 'number', ' aria-label="Prize amount"')}</label>${fin(`daily.tiers.${i}.label`, t.label, 'text', ' placeholder="Label" aria-label="Label" maxlength="60"')}<button class="btn" data-act="lfdel" data-p="daily.tiers" data-i="${i}">Remove</button></div>`).join('')}<button class="btn" data-act="lfadd" data-p="daily.tiers" data-kind="daily">Add tier</button>`)}
    ${f.daily.on ? '' : `${f.poi.on ? '' : `<div class="opt flat"><label>Ranking</label><div class="in"><div class="crow">${fsel('rank.metric', lbMetrics(ct, f.rank.metric), f.rank.metric, ' data-on="lf" aria-label="Ranked on"')}${fsel('rank.mode', o.fcfs.includes(f.rank.metric) ? [['fcfs', 'First to qualify wins'], ['highest', 'Highest value wins']] : [['highest', 'Highest value wins']], f.rank.mode, ' aria-label="Who wins"')}</div></div></div>`}
    <div class="opt flat"><label>Prize</label>${f.poi.on ? '' : `<span class="hint">${fck('tiered', f.tiered, 'Use prize tiers')}</span>`}<div class="in">${f.tiered && !f.poi.on ? f.tiers.map(tier).join('') + '<button class="btn" data-act="lfadd" data-p="tiers" data-kind="tier">Add tier</button>'
      : `<div class="form"><label><span>Winner slots</span>${fin('quota', f.quota, 'number')}</label><label><span>Prize amount (Rp)</span>${fin('prize_amount', f.prize_amount, 'number')}</label><label><span>Prize label</span>${fin('prize_label', f.prize_label, 'text', ' maxlength="60" placeholder="Rp50.000"')}</label></div>`}</div></div>`}
  </fieldset>
  <h3>The rule in words</h3><ul class="plain" id="lf-prev"></ul>`;
}
// the form's values, back into st.lf: every field names its place with data-f
function lfRead() {
  for (const e of document.querySelectorAll('#dlg [data-f]')) {
    const K = e.dataset.f.split('.'), last = K.pop(), t = e.dataset.t;
    K.reduce((x, k) => x[k], st.lf)[last] = t === 'bool' ? e.checked : t === 'num' ? (e.value === '' ? '' : +e.value) : t === 'lines' ? e.value.split('\n').map(s => s.trim()).filter(Boolean)
      : t === 'set' ? [...e.querySelectorAll('input:checked')].map(x => x.value) : e.value;
  }
}
async function lbFresh() { st.lb = (await api('leaderboard')).programs; if (st.page === 'Leaderboard') lbDraw(); }
function lfPreview() { $('#lf-prev').innerHTML = ruleWords(lfBody(st.lf).config).map(w => `<li>${esc(w)}</li>`).join(''); }
function lfOpen(keep) {
  const b = $('#dlg .dbody'), y = keep && b ? b.scrollTop : 0, a = keep && document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.f : '';
  dlg(st.lf.id ? 'Edit program' : 'New program', st.lf.id ? esc(st.lf.name) : '', lfForm(), '<span class="sp bad" id="lf-err" role="alert"></span><button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="lfsave">Save program</button>');
  $('#dlg .dbody').scrollTop = y; const e = a && $(`#dlg [data-f="${a}"]`); if (e) e.focus();
  lfPreview();
}
async function lbLists() {
  const p = st.lb.find(x => x.id === st.lbp), d = await api(`leaderboard/program/${p.id}/lists`);
  const part = (kind, title, hint, L) => `<h3>${title}</h3><p class="muted small" style="margin:-4px 0 8px">${hint}</p>${L.length ? `<div class="tbl"><table><tbody>${L.map(r => `<tr><td class="who"><b>${esc(r.creator_ref)}</b><span>${esc(r.note || '')}</span></td><td class="n"><button class="link" data-act="lbunlist" data-kind="${kind}" data-id="${r.id}">Remove</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="note">Nobody on this list.</p>'}
    <div class="crow" style="margin-top:8px"><input type="text" id="ls-${kind}" placeholder="Username or name" aria-label="Username or name, ${title}" maxlength="120"><input type="text" id="ln-${kind}" placeholder="Note" aria-label="Note, ${title}" maxlength="300"><button class="btn" data-act="lblist" data-kind="${kind}">Add</button></div>`;
  dlg('Excluded and always eligible', esc(p.name), part('excluded', 'Excluded', 'These creators never win this program.', d.excluded) + part('eligible', 'Always eligible', 'These creators count as eligible even when a condition fails.', d.eligible),
    `<span class="sp">${LB_SAVED}</span><button class="btn" data-act="close">Done</button>`);
}

// ------------------------------------------------------------------ Creator databank
// [field, title, number?, left out of the phone card?]
const BANK_COLS = [['handle', 'Creator'], ['level', 'Level'], ['category', 'Category', 0, 1], ['agency', 'Agency'], ['followers', 'Followers', 1, 1], ['city', 'City', 0, 1], ['activity', 'Activity'], ['linked', 'Linked', 0, 1], ['link_ends', 'Link ends'],
  ['renewal', 'Renewal'], ['valid_posts', 'Valid posts', 1], ['gmv', 'Redeemed GMV', 1], ['live_valid', 'Valid LIVE', 1], ['first_post', 'First valid post', 0, 1], ['bound_cash', 'Bound cash', 1, 1]];
const ACT_TAG = {Active: 'good', Quiet: 'warn', Dormant: 'bad', New: ''};
// activity, counted back from the last day of data, in the same bands as the analysis pages
function activity(last, linked, to) { if (!last) return linked && dayGap(linked, to) <= 14 ? 'New' : 'Dormant'; const n = dayGap(last, to); return n <= 7 ? 'Active' : n <= 13 ? 'Quiet' : 'Dormant'; }
async function bankPage() {
  const d = st.bank = await api(`databank?month=${st.month}&status=${encodeURIComponent(st.bs)}`); st.month = d.month; st.bpage = 0;
  d.cols.push('activity'); d.I = Object.fromEntries(d.cols.map((c, i) => [c, i]));
  for (const r of d.rows) r.push(activity(r[d.I.last_active], r[d.I.linked], d.data_to));
  await needMonths(); if (st.page === 'Creator databank') st.bh ? await creatorLoad() : bankDraw();
}
const endsSoon = (r, I, to) => r[I.link_ends] && dayGap(to, r[I.link_ends]) <= 30 && dayGap(to, r[I.link_ends]) >= 0;
function bankRows() {
  const d = st.bank, I = d.I, q = st.bq.trim().toLowerCase(), s = I[st.bsort];
  const F = {vip: r => r[I.vip], ends: r => endsSoon(r, I, d.data_to), nopost: r => !r[I.valid_posts] && !r[I.live_valid], posted: r => r[I.valid_posts] > 0, cash: r => r[I.bound_cash] > 0,
    Active: r => r[I.activity] === 'Active', Quiet: r => r[I.activity] === 'Quiet', Dormant: r => r[I.activity] === 'Dormant', New: r => r[I.activity] === 'New'}[st.bf];
  return d.rows.filter(r => (!q || (r[I.handle] + ' ' + (r[I.name] || '') + ' ' + (r[I.city] || '')).toLowerCase().includes(q)) && (!st.bl || r[I.level] === st.bl) && (!st.bc || r[I.category] === st.bc) && (!st.ba || (r[I.agency] || 'No agency') === st.ba) && (!F || F(r)))
    .sort((a, b) => { const x = a[s], y = b[s]; return (x == null) - (y == null) || (typeof x === 'number' || typeof y === 'number' ? ((+x || 0) - (+y || 0)) : String(x).localeCompare(String(y))) * st.bdir; });
}
function bankDraw() {
  const d = st.bank, I = d.I, T = d.data_to, rows = bankRows(), per = 50, pages = Math.max(1, Math.ceil(rows.length / per));
  st.bpage = Math.min(st.bpage, pages - 1);
  const uniq = k => [...new Set(d.rows.map(r => r[I[k]]).filter(Boolean))].sort(), page = rows.slice(st.bpage * per, st.bpage * per + per), n = k => d.rows.filter(r => r[I.activity] === k).length;
  const ends = r => { const e = r[I.link_ends]; if (!e) return ''; const g = dayGap(T, e); return g < 0 ? `<span class="tag bad">Ended ${fd(e)}</span>` : g <= 30 ? `<span class="tag warn">${fd(e)} · ${g} d</span>` : fd(e); };
  const cell = {handle: r => `<td class="who"><b>${esc(r[I.handle])}</b><span>${esc(r[I.name] || '')}${r[I.vip] ? ' · VIP' : ''}</span></td>`, linked: r => `<td>${fd(r[I.linked])}</td>`, link_ends: r => `<td>${ends(r)}</td>`,
    activity: r => `<td><span class="tag ${ACT_TAG[r[I.activity]]}">${r[I.activity]}</span></td>`,
    renewal: r => `<td>${r[I.renewal] ? `<span class="tag ${r[I.renewal] === 'Renewed' ? 'good' : ''}">${esc(r[I.renewal])}</span>` : ''}</td>`, gmv: r => `<td class="n">${rpz(r[I.gmv])}</td>`, bound_cash: r => `<td class="n">${rpz(r[I.bound_cash])}</td>`, first_post: r => `<td>${fd(r[I.first_post])}</td>`};
  const soon = d.rows.filter(r => endsSoon(r, I, T)).length;
  $('#main').innerHTML = head('Creator databank', `Every creator on the roster, with what they did in ${fm(d.month)}. Open one to edit them or turn VIP on.`,
      `${st.months ? monthSel(st.months) : ''}${seg('bs', ['Linked', 'Invited', 'Unlinked'].map(s => [s, `${s} ${nf(d.counts[s] || 0)}`]), st.bs)}`,
      `Activity is counted back from ${fd(T)}, the last day of data: Active = a post or a LIVE in the last 7 days, Quiet = 8 to 13 days, Dormant = 14 days or more, New = linked in the last 14 days with nothing yet. Posts and GMV are for ${fm(d.month)}. First valid post is shown for creators linked since the post history starts, 1 October 2026. Phone numbers and emails are not shown.`)
    + `<div class="sum"><span class="big"><span class="lab">${esc(d.status)} creators</span><b>${nf(d.rows.length)}</b></span>
        <span><span class="lab">Active, last 7 days</span><b>${nf(n('Active'))}</b></span><span><span class="lab">Quiet</span><b>${nf(n('Quiet'))}</b></span><span><span class="lab">Dormant</span><b>${nf(n('Dormant'))}</b></span>
        <span><span class="lab">Link ends within 30 days</span><b>${nf(soon)}</b>${soon && st.bf !== 'ends' ? ' <button class="link" data-act="bends">Show</button>' : ''}</span>
        <span><span class="lab">VIP contract</span><b>${nf(d.rows.filter(r => r[I.vip]).length)}</b></span></div>
      <div class="tools"><input type="search" data-on="bq" value="${esc(st.bq)}" placeholder="Search username, name or city" aria-label="Search username, name or city" style="width:240px">
        <select data-on="bl" aria-label="Level">${opts([['', 'All levels'], ...uniq('level')], st.bl)}</select><select data-on="bc" aria-label="Category">${opts([['', 'All categories'], ...uniq('category')], st.bc)}</select>
        <select data-on="ba" aria-label="Agency">${opts([['', 'All agencies'], ...uniq('agency'), 'No agency'], st.ba)}</select>
        <select data-on="bf" aria-label="Show">${opts([['', 'Everyone'], ['Active', 'Active, last 7 days'], ['Quiet', 'Quiet, 8 to 13 days'], ['Dormant', 'Dormant, 14 days or more'], ['New', 'New, nothing yet'], ['posted', 'Valid post this month'], ['nopost', 'No valid post or LIVE this month'], ['ends', 'Link ends within 30 days'], ['vip', 'VIP contract'], ['cash', 'Has bound cash']], st.bf)}</select>
        <span class="sp"></span><span class="muted">${rows.length ? `${nf(st.bpage * per + 1)} to ${nf(Math.min(rows.length, st.bpage * per + per))} of ${nf(rows.length)}` : ''}</span>
        <button class="btn" data-act="bprev"${st.bpage ? '' : ' disabled'}>Previous</button><button class="btn" data-act="bnext"${st.bpage < pages - 1 ? '' : ' disabled'}>Next</button><button class="btn" data-act="bcsv">Download CSV</button></div>
      <div class="tbl">${rows.length ? `<table class="pin"><thead><tr>${BANK_COLS.map(([k, t, num, x]) => `<th class="${num ? 'n' : ''}${x ? ' x' : ''}" aria-sort="${st.bsort === k ? (st.bdir > 0 ? 'ascending' : 'descending') : 'none'}"><button data-act="bsort" data-k="${k}">${t}${st.bsort === k ? (st.bdir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr></thead><tbody>
        ${page.map(r => `<tr class="row" tabindex="0" data-act="bopen" data-h="${esc(r[I.handle])}">${BANK_COLS.map(([k, , num]) => cell[k] ? cell[k](r) : `<td class="${num ? 'n' : ''}">${num ? (r[I[k]] ? nf(r[I[k]]) : dash) : esc(r[I[k]] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table>`
        : `<p class="empty">No ${esc(d.status.toLowerCase())} creator matches this search or filter. <button class="link" data-act="bclear">Clear it</button></p>`}</div>`;
}
// ---------- BD pipeline: the deal list of the BD tables, stage by stage (money in US dollars, as entered there) ----------
const BD_TONE = {Negotiation: 'warn', 'Deal Closed': 'good', 'On Going': 'good'}, us = n => '$' + nf(n);
async function bdPage() { st.bd = await api('bd'); bdDraw(); }
function bdDraw() {
  const d = st.bd, q = st.bdq.trim().toLowerCase(), by = s => d.deals.filter(r => r.stage === s), max = Math.max(1, ...d.stages.map(s => by(s).length));
  const rows = d.deals.filter(r => (!st.bds || r.stage === st.bds) && (!q || [r.brand, r.industry, r.location].join(' ').toLowerCase().includes(q)));
  const open = d.deals.filter(r => d.stages.indexOf(r.stage) < 3).length, run = d.deals.filter(r => r.stage === 'Deal Closed' || r.stage === 'On Going').length, gmv = sumOf(d.deals, r => r.gmv), tg = +(d.targets.find(t => t.key === 'bd_gmv') || {}).value;
  $('#main').innerHTML = head('BD pipeline', 'Brand deals from first contact to done.', '', `The deal list kept in the BD tables, last changed on ${fd(d.as_of)}. Money on this page is in US dollars, as entered there. A deal moves through six stages. GMV, views and orders are filled in once the content is live.`)
    + `<div class="sum"><span class="big"><span class="lab">GMV on deals</span><b>${us(gmv)}</b></span><span><span class="lab">Deals</span><b>${nf(d.deals.length)}</b></span><span><span class="lab">Open</span><b>${nf(open)}</b></span><span><span class="lab">Running</span><b>${nf(run)}</b></span>
        <span><span class="lab">Completed</span><b>${nf(by('Completed').length)}</b></span><span><span class="lab">Orders</span><b>${nf(sumOf(d.deals, r => r.orders))}</b></span><span><span class="lab">Views</span><b>${nf(sumOf(d.deals, r => r.views))}</b></span>
        <span class="say">${tg ? `${pc(gmv, tg)} of the ${us(tg)} BD target. ` : ''}List last changed ${fd(d.as_of)}.</span></div>
      <h3>Stages</h3><div class="tbl"><table><thead><tr><th>Stage</th><th class="n">Deals</th><th>Share of deals</th><th class="n">Creators</th><th class="n">Orders</th><th class="n">GMV</th></tr></thead><tbody>
        ${d.stages.map(s => { const L = by(s), g = sumOf(L, r => r.gmv); return `<tr class="row${st.bds === s ? ' on' : ''}" tabindex="0" data-act="bds" data-v="${esc(st.bds === s ? '' : s)}"><td><b>${esc(s)}</b></td><td class="n">${nf(L.length)}</td><td><span class="sbar"><i style="width:${L.length / max * 100}%"></i></span></td><td class="n">${nf(sumOf(L, r => r.creators))}</td><td class="n">${nf(sumOf(L, r => r.orders))}</td><td class="n">${g ? us(g) : dash}</td></tr>`; }).join('')}</tbody></table></div>
      <h3>${st.bds ? esc(st.bds) : 'All deals'}</h3><div class="tools"><input type="search" data-on="bdq" value="${esc(st.bdq)}" placeholder="Search brand, industry or city" aria-label="Search brand, industry or city">${st.bds ? '<button class="btn" data-act="bds" data-v="">Show all stages</button>' : ''}</div>
      <div class="tbl"><table><thead><tr><th>Brand</th><th>Stage</th><th>Runs</th><th class="n">Creators</th><th class="n">Views</th><th class="n">Orders</th><th class="n">GMV</th></tr></thead><tbody>
        ${rows.map(r => `<tr class="row" tabindex="0" data-act="bdopen" data-id="${esc(r.id)}"><td class="who w"><b>${esc(r.brand)}</b><span>${esc([r.industry, r.location].filter(Boolean).join(' · '))}</span></td><td><span class="tag ${BD_TONE[r.stage] || ''}">${esc(r.stage)}</span></td><td>${r.start_date ? `${fd(r.start_date)} to ${fd(r.end_date)}` : dash}</td><td class="n">${nf(r.creators)}</td><td class="n">${+r.views ? nf(r.views) : dash}</td><td class="n">${+r.orders ? nf(r.orders) : dash}</td><td class="n">${+r.gmv ? us(r.gmv) : dash}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">No deal matches. Clear the search or show all stages.</td></tr>'}</tbody></table></div>
      ${d.merchants.length ? `<h3>Merchant notes for BD</h3><div class="tbl"><table><thead><tr><th>Merchant</th><th class="n">GMV</th><th class="n">Posts</th><th>Coverage</th><th>Sales strength</th><th>Next step for BD</th></tr></thead><tbody>
        ${d.merchants.map(m => `<tr><td class="who w"><b>${esc(m.merchant)}</b><span>${esc([m.industry, m.region].filter(Boolean).join(' · '))}</span></td><td class="n">${us(m.gmv)}</td><td class="n">${nf(m.posts)}</td><td>${esc(m.coverage || '')}</td><td>${esc(m.efficiency || '')}</td><td class="w">${esc(m.direction_bd || '')}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
}
function bdOpen(id) {
  const r = st.bd.deals.find(x => String(x.id) === String(id)), f = (lab, v) => v ? `<tr><td class="muted">${lab}</td><td class="w">${esc(v)}</td></tr>` : ''; if (!r) return;
  dlg(esc(r.brand), esc([r.industry, r.location].filter(Boolean).join(' · ')), `<div class="tbl"><table><tbody>${f('Stage', r.stage)}${f('Status', r.status)}${f('First contact', fd(r.date))}${f('Visit', fd(r.visit_date))}${f('Runs', r.start_date ? `${fd(r.start_date)} to ${fd(r.end_date)}` : '')}${f('Length', r.duration)}
    ${f('Creators', +r.creators ? nf(r.creators) : '')}${f('Scope of work', r.sow)}${f('Views', +r.views ? nf(r.views) : '')}${f('Click rate', +r.ctr ? r.ctr + '%' : '')}${f('Order rate', +r.cvr ? r.cvr + '%' : '')}${f('Orders', +r.orders ? nf(r.orders) : '')}${f('GMV', +r.gmv ? us(r.gmv) : '')}${f('Last changed', fd(r.updated))}</tbody></table></div>`);
}

// ------------------------------------------------------------------ New active rate
async function narPage() { st.nar = await api('new-active'); if (st.page === 'New active rate') narDraw(); }
function narDraw() {
  const d = st.nar, T = d.data_to, W = [7, 14, 30], rows = d.rows.map(r => ({h: r[0], name: r[1], level: r[2], cat: r[3], city: r[4], linked: r[5], first: r[6], gap: r[6] ? dayGap(r[5], r[6]) : null, age: dayGap(r[5], T)}));
  const rate = (L, n) => { const E = L.filter(r => r.age >= n); return E.length ? [E.filter(r => r.gap != null && r.gap <= n).length, E.length] : null; };
  const pct = x => x ? `<span class="bar"><i style="width:${x[0] / x[1] * 100}%"></i></span>${Math.round(x[0] / x[1] * 100)}% <span class="muted small">${nf(x[0])}/${nf(x[1])}</span>` : '<span class="muted">too early</span>';
  const wk = s => { const t = new Date(s + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7); return t.toISOString().slice(0, 10); }, G = new Map();
  for (const r of rows) (G.get(wk(r.linked)) || G.set(wk(r.linked), []).get(wk(r.linked))).push(r);
  const q = st.nq.trim().toLowerCase(), quiet = rows.filter(r => r.gap == null && (!q || (r.h + ' ' + (r.name || '') + ' ' + (r.cat || '')).toLowerCase().includes(q))).sort((a, b) => b.age - a.age), A = W.map(n => rate(rows, n));
  st.narQuiet = quiet;
  $('#main').innerHTML = head('New active rate', 'How fast newly linked creators post their first valid video.', '',
      `Creators linked from ${fd(d.since)}; posts counted to ${fd(T)}. A creator enters a rate only after that many days have passed since linking, so recent weeks show "too early".`)
    + `<div class="sum"><span class="big"><span class="lab">Linked since ${fd(d.since)}</span><b>${nf(rows.length)}</b></span>
        ${W.map((n, i) => `<span><span class="lab">First valid post within ${n} days</span><b>${A[i] ? Math.round(A[i][0] / A[i][1] * 100) + '%' : 'too early'}</b></span>`).join('')}
        <span><span class="lab">No valid post yet</span><b>${nf(rows.filter(r => r.gap == null).length)}</b></span></div>
      <h3>By the week they were linked</h3><div class="tbl" style="max-height:none"><table><thead><tr><th>Week starting</th><th class="n">Linked</th>${W.map(n => `<th>Within ${n} days</th>`).join('')}<th class="n">No valid post yet</th></tr></thead><tbody>
        ${[...G].sort((a, b) => b[0].localeCompare(a[0])).map(([w, L]) => `<tr><td>${fd(w)}</td><td class="n">${nf(L.length)}</td>${W.map(n => `<td>${pct(rate(L, n))}</td>`).join('')}<td class="n">${nf(L.filter(r => r.gap == null).length)}</td></tr>`).join('')}</tbody></table></div>
      <h3>Linked, no valid post yet</h3><div class="tools"><input type="search" data-on="nq" value="${esc(st.nq)}" placeholder="Search username, name or category" aria-label="Search username, name or category" style="width:260px"><span class="sp"></span><span class="muted">${plural(quiet.length, 'creator')}, longest wait first</span><button class="btn" data-act="ncsv">Download CSV</button></div>
      <div class="tbl">${quiet.length ? `<table><thead><tr><th>Creator</th><th>Level</th><th>Category</th><th>City</th><th>Linked</th><th class="n">Days since</th></tr></thead><tbody>${quiet.slice(0, 300).map(r => `<tr><td class="who"><b>${esc(r.h)}</b><span>${esc(r.name || '')}</span></td><td>${esc(r.level || '')}</td><td>${esc(r.cat || '')}</td><td>${esc(r.city || '')}</td><td>${fd(r.linked)}</td><td class="n">${r.age}</td></tr>`).join('')}</tbody></table>${quiet.length > 300 ? `<p class="empty">Showing the first 300 of ${nf(quiet.length)}. The CSV holds all of them.</p>` : ''}` : '<p class="empty">Every creator linked in this window has published a valid post, or none matches the search.</p>'}</div>`;
}

// ------------------------------------------------------------------ Bound cash
async function dealPage() { const d = st.deal = await api('deals?month=' + st.month); st.month = d.month; await needMonths(); if (st.page === 'Creator deals') dealDraw(); }
function dealDraw() {
  const d = st.deal, q = st.dq.trim().toLowerCase(), rows = d.rows.filter(r => !q || (r.handle + ' ' + (r.name || '') + ' ' + (r.agency || '')).toLowerCase().includes(q));
  const linked = d.rows.filter(r => r.status === 'Linked'), active = linked.filter(r => r.valid_posts > 0 || r.live_valid > 0), anySalary = d.rows.some(r => +r.salary > 0);
  $('#main').innerHTML = head('Bound cash', `What was agreed with each creator, next to what they did in ${fm(d.month)}.`, st.months ? monthSel(st.months) : '',
      'Bound cash and salary are the amounts typed in the roster’s deal form. They are not part of the payout run. Active = a valid post or a valid LIVE session in the month.')
    + `<div class="sum"><span class="big"><span class="lab">Bound cash agreed</span><b>${rp(sumOf(d.rows, r => r.bound_cash))}</b></span>
        <span><span class="lab">Creators with a deal</span><b>${nf(d.rows.length)}</b></span><span><span class="lab">Still linked</span><b>${nf(linked.length)}</b></span>
        <span><span class="lab">Active in ${fm(d.month)}</span><b>${nf(active.length)}</b></span><span><span class="lab">Redeemed GMV, ${fm(d.month)}</span><b>${rp(sumOf(d.rows, r => r.gmv))}</b></span>
        ${anySalary ? `<span><span class="lab">Salary a month</span><b>${rp(sumOf(d.rows, r => r.salary))}</b></span>` : '<span class="say">No salary is recorded in the roster yet, so only bound cash is listed.</span>'}</div>
      <div class="tools"><input type="search" data-on="dq" value="${esc(st.dq)}" placeholder="Search creator or agency" aria-label="Search creator or agency" style="width:240px"><span class="sp"></span><button class="btn" data-act="dcsv">Download CSV</button></div>
      <div class="tbl">${rows.length ? `<table class="pin"><thead><tr><th>Creator</th><th class="x">Level</th><th>Agency</th><th>Link status</th><th class="x">Linked</th><th>Link ends</th><th class="n">Bound cash</th>${anySalary ? '<th class="n">Salary</th>' : ''}<th class="n">Valid posts</th><th class="n">Valid LIVE</th><th class="n">Redeemed GMV</th></tr></thead><tbody>
        ${rows.map(r => `<tr class="row" tabindex="0" data-act="bopen" data-h="${esc(r.handle)}"><td class="who"><b>${esc(r.handle)}</b><span>${esc(r.name || '')}</span></td><td>${esc(r.level || '')}</td><td>${esc(r.agency || '')}</td><td><span class="tag ${r.status === 'Linked' ? 'good' : ''}">${esc(r.status || '')}</span></td><td>${fd(r.linked)}</td><td>${fd(r.link_ends)}</td><td class="n"><b>${rpz(r.bound_cash)}</b></td>${anySalary ? `<td class="n">${rpz(r.salary)}</td>` : ''}<td class="n">${r.valid_posts ? nf(r.valid_posts) : dash}</td><td class="n">${r.live_valid ? nf(r.live_valid) : dash}</td><td class="n">${rpz(r.gmv)}</td></tr>`).join('')}</tbody></table>`
        : `<p class="empty">${d.rows.length ? 'No creator matches this search.' : 'No bound cash or salary is recorded in the roster.'}</p>`}</div>`;
}

// ------------------------------------------------------------------ Partner agencies
async function agencyPage() { const d = st.ag = await api('agencies?month=' + st.month); st.month = d.month; await needMonths(); if (st.page === 'Partner agencies') agencyDraw(); }
function agencyDraw() {
  const d = st.ag, A = d.rows.filter(r => r.agency !== 'No agency'), none = d.rows.find(r => r.agency === 'No agency');
  $('#main').innerHTML = head('Partner agencies', `Creators, activity and GMV by agency, ${fm(d.month)}.`, st.months ? monthSel(st.months) : '',
      'The agency is the one set on the roster. Active = linked, with a valid post or a valid LIVE session in the month. Posts, LIVE and GMV count linked creators only.')
    + `<div class="sum"><span class="big"><span class="lab">Agencies</span><b>${nf(A.length)}</b></span>
        <span><span class="lab">Linked creators, with an agency</span><b>${nf(sumOf(A, r => r.linked))}</b></span><span><span class="lab">Active</span><b>${nf(sumOf(A, r => r.active))}</b></span>
        <span><span class="lab">Redeemed GMV</span><b>${rp(sumOf(A, r => r.gmv))}</b></span>${none ? `<span><span class="lab">Linked creators, no agency</span><b>${nf(none.linked)}</b></span>` : ''}</div>
      <div class="tbl">${d.rows.length ? `<table><thead><tr><th>Agency</th><th class="n">On the roster</th><th class="n">Linked</th><th>Active</th><th class="n">Valid posts</th><th class="n">Valid LIVE</th><th class="n">Redeemed GMV</th><th class="n">GMV per linked creator</th><th class="n">Bound cash</th></tr></thead><tbody>
        ${d.rows.map(r => `<tr class="row" tabindex="0" data-act="agopen" data-a="${esc(r.agency)}"><td><b>${esc(r.agency)}</b></td><td class="n">${nf(r.creators)}</td><td class="n">${nf(r.linked)}</td><td>${r.linked ? `<span class="bar"><i style="width:${r.active / r.linked * 100}%"></i></span>${pc(r.active, r.linked)} <span class="muted small">${nf(r.active)}/${nf(r.linked)}</span>` : dash}</td><td class="n">${r.valid_posts ? nf(r.valid_posts) : dash}</td><td class="n">${r.live_valid ? nf(r.live_valid) : dash}</td><td class="n">${rpz(r.gmv)}</td><td class="n">${r.linked ? rpz(r.gmv / r.linked) : dash}</td><td class="n">${rpz(r.bound_cash)}</td></tr>`).join('')}</tbody></table>`
        : '<p class="empty">The roster has no creator yet.</p>'}</div>`;
}

// ------------------------------------------------------------------ Content quality (QC)
const QCS = [['very_good', 'Very Good', 'g1'], ['good', 'Good', 'g2'], ['fair', 'Fair', 'g3'], ['poor', 'Poor', 'g4']];
async function qcPage() { const d = st.qc = await api('qc?month=' + st.qm); st.qm = d.month; d.I = Object.fromEntries(d.cols.map((c, i) => [c, i])); if (st.page === 'Content QC') qcDraw(); }
function qcRows() {
  const d = st.qc, I = d.I, q = st.qq.trim().toLowerCase(), weak = r => r[I.fair] + r[I.poor];
  return d.rows.filter(r => (!q || (r[I.handle] + ' ' + (r[I.name] || '')).toLowerCase().includes(q)) && (st.qf === 'weak' ? weak(r) > 0 : st.qf === 'open' ? r[I.reviewed] < r[I.posts] : st.qf === 'done' ? r[I.reviewed] > 0 : true))
    .sort((a, b) => weak(b) - weak(a) || b[I.posts] - a[I.posts]);
}
function qcDraw() {
  const d = st.qc, I = d.I, m = d.months.find(x => x.month === d.month) || {posts: 0, reviewed: 0}, S = Object.fromEntries(d.status.map(s => [s.status, s.n])), rows = qcRows(), top = Math.max(1, ...d.issues.map(x => x.n));
  const good = (S['Very Good'] || 0) + (S['Good'] || 0), weak = (S['Fair'] || 0) + (S['Poor'] || 0), open = m.posts - m.reviewed;
  const result = r => { const n = r[I.reviewed]; return n ? `<span class="stack">${QCS.map(([k, , c]) => r[I[k]] ? `<i class="${c}" style="width:${r[I[k]] / n * 100}%"></i>` : '').join('')}</span><span class="small">${QCS.filter(([k]) => r[I[k]]).map(([k, t]) => `${nf(r[I[k]])} ${t}`).join(' · ')}</span>` : '<span class="muted">Not reviewed yet</span>'; };
  $('#main').innerHTML = head('Content quality (QC)', `Review results for posts of ${d.month ? fm(d.month) : 'no month'}, by creator.`,
      d.months.length ? `<select data-on="qm" aria-label="Month">${opts(d.months.slice().reverse().map(x => [x.month, `${fm(x.month)} · ${pc(x.reviewed, x.posts) || '0%'} reviewed`]), d.month)}</select>` : '',
      'Reviewers score each post out of 15 in the QC app: hook, selling point, product, call to action, engaging, and video quality. The result is Very Good, Good, Fair or Poor. A post nobody has reviewed carries no result here.')
    + `<div class="sum"><span class="big"><span class="lab">Posts reviewed</span><b>${nf(m.reviewed)} of ${nf(m.posts)}</b></span>
        <span><span class="lab">Very Good or Good</span><b>${pc(good, m.reviewed) || dash}</b></span><span><span class="lab">Fair or Poor</span><b>${pc(weak, m.reviewed) || dash}</b></span>
        <span><span class="lab">Creators with posts</span><b>${nf(d.rows.length)}</b></span><span><span class="lab">Last review saved</span><b>${fd(d.last_review) || dash}</b></span>
        ${open ? `<span class="say">${nf(open)} posts of ${fm(d.month)} are not reviewed yet.${d.months.some(x => x.month > d.month && !x.reviewed) ? ` No post dated after ${fm(d.month)} has a review.` : ''}</span>` : ''}</div>
      <div class="two"><div class="panel"><h3>Most common problems</h3>${d.issues.length ? `<div class="tbl"><table><tbody>${d.issues.map(x => `<tr><td class="w">${esc(x.issue)}</td><td class="n"><span class="bar"><i style="width:${x.n / top * 100}%"></i></span>${nf(x.n)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">No problem is recorded for this month.</p>'}</div>
        <div class="panel"><h3>By industry</h3><div class="tbl"><table><thead><tr><th>Industry</th><th class="n">Posts</th><th class="n">Reviewed</th><th class="n">Fair or Poor</th><th class="n">Average score</th></tr></thead><tbody>
          ${d.industries.map(x => `<tr><td>${esc(x.industry || 'Not set')}</td><td class="n">${nf(x.posts)}</td><td class="n">${nf(x.reviewed)}</td><td class="n">${x.reviewed ? pc(x.weak, x.reviewed) : dash}</td><td class="n">${x.score ?? dash}</td></tr>`).join('')}</tbody></table></div></div></div>
      <h3>By creator</h3><div class="tools"><input type="search" data-on="qq" value="${esc(st.qq)}" placeholder="Search creator" aria-label="Search creator" style="width:240px">
        <select data-on="qf" aria-label="Show">${opts([['', 'Everyone'], ['weak', 'With a Fair or Poor post'], ['done', 'With a reviewed post'], ['open', 'With posts not reviewed yet']], st.qf)}</select>
        <span class="sp"></span><span class="muted">${plural(rows.length, 'creator')}, most Fair or Poor first</span><button class="btn" data-act="qcsv">Download CSV</button></div>
      <div class="tbl">${rows.length ? `<table><thead><tr><th>Creator</th><th class="n">Posts</th><th class="n">Reviewed</th><th>Review result</th><th class="n">Fair or Poor</th><th class="n">Average score</th><th>Most common problem</th><th class="n">High-view posts</th></tr></thead><tbody>
        ${rows.slice(0, 200).map(r => `<tr class="row" tabindex="0" data-act="bopen" data-h="${esc(r[I.handle])}"><td class="who"><b>${esc(r[I.handle])}</b><span>${esc(r[I.name] || '')}</span></td><td class="n">${nf(r[I.posts])}</td><td class="n">${nf(r[I.reviewed])}</td><td>${result(r)}</td><td class="n">${r[I.reviewed] ? pc(r[I.fair] + r[I.poor], r[I.reviewed]) : dash}</td><td class="n">${r[I.score] ?? dash}</td><td class="w">${esc(r[I.issue] || '')}</td><td class="n">${r[I.high_views] ? nf(r[I.high_views]) : dash}</td></tr>`).join('')}</tbody></table>${tail(rows.length, 200, 'creators')}`
        : `<p class="empty">${d.rows.length ? 'No creator matches this search or filter.' : 'No post is in the QC copy for this month.'}</p>`}</div>`;
}

// ------------------------------------------------------------------ Campaign results
async function campPage() { const d = st.camp = await api('campaigns'); if (!d.rows.some(r => r.campaign === st.cp)) st.cp = (d.rows[0] || {}).campaign || ''; await campPick(st.cp); }
async function campPick(name, show) { st.cp = name; st.campD = name ? await api('campaigns/detail?campaign=' + encodeURIComponent(name)) : null; if (st.page !== 'Campaign results') return; campDraw(); if (show) below('.panel'); }
function campDraw() {
  const d = st.camp, q = st.cq.trim().toLowerCase(), rows = d.rows.filter(r => !q || (r.campaign + ' ' + (r.merchant || '') + ' ' + (r.industry || '')).toLowerCase().includes(q)), c = d.rows.find(r => r.campaign === st.cp), D = st.campD;
  $('#main').innerHTML = head('Campaign results', 'Each merchant campaign: creators, videos and sales.', '',
      `Numbers are the campaign exports loaded into the campaign app, last on ${fd(d.as_of)}. They are the totals on the export day and do not move after it. Sales = every order. Redeemed GMV = vouchers used.`)
    + `<div class="sum"><span class="big"><span class="lab">Redeemed GMV</span><b>${rp(sumOf(d.rows, r => r.gmv))}</b></span>
        <span><span class="lab">Campaigns</span><b>${nf(d.rows.length)}</b></span><span><span class="lab">Videos</span><b>${nf(sumOf(d.rows, r => r.videos))}</b></span><span><span class="lab">Videos with a sale</span><b>${nf(sumOf(d.rows, r => r.sold_videos))}</b></span>
        <span><span class="lab">Sales</span><b>${rp(sumOf(d.rows, r => r.sales))}</b></span><span><span class="lab">Orders</span><b>${nf(sumOf(d.rows, r => r.orders))}</b></span>
        <span><span class="lab">Views</span><b>${nf(sumOf(d.rows, r => r.views))}</b></span><span class="say">As exported, last on ${fd(d.as_of)}.</span></div>
      <div class="two"><div><div class="tools"><input type="search" data-on="cq" value="${esc(st.cq)}" placeholder="Search campaign or merchant" aria-label="Search campaign or merchant" style="width:100%"></div>
        <div class="tbl"><table><thead><tr><th>Campaign</th><th class="n">Creators</th><th class="n">Redeemed GMV</th></tr></thead><tbody>
        ${rows.map(r => `<tr class="row${r.campaign === st.cp ? ' on' : ''}" tabindex="0" data-act="cpick" data-c="${esc(r.campaign)}"><td class="who w"><b>${esc(r.campaign)}</b><span>${esc([r.merchants > 1 ? `${r.merchants} merchants` : r.merchant, r.industry, `${fd(r.first_video)} to ${fd(r.last_video)}`].filter(Boolean).join(' · '))}</span></td><td class="n">${nf(r.creators)}</td><td class="n">${rpz(r.gmv)}</td></tr>`).join('') || '<tr><td colspan="3" class="empty">No campaign matches this search.</td></tr>'}</tbody></table></div></div>
      <div class="panel">${c && D ? `${BACK}<h3>${esc(c.campaign)}</h3>
        <div class="sum" style="border:0;padding:0;margin:0 0 4px"><span><span class="lab">Creators</span><b>${nf(c.creators)}</b></span><span><span class="lab">Bound creators</span><b>${nf(c.bound)}</b></span><span><span class="lab">Videos</span><b>${nf(c.videos)}</b></span><span><span class="lab">Videos with a sale</span><b>${nf(c.sold_videos)}</b></span>
          <span><span class="lab">Views</span><b>${nf(c.views)}</b></span><span><span class="lab">Orders</span><b>${nf(c.orders)}</b></span><span><span class="lab">Sales</span><b>${rp(c.sales)}</b></span><span><span class="lab">Redeemed GMV</span><b>${rp(c.gmv)}</b></span></div>
        <h3>By creator</h3><div class="tbl"><table><thead><tr><th>Creator</th><th class="n">Videos</th><th class="n">Views</th><th class="n">Orders</th><th class="n">Sales</th><th class="n">Redeemed GMV</th></tr></thead><tbody>
          ${D.rows.slice(0, 100).map(r => `<tr><td><b>${esc(r.name || '')}</b>${r.bound ? '' : ' <span class="tag">Not bound</span>'}</td><td class="n">${nf(r.videos)}</td><td class="n">${nf(r.views)}</td><td class="n">${r.orders ? nf(r.orders) : dash}</td><td class="n">${rpz(r.sales)}</td><td class="n">${rpz(r.gmv)}</td></tr>`).join('')}</tbody></table>${tail(D.rows.length, 100, 'creators')}</div>
        <h3>By place</h3><div class="tbl"><table><thead><tr><th>Place</th><th class="n">Videos</th><th class="n">Views</th><th class="n">Orders</th><th class="n">Redeemed GMV</th></tr></thead><tbody>
          ${D.places.map(r => `<tr><td class="w">${esc(r.place || 'No place tagged')}</td><td class="n">${nf(r.videos)}</td><td class="n">${nf(r.views)}</td><td class="n">${r.orders ? nf(r.orders) : dash}</td><td class="n">${rpz(r.gmv)}</td></tr>`).join('')}</tbody></table></div>`
        : '<p class="empty">Pick a campaign to see its creators and places.</p>'}</div></div>`;
}

// ------------------------------------------------------------------ Task boards
// a card names a person, not a login: the part of the address before the @
const who = p => p.includes('@') ? p.split('@')[0].split(/[._]/).map(cap).join(' ') : p;
async function boardPage() { st.bd = await api('boards'); if (st.page === 'Team boards') boardDraw(); }
function boardDraw() {
  const d = st.bd, B = d.boards, b = B[Math.min(st.kb, B.length - 1)], today = new Date().toISOString().slice(0, 10), G = Object.fromEntries(d.groups.map(g => [g.id, g.name]));
  if (!b) { $('#main').innerHTML = head('Task boards', 'The team’s boards from Project Tracker.') + '<div class="tbl"><p class="empty">No board is in the copy yet. Create one in Project Tracker, then sync again.</p></div>'; return; }
  const cards = b.columns.flatMap(c => c.cards.map(k => ({...k, col: c.name}))), n = name => cards.filter(k => k.col === name).length, done = /^done$/i, late = cards.filter(k => k.due && k.due < today && !done.test(k.col));
  $('#main').innerHTML = head('Task boards', 'The team’s boards from Project Tracker. Read only here.', B.length > 1 ? seg('kb', B.map((x, i) => [String(i), x.name]), String(st.kb)) : '',
      `Copied from Project Tracker, last changed there on ${fd(d.updated)}. Add or move cards in Project Tracker; they show here after the next sync.`)
    + `<div class="sum"><span class="big"><span class="lab">${esc(b.name)}${G[b.group] ? ` · ${esc(G[b.group])}` : ''}</span><b>${plural(cards.length, 'card')}</b></span>
        ${b.columns.map(c => `<span><span class="lab">${esc(c.name)}</span><b>${nf(n(c.name))}</b></span>`).join('')}<span><span class="lab">Past due, not done</span><b class="${late.length ? 'bad' : ''}">${nf(late.length)}</b></span></div>
      <div class="kan">${b.columns.map(c => `<section aria-label="${esc(c.name)}"><h4>${esc(c.name)} <span>${nf(c.cards.length)}</span></h4>
        ${c.cards.map(k => `<article class="kc"><b>${esc(k.title)}</b>${k.desc ? `<p>${esc(k.desc)}</p>` : ''}<div class="meta">${k.person ? `<span>${esc(who(k.person))}</span>` : ''}${k.due ? `<span class="${k.due < today && !done.test(c.name) ? 'bad' : ''}">${k.due < today && !done.test(c.name) ? 'Was due' : 'Due'} ${fd(k.due)}</span>` : ''}${k.priority ? `<span>${esc(cap(k.priority))} priority</span>` : ''}${k.checks ? `<span>${k.done}/${k.checks} steps</span>` : ''}${k.comments ? `<span>${plural(k.comments, 'comment')}</span>` : ''}${k.labels.map(l => `<span class="tag">${esc(l)}</span>`).join('')}</div></article>`).join('') || '<p class="muted small" style="margin:4px">No card.</p>'}</section>`).join('')}</div>`;
}

// ------------------------------------------------------------------ Activity log
async function logPage() { st.log = (await api('log')).rows; if (st.page === 'Activity log') logDraw(); }
function logDraw() {
  const q = st.lq, rows = st.log.filter(r => !q || r.area === q), areas = [...new Set(st.log.map(r => r.area))];
  const detail = o => o ? Object.entries(o).filter(([k, v]) => k !== 'id' && v != null && v !== '' && typeof v !== 'object').map(([k, v]) => `${k}: ${typeof v === 'number' && Math.abs(v) >= 1000 ? nf(v) : v === true ? 'yes' : v === false ? 'no' : v}`).join(' · ') : '';
  $('#main').innerHTML = head('Activity log', 'Every change saved in this app, newest first.', areas.length > 1 ? seg('lq', [['', 'All'], ...areas.map(a => [a, a])], q) : '',
      'One line per save: VIP contracts, terms and payments, decisions and payout rules, frozen payout runs, creator details, and leaderboard set-up. The app has no login yet, so the log cannot say who made a change. Changes made before 15 December 2026 are not in the log.')
    + `<div class="tbl">${rows.length ? `<table><thead><tr><th>When</th><th>Area</th><th>Change</th><th>On</th><th>Details</th></tr></thead><tbody>
        ${rows.map(r => `<tr><td>${fd(r.at)} ${esc(String(r.at).slice(11, 16))}</td><td>${esc(r.area)}</td><td><b>${esc(r.action)}</b></td><td class="w">${esc(r.target || '')}</td><td class="w muted">${esc(detail(r.detail))}</td></tr>`).join('')}</tbody></table>`
        : '<p class="empty">No change saved yet. Saving a VIP contract, a decision, payout rules, a payout run or a leaderboard program adds a line here.</p>'}</div>`;
}

// ------------------------------------------------------------------ Data map
const MAP = [
  ['Video GMV, sales, orders, redeemed orders, views', 'analytics.stg_video_daily (post level)', 'Summed on the report date. Split by industry and by the TikTok direction list.'],
  ['New posts, valid posts', 'analytics.stg_video_daily', 'Counted on the day the post was published. The latest status decides valid or invalid.'],
  ['TikTok direction', 'ttgo.product_strategy, channel = video', 'Accommodation: every row. Things to Do: the listed top places only. Dining video: brands outside the listed top merchants.'],
  ['A Dining place', 'dbt macro resolve_brand', 'Merchant name and location name resolve to one brand. Other industries use the location id.'],
  ['LIVE sessions, valid sessions, LIVE GMV', 'ttgo.live_content', 'Valid = 2 hours or more, as flagged by the source. LIVE counts as Dining.'],
  ['LIVE brands and products', 'ttgo.live_product', 'Share of each room\'s sales per brand.'],
  ['Roster: link status and dates, city, level, agency, gender, age, content style', 'master_pool.creator_management, agency_map, category_map', 'Bound = link status Linked. Active = bound with a new valid post in the period. Phone numbers and emails are never loaded into a page.'],
  ['Bound cash, salary', 'master_pool.creator_deal', 'Shown on Bound cash and the creator databank. Not part of the payout run.'],
  ['Renewal status', 'creator_databank.renewal_outreach', 'One row per creator.'],
  ['Content review results', 'qc.posts', 'Only posts a reviewer saved count. Posts dated from 1 August 2026.'],
  ['Campaign results', 'campaign_specialist.raw', 'Totals on the export day, per video.'],
  ['BD deals, merchant notes for BD, BD targets', 'bdops.bd_campaigns, ops_merchants, targets', 'The BD list as it stands, in US dollars. Stages are set by hand in the BD app.'],
  ['Task boards', 'tracker.workspace', 'Boards, columns and cards. Read only.'],
  ['Targets and KPI policies', 'dbt_ttls/seeds/*.csv', 'TTLS, level, LIVE and CA targets for November and December 2026.'],
  ['Programs, rules, periods, standings, winners, prizes', 'leaderboard.activations, activation_rules, activation_periods, activation_leaderboard', 'Standings are read as they are. A prize is final once its period is frozen. ' + (window.OPS_SAMPLE ? LB_SAVED : 'Set-up changes stay in the local copy.')],
  ['VIP contracts (SPK)', 'ops.vip_contract', 'Loaded once from the November 2026 payout sheet, tab VIP Creator. Edited in this app from then on.'],
  ['Creator details you edit', 'ops.creator_edit', 'One row per creator and field. It sits on top of the roster, which is never changed. Reset removes it.'],
  ['VIP terms per creator', 'ops.vip_term', 'GMV share and reach, level for salary, what happens on a reject, near miss, currency, payment parts. Min posts and LIVE stay in ops.vip_contract.'],
  ['VIP pay lines', 'ops.vip_pay_line', 'Bonus, allowance and other lines, each with when it is paid.'],
  ['VIP payments', 'ops.vip_payment', 'Each transfer made against a month. Unpaid, partly paid and paid are counted from these.'],
  ['VIP actual numbers, databank metrics', 'ops.creator_month', 'One row per creator, month and line. Written by build/build_core.py.'],
  ['US dollars', 'fixed rate', 'One fixed rupiah rate per dollar, set in dbt_project.yml.'],
];
const SAMPLE_NOTE = ['Acquisition: leads, daily activity, creators we brought in, offer calculator, weekly report', 'Settings: acquisition targets, users and team, rules and defaults, data uploads',
  'Campaigns: LIVE calendar and studio availability; in Find creators the briefs are examples and the creators are real', 'Data: public trends and the new merchant pipeline'];
// How each TikTok GO table on the VPS reaches the app. used = a page reads it; same = the same data reaches the app through another table; none = nothing to show.
const ENGINE = ['same', 'Working table of the leaderboard engine. The app reads the engine’s results, the standings'];
const TTGO = {
  video_content: ['used', 'Through analytics.stg_video_daily, the post-level table built from it'], video_sales: ['used', 'Through analytics.stg_video_daily'],
  live_product: ['used', 'LIVE brands and products'], live_content: ['used', 'LIVE sessions, VIP payout, creator databank'],
  creator_performance_video: ['used', 'Daily creator totals: the checks on this page'], creator_performance_livestream: ['used', 'Daily LIVE totals: the checks on this page'],
  creator_level_log: ['used', 'Levels and level changes'], product_strategy: ['used', 'TikTok direction list'], post_creator_log: ['used', 'Posts that changed owner, on the creator record'],
  creator_merchant_performance_video: ['same', 'Creator by place is added up from posts'], merchant_performance_video: ['same', 'Merchant totals are added up from posts'],
  poi_lookup_video: ['same', 'Place names come with each post'], engine_video_day_post: ENGINE, engine_video_loc: ENGINE, engine_video_post: ENGINE, engine_video_day: ENGINE,
  mv_creator_month: ['same', 'Monthly creator totals. The app adds up its own from posts (ops.creator_month)'], mv_creator_month_merchant: ['same', 'Monthly creator by merchant, added up from posts'],
  creator_merchant_performance_livestream: ['same', 'Creator by brand on LIVE comes from live_product'], merchant_performance_livestream: ['same', 'Brand totals on LIVE come from live_product'],
  v_live_product_detail: ['same', 'A view over live_product'], product_strategy_bak_20261103: ['none', 'Backup copy of product_strategy'], product_strategy_bak_20261008: ['none', 'Backup copy of product_strategy'],
  campaign_sku: ['none', 'Empty on the VPS'], live_content_staging: ['none', 'Loading table, empty'], video_content_staging: ['none', 'Loading table, empty'], video_sales_staging: ['none', 'Loading table, empty'], live_product_staging: ['none', 'Loading table, empty']};
const TTGO_WORD = {used: 'Read by a page', same: 'Same data, another table', none: 'Nothing to show'};
// the other schemas: the page a copied table feeds, or why a table is left out
const SHOWN = {'master_pool.creator_management': 'Creator databank and every creator page', 'master_pool.creator_deal': 'Bound cash', 'master_pool.agency_map': 'Partner agencies', 'master_pool.category_map': 'Creator databank',
  'leaderboard.activations': 'Leaderboard admin', 'leaderboard.activation_rules': 'Leaderboard admin', 'leaderboard.activation_periods': 'Leaderboard admin, Payout run', 'leaderboard.activation_leaderboard': 'Leaderboard admin, Payout run',
  'leaderboard.activation_exclusions': 'Leaderboard admin', 'leaderboard.activation_forced_eligible': 'Leaderboard admin', 'creator_databank.renewal_outreach': 'Creator databank', 'campaign_specialist.raw': 'Campaign results',
  'bdops.bd_campaigns': 'BD pipeline', 'bdops.ops_merchants': 'BD pipeline', 'bdops.targets': 'BD pipeline', 'qc.posts': 'Content quality (QC)', 'tracker.workspace': 'Task boards'};
const LEFT = [[/^crm\./, 'Sales CRM: a separate app, no TikTok GO data'], [/\.(users?|app_user|app_session|sessions|allowed_users|reviewers|audit_logs?|export_log|read_seen|import_log|_prisma_migrations|workspace_history|visits|images)$/, 'Logins, audit and housekeeping: left out on purpose'],
  [/bak_|_bak|_staging$/, 'Backup or loading table'], [/^qc\.assignments$/, 'Which reviewer has which post: stays in the QC app'], [/^public\./, 'A view over master_pool'],
  [/^leaderboard\.homepage_banners$/, 'Banner pictures of the public leaderboard'], [/^leaderboard\.tiktok_go_/, 'The leaderboard’s own copy of TikTok GO sales; the app uses the ttgo tables']];
function coverage(cat) {
  const by = new Map();
  for (const r of cat) {
    const full = r.sch + '.' + r.tbl, t = r.sch === 'ttgo' ? TTGO[r.tbl] : null, left = LEFT.find(x => x[0].test(full));
    const o = r.sch === 'ttgo' ? (t ? {k: t[0], word: TTGO_WORD[t[0]], note: t[1]} : {k: 'gap', word: 'Not covered yet', note: 'New table: not looked at yet'})
      : SHOWN[full] ? {k: 'used', word: 'Shown', note: SHOWN[full]} : r.copied != null ? {k: 'kept', word: 'Copied, not shown', note: left ? left[1] : 'No page uses it yet'}
      : {k: 'none', word: 'Not copied', note: left ? left[1] : +r.est_rows ? 'No page uses it yet' : 'Empty on the VPS'};
    (by.get(r.sch) || by.set(r.sch, []).get(r.sch)).push({...r, ...o});
  }
  return by;
}
async function mapPage() {
  const d = await api('datamap'), b = d.build, f = d.fresh, cov = coverage(d.catalog), T = cov.get('ttgo') || [], n = k => T.filter(r => r.k === k).length;
  if (st.page !== 'Data map') return;
  const list = L => `<div class="tbl" style="max-height:none"><table><thead><tr><th>Table</th><th class="n">Rows on the VPS</th><th>In this app</th><th>How</th></tr></thead><tbody>${L.map(r => `<tr><td><code>${esc(r.tbl)}</code>${r.kind !== 'table' ? ` <span class="muted small">${r.kind}</span>` : ''}</td><td class="n">${+r.est_rows ? nf(r.est_rows) : dash}</td><td><span class="tag ${r.k === 'used' ? 'good' : r.k === 'gap' ? 'bad' : ''}">${r.word}</span></td><td class="w">${esc(r.note)}</td></tr>`).join('')}</tbody></table></div>`;
  $('#main').innerHTML = head('Data map', 'Where each number comes from, and how fresh it is.', '',
      window.OPS_SAMPLE ? 'Sample build: every row is made up. The real app reads a copy of the team database on the computer it runs on.' : 'Everything runs on this computer: a copy of the VPS database plus the local post-level tables. Row counts of VPS tables are the database’s own estimates.')
    + `<div class="sum"><span class="big"><span class="lab">Data to</span><b>${b ? fd(b.last) : fd(f.video_to)}</b></span>
        <span><span class="lab">Built</span><b>${b ? fd(b.built) + ' ' + b.built.slice(11, 16) : 'not built'}</b></span>
        ${b ? `<span><span class="lab">Creators in the data</span><b>${nf(b.creators)}</b></span><span><span class="lab">Places</span><b>${nf(b.places)}</b></span><span><span class="lab">LIVE rooms</span><b>${nf(b.rooms)}</b></span>` : ''}
        <span><span class="lab">Roster last edited</span><b>${fd(f.roster_updated)}</b></span><span><span class="lab">Leaderboard periods to</span><b>${fd(f.leaderboard_to)}</b></span></div>
      <h3>Where each number comes from</h3><div class="tbl" style="max-height:none"><table><thead><tr><th>In the app</th><th>Source</th><th>Rule</th></tr></thead><tbody>${MAP.map(r => `<tr><td class="w">${esc(r[0])}</td><td class="w"><code>${esc(r[1])}</code></td><td class="w">${esc(r[2])}</td></tr>`).join('')}</tbody></table></div>`
    + (T.length ? `<h3>TikTok GO tables on the VPS: ${T.length} in all</h3><p class="note">${n('used')} are read by a page. ${n('same')} hold the same data as a table the app already reads. ${n('none')} are empty or backups.${n('gap') ? ` <b class="bad">${n('gap')} not covered yet.</b>` : ' None is left uncovered.'}</p>${list(T)}
        <h3>Other apps’ tables on the VPS</h3>${[...cov].filter(([s]) => s !== 'ttgo').map(([s, L]) => `<details class="how" style="margin:0 0 8px"><summary>${esc(s)} · ${plural(L.length, 'table')} · ${L.filter(r => r.k === 'used').length} shown</summary><div style="margin-top:8px">${list(L)}</div></details>`).join('')}`
      : '<p class="note">The list of VPS tables is not copied yet. Run sync/sync_from_vps.sh once.</p>')
    + (b ? `<h3>Checks: app totals against the daily creator tables</h3><div class="tbl" style="max-height:none"><table><thead><tr><th>Month</th><th>Line</th><th class="n">Source redeemed GMV</th><th class="n">App redeemed GMV</th><th class="n">Difference</th><th class="n">Source posts or sessions</th><th class="n">App posts or sessions</th></tr></thead><tbody>
        ${b.checks.map(k => { const df = k.app_gmv - k.source_gmv; return `<tr><td>${fm(k.month)}</td><td>${esc(k.line)}</td><td class="n">${rp(k.source_gmv)}</td><td class="n">${rp(k.app_gmv)}</td><td class="n ${Math.abs(df) > Math.max(1000, k.source_gmv * 0.001) ? 'warnc' : 'muted'}">${df < 0 ? '−' : ''}${rp(Math.abs(df))}</td><td class="n">${nf(k.source_posts)}</td><td class="n">${nf(k.app_posts)}</td></tr>`; }).join('')}</tbody></table></div>` : '')
    + (window.OPS_SAMPLE ? '<h3>About this sample</h3><div class="panel"><ul class="plain"><li>Creators, places, brands, programs and every number here are made up.</li><li>Changes to VIP contracts, payout rules, decisions and payout runs last until the page is reloaded. Leaderboard set-up is not saved.</li></ul></div>' : `<h3>What is approximate</h3><div class="panel"><ul class="plain">
        <li>Post-level history on this computer starts 1 October 2026, so the app covers October to ${b ? fd(b.last) : 'now'}.</li>
        <li>In the analysis pages, a merchant's numbers are shared out by each creator's place mix over the whole window. Redeemed orders per place and days with a sale are exact.</li>
        <li>October totals sit 0.1 to 0.5% under the daily creator table: the two source tables differ for a few days.</li>
        ${b ? `<li>Creators never linked and with no post, sale or LIVE are left out (${nf(b.views_left_out)} views).</li>` : ''}
        <li>New posts are counted on the post date, as the weekly TTLS model does, so they differ slightly from the daily creator table.</li>
        <li>VIP: the sheet used TikTok exports. Database numbers can differ per creator; the VIP payout page shows both.</li>
        <li>Campaign results stop on the export day. Content reviews stop when reviewers stop saving them.</li>
        <li>Still on sample data: ${SAMPLE_NOTE.map(esc).join('. ')}.</li></ul></div>`)
    + `<h3>Tables copied from the VPS</h3><div class="tbl" style="max-height:none"><table><thead><tr><th>Table</th><th class="n">Rows copied</th><th>Filter</th><th>Copied on</th></tr></thead><tbody>${d.sync.map(s => `<tr><td><code>${esc(s.tbl)}</code></td><td class="n">${nf(s.rows)}</td><td class="w muted">${esc(s.filter || '')}</td><td>${fd(s.synced_at)} ${esc(String(s.synced_at).slice(11, 16))}</td></tr>`).join('')}</tbody></table></div>
      <h3>Tables this app owns</h3><div class="tbl" style="max-height:none"><table><thead><tr><th>Table</th><th class="n">Rows</th></tr></thead><tbody>${d.app_tables.map(s => `<tr><td><code>ops.${esc(s.tbl)}</code></td><td class="n">${nf(s.rows)}</td></tr>`).join('')}</tbody></table></div>`;
}

// ------------------------------------------------------------------ events
const redraw = {'VIP payout': vipDraw, 'Payout run': runDraw};
const ACT = {
  close: () => $('#dlg').close(), retry: render, up: () => $('.two').scrollIntoView({block: 'start'}), showall: t => { t.previousElementSibling.classList.remove('cut'); t.remove(); },
  vsrc: t => { st.src = t.dataset.v; redraw[st.page](); }, vf: t => { st.vf = t.dataset.v; vipDraw(); }, vclear: () => { st.vq = st.vf = ''; vipDraw(); },
  vopen: t => vipOpen(t.dataset.h), vrules: () => rulesOpen(),
  vadd: () => dlg('Add a VIP creator', 'a new SPK contract', contractForm({}), '<span class="sp">Use the TikTok username, as on the roster.</span><button class="btn primary" data-act="csave">Save contract</button>'),
  csave: t => contractSave(t.dataset.h),
  dsave: async t => { await api('vip/decision', {body: {month: st.month, handle: t.dataset.h, hold: !!$('#d-hold').value, override: $('#d-over').value, note: $('#d-note').value}}); $('#dlg').close(); toast('Decision saved'); await vipPage(); },
  vcsv: () => csv(`vip-payout-${st.month}.csv`, ['Group', 'Username', 'Full name', 'Level', 'Contract end', 'GMV minimum', 'GMV actual', 'Valid posts ACC', 'Dining', 'TTD', 'Invalid', 'LIVE valid', 'Result', 'Monthly fee', 'Transport', 'Due', 'Hold', 'Payout', 'Why', 'Paid', 'Left to pay', 'Payment'],
    vipBuild().map(r => [r.c.grp, r.c.handle, r.c.full_name || '', r.c.level || '', r.c.contract_end || '', +r.c.gmv_min || '', Math.round(r.gmvUsed), r.a.acc, r.a.dining, r.a.ttd, r.a.invalid, r.a.live, r.result, +r.c.fee, +r.c.transport, r.due, r.hold ? 'Yes' : 'No', r.payout, r.why, ...(s => [s.paid, s.left, s.tag[0]])(payState(r.c.handle, r.payout))])),
  radd: () => { rulesRead(); st.rw.extra.push({metric: 'posts', op: '>=', value: 0, grp: ''}); rulesOpen(true); },
  rdel: t => { rulesRead(); st.rw.extra.splice(+t.dataset.i, 1); rulesOpen(true); },
  rreset: () => { st.rw = structuredClone(st.vip.default_rules); rulesOpen(true); },
  rsave: async () => { rulesRead(); st.vip.rules = (await api('vip/rules', {body: st.rw})).rules; $('#dlg').close(); toast('Payout rules saved'); vipDraw(); },
  runview: t => { st.runView = t.dataset.v; runDraw(); },
  runcsv: () => csv(`payout-run-${st.month}.csv`, [...RUN_HEAD, 'Status'], runLines().map(l => [...runCsvRow(l), l.held ? 'On hold' : l.prov ? 'Not frozen yet' : 'Ready'])),
  runget: async t => { const r = await api('payout/run/' + t.dataset.id); csv(`payout-run-${r.month}-frozen-${r.id}.csv`, RUN_HEAD, r.lines.map(runCsvRow)); },
  freeze: () => { const L = runLines().filter(l => !l.held); dlg(`Freeze the ${fm(st.month)} run`, '', `<p>${plural(L.length, 'line')}, ${rp(sumOf(L, l => l.amount))}. Lines on hold are left out. A frozen run is a saved copy: later changes to rules, contracts or data do not alter it.</p><div class="form"><label class="wide"><span>Note, for example who agreed the amounts</span><input type="text" id="f-note" maxlength="300"></label></div>`, '<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="freezeok">Freeze run</button>'); },
  freezeok: async () => { const L = runLines().filter(l => !l.held).map(l => ({...l, basis: l.basis + (l.prov ? ' (period not frozen yet)' : '')})); const r = await api('payout/run', {method: 'POST', body: {month: st.month, lines: L, note: $('#f-note').value}}); $('#dlg').close(); toast(`Run #${r.id} frozen: ${rp(r.total)}`); await runPage(); },
  // leaderboards
  lbpick: t => lbPick(+t.dataset.id, 0, true), lbper: t => lbPick(st.lbp, +t.dataset.v),
  lfnew: () => { st.lf = lfFrom(null); lfOpen(); }, lfedit: () => { st.lf = lfFrom(st.lb.find(x => x.id === st.lbp)); lfOpen(); },
  lfadd: t => { lfRead(); const k = t.dataset.kind, ct = t.dataset.ct || 'both', first = lbMetrics(ct).some(m => m[0] === 'post_count') ? 'post_count' : lbMetrics(ct)[0][0];
    t.dataset.p.split('.').reduce((x, y) => x[y], st.lf).push(k === 'tier' ? {label: '', min_value: 0, max_value: '', quota: 1, prize_amount: '', prize_label: '', levels: [], conditions: [], allowed: []}
      : k === 'daily' ? {min_count: 1, prize_amount: '', label: ''} : k === 'look' ? {metric: first, op: '==', value: 0, lookback_days: 30} : {metric: first, op: '>=', value: '', lookback_days: 30}); lfOpen(true); },
  lfdel: t => { lfRead(); t.dataset.p.split('.').reduce((x, y) => x[y], st.lf).splice(+t.dataset.i, 1); lfOpen(true); },
  lfsave: async () => {
    lfRead(); const f = st.lf, b = lfBody(f), miss = !f.name.trim() ? 'Give the program a name.' : !f.industries.length ? 'Tick at least one industry.' : !f.start_date || !f.end_date ? 'Set the start and end dates.' : f.end_date < f.start_date ? 'The end date is before the start date.' : '';
    $('#lf-err').textContent = miss; if (miss) return;
    let r; try { r = await api('leaderboard/program' + (f.id ? '/' + f.id : ''), {method: f.id ? 'PUT' : 'POST', body: b}); } catch (e) { $('#lf-err').textContent = e.message; return; }
    $('#dlg').close(); st.lbm = b.start_date.slice(0, 7); st.lbp = r.id; toast(f.id ? (r.version ? `Saved as rule version ${r.version}` : 'Saved') : `Program created, status ${b.status}`); await lbPage();
  },
  lbdup: async () => { const r = await api(`leaderboard/program/${st.lbp}/duplicate`, {method: 'POST', body: {}}); st.lbp = r.id; toast('Copy created as a draft'); await lbPage(); },
  lbhide: async t => { await api('leaderboard/program/' + st.lbp, {body: {is_hidden: !!t.dataset.v}}); toast(t.dataset.v ? 'Hidden from creators' : 'Shown to creators'); await lbPage(); },
  lblists: () => lbLists(),
  lblist: async t => { const k = t.dataset.kind; await api(`leaderboard/program/${st.lbp}/lists`, {method: 'POST', body: {kind: k, creator_ref: $('#ls-' + k).value, note: $('#ln-' + k).value}}); await lbLists(); toast('Added'); await lbFresh(); },
  lbunlist: async t => { await api(`leaderboard/lists/${t.dataset.kind}/${t.dataset.id}`, {method: 'DELETE', body: {}}); await lbLists(); toast('Removed'); await lbFresh(); },
  lbdel: () => { const p = st.lb.find(x => x.id === st.lbp), w = sumOf(p.periods, x => x.winners);
    dlg('Delete program', esc(p.name), `<p>This removes the program, its rule versions, ${plural(p.periods.length, 'period')} and ${plural(sumOf(p.periods, x => x.rows), 'standing row')} from this computer.${w ? ` <b>${plural(w, 'winner')} and ${rp(sumOf(p.periods, x => x.prize))} of prizes leave the payout run.</b>` : ''} The live leaderboard is not touched.</p>
      <div class="form"><label class="wide"><span>Type the program name to confirm</span><input type="text" id="del-name" autocomplete="off"></label></div>`, '<span class="sp bad" id="del-err" role="alert"></span><button class="btn" data-act="close">Cancel</button><button class="btn danger" data-act="lbdelok">Delete program</button>'); },
  lbdelok: async () => { try { await api('leaderboard/program/' + st.lbp, {method: 'DELETE', body: {confirm_name: $('#del-name').value}}); } catch (e) { $('#del-err').textContent = e.message; return; } $('#dlg').close(); st.lbp = 0; toast('Program deleted'); await lbPage(); },
  // databank and the pages that open a creator record
  bs: t => { st.bs = t.dataset.v; st.bl = st.bc = st.ba = st.bf = ''; render(); }, bsort: t => { st.bsort === t.dataset.k ? st.bdir = -st.bdir : (st.bsort = t.dataset.k, st.bdir = -1); bankDraw(); },
  bprev: () => { st.bpage--; bankDraw(); }, bnext: () => { st.bpage++; bankDraw(); }, bclear: () => { st.bq = st.bl = st.bc = st.ba = st.bf = ''; bankDraw(); }, bopen: t => bankOpen(t.dataset.h),
  bends: () => { st.bf = 'ends'; st.bsort = 'link_ends'; st.bdir = 1; st.bpage = 0; bankDraw(); },
  bcsv: () => { const d = st.bank; csv(`creator-databank-${d.status.toLowerCase()}-${d.month}.csv`, d.cols, bankRows()); },
  ncsv: () => csv('linked-no-valid-post.csv', ['Username', 'Name', 'Level', 'Category', 'City', 'Linked', 'Days since'], st.narQuiet.map(r => [r.h, r.name || '', r.level || '', r.cat || '', r.city || '', r.linked, r.age])),
  dcsv: () => csv(`bound-cash-${st.deal.month}.csv`, ['Username', 'Name', 'Level', 'Agency', 'Link status', 'Linked', 'Link ends', 'Bound cash', 'Salary', 'Valid posts', 'Valid LIVE', 'Redeemed GMV'], st.deal.rows.map(r => [r.handle, r.name || '', r.level || '', r.agency || '', r.status || '', r.linked || '', r.link_ends || '', +r.bound_cash || 0, +r.salary || 0, +r.valid_posts || 0, +r.live_valid || 0, +r.gmv || 0])),
  agopen: t => { st.ba = t.dataset.a; st.bs = 'Linked'; st.bl = st.bc = st.bf = st.bq = ''; nav('Creator databank'); },
  qcsv: () => { const d = st.qc; csv(`content-qc-${d.month}.csv`, ['Username', 'Name', 'Posts', 'Reviewed', 'Very Good', 'Good', 'Fair', 'Poor', 'Average score', 'High-view posts', 'Most common problem'], qcRows()); },
  cpick: t => campPick(t.dataset.c, true), bds: t => { st.bds = t.dataset.v; bdDraw(); }, bdopen: t => bdOpen(t.dataset.id),
  prof: t => { $('#dlg').close(); parent.postMessage({ttlsGo: ['creator-analyst', 'Creator check', {creator: t.dataset.h}]}, '*'); },
  kb: t => { st.kb = +t.dataset.v; boardDraw(); }, lq: t => { st.lq = t.dataset.v; logDraw(); },
};
const ON = {
  month: t => { st.month = t.value; render(); }, vq: t => { st.vq = t.value; vipDraw(); refocus('vq'); }, vf: t => { st.vf = t.value; vipDraw(); },
  vhold: async t => { const r = vipBuild().find(x => x.c.handle === t.dataset.h); await api('vip/decision', {body: {month: st.month, handle: t.dataset.h, hold: t.checked, override: r.dec.override || '', note: r.dec.note || ''}}); const D = st.vip.decisions, i = D.findIndex(x => x.handle === t.dataset.h); i < 0 ? D.push({handle: t.dataset.h, hold: t.checked}) : D[i].hold = t.checked; vipDraw(); toast(t.checked ? `${t.dataset.h} put on hold` : `${t.dataset.h} released`); },
  runtype: t => { st.runType = t.value; runDraw(); }, runq: t => { st.runQ = t.value; runDraw(); refocus('runq'); },
  lbm: t => { st.lbm = t.value; st.lbp = 0; render(); },
  lbstatus: async t => { try { await api('leaderboard/program/' + st.lbp, {body: {status: t.value}}); } catch (e) { lbDraw(); throw e; } toast('Status set to ' + t.value); await lbPage(); },
  // a tick or pick that opens or closes part of the set-up form: read the form, settle the either-or pairs, draw again
  lf: t => { lfRead(); const f = st.lf, k = t.dataset.f;
    if (k === 'ps_only' && f.ps_only) f.ps_exclude = false; if (k === 'ps_exclude' && f.ps_exclude) f.ps_only = false;
    if (k === 'poi.on' && f.poi.on) f.daily.on = false; if (k === 'daily.on' && f.daily.on) f.poi.on = false;
    if (k === 'daily.on' && f.daily.on && !f.daily.tiers.length) f.daily.tiers.push({min_count: 1, prize_amount: '', label: ''});
    if (k === 'tiered' && f.tiered && !f.tiers.length) f.tiers.push({label: '', min_value: 0, max_value: '', quota: 1, prize_amount: '', prize_label: '', levels: [], conditions: [], allowed: []});
    if (k === 'winback.on' && f.winback.on && !f.winback.rows.length) f.winback.rows.push({metric: 'post_count', op: '==', value: 0, lookback_days: 30});
    if (!st.lbo.fcfs.includes(f.rank.metric)) f.rank.mode = 'highest'; // only a metric that keeps growing can be "first to qualify"
    lfOpen(true); },
  bq: t => { st.bq = t.value; st.bpage = 0; bankDraw(); refocus('bq'); }, bl: t => { st.bl = t.value; st.bpage = 0; bankDraw(); }, bc: t => { st.bc = t.value; st.bpage = 0; bankDraw(); },
  ba: t => { st.ba = t.value; st.bpage = 0; bankDraw(); }, bf: t => { st.bf = t.value; st.bpage = 0; bankDraw(); },
  nq: t => { st.nq = t.value; narDraw(); refocus('nq'); }, dq: t => { st.dq = t.value; dealDraw(); refocus('dq'); },
  qm: t => { st.qm = t.value; render(); }, qq: t => { st.qq = t.value; qcDraw(); refocus('qq'); }, qf: t => { st.qf = t.value; qcDraw(); }, cq: t => { st.cq = t.value; campDraw(); refocus('cq'); }, bdq: t => { st.bdq = t.value; bdDraw(); refocus('bdq'); },
};
// a redraw replaces the search box: put the cursor back at its end
function refocus(k) { const e = $(`[data-on="${k}"]`); if (e) { e.focus(); e.setSelectionRange(e.value.length, e.value.length); } }
const guard = f => async (...a) => { try { await f(...a); } catch (e) { toast(e.message); } };
document.addEventListener('click', e => { const t = e.target.closest('[data-act]'); if (!t || (t.tagName === 'TR' && e.target.closest('input,label,button,a,select'))) return; guard(ACT[t.dataset.act])(t); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('tr.row')) e.target.click(); });
document.addEventListener('change', e => { const t = e.target.closest('[data-on]'); if (t && t.type !== 'search') guard(ON[t.dataset.on])(t); });
document.addEventListener('input', e => {
  const t = e.target.closest('[data-on]');
  if (t && t.type === 'search') guard(ON[t.dataset.on])(t);
  else if (st.rw && $('#r-prev') && e.target.closest('#dlg')) { rulesRead(); rulesPreview(); }
  else if (st.lf && $('#lf-prev') && e.target.closest('#dlg') && !(t && t.dataset.on === 'lf')) { lfRead(); lfPreview(); }
});
$('#dlg').addEventListener('close', () => { st.rw = st.lf = null; });
// phone: a table turns into a list of cards (styles in ops.html), so each cell carries the name of its column
function cards(root) {
  for (const t of root.querySelectorAll('table:not(.cards)')) {
    const T = [...t.querySelectorAll('thead th')], H = T.map(h => h.textContent.replace(/[▲▼]/g, '').trim()), X = T.map(h => h.classList.contains('x')); if (H.length < 3) continue;
    t.classList.add('cards');
    // a phone list starts with its first 40 cards; the rest is one tap away
    const n = t.tBodies[0] ? t.tBodies[0].rows.length : 0;
    if (n > 40 && matchMedia('(max-width:700px)').matches) { t.classList.add('cut'); t.insertAdjacentHTML('afterend', `<button class="btn showall" data-act="showall">Show all ${nf(n)}</button>`); }
    for (const r of t.tBodies[0] ? t.tBodies[0].rows : []) { let i = 0; for (const c of r.cells) { if (c.colSpan === 1 && H[i] && !r.classList.contains('grp')) { c.dataset.l = H[i]; if (X[i]) c.classList.add('x'); } i += c.colSpan; } }
  }
}
// the sample build copies instead of downloading (see csv()), so its buttons say so
const copyWord = () => { for (const b of document.querySelectorAll('button[data-act$="csv"], button[data-act="runget"]')) if (b.textContent === 'Download CSV') b.textContent = 'Copy CSV'; };
new MutationObserver(() => { cards(document.body); if (window.OPS_SAMPLE) copyWord(); }).observe(document.body, {childList: true, subtree: true});
// the menu picked a page: go there, also from a creator's page of the same menu page (its list is what the menu names)
addEventListener('message', e => { const d = e.data || {}; if (d.ttlsPage && (d.ttlsPage !== st.page || st.bh)) nav(d.ttlsPage);
  if (d.ttlsOpen && d.ttlsOpen.bank) bankOpen(String(d.ttlsOpen.bank)).catch(x => toast(window.OPS_SAMPLE ? 'This record is not in the sample.' : x.message)); });
// the search shortcut belongs to the frame around the page
addEventListener('keydown', e => { if (parent !== window && (e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); parent.postMessage({ttlsFind: 1}, '*'); } });
addEventListener('hashchange', () => { const p = decodeURIComponent(location.hash.slice(1)); if (p !== st.page) nav(p); });
nav(decodeURIComponent(location.hash.slice(1)));
