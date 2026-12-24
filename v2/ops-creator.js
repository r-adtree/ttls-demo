'use strict';
// Creator databank, one creator as a full page: edit the details, switch VIP on, set the creator's own VIP terms and pay lines,
// and record payments. Loaded after ops.js, which holds the pay rule (evalVip) and the VIP list.
// Saves go through the local API (api.py). In the sample build they go to data/sample-api.js and last until the page reloads.

const enc = encodeURIComponent;
const GRP_OF = {'Accommodation': 'Accommodation VIP', 'Dining SV': 'Dining SV VIP', 'Dining LS': 'Dining LS VIP', 'Things To Do': 'Things to Do VIP'};
const WHEN = [['met', 'When every target is met'], ['always', 'Always'], ['rejected', 'When rejected'], ['gmv_over', 'When GMV reaches a % of target']];
// the fields a person can change: [section, field, label, kind]. Posts, GMV and LIVE come from TikTok GO and are not edited.
const EF = [['Profile', 'display_name', 'Name', 'text'], ['Profile', 'creator_level', 'Level', 'level'], ['Profile', 'category', 'Category', 'cat'], ['Profile', 'followers', 'Followers', 'num'],
  ['Profile', 'city', 'City', 'text'], ['Profile', 'province', 'Province', 'text'], ['Profile', 'gender', 'Gender', ['', 'Perempuan', 'Laki-Laki']], ['Profile', 'age_group', 'Age group', 'text'],
  ['Profile', 'visual_style', 'Visual style', 'text'], ['Profile', 'content_persona', 'Content persona', 'text'],
  ['Link and agency', 'agency', 'Agency', 'text'], ['Link and agency', 'linked_date', 'Linked', 'date'], ['Link and agency', 'unlinked_date', 'Link ends', 'date'], ['Link and agency', 'assigned_to', 'Assigned to', 'text'],
  ['Renewal', 'renewal', 'Renewal', ['', 'Not started', 'Searching contact', 'Contacted', 'Will continue', 'Renewed', 'No response', "Won't continue"]], ['Renewal', 'last_contact', 'Last contact', 'date'], ['Renewal', 'renewed_until', 'Renewed until', 'date'],
  ['Deal', 'bound_cash', 'Bound cash (Rp)', 'num'], ['Deal', 'salary', 'Salary (Rp)', 'num'], ['Deal', 'sow', 'Scope of work', 'area'], ['Deal', 'requirement', 'Requirement', 'area'],
  ['Deal', 'additional_benefit_detail', 'Benefit', 'area'], ['Deal', 'notes', 'Notes', 'area']];
const EXT = ['renewal', 'assigned_to', 'last_contact', 'renewed_until']; // these four live in the renewal list, not in the profile

// starting terms by VIP group. "Save as the starting terms" on the VIP tab replaces these with the team's own (rules.defaults).
const T0 = (o = {}) => ({gmv_reach_pct: 100, share_check: 'info', share_min: 70, min_level_fee: '', reject_pay: 'transport', near_miss: {on: false, gmv_pct: 80, fee_pct: 50},
  ccy: {gmv: 'IDR', fee: 'IDR', transport: 'IDR'}, pay_parts: [{pct: 100, day: ''}], ...o});
const FALLBACK = {
  'Accommodation VIP': {gmv_min: 65e6, fee: 7250000, transport: 750000, t_acc: 15, t_dining: 0, t_ttd: 0, t_posts: 0, t_live: 0, term: T0(), lines: []},
  // Dining SV starts from the example: 50 posts, 5 LIVE sessions, 70% of GMV from dining, target US$100,000. The level and fee are placeholders.
  'Dining SV VIP': {gmv_min: 100000 * FX, fee: 5e6, transport: 750000, t_acc: 0, t_dining: 50, t_ttd: 0, t_posts: 0, t_live: 5, term: T0({share_check: 'required', share_min: 70, min_level_fee: 'Lv.2', ccy: {gmv: 'USD', fee: 'IDR', transport: 'IDR'}}), lines: []},
  'Dining LS VIP': {gmv_min: 42e6, fee: 4e6, transport: 750000, t_acc: 0, t_dining: 7, t_ttd: 0, t_posts: 0, t_live: 16, term: T0(), lines: []},
  'Things to Do VIP': {gmv_min: 56e6, fee: 7250000, transport: 750000, t_acc: 0, t_dining: 0, t_ttd: 13, t_posts: 0, t_live: 0, term: T0(), lines: []},
};
const defaultsFor = g => ({...(FALLBACK[g] || FALLBACK['Accommodation VIP']), ...((st.vip.rules.defaults || {})[g] || {})});
const contractOf = h => st.vip.contracts.find(c => c.handle === h);
const CFIELDS = ['full_name', 'grp', 'level', 'contract_end', 'gmv_min', 'fee', 'transport', 'note', 'active', 't_acc', 't_dining', 't_ttd', 't_posts', 't_live'];
const pick = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k] ?? null]));

// ------------------------------------------------------------------ open, load, draw
async function bankOpen(h) { st.bh = h; st.bt = 'details'; st.back = st.page === 'Creator databank' ? '' : st.page; await nav('Creator databank', true); }
async function creatorLoad() {
  const h = st.bh, [d, v] = await Promise.all([api('creator/' + enc(h)), api('vip?month=' + st.month)]);
  d.off = !d.profile; d.profile ||= {}; d.ext ||= {}; d.edits ||= {}; st.cd = d; st.vip = v; st.month = v.month; st.tf = null; await needMonths(); creatorDraw();
}
function creatorDraw() {
  const d = st.cd, p = d.profile, h = st.bh, c = contractOf(h), vip = !!(c && c.active);
  const tabs = [['details', 'Details'], ...(c ? [['vip', 'VIP terms']] : []), ...(vip ? [['pay', 'Payments']] : []), ['months', 'Performance']];
  if (!tabs.some(t => t[0] === st.bt)) st.bt = 'details';
  $('#main').innerHTML = `<div class="ph cr"><div><button class="link" data-act="cback">‹ Back to ${esc(st.back || 'Creator databank')}</button><h1>${esc(h)}</h1>
      <p>${[p.display_name, p.category, p.creator_level, p.agency].filter(Boolean).map(esc).join(' · ')}${vip ? ' · <span class="tag good">VIP</span>' : ''}</p></div>
      <div class="pt">${parent !== window ? `<button class="btn" data-act="prof" data-h="${esc(h)}">Performance profile</button>` : ''}${st.months ? monthSel(st.months) : ''}${seg('cvip', [['1', 'VIP on'], ['', 'VIP off']], vip ? '1' : '')}</div></div>
    <div class="ctabs">${seg('ctab', tabs, st.bt)}</div><div id="ct" style="margin-top:12px">${({details: ctDetails, vip: ctVip, pay: ctPay, months: ctMonths})[st.bt]()}</div>`;
  if (st.bt === 'vip') { tfDraw(); }
}

// ------------------------------------------------------------------ details tab
const cur = k => EXT.includes(k) ? (st.cd.ext || {})[k] : st.cd.profile[k];
function fieldHtml([, k, lab, kind]) {
  const v = cur(k) ?? '', e = (st.cd.edits || {})[k], id = 'e-' + k, cats = [...new Set([...Object.keys(GRP_OF), ...(st.bank ? st.bank.rows.map(r => r[st.bank.I.category]) : [])].filter(Boolean))];
  const some = L => L.some(o => String(Array.isArray(o) ? o[0] : o) === String(v)) ? L : [...L, v];
  const input = kind === 'text' ? `<input type="text" id="${id}" value="${esc(v)}">` : kind === 'num' ? `<input type="number" id="${id}" min="0" value="${esc(v)}">` : kind === 'date' ? `<input type="date" id="${id}" value="${esc(String(v).slice(0, 10))}">`
    : kind === 'area' ? `<textarea id="${id}" rows="2">${esc(v)}</textarea>` : kind === 'level' ? `<select id="${id}">${opts(some(['', ...st.vip.levels]), v)}</select>` : kind === 'cat' ? `<select id="${id}">${opts(some(['', ...cats]), v)}</select>` : `<select id="${id}">${opts(some(kind), v)}</select>`;
  return `<label${kind === 'area' ? ' class="wide"' : ''}><span>${lab}${e ? ` <span class="tag warn" title="The roster says: ${esc(e.was ?? 'empty')}">edited</span>` : ''}</span>${input}</label>`;
}
function ctDetails() {
  const d = st.cd, p = d.profile, mm = d.months.filter(x => x.month === st.month), S = k => sumOf(mm, x => x[k]), n = Object.keys(d.edits || {}).length, secs = [...new Set(EF.map(f => f[0]))];
  return `<div class="sum"><span class="big"><span class="lab">Redeemed GMV, ${fm(st.month)}</span><b>${rp(S('redemption'))}</b></span><span><span class="lab">Valid posts</span><b>${nf(S('valid_posts'))}</b></span>
      <span><span class="lab">Invalid posts</span><b>${nf(S('invalid_posts'))}</b></span><span><span class="lab">Valid LIVE sessions</span><b>${nf(S('valid_sessions'))}</b></span>
      <span><span class="lab">Link status</span><b>${esc(p.link_status || '')}</b></span></div>
    <p class="note">Posts, GMV and LIVE come from TikTok GO. Edits here stay in this app: the roster is not changed.${window.OPS_SAMPLE ? ' In this sample they last until the page reloads.' : ''}</p>
    ${d.off ? '<p class="empty">Not on the roster, so there are no details to edit. The numbers are under Performance.</p>' : secs.map(s => `<h3>${s}</h3><div class="form al">${EF.filter(f => f[0] === s).map(fieldHtml).join('')}</div>`).join('') + `
    <p class="acts"><button class="btn primary" data-act="cdsave">Save details</button> ${n ? `<button class="btn" data-act="cdreset">Reset ${n} edited ${n === 1 ? 'field' : 'fields'} to the roster</button>` : ''}</p>`}`;
}
async function detailsSave() {
  const out = {};
  for (const f of EF) { const el = $('#e-' + f[1]); if (!el) continue; const v = el.value.trim(); if (v !== String(cur(f[1]) ?? '').slice(0, f[3] === 'date' ? 10 : 1e9)) out[f[1]] = f[3] === 'num' ? (v === '' ? null : +v) : (v || null); }
  if (!Object.keys(out).length) return toast('Nothing changed.');
  await api('creator/' + enc(st.bh) + '/edit', {body: {fields: out}}); toast('Details saved'); await creatorLoad();
}

// ------------------------------------------------------------------ VIP terms tab
// rupiah is what is kept; a USD field shows it divided by the fixed rate
const fval = (idr, ccy) => idr == null || idr === '' ? '' : ccy === 'USD' ? Math.round(idr / FX * 100) / 100 : Math.round(idr);
const mon = (id, idr, ccy) => `<span class="mny"><input type="number" class="mn" id="${id}" min="0" step="any" data-ccy="${ccy}" value="${esc(fval(idr, ccy))}" aria-label="Amount"><select class="mc" id="${id}-c" aria-label="Currency">${opts(['IDR', 'USD'], ccy)}</select></span>`;
const idrOf = e => !e || e.value === '' ? null : e.dataset.ccy === 'USD' ? Math.round(+e.value * FX) : +e.value;
function tfInit() {
  const h = st.bh, c = contractOf(h), R = st.vip.rules, own = (st.vip.terms || []).find(x => x.handle === h);
  // no own terms yet: start from what the payout rules do today, so saving them changes nothing
  const t = own ? structuredClone(own) : T0({share_check: R.share_check, share_min: R.share_min, near_miss: {...R.partial}, reject_pay: R.notmet_levels.includes(c.level) || !c.gmv_min ? 'transport' : 'nothing'});
  st.tf = {c: pick(c, CFIELDS), t, own: !!own, lines: structuredClone((st.vip.pay_lines || []).filter(l => l.handle === h))};
}
function ctVip() {
  if (!contractOf(st.bh)) return '<p class="empty">Turn VIP on to set terms.</p>';
  if (!st.tf) tfInit();
  return `<p class="note">${st.tf.own ? 'Own terms: they replace the payout rules for this creator.' : 'On the payout rules. Save terms to give this creator their own.'}</p>
    <div class="sum" id="tf-prev"></div><div id="tf"></div>`;
}
function tfDraw() {
  const {c, t, lines} = st.tf, lab = (txt, inner, wide) => `<label${wide ? ` class="${wide === true ? 'wide' : wide}"` : ''}><span>${txt}</span>${inner}</label>`, num = (id, v) => `<input type="number" id="${id}" min="0" value="${esc(v ?? 0)}">`;
  const sum = sumOf(t.pay_parts, p => p.pct), rule = (b, inner) => `<div class="rule"><b>${b}</b>${inner}</div>`;
  $('#tf').innerHTML = `
    <h3>Contract</h3><div class="form al">${lab('VIP group', `<select id="f-grp">${opts(st.vip.groups, c.grp)}</select>`)}${lab('Level', `<select id="f-level">${opts(st.vip.levels, c.level)}</select>`)}
      ${lab('Contract end', `<input type="date" id="f-contract_end" value="${esc(c.contract_end || '')}">`)}${lab('Note', `<input type="text" id="f-note" value="${esc(c.note || '')}">`)}</div>
    <h3>What they must reach each month</h3><p class="note">0 or empty is not checked.</p><div class="form al">
      ${lab('Posts, Accommodation', num('f-t_acc', c.t_acc))}${lab('Posts, Dining', num('f-t_dining', c.t_dining))}${lab('Posts, Things to Do', num('f-t_ttd', c.t_ttd))}${lab('Posts, any industry', num('f-t_posts', c.t_posts))}
      ${lab('LIVE sessions', num('f-t_live', c.t_live))}${lab('GMV target', mon('f-gmv_min', c.gmv_min, t.ccy.gmv))}${lab('<span title="Share of the GMV target that counts as reached">GMV must reach, %</span>', num('f-gmv_reach_pct', t.gmv_reach_pct))}
      ${lab('<span title="How much of the GMV must come from the creator’s own industry">Share from own industry</span>', `<select id="f-share_check">${opts([['off', 'Not used'], ['info', 'Shown only'], ['required', 'Must reach minimum']], t.share_check)}</select>`)}${lab('Share minimum, %', num('f-share_min', t.share_min))}</div>
    <h3>Who gets the salary</h3><div class="form al">
      ${lab('Lowest level for salary', `<select id="f-min_level_fee">${opts([['', 'Any level'], ...st.vip.levels], t.min_level_fee)}</select>`)}
      ${lab('If not eligible or missed', `<select id="f-reject_pay">${opts([['transport', 'Auto reject, pay transport only'], ['nothing', 'Auto reject, pay nothing'], ['hold', 'Hold for review']], t.reject_pay)}</select>`, 's2')}</div>
    ${rule('Near miss', `<label><input type="checkbox" id="f-nm_on"${t.near_miss.on ? ' checked' : ''}> When GMV reaches</label><label><input type="number" id="f-nm_gmv" min="0" max="100" value="${t.near_miss.gmv_pct}"> % of the target, pay</label><label><input type="number" id="f-nm_fee" min="0" max="100" value="${t.near_miss.fee_pct}"> % of the salary</label>`)}
    <h3>What we pay</h3>
    ${rule('Salary', `${mon('f-fee', c.fee, t.ccy.fee)}<span class="muted small">When every target is met</span>`)}
    ${rule('Transport', `${mon('f-transport', c.transport, t.ccy.transport)}<span class="muted small">When met, and when rejected if set to pay transport only</span>`)}
    ${lines.map((l, i) => `<div class="rule ln"><b><select class="l-kind" aria-label="Kind">${opts(['Bonus', 'Allowance', 'Other'], l.kind)}</select></b><input type="text" class="l-label" placeholder="Name" value="${esc(l.label || '')}" aria-label="Name" style="width:150px">${mon('l-amt-' + i, l.amount, l.ccy)}
      <select class="l-when" aria-label="Paid when">${opts(WHEN, l.when)}</select>${l.when === 'gmv_over' ? `<label><input type="number" class="l-over" min="0" value="${esc(l.over_pct ?? 100)}"> % of target</label>` : ''}
      <select class="l-repeat" aria-label="Repeat">${opts([['monthly', 'Every month'], ['once', 'One month only']], l.repeat)}</select>${l.repeat === 'once' ? `<input type="month" class="l-month" value="${esc(l.month || st.month)}" aria-label="Month">` : ''}
      <button class="btn" data-act="tladd" data-v="del" data-i="${i}">Remove</button></div>`).join('')}
    <div class="rule"><button class="btn" data-act="tladd">Add a pay line</button><span class="muted small">Bonus, allowance or anything else.</span></div>
    <h3>How it is paid</h3>
    ${rule('Presets', ['100', '50,50', '30,70'].map(v => `<button class="btn" data-act="tppre" data-v="${v}">${v === '100' ? 'Full payment' : '2 parts, ' + v.replace(',', ' / ')}</button>`).join(''))}
    ${t.pay_parts.map((p, i) => `<div class="rule pr-row"><b>Part ${i + 1}</b><label><input type="number" class="p-pct" min="1" max="100" value="${p.pct}"> %</label><label>on day <input type="number" class="p-day" min="1" max="31" value="${esc(p.day || '')}"> of the next month</label>${t.pay_parts.length > 1 ? `<button class="btn" data-act="tpdel" data-i="${i}">Remove</button>` : ''}</div>`).join('')}
    <div class="rule"><button class="btn" data-act="tpadd">Add a part</button><span class="${sum === 100 ? 'muted' : 'bad'}">${sum}% in total${sum === 100 ? '' : ', it must be 100%'}</span></div>
    <p class="acts"><button class="btn primary" data-act="tfsave">Save terms</button> <button class="btn" data-act="tfdefault" title="A creator who is switched to VIP in this group starts from these terms">Make default for ${esc(c.grp)}</button> ${st.tf.own ? '<button class="btn" data-act="tfclear">Back to the payout rules</button>' : ''}</p>`;
  tfPreview();
}
// the form to the draft. A money box keeps the rupiah, so changing a currency changes only how the number is shown.
function tfRead() {
  const T = st.tf; if (!T || !$('#tf .form')) return;
  const v = id => $('#' + id).value, n = id => +v(id) || 0, {c, t} = T;
  c.grp = v('f-grp'); c.level = v('f-level'); c.contract_end = v('f-contract_end') || null; c.note = v('f-note');
  for (const k of ['t_acc', 't_dining', 't_ttd', 't_posts', 't_live']) c[k] = n('f-' + k);
  c.gmv_min = idrOf($('#f-gmv_min')); c.fee = idrOf($('#f-fee')) || 0; c.transport = idrOf($('#f-transport')) || 0;
  t.ccy = {gmv: v('f-gmv_min-c'), fee: v('f-fee-c'), transport: v('f-transport-c')};
  Object.assign(t, {gmv_reach_pct: n('f-gmv_reach_pct'), share_check: v('f-share_check'), share_min: n('f-share_min'), min_level_fee: v('f-min_level_fee'), reject_pay: v('f-reject_pay'), near_miss: {on: $('#f-nm_on').checked, gmv_pct: n('f-nm_gmv'), fee_pct: n('f-nm_fee')}});
  T.lines = [...document.querySelectorAll('#tf .ln')].map(r => ({kind: $('.l-kind', r).value, label: $('.l-label', r).value.trim(), amount: idrOf($('.mn', r)) || 0, ccy: $('.mc', r).value, when: $('.l-when', r).value,
    over_pct: $('.l-over', r) ? +$('.l-over', r).value || 0 : null, repeat: $('.l-repeat', r).value, month: $('.l-month', r) ? $('.l-month', r).value : null}));
  t.pay_parts = [...document.querySelectorAll('#tf .pr-row')].map(r => ({pct: +$('.p-pct', r).value || 0, day: +$('.p-day', r).value || ''}));
}
// the numbers a month gives a creator, added up the way the VIP list does it
function dbNums(rows, month, grp) {
  const g = (k, f) => sumOf(rows.filter(x => x.month === month && x.line === k), x => x[f]), all = f => sumOf(LINES, k => g(k, f));
  const db = {acc: g('acc', 'valid_posts'), dining: g('dining', 'valid_posts'), ttd: g('ttd', 'valid_posts'), invalid: all('invalid_posts'), live: g('live', 'valid_sessions'), sessions: g('live', 'sessions'), gmv: all('redemption'), sales: all('sales'), orders: all('orders'), redeemed_orders: all('redeemed_orders'), views: all('views')};
  db.share = db.gmv ? sumOf(OWN[grp] || [], k => g(k, 'redemption')) / db.gmv * 100 : null; return db;
}
function tfPreview() {
  const T = st.tf, el = $('#tf-prev'); if (!T || !el) return;
  const {c, t, lines} = T, a = dbNums(st.cd.months, st.month, c.grp), dec = st.vip.decisions.find(x => x.handle === st.bh) || {}, r = evalVip(c, a, st.vip.rules, dec, st.month, t, lines);
  const row = (name, target, val, ok) => `<li>${name}: <b>${val}</b> of ${target} <span class="tag ${ok ? 'good' : 'bad'}">${ok ? 'Pass' : 'Fail'}</span></li>`, ck = [];
  if (c.gmv_min) ck.push(row('Redeemed GMV', money(c.gmv_min * t.gmv_reach_pct / 100, t.ccy.gmv), money(a.gmv, t.ccy.gmv), r.checks.gmv));
  [['Accommodation', 'acc', c.t_acc], ['Dining', 'dining', c.t_dining], ['Things to Do', 'ttd', c.t_ttd]].filter(x => x[2]).forEach(([n, k, tg]) => ck.push(row('Valid posts, ' + n, tg, a[k], a[k] >= tg)));
  if (c.t_posts) ck.push(row('Valid posts, any industry', c.t_posts, a.acc + a.dining + a.ttd, a.acc + a.dining + a.ttd >= c.t_posts));
  if (c.t_live) ck.push(row('Valid LIVE sessions', c.t_live, a.live, a.live >= c.t_live));
  if (t.share_check === 'required' && c.gmv_min) ck.push(row('Share from own industry', t.share_min + '%', a.share == null ? 'none' : Math.round(a.share) + '%', r.checks.share !== false));
  if (t.min_level_fee) ck.push(row('Level', t.min_level_fee + ' or higher', c.level || 'none', !r.low));
  el.innerHTML = `<span class="big"><span class="lab">${fm(st.month)} with these terms</span><b>${rp(r.payout)}</b></span><span><span class="lab">Result</span><b><span class="tag ${RES[r.result]}">${r.result}</span></b></span>
    <span class="say">${esc(r.why)}${r.hold ? '. On hold.' : ''}</span>${ck.length ? `<ul class="plain say">${ck.join('')}</ul>` : ''}`;
}
async function termsSave() {
  tfRead(); const {c, t, lines} = st.tf, h = st.bh, sum = sumOf(t.pay_parts, p => p.pct);
  if (sum !== 100) throw new Error(`The payment parts add up to ${sum}%. They must add up to 100%.`);
  if (lines.some(l => !(l.amount > 0))) throw new Error('Every pay line needs an amount.');
  if (lines.some(l => l.when === 'gmv_over' && !(l.over_pct > 0))) throw new Error('Fill in the % of target for the pay line that is paid on GMV.');
  await api('vip/contract/' + enc(h), {body: {...contractOf(h), ...c, active: contractOf(h).active}});
  await api('vip/term/' + enc(h), {body: {term: t, lines}}); toast('Terms saved'); await creatorLoad();
}
async function vipTurn(h, on) {
  const c = contractOf(h);
  if (c) await api('vip/contract/' + enc(h), {body: {...c, active: on}});
  else if (on) { // first time VIP: a contract and own terms, both from the starting terms of the creator's group
    const p = st.cd.profile, g = GRP_OF[p.category] || st.vip.groups[0], D = defaultsFor(g);
    await api('vip/contract/' + enc(h), {body: {...pick(D, CFIELDS), full_name: p.display_name, grp: g, level: p.creator_level || 'Lv.2', contract_end: null, note: null, active: true}});
    await api('vip/term/' + enc(h), {body: {term: structuredClone(D.term), lines: structuredClone(D.lines)}}); st.bt = 'vip';
  }
  toast(on ? 'VIP on' : 'VIP off. The terms are kept.'); await creatorLoad();
}

// ------------------------------------------------------------------ payments tab
function ctPay() {
  const h = st.bh, r = vipBuild().find(x => x.c.handle === h); if (!r) return '<p class="empty">Turn VIP on to see payments.</p>';
  const ps = payState(h, r.payout), P = (st.vip.payments || []).filter(x => x.handle === h && x.month === st.month).sort((a, b) => a.paid_on.localeCompare(b.paid_on)), parts = r.term ? r.term.pay_parts : [{pct: 100, day: ''}];
  let rest = r.payout, left = ps.paid; const plan = parts.map((p, i) => { const amt = i === parts.length - 1 ? rest : Math.round(r.payout * p.pct / 100); rest -= amt; const x = Math.min(left, amt); left -= x; return {...p, amt, paid: x}; });
  const next = plan.find(p => p.paid < p.amt), today = new Date().toLocaleDateString('en-CA');
  return `<div class="sum"><span class="big"><span class="lab">Payout, ${fm(st.month)}</span><b>${rp(r.payout)}</b></span><span><span class="lab">Paid</span><b>${rp(ps.paid)}</b></span><span><span class="lab">Left to pay</span><b>${rp(ps.left)}</b></span>
      <span><span class="lab">Status</span><b><span class="tag ${ps.tag[1]}">${ps.tag[0]}</span></b></span><span class="say">${esc(r.why)}${r.hold ? '. On hold, so nothing is due until the hold is removed.' : ''}</span></div>
    ${plan.length > 1 ? `<h3>Payment parts</h3><div class="tbl"><table><thead><tr><th>Part</th><th class="n">Share</th><th class="n">Amount</th><th>Planned</th><th>Status</th></tr></thead><tbody>
      ${plan.map((p, i) => `<tr><td>Part ${i + 1}</td><td class="n">${p.pct}%</td><td class="n">${rp(p.amt)}</td><td>${p.day ? 'Day ' + p.day + ' of the next month' : ''}</td><td><span class="tag ${p.paid >= p.amt ? 'good' : p.paid ? 'warn' : ''}">${p.paid >= p.amt ? 'Paid' : p.paid ? 'Partly paid' : 'Not paid'}</span></td></tr>`).join('')}</tbody></table></div>` : ''}
    <h3>Payments made</h3>${P.length ? `<div class="tbl"><table><thead><tr><th>Date</th><th class="n">Amount</th><th>Reference</th><th>Note</th><th></th></tr></thead><tbody>
      ${P.map(x => `<tr><td>${fd(x.paid_on)}</td><td class="n">${rp(x.amount)}</td><td>${esc(x.ref || '')}</td><td>${esc(x.note || '')}</td><td><button class="btn" data-act="cpaydel" data-id="${x.id}">Remove</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="note">No payment recorded for this month.</p>'}
    <h3>Record a payment</h3><div class="form"><label><span>Date</span><input type="date" id="py-date" value="${today}"></label><label><span>Amount (Rp)</span><input type="number" id="py-amt" min="0" step="1000" value="${next ? next.amt - next.paid : ''}"></label>
      <label><span>Reference</span><input type="text" id="py-ref" placeholder="Transfer number"></label><label><span>Note</span><input type="text" id="py-note"></label></div>
    <p style="margin:10px 0 0"><button class="btn primary" data-act="cpay">Record payment</button></p>`;
}
async function paySave() {
  const amount = +$('#py-amt').value, paid_on = $('#py-date').value;
  if (!(amount > 0)) throw new Error('Fill in the amount that was paid.'); if (!paid_on) throw new Error('Pick the date of the payment.');
  await api('vip/payment', {method: 'POST', body: {handle: st.bh, month: st.month, amount, paid_on, ref: $('#py-ref').value.trim(), note: $('#py-note').value.trim()}}); toast('Payment recorded'); await creatorLoad();
}

// ------------------------------------------------------------------ performance tab
function ctMonths() {
  const d = st.cd, mv = d.moved, q = d.qc;
  return `${q && +q.reviewed ? `<p class="note">Content review (QC): ${nf(q.reviewed)} of ${nf(q.posts)} posts reviewed, average score ${q.score} of 15. ${nf(q.good)} Very Good or Good, ${nf(q.weak)} Fair or Poor. Last review ${fd(q.last_review)}.</p>` : ''}${d.months.length ? `<div class="tbl"><table><thead><tr><th>Month</th><th>Line</th><th class="n">Valid posts</th><th class="n">Invalid posts</th><th class="n">Views</th><th class="n">Orders</th><th class="n">Sales</th><th class="n">Redeemed GMV</th><th class="n">Valid LIVE</th></tr></thead><tbody>
      ${d.months.map(x => `<tr><td>${fm(x.month)}</td><td>${LINE_NAME[x.line]}</td><td class="n">${nf(x.valid_posts)}</td><td class="n">${nf(x.invalid_posts)}</td><td class="n">${nf(x.views)}</td><td class="n">${nf(x.orders)}</td><td class="n">${rp(x.sales)}</td><td class="n">${rp(x.redemption)}</td><td class="n">${nf(x.valid_sessions)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">No post, sale or LIVE session in the database for this username since 1 October 2026.</p>'}
    ${mv && (+mv.moved_in || +mv.moved_out) ? `<p class="note">Posts that changed owner: ${nf(mv.moved_in)} moved to this creator, ${nf(mv.moved_out)} moved away.</p>` : ''}
    ${d.levels.length ? `<h3>Level changes</h3><ul class="plain">${d.levels.map(l => `<li>${fd(l.report_date)}: ${esc(l.previous_level || 'none')} to ${esc(l.new_level || '')}</li>`).join('')}</ul>` : ''}`;
}

// ------------------------------------------------------------------ buttons and live preview
Object.assign(ACT, {
  cback: () => { const p = st.back || 'Creator databank'; st.bh = ''; st.back = ''; return nav(p); },
  ctab: t => { st.bt = t.dataset.v; creatorDraw(); },
  // VIP on or off changes who is on the payout list, so it asks first: one stray tap must not add or drop a payout
  cvip: t => { const on = t.dataset.v === '1', c = contractOf(st.bh), now = !!(c && c.active); if (on === now) return;
    const g = c ? c.grp : GRP_OF[st.cd.profile.category] || st.vip.groups[0];
    dlg(on ? 'Turn VIP on?' : 'Turn VIP off?', esc(st.bh), `<p>${on ? (c ? 'This puts the creator back on the VIP payout list with the contract and terms already saved.' : `This adds the creator to the VIP payout list with the starting terms of ${esc(g)}. You can change them next.`) : 'The creator leaves the VIP payout list. The contract and terms are kept.'}</p>`,
      `<button class="btn" data-act="close">Cancel</button><button class="btn primary" data-act="cvipok" data-v="${on ? '1' : ''}">${on ? 'Turn VIP on' : 'Turn VIP off'}</button>`); },
  cvipok: t => { $('#dlg').close(); return vipTurn(st.bh, t.dataset.v === '1'); },
  cdsave: detailsSave, cdreset: async () => { await api('creator/' + enc(st.bh) + '/edit', {method: 'DELETE', body: {}}); toast('Back to the roster values'); await creatorLoad(); },
  tfsave: termsSave,
  tfclear: () => dlg('Back to the payout rules?', esc(st.bh), '<p>This creator’s own terms and pay lines are removed. The contract stays.</p>', '<button class="btn" data-act="close">Cancel</button><button class="btn danger" data-act="tfclearok">Remove own terms</button>'),
  tfclearok: async () => { await api('vip/term/' + enc(st.bh), {method: 'DELETE', body: {}}); $('#dlg').close(); toast('This creator uses the payout rules again'); await creatorLoad(); },
  tfdefault: async () => { tfRead(); const {c, t, lines} = st.tf, R = structuredClone(st.vip.rules); (R.defaults ||= {})[c.grp] = {...pick(c, ['gmv_min', 'fee', 'transport', 't_acc', 't_dining', 't_ttd', 't_posts', 't_live']), term: t, lines};
    await api('vip/rules', {body: R}); st.vip.rules = R; toast(`Default terms saved for ${c.grp}`); },
  tladd: t => { tfRead(); const L = st.tf.lines; t.dataset.v === 'del' ? L.splice(+t.dataset.i, 1) : L.push({kind: 'Bonus', label: '', amount: 0, ccy: st.tf.t.ccy.fee, when: 'met', over_pct: null, repeat: 'monthly', month: null}); tfDraw(); },
  tppre: t => { tfRead(); st.tf.t.pay_parts = t.dataset.v.split(',').map(p => ({pct: +p, day: ''})); tfDraw(); },
  tpadd: () => { tfRead(); st.tf.t.pay_parts.push({pct: 0, day: ''}); tfDraw(); }, tpdel: t => { tfRead(); st.tf.t.pay_parts.splice(+t.dataset.i, 1); tfDraw(); },
  cpay: paySave,
  cpaydel: t => { const x = (st.vip.payments || []).find(p => String(p.id) === t.dataset.id); if (!x) return;
    dlg('Remove this payment?', esc(st.bh), `<p>${rp(x.amount)} on ${fd(x.paid_on)}${x.ref ? ', ' + esc(x.ref) : ''}. The month goes back to what was paid before it.</p>`, `<button class="btn" data-act="close">Cancel</button><button class="btn danger" data-act="cpaydelok" data-id="${x.id}">Remove payment</button>`); },
  cpaydelok: async t => { await api('vip/payment/' + t.dataset.id, {method: 'DELETE', body: {}}); $('#dlg').close(); toast('Payment removed'); await creatorLoad(); },
});
document.addEventListener('input', e => { if (e.target.closest('#tf')) { tfRead(); tfPreview(); } });
// a currency, a "paid when" or a repeat pick changes which boxes show, so the form is drawn again; the group also changes the preview
document.addEventListener('change', e => { const t = e.target; if (!t.closest('#tf')) return; tfRead(); t.matches('.mc, .l-when, .l-repeat') ? tfDraw() : tfPreview(); });
