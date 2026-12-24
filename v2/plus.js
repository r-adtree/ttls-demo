// AdtreeGO One: additions to the analysis pages. Loaded after each page's own script, so everything defined there can be used here.
// 1. forecast ranges set from back-tests  2. Whole funnel  3. Team home  4. forecast by line, accuracy and what-if
// 5. the record of each creator, merchant and LIVE brand: who it is, four facts on record and the rest in groups  6. the creator list and the merchant list, each with a Combined / Video / LIVE switch.
// Numbers come from the same stats() the Summary page uses, so they reconcile.
(function () {
  const inFrame = parent !== window, up = m => { try { if (inFrame) parent.postMessage(m, '*'); } catch {} };
  // the search shortcut belongs to the frame around the page
  addEventListener('keydown', e => { if (inFrame && (e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); up({ttlsFind: 1}); } });
  // A sign on every number card, picked by what its label is about, so one metric looks the same on every page.
  // First match wins. A label none of these fit gets the gauge, so every card in a row has the same shape.
  const SIGN = [[/forecast|chance|on course|pace|miss\b/i, 'trend'], [/target|benchmark|goal/i, 'target'], [/aov|order value|per redeemed order|per order|value per/i, 'tag'], [/gmv|revenue|payout|sales|prize|cash|salary|budget|cost/i, 'cash'],
    [/redeem/i, 'ticket'], [/live|session|viewer|room|studio/i, 'live'], [/order|cvr/i, 'bag'], [/view|click|ctr/i, 'eye'], [/post|video|content/i, 'play'], [/merchant|place|brand|product|deal/i, 'store'],
    [/creator|linked|joined|active|pool|seller|vip|lead|mined|agenc/i, 'people'], [/link|check|match/i, 'link'], [/day|date|data to|week|page/i, 'cal']];
  const sign = () => { if (typeof shIc !== 'function') return;
    for (const k of document.querySelectorAll('.sx-kpi:not([data-ic]), .grid > .kpi:not([data-ic])')) { const l = k.querySelector('.l'), hit = l && !k.querySelector('.kpi-top') && !k.closest('dialog') && (SIGN.find(x => x[0].test(l.textContent)) || [0, 'gauge']);
      k.dataset.ic = hit ? hit[1] : ''; if (hit) { const t = document.createElement('span'); t.className = 'k-ic'; t.setAttribute('aria-hidden', 'true'); t.append(shIc(hit[1], 17)); k.append(t); } } };
  new MutationObserver(sign).observe(document.body, {childList: true, subtree: true}); sign(); // runs again after its own change, finds every card signed, and stops
  if (typeof PAGES === 'undefined' || typeof stats !== 'function') return;
  const SAMPLE = !!window.OPS_SAMPLE, CREATOR = !!PAGES['Creator check'], NAV = {};
  const share = (a, b) => b ? a / b : 0, cnt = (L, f) => { let n = 0; for (const s of L) if (f(s)) n++; return n; };
  const rateTxt = v => v < 0.1 ? xp2(v) : xp1(v), usd = v => '$' + N(v);
  const iso = s => { const [y, m, d] = String(s || '').slice(0, 10).split('-'); return d ? `${+d} ${MON[m - 1]} ${y}` : '-'; }; // a date from the API, as the pages write dates
  const goTo = (app, page, open) => { if (inFrame) up({ttlsGo: [app, page, open || null]}); else if (PAGES[page]) { ui.page = page; render(); } else toast('Open this page from the app menu.'); };
  const lab = (app, page) => (NAV[app + '|' + page] || [page, ''])[0];
  const note = t => h('p', {class: 'xnote'}, t), empty = t => h('p', {class: 'muted small', style: 'padding:0 16px 16px;margin:0'}, t);

  // ================= 1. forecast: the range comes from how far past forecasts at the same distance missed =================
  // Every past day with 4 weeks of history is one test: forecast the next H days from there, compare with what happened.
  const fc0 = fcSeries;
  function backtest(y, cut, H) {
    const out = [];
    for (let t = 27; t + H <= cut; t++) { const f = fc0(y, t, t + 1, H).mu; let act = 0; for (let d = t + 1; d <= t + H; d++) act += y[d]; if (f > 0 && act > 0) out.push({t, f, act, e: act / f - 1}); }
    return out;
  }
  // Tested on the real series (12 variants of the centre, Oct to Dec 2026): none beat the current centre at every distance and a bias
  // correction made it worse, so the centre stays. What changes is the range: at least as wide as 8 in 10 past misses.
  // A series needs sales on 20 of the last 28 days and 8 tests; thinner ones keep the model's own range.
  fcSeries = function (y, cut, s, n) {
    const r = fc0(y, cut, s, n); if (!r.rem) return r;
    let nz = 0; for (let d = Math.max(0, cut - 27); d <= cut; d++) if (y[d] > 0) nz++;
    if (nz < 20) return r;
    const bt = backtest(y, cut, r.rem); if (bt.length < 8) return r;
    const abs = bt.map(x => Math.abs(x.e)).sort((a, b) => a - b), p80 = abs[Math.min(abs.length - 1, Math.floor(0.8 * abs.length))];
    const sd = Math.max(r.sd, p80 * (r.mu - r.mtd) / 1.2816), was = r.sd;
    return Object.assign(r, {sd, lo: Math.max(r.mtd, r.mu - 1.2816 * sd), hi: r.mu + 1.2816 * sd, chance: t => !(t > 0) ? null : 1 - Phi((t - r.mu) / (sd || 1)),
      bt: {n: bt.length, typ: median(abs), p80, bias: bt.reduce((a, x) => a + x.e, 0) / bt.length, wider: sd > was * 1.001, rows: bt}});
  };
  console.assert((() => { const y = Array.from({length: 80}, (_, d) => 100 + (d % 7) * 10), a = fc0(y, 60, 61, 10), b = fcSeries(y, 60, 61, 10); return Math.abs(a.mu - b.mu) < 1e-6 && b.hi - b.lo >= a.hi - a.lo - 1e-6; })(), 'forecast: the centre must not move and the range must not shrink');

  // ================= shared pieces =================
  // total and per-line daily GMV from the same sources as the Summary KPI strip
  function lineSeries(b) {
    const end = MONTHS.at(-1).s + MONTHS.at(-1).n, tot = new Float64Array(end), by = {};
    for (const s of SX.sum.ents(0, b).flatMap(e => e.srcs)) { const A = s.arr.gmv; if (!A) continue; const y = by[s.vert] || (by[s.vert] = new Float64Array(end)); for (let d = 0; d <= b; d++) { const v = A[d] * s.w; y[d] += v; tot[d] += v; } }
    return {tot, by};
  }
  const tgtOk = () => !ui.f.area && !ui.f.vip && !ui.f.type;
  const monthTarget = P => { const T = D.targets[P.m.k]; return T && tgtOk() && !ui.f.lvl ? tSum(T, 'gmv', STREAMS.filter(st => !ui.f.ind || st.ind === ui.f.ind).map(st => st.k), LV) : null; };
  // a list row that opens a page: a figure, what it is, and where it goes
  const lookRow = ([v, text, sub, app, page, tone, open]) => h('button', {type: 'button', class: 'px-row', onclick: () => goTo(app, page, open)}, h('b', {class: tone || ''}, v), h('span', {}, text, sub ? h('small', {}, sub) : null), h('i', {'aria-hidden': 'true'}));

  // ================= 2. Whole funnel =================
  // One chain: each stage, the rate that leads to it, and how much of the GMV change that rate explains.
  // Log-change split: a rate's share of the change is its share of the log change, so the effects add up to the change exactly.
  function chain(title, P, steps, frac) {
    const ok = steps.every(s => s.v > 0 && s.p > 0), G = steps.at(-1).v, Gp = steps.at(-1).p, lg = ok ? Math.log(G / Gp) : 0, [host, tip] = hovHost('px-ch');
    const rows = steps.map((s, i) => { const r = i ? share(s.v, steps[i - 1].v) : s.v, rp = i ? share(s.p, steps[i - 1].p) : s.p;
      return {...s, r, rp, eff: !ok ? null : Math.abs(lg) > 1e-9 ? (G - Gp) * Math.log(r / rp) / lg : G * Math.log(r / rp)}; });
    const mx = Math.max(1, ...rows.map(r => Math.abs(r.eff || 0))), by = rows.filter(r => r.eff != null).sort((a, b) => a.eff - b.eff), lo = by[0], hi = by.at(-1);
    const val = r => r.money ? Rp(r.v) : N(r.v), rtx = r => r.how === 'pct' ? rateTxt(r.r) : r.how === 'money' ? Rp(r.r) : xn1(r.r);
    host.insertBefore(h('div', {class: 'px-sth'}, h('span', {}, 'Stage'), h('span', {}, 'Count'), h('span', {}, 'Rate from the stage before'), h('span', {}, 'Effect on GMV'), h('span', {}, 'Month target')), tip);
    rows.forEach((r, i) => {
      const pace = r.tg > 0 ? r.v / (r.tg * (r.head ? 1 : frac)) : null;
      const el = h('div', {class: 'px-st'},
        h('div', {class: 'px-st-n'}, h('b', {}, r.name), h('small', {}, r.team)),
        h('div', {class: 'px-st-v'}, h('b', {}, val(r)), pchg(r.v, r.p)),
        h('div', {class: 'px-st-r'}, i ? [h('b', {}, rtx(r)), pchg(r.r, r.rp), h('small', {}, r.rate)] : h('small', {}, 'Where the chain starts')),
        h('div', {class: 'px-st-e'}, r.eff == null ? h('small', {}, 'No split') : [h('span', {class: 'px-eb ' + (r.eff >= 0 ? 'up' : 'down')}, h('i', {style: `width:${Math.abs(r.eff) / mx * 100}%`})), h('b', {class: r.eff >= 0 ? 'up' : 'down'}, sgn(r.eff))]),
        h('div', {class: 'px-st-t' + (pace == null ? ' px-none' : '')}, pace == null ? h('small', {}, 'None set') : [h('b', {class: pace >= 1 ? 'up' : pace < 0.8 ? 'down' : ''}, Math.round(pace * 100) + '%'), h('small', {}, r.head ? 'of month target' : 'of target pace')]));
      tipOn(host, tip, el, r.name, [[P.label, val(r)], [P.plabel, r.money ? Rp(r.p) : N(r.p)], i ? [r.rate, `${rtx(r)} (was ${r.how === 'pct' ? rateTxt(r.rp) : r.how === 'money' ? Rp(r.rp) : xn1(r.rp)})`] : null,
        r.eff != null ? ['Effect on GMV', sgn(r.eff)] : null, r.tg > 0 ? ['Month target', r.money ? Rp(r.tg) : N(r.tg)] : null, r.tg > 0 && !r.head ? ['Should be at by now', r.money ? Rp(r.tg * frac) : N(r.tg * frac)] : null, ['Team that moves it', r.team]].filter(Boolean));
      host.insertBefore(el, tip);
    });
    return h('section', {class: 'card sx-card'}, v4head(title, `${P.label} vs ${P.plabel}`),
      h('p', {class: 'px-say'}, h('b', {}, Rp(G)), ' redeemed GMV, ', pchg(G, Gp), ok && hi && lo ? [hi.eff > 0 ? [' Lifted most by ', h('b', {}, hi.say || hi.name.toLowerCase()), ` (${sgn(hi.eff)}).`] : null, lo.eff < 0 ? [' Held back most by ', h('b', {}, lo.say || lo.name.toLowerCase()), ` (${sgn(lo.eff)}).`] : null] : ' Not enough in both periods to split the change.'),
      host, note('Each rate times the stage before gives the next stage. The effects add up to the change in GMV.'));
  }
  // step rates side by side: each line and each level against all video
  function rateMatrix(P, S) {
    const row = (name, x, c) => ({name, c, n: x.n, act: share(x.active, x.n), ppa: share(x.posts, x.active), vpp: share(x.views, x.posts), ctr: share(x.ck, x.views), cvr: share(x.od, x.ck), red: share(x.ro, x.od), aov: share(x.gmv, x.ro), gmv: x.gmv});
    const of = L => { const t = tot(L); return {n: L.length, active: cnt(L, s => s.vAct), posts: t.np, views: t.vw, ck: t.ck, od: t.od, ro: t.ro, gmv: t.gr}; };
    const all = row('All video', of(S)), rows = [all];
    for (const st of STREAMS) if (!st.live && (!ui.f.ind || st.ind === ui.f.ind)) { const x = lineStats(P.a, P.b, st, F); rows.push(row(st.label.replace(' · Video', ''), {n: x.n, active: x.active, posts: x.posts, views: x.views, ck: x.views * x.ctr, od: x.orders, ro: x.ro, gmv: x.gmv}, st.c)); }
    for (const l of LV) { const L = S.filter(s => s.lvl === l); if (L.length) rows.push(row(l, of(L), LVC[l])); }
    const cols = [['act', 'Active', rateTxt], ['ppa', 'Posts per active', xn1], ['vpp', 'Views per post', N], ['ctr', 'Click rate', xp2], ['cvr', 'Order rate', xp2], ['red', 'Redeemed', rateTxt], ['aov', 'Per redeemed order', Rp]];
    const tone = (v, base) => !base || !v ? '' : v >= base * 1.15 ? ' px-hi' : v <= base * 0.85 ? ' px-lo' : '';
    return h('section', {class: 'card sx-card'}, v4head('Where each line and level leaks', P.label),
      h('div', {class: 'tbl', tabindex: '0', role: 'region', 'aria-label': 'Rates by line and level'}, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Group'), h('th', {class: 'n'}, 'Creators'), cols.map(c => h('th', {class: 'n'}, c[1])), h('th', {class: 'n'}, 'Video GMV'))),
        h('tbody', {}, rows.map((r, i) => h('tr', {class: i ? null : 'tot-row'}, h('td', {}, r.c ? chip(r.name, r.c, false) : h('b', {}, r.name)), h('td', {class: 'n'}, N(r.n)), cols.map(c => h('td', {class: 'n' + (i ? tone(r[c[0]], all[c[0]]) : '')}, r[c[0]] ? c[2](r[c[0]]) : '-')), h('td', {class: 'n'}, Rp(r.gmv))))))),
      note('Green is 15% or more above all video, red is 15% or more below. A red cell is the stage to work on for that group.'));
  }
  if (CREATOR) PAGES['Whole funnel'] = () => {
    const P = period(), S = stats(P.a, P.b).filter(F), Sp = stats(P.pa, P.pb).filter(F), t = tot(S), tp = tot(Sp), T = tgtOk() ? D.targets[P.m.k] : null;
    const frac = P.days / P.m.n, lv = ui.f.lvl ? [ui.f.lvl] : LV, vt = {active: 0, posts: 0, ro: 0, gmv: 0};
    if (T) for (const st of STREAMS) if (!st.live && (!ui.f.ind || st.ind === ui.f.ind)) { const x = vT(T, st.k, lv); for (const k in vt) vt[k] += x[k] || 0; }
    const lt = T && !ui.f.lvl && (!ui.f.ind || ui.f.ind === 'Dining') ? lT(T) : {};
    const CA = 'Creator Acquisition', CG = 'Creator Growth', CS = 'Campaign Specialist', LO = 'Live Operator', AE = 'Account Executive', BD = 'Business Development';
    const video = [
      {name: 'Creators in the pool', team: CA, v: S.length, p: Sp.length, say: 'a bigger pool of creators'},
      {name: 'Active on video', team: CG, v: cnt(S, s => s.vAct), p: cnt(Sp, s => s.vAct), how: 'pct', rate: 'of the pool posted', tg: vt.active, head: 1, say: 'the share of creators who post'},
      {name: 'New posts', team: CG, v: t.np, p: tp.np, rate: 'posts per active creator', tg: vt.posts, say: 'posts per active creator'},
      {name: 'Valid posts', team: CS, v: t.nv, p: tp.nv, how: 'pct', rate: 'of new posts are valid', say: 'the share of valid posts'},
      {name: 'Views', team: CG, v: t.vw, p: tp.vw, rate: 'views per valid post', say: 'views per post'},
      {name: 'Clicks (estimate)', team: CS, v: t.ck, p: tp.ck, how: 'pct', rate: 'of views click', say: 'the click rate'},
      {name: 'Orders', team: AE, v: t.od, p: tp.od, how: 'pct', rate: 'of clicks order', say: 'the order rate'},
      {name: 'Redeemed orders', team: AE, v: t.ro, p: tp.ro, how: 'pct', rate: 'of orders are redeemed', tg: vt.ro, say: 'the share of orders redeemed'},
      {name: 'Redeemed GMV, video', team: BD, v: t.gr, p: tp.gr, how: 'money', rate: 'per redeemed order', money: 1, tg: vt.gmv, say: 'value per redeemed order'}];
    const live = [
      {name: 'Creators who do LIVE', team: CA, v: cnt(S, s => s.c.L), p: cnt(Sp, s => s.c.L), say: 'more creators who do LIVE'},
      {name: 'Active on LIVE', team: LO, v: cnt(S, s => s.lAct), p: cnt(Sp, s => s.lAct), how: 'pct', rate: 'went LIVE', say: 'the share who went LIVE'},
      {name: 'Sessions', team: LO, v: t.ses, p: tp.ses, rate: 'sessions per active creator', tg: lt.rooms, say: 'sessions per creator'},
      {name: 'Valid sessions', team: LO, v: t.val, p: tp.val, how: 'pct', rate: 'of sessions are valid', tg: lt.valid, say: 'the share of valid sessions'},
      {name: 'Viewers', team: LO, v: t.vwr, p: tp.vwr, rate: 'viewers per valid session', tg: lt.viewers, say: 'viewers per session'},
      {name: 'Entered the room', team: LO, v: t.en, p: tp.en, how: 'pct', rate: 'of viewers enter', say: 'the share of viewers who enter'},
      {name: 'Orders', team: AE, v: t.lod, p: tp.lod, how: 'pct', rate: 'of those order', say: 'the order rate in the room'},
      {name: 'Redeemed orders', team: AE, v: t.lro, p: tp.lro, how: 'pct', rate: 'of orders are redeemed', tg: lt.ro, say: 'the share of orders redeemed'},
      {name: 'Redeemed GMV, LIVE', team: BD, v: t.lgr, p: tp.lgr, how: 'money', rate: 'per redeemed order', money: 1, tg: lt.gmv, say: 'value per redeemed order'}];
    const B = S.filter(isB), newC = S.filter(s => s.c.join >= P.a && s.c.join <= P.b), g = t.gr + t.lgr, gp = tp.gr + tp.lgr, act = cnt(S, s => s.vAct || s.lAct), od = t.od + t.lod, ro = t.ro + t.lro;
    const people = [['Linked', null, 'on the roster now'], ['Active', s => s.vAct || s.lAct, 'new post or LIVE session'], ['Got an order', s => s.od + s.lod > 0, 'video or LIVE'], ['Order redeemed', s => s.gmv > 0, 'has redeemed GMV'], ['Hit level benchmark', s => hitB(s, P), 'GMV at or above the level’s bar']];
    const fresh = [['Linked in these dates', null, P.label], ['Posted or went LIVE', s => s.np > 0 || s.ses > 0, 'first content'], ['Got an order', s => s.od + s.lod > 0, 'first sale'], ['Order redeemed', s => s.gmv > 0, 'has redeemed GMV']];
    const showV = ui.f.type !== 'LIVE', showL = ui.f.type !== 'Video' && (!ui.f.ind || ui.f.ind === 'Dining') && t.ses + tp.ses > 0;
    return [h('div', {class: 'grid'}, kpi('Redeemed GMV', Rp(g), {d: delta(g, gp), sub: `video ${Rp(t.gr)} · LIVE ${Rp(t.lgr)}`}), kpi('Active creators', N(act), {d: delta(act, cnt(Sp, s => s.vAct || s.lAct)), sub: `${pct(act, S.length)}% of ${N(S.length)} in the pool`}),
        kpi('Orders', N(od), {d: delta(od, tp.od + tp.lod), sub: `${N(ro)} redeemed · ${pct(ro, od)}%`}), kpi('Per redeemed order', Rp(share(g, ro)), {d: delta(share(g, ro), share(gp, tp.ro + tp.lro)), sub: 'redeemed GMV ÷ redeemed orders'})),
      h('div', {class: 'grid g2 mt'}, card('How far linked creators get', ['Each step keeps only the creators who passed the one before.', `Linked creators today (${N(B.length)}), by how far they got in ${P.label}. Colours are creator levels.`], actFunnel(B, people)),
        card('How far new creators get', ['Creators linked in these dates, and how far they got.', `${N(newC.length)} linked in ${P.label}. ${N(cnt(Sp, s => s.c.join >= P.pa && s.c.join <= P.pb))} in ${P.plabel}.`], newC.length ? actFunnel(newC, fresh) : h('p', {class: 'muted small'}, 'No creator was linked in these dates. Pick a longer range at the top.'))),
      showV ? row(chain('Video: from creator to redeemed GMV', P, video, frac)) : null,
      showL ? row(chain('LIVE: from creator to redeemed GMV', P, live, frac)) : null,
      showV ? row(rateMatrix(P, S)) : null];
  };

  // ================= 3. Team home =================
  let FACTS = null, asked = false;
  const facts = () => { if (!asked) { asked = true; fetch(SAMPLE ? 'data/home.json' : 'api/home').then(r => r.ok ? r.json() : null).then(j => { if (j) { FACTS = j; if (ui.page === 'Home') render(); } }).catch(() => {}); } return FACTS || {}; };
  const LIVE = {type: 'LIVE'}, CAH = 'creator-analyst', MAH = 'merchant-analyst', FH = 'finance-hub', DH = 'data-hub', AH = 'acquisition-hub', MH = 'matchmaking-hub', ST = 'app-settings';
  // what each team sees first: six tiles, a list of things that need a look, and its own pages
  const TEAM = {
    all: {name: 'Everyone', go: [['home', 'Whole funnel'], [CAH, 'Summary'], [MAH, 'Summary'], [CAH, 'Target Achievement'], [CAH, 'Month-end forecast'], [FH, 'Payout run']],
      kpis: X => [kpi('Redeemed GMV', Rp(X.g), {d: delta(X.g, X.gp), sub: X.P.label}), X.fc ? kpi('Month-end forecast', Rp(X.fc.mu), {sub: X.tgt ? `${pct(X.fc.mu, X.tgt)}% of the ${Rp(X.tgt)} target` : `${Rp(X.fc.lo)} to ${Rp(X.fc.hi)}`}) : kpi('Month total', Rp(X.g), {sub: X.P.m.label}),
        kpi('Active creators', N(X.act), {d: delta(X.act, X.actP), sub: `${pct(X.act, X.S.length)}% of the pool`}), kpi('Orders', N(X.t.od + X.t.lod), {d: delta(X.t.od + X.t.lod, X.tp.od + X.tp.lod), sub: `${pct(X.t.ro + X.t.lro, X.t.od + X.t.lod)}% redeemed`}),
        kpi('New creators', N(X.newC.length), {d: delta(X.newC.length, X.newP.length), sub: 'linked in these dates'}), kpi('LIVE sessions', N(X.t.ses), {d: delta(X.t.ses, X.tp.ses), sub: `${N(X.t.val)} valid`})],
      look: X => [X.fc && X.tgt && X.fc.mu < X.tgt ? [Rp(X.tgt - X.fc.mu), 'Forecast is short of the month target', `chance to reach it ${Math.round(X.fc.chance(X.tgt) * 100)}%`, CAH, 'Month-end forecast', 'bad'] : null,
        [N(X.fix.length), 'Creators to fix', `${Rp(sum(X.fix, r => r.gp))} sold in ${X.P.plabel}`, CAH, 'Fix · Push · Guard', X.fix.length ? 'warn' : ''], [N(X.quiet), 'Linked creators quiet for 14 days or more', 'no new post, no LIVE', CAH, 'Early warning', X.quiet ? 'warn' : ''],
        X.f.links ? [N(X.f.links.ending_30), 'Links end within 30 days', `${N(X.f.links.ending_7)} within 7 days`, DH, 'Creator databank', X.f.links.ending_7 ? 'bad' : ''] : null]},
    ca: {name: 'Creator Acquisition', go: [[AH, 'New active rate'], [DH, 'Creator databank'], [AH, 'Partner agencies'], ['home', 'Whole funnel'], [AH, 'Mining'], [AH, 'My Creators']],
      kpis: X => { const a = cnt(X.newC, s => s.np > 0 || s.ses > 0), so = cnt(X.newC, s => s.gmv > 0), ng = sum(X.newC, s => s.gmv), L = X.f.links;
        return [kpi('New creators linked', N(X.newC.length), {d: delta(X.newC.length, X.newP.length), sub: X.P.label}), kpi('Posted or went LIVE', N(a), {sub: `${pct(a, X.newC.length)}% of new creators`}), kpi('New with a redeemed sale', N(so), {sub: `${pct(so, X.newC.length)}% of new creators`}),
          kpi('GMV from new creators', Rp(ng), {d: delta(ng, sum(X.newP, s => s.gmv)), sub: `${pct(ng, X.g)}% of all GMV`}), kpi('Linked now', N(nB(X.S)), {sub: L ? `${N(L.linked_30)} linked in the last 30 days` : 'on the roster'}), kpi('Links ending in 30 days', L ? N(L.ending_30) : '-', {sub: L ? `${N(L.ending_7)} within 7 days` : 'roster dates not loaded'})]; },
      look: X => { const idle = cnt(X.newC, s => !(s.np > 0 || s.ses > 0)), L = X.f.links;
        return [[N(idle), 'New creators have not posted yet', 'linked in these dates, no post, no LIVE', AH, 'New active rate', idle ? 'warn' : ''], L ? [N(L.ending_7), 'Links end within 7 days', `${N(L.ending_30)} within 30 days`, DH, 'Creator databank', L.ending_7 ? 'bad' : ''] : null,
          L && L.overdue ? [N(L.overdue), 'Links are past their end date', 'still marked linked on the roster: renew or unlink', DH, 'Creator databank', 'warn'] : null,
          [N(nB(X.S) - cnt(X.S, s => isB(s) && (s.vAct || s.lAct))), 'Linked creators with nothing in these dates', 'the pool that acquisition brought in and is idle', CAH, 'Problem finder', '']]; }},
    cm: {name: 'Creator Growth', go: [[CAH, 'Action board'], [CAH, 'Fix · Push · Guard'], [CAH, 'Early warning'], [CAH, 'Level forecast'], [CAH, 'Creator check'], [CAH, 'Next best actions']],
      kpis: X => { const hit = cnt(X.S, s => hitB(s, X.P)), near = X.C.filter(r => r.why === 'Within 20% of the next level');
        return [kpi('Active creators', N(X.act), {d: delta(X.act, X.actP), sub: `${pct(X.act, X.S.length)}% of the pool`}), kpi('GMV per active creator', Rp(share(X.g, X.act)), {d: delta(share(X.g, X.act), share(X.gp, X.actP)), sub: X.P.label}), kpi('To fix', N(X.fix.length), {sub: `${Rp(sum(X.fix, r => r.gp))} sold before`}),
          kpi('Close to the next level', N(near.length), {sub: 'within 20% of the bar'}), kpi('Hit level benchmark', N(hit), {sub: `${pct(hit, X.S.length)}% of the pool`}), kpi('Quiet 14 days or more', N(X.quiet), {sub: 'linked, no post, no LIVE'})]; },
      look: X => { const near = X.C.filter(r => r.why === 'Within 20% of the next level'), drop = X.fix.filter(r => r.why === 'GMV down 20% or more');
        return [[N(drop.length), 'Good sellers down 20% or more', `${Rp(sum(drop, r => r.gp - r.g))} less than ${X.P.plabel}`, CAH, 'Fix · Push · Guard', drop.length ? 'bad' : ''], [N(near.length), 'Creators one push from the next level', 'within 20% of its benchmark', CAH, 'Level forecast', 'good'],
          [N(X.quiet), 'Linked creators quiet for 14 days or more', 'no new post, no LIVE', CAH, 'Early warning', X.quiet ? 'warn' : ''], [N(cnt(X.S, s => (s.np > 0 || s.ses > 0) && !(s.gmv > 0))), 'Posted or went LIVE, no redeemed sale', 'content is there, the sale is not', CAH, 'Problem finder', '']]; }},
    cs: {name: 'Campaign Specialist', go: [[MH, 'Campaign results'], [CAH, 'Content QC'], [MH, 'Matchmaking'], ['home', 'Whole funnel'], [CAH, 'Creator · Video'], [CAH, 'What drives GMV']],
      kpis: X => { const t = X.t, tp = X.tp, c = X.f.campaigns;
        return [kpi('New posts', N(t.np), {d: delta(t.np, tp.np), sub: `${xn1(share(t.np, cnt(X.S, s => s.vAct)))} per active creator`}), kpi('Valid posts', rateTxt(share(t.nv, t.np)), {d: delta(share(t.nv, t.np), share(tp.nv, tp.np)), sub: `${N(t.np - t.nv)} not valid`}), kpi('Click rate', xp2(share(t.ck, t.vw)), {d: delta(share(t.ck, t.vw), share(tp.ck, tp.vw)), sub: `${N(t.vw)} views`}),
          kpi('Order rate', xp2(share(t.od, t.ck)), {d: delta(share(t.od, t.ck), share(tp.od, tp.ck)), sub: 'orders ÷ clicks'}), kpi('Posts with an order', N(t.sp), {d: delta(t.sp, tp.sp), sub: 'any post that sold in these dates'}), kpi('Campaigns on record', c ? N(c.total) : '-', {sub: c ? `${N(c.recent)} with a video in the last 14 days` : 'campaign list not loaded'})]; },
      look: X => { const t = X.t, q = X.f.qc;
        return [[N(t.np - t.nv), 'New posts are not valid', `${rateTxt(share(t.np - t.nv, t.np))} of new posts`, CAH, 'Content QC', t.np - t.nv > 0 ? 'warn' : ''], q ? [N(q.posts - q.reviewed), 'Posts wait for a QC review', `${N(q.weak)} reviewed as fair or poor this month`, CAH, 'Content QC', ''] : null,
          [N(cnt(X.S, s => s.np >= 3 && !(s.od > 0))), 'Creators with 3 posts or more and no order', 'the brief or the product link may be the issue', CAH, 'Problem finder', ''], X.f.campaigns ? [N(X.f.campaigns.recent), 'Campaigns with a video in the last 14 days', `campaign exports to ${iso(X.f.campaigns.as_of)}`, MH, 'Campaign results', ''] : null]; }},
    live: {name: 'Live Operator', go: [[CAH, 'Creator · Video', LIVE, 'LIVE creators'], [MAH, 'Merchant · Video', LIVE, 'LIVE brands'], [MH, 'LIVE calendar'], [MH, 'Studio availability'], ['home', 'Whole funnel'], [CAH, 'Trends']],
      kpis: X => { const t = X.t, tp = X.tp, a = cnt(X.S, s => s.lAct);
        return [kpi('LIVE GMV', Rp(t.lgr), {d: delta(t.lgr, tp.lgr), sub: `${pct(t.lgr, X.g)}% of all GMV`}), kpi('Sessions', N(t.ses), {d: delta(t.ses, tp.ses), sub: `${pct(t.val, t.ses)}% valid`}), kpi('Active LIVE creators', N(a), {d: delta(a, cnt(X.Sp, s => s.lAct)), sub: `of ${N(cnt(X.S, s => s.c.L))} who do LIVE`}),
          kpi('Viewers', N(t.vwr), {d: delta(t.vwr, tp.vwr), sub: `${rateTxt(share(t.en, t.vwr))} enter the room`}), kpi('GMV per valid session', Rp(share(t.lgr, t.val)), {d: delta(share(t.lgr, t.val), share(tp.lgr, tp.val)), sub: `${N(t.sec / 3600)} hours on air`}), kpi('Redeemed orders', N(t.lro), {d: delta(t.lro, tp.lro), sub: `${pct(t.lro, t.lod)}% of ${N(t.lod)} orders`})]; },
      look: X => { const t = X.t, idle = cnt(X.S, s => s.c.L && isB(s) && dormant(s, X.P.b, true)), nos = cnt(X.S, s => s.ses > 0 && !(s.lod > 0));
        return [[N(t.ses - t.val), 'Sessions were not valid', `${pct(t.ses - t.val, t.ses)}% of sessions`, CAH, 'Creator · Video', t.ses - t.val > 0 ? 'warn' : '', LIVE], [N(idle), 'LIVE creators with no session for 14 days', 'linked and able to go LIVE', CAH, 'Early warning', idle ? 'warn' : ''],
          [N(nos), 'Creators went LIVE and got no order', 'check the product and the hour', CAH, 'Creator · Video', '', LIVE], [N(X.B.filter(x => x.br.promoted && !(x.ses > 0)).length), 'Promoted LIVE brands with no session', 'on the direction list, nobody went LIVE', MAH, 'Merchant · Video', '', LIVE]]; }},
    ae: {name: 'Account Executive', go: [[MAH, 'Summary'], [MAH, 'Merchant · Video'], [MAH, 'Coverage'], [MAH, 'Merchant check'], [MAH, 'Fix · Push · Guard'], [MH, 'Campaign results']],
      kpis: X => { const M = X.M, Mp = X.Mp, t = X.t, tp = X.tp, sold = M.filter(x => x.gr > 0), prom = M.filter(x => x.m.promoted), top = [...sold].sort((a, b) => b.gr - a.gr).slice(0, 10), mg = sum(M, x => x.gr);
        return [kpi('Merchants with sales', N(sold.length), {d: delta(sold.length, Mp.filter(x => x.gr > 0).length), sub: `of ${N(M.length)} places`}), kpi('Promoted places covered', `${N(prom.filter(x => x.np > 0).length)} of ${N(prom.length)}`, {sub: 'have a new post in these dates'}),
          kpi('Orders redeemed', rateTxt(share(t.ro + t.lro, t.od + t.lod)), {d: delta(share(t.ro + t.lro, t.od + t.lod), share(tp.ro + tp.lro, tp.od + tp.lod)), sub: `${N(t.od + t.lod - t.ro - t.lro)} not redeemed yet`}), kpi('Order value', Rp(share(t.gs + t.lgs, t.od + t.lod)), {d: delta(share(t.gs + t.lgs, t.od + t.lod), share(tp.gs + tp.lgs, tp.od + tp.lod)), sub: 'sales ÷ orders'}),
          kpi('Top 10 merchants', pct(sum(top, x => x.gr), mg) + '%', {sub: 'of merchant video GMV'}), kpi('LIVE brands with sales', N(X.B.filter(x => x.gr > 0).length), {sub: `of ${N(X.B.length)} brands`})]; },
      look: X => { const M = X.M, Mp = X.Mp, gap = M.filter(x => x.m.promoted && !(x.np > 0)), down = M.filter((x, i) => Mp[i].gr > 0 && x.gr < Mp[i].gr * 0.8), lost = M.filter((x, i) => Mp[i].gr > 0 && !(x.gr > 0));
        return [[N(gap.length), 'Promoted places with no new post', 'on the direction list, no creator posted', MAH, 'Coverage', gap.length ? 'bad' : ''], [N(down.length), 'Places down 20% or more', `${Rp(sum(down, x => Mp[x.m.i].gr - x.gr))} less than ${X.P.plabel}`, MAH, 'Fix · Push · Guard', down.length ? 'warn' : ''],
          [N(lost.length), 'Places that sold before and not now', `sold in ${X.P.plabel}, nothing in ${X.P.label}`, MAH, 'Merchant · Video', ''], [N(X.t.od + X.t.lod - X.t.ro - X.t.lro), 'Orders not redeemed yet', 'bought, voucher not used', 'home', 'Whole funnel', '']]; }},
    bd: {name: 'Business Development', go: [[MH, 'BD pipeline'], [MAH, 'Merchant · Video'], [MAH, 'Products'], [DH, 'Merchant Operations'], [MH, 'Matchmaking'], [MAH, 'Summary']],
      kpis: X => { const M = X.M, Mp = X.Mp, b = X.f.bd, pitch = M.filter(x => x.gr > 0 && !x.m.promoted), fresh = M.filter((x, i) => x.gr > 0 && !(Mp[i].gr > 0)), mg = sum(M, x => x.gr);
        return [kpi('Merchant video GMV', Rp(mg), {d: delta(mg, sum(Mp, x => x.gr)), sub: X.P.label}), kpi('Selling, not on the list', N(pitch.length), {sub: `${Rp(sum(pitch, x => x.gr))} · places worth a pitch`}), kpi('New places selling', N(fresh.length), {sub: `no sale in ${X.P.plabel}`}),
          kpi('Deals open', b ? N(b.open) : '-', {sub: b ? 'prospect to negotiation' : 'BD list not loaded'}), kpi('Deals running', b ? N(b.running) : '-', {sub: b ? `${N(b.done)} completed` : ''}), kpi('GMV on BD deals', b ? usd(b.gmv) : '-', {sub: b && b.as_of ? `list last changed ${iso(b.as_of)}` : ''})]; },
      look: X => { const M = X.M, b = X.f.bd, pitch = M.filter(x => x.gr > 0 && !x.m.promoted).sort((a, c) => c.gr - a.gr), prom = M.filter(x => x.m.promoted && !(x.gr > 0));
        return [[N(pitch.length), 'Places sell without being on the list', pitch[0] ? `biggest: ${pitch[0].m.name}, ${Rp(pitch[0].gr)}` : '', MAH, 'Merchant · Video', 'good'], [N(prom.length), 'Promoted places with no sale', 'on the direction list, nothing redeemed', MAH, 'Coverage', prom.length ? 'warn' : ''],
          b ? [N(b.open), 'Deals wait for a next step', 'prospecting, approached or negotiating', MH, 'BD pipeline', ''] : null]; }},
    data: {name: 'Data', go: [[ST, 'Data map'], [ST, 'Activity log'], [ST, 'Metric guide'], [CAH, 'Explorer'], [CAH, 'Month-end forecast'], [ST, 'Set Targets']],
      kpis: X => { const ck = (CORE.meta.checks || []), off = Math.max(0, ...ck.map(c => c.source_gmv ? Math.abs(c.app_gmv / c.source_gmv - 1) : 0)), smp = Object.values(NAV).filter(v => v[2]).length, bt = X.fc && X.fc.bt;
        return [kpi('Data to', dLab(LAST), {sub: `${N(LAST + 1)} days from ${dLab(0)}`}), kpi('Check against source', off < 0.005 ? 'Matches' : p1(off) + ' off', {sub: `${N(ck.length)} month and line totals compared`}), kpi('Creators in data', N(D.creators.length), {sub: `${N(nB(X.S))} linked now`}),
          kpi('Places and brands', N(D.merchants.length + D.brands.length), {sub: `${N(D.rooms.length)} LIVE sessions`}), kpi('Forecast typical miss', bt ? p1(bt.typ) : '-', {sub: bt ? `${N(bt.n)} back-tests at this distance` : 'not enough history'}), kpi('Pages on sample data', SAMPLE ? 'All' : N(smp), {sub: SAMPLE ? 'this is the sample build' : `of ${N(Object.keys(NAV).length)} pages`})]; },
      look: X => { const T = D.targets[X.P.m.k], smp = Object.values(NAV).filter(v => v[2]).length;
        return [[T && T.real ? 'Set' : 'Missing', `Targets for ${X.P.m.label}`, T && T.real ? 'from the KPI sheet' : 'pages show no pace until targets are in', ST, 'Set Targets', T && T.real ? 'good' : 'bad'], [SAMPLE ? 'All' : N(smp), 'Pages still on sample data', 'no real source connected yet', ST, 'Data map', smp ? 'warn' : ''],
          [N(cnt(D.creators, c => !c.bound)), 'Creators in the data who are not linked now', 'old content can still sell', DH, 'Creator databank', '']]; }}};
  const p1 = v => (v * 100).toFixed(1) + '%';
  const teamOf = () => TEAM[ui.team] ? ui.team : 'all';
  if (CREATOR) PAGES['Home'] = () => {
    const P = period(), S = stats(P.a, P.b).filter(F), Sp = stats(P.pa, P.pb).filter(F), t = tot(S), tp = tot(Sp), k = teamOf(), T = TEAM[k], lazy = {};
    const once = (n, f) => () => n in lazy ? lazy[n] : (lazy[n] = f());
    const X = {P, S, Sp, t, tp, f: facts(), g: t.gr + t.lgr, gp: tp.gr + tp.lgr, act: cnt(S, s => s.vAct || s.lAct), actP: cnt(Sp, s => s.vAct || s.lAct), newC: S.filter(s => s.c.join >= P.a && s.c.join <= P.b), newP: Sp.filter(s => s.c.join >= P.pa && s.c.join <= P.pb),
      quiet: cnt(S, s => isB(s) && dormant(s, P.b) && (!s.c.L || dormant(s, P.b, true))), tgt: monthTarget(P)};
    Object.defineProperties(X, {C: {get: once('C', () => crows(P))}, fix: {get: once('fix', () => X.C.filter(r => r.call === 'Fix' && r.gp > 0))}, M: {get: once('M', () => mstats(P.a, P.b))}, Mp: {get: once('Mp', () => mstats(P.pa, P.pb))}, B: {get: once('B', () => bstats(P.a, P.b))},
      fc: {get: once('fc', () => P.b < P.m.s + P.m.n - 1 ? fcSeries(lineSeries(P.b).tot, P.b, P.m.s, P.m.n) : null)}});
    const pick = v => { ui.team = v; try { localStorage.setItem('ago-team-page', v); } catch {} up({ttlsTeam: v}); render(); };
    const look = T.look(X).filter(Boolean);
    const needs = card('Needs a look', `${T.name}, ${P.label}. Each row opens the page that deals with it.`, h('div', {class: 'px-list'}, look.length ? look.map(lookRow) : h('p', {class: 'muted small'}, 'Nothing to flag for these dates.')));
    return [h('div', {class: 'px-teams', role: 'group', 'aria-label': 'Team'}, Object.entries(TEAM).map(([v, x]) => h('button', {type: 'button', 'aria-pressed': String(v === k), 'data-k': 'team-' + v, onclick: () => pick(v)}, x.name))),
      h('div', {class: 'grid'}, T.kpis(X)),
      // Everyone starts with where the month is heading; a team starts with its own list
      k === 'all' ? h('div', {class: 'grid px-lead mt'}, paceCard(lineSeries(P.b).tot, P, X.tgt, 'Where the month is heading'), needs) : null,
      h('div', {class: 'grid g2 mt'}, k === 'all' ? null : needs,
        card('Go to', 'The pages this team uses most.', h('div', {class: 'px-go'}, T.go.map(([a, p, o, l]) => { const n = NAV[a + '|' + p] || [p, '', 0, '']; return h('button', {type: 'button', onclick: () => goTo(a, p, o)}, h('b', {}, l || n[0]), n[1] || n[3] ? h('small', {}, [n[3] !== 'Home' && n[3], n[1]].filter(Boolean).join(' · ')) : null, n[2] && !SAMPLE ? h('em', {}, 'sample') : null); }))),
        k === 'all' ? card('By team', 'One headline per team. Pick a team to see its own home.', h('div', {class: 'px-list'}, Object.entries(TEAM).filter(([v]) => v !== 'all').map(([v, x]) => { const first = x.kpis(X)[0];
          return h('button', {type: 'button', class: 'px-row', onclick: () => pick(v)}, h('b', {}, first.querySelector('.v').textContent), h('span', {}, x.name, h('small', {}, first.querySelector('.l').textContent)), h('i', {'aria-hidden': 'true'})); }))) : null)];
  };

  // ================= 4. forecast: by line, how far off it has been, and what it takes =================
  function fcCards(P) {
    const m = P.m, open = P.b < m.s + m.n - 1; if (!open) return [];
    const L = lineSeries(P.b), T = D.targets[m.k], left = m.n - (P.b - m.s + 1), a7 = Math.max(m.s, P.b - 6), nd = P.b - a7 + 1;
    const one = (name, y, tg, c) => { const fc = fcSeries(y, P.b, m.s, m.n); let w = 0; for (let d = a7; d <= P.b; d++) w += y[d]; return {name, c, fc, tg, now: w / nd, need: tg > 0 ? Math.max(0, tg - fc.mtd) / left : null}; };
    const lines = STREAMS.filter(st => L.by[st.k] && (!ui.f.ind || st.ind === ui.f.ind)).map(st => one(st.label, L.by[st.k], T && tgtOk() && !ui.f.lvl ? tSum(T, 'gmv', [st.k], LV) : null, st.c));
    const all = one('All lines', L.tot, monthTarget(P)), rows = [...lines, all], fc = all.fc, bt = fc.bt, rest = fc.mu - fc.mtd;
    const out = [h('section', {class: 'card sx-card'}, v4head('Forecast by line', `${m.label} · ${left} ${left === 1 ? 'day' : 'days'} left`),
      h('div', {class: 'tbl', tabindex: '0', role: 'region', 'aria-label': 'Forecast by line'}, h('table', {}, h('thead', {}, h('tr', {}, ['Line', 'Month to date', 'Forecast', '8 in 10 land between', 'Target', 'Forecast vs target', 'Chance', 'Needed a day', `Last ${nd} days a day`].map((t, i) => h('th', {class: i ? 'n' : ''}, t)))),
        h('tbody', {}, rows.map(r => { const f = r.fc, v = r.tg > 0 ? f.mu / r.tg : null;
          return h('tr', {class: r.c ? null : 'tot-row'}, h('td', {}, r.c ? chip(r.name, r.c, false) : h('b', {}, r.name)), h('td', {class: 'n'}, Rp(f.mtd)), h('td', {class: 'n'}, h('b', {}, Rp(f.mu))), h('td', {class: 'n'}, `${Rp(f.lo)} to ${Rp(f.hi)}`), h('td', {class: 'n'}, r.tg > 0 ? Rp(r.tg) : '-'),
            h('td', {class: 'n' + (v == null ? '' : v >= 1 ? ' px-hi' : v < 0.8 ? ' px-lo' : '')}, v == null ? '-' : Math.round(v * 100) + '%'), h('td', {class: 'n'}, r.tg > 0 ? Math.round(f.chance(r.tg) * 100) + '%' : '-'), h('td', {class: 'n'}, r.need == null ? '-' : Rp(r.need)), h('td', {class: 'n'}, Rp(r.now))); })))),
      note('Needed a day is what closes the gap to the target in the days left. Compare it with what the last days made.'))];
    // accuracy: the same method run from past days, at the same distance from the end
    const pm = P.pm, k = P.b - m.s, pcut = pm.s + Math.min(k, pm.n - 2), then = pcut >= 27 ? fc0(L.tot, pcut, pm.s, pm.n) : null; let pact = 0; for (let d = pm.s; d < pm.s + pm.n; d++) pact += L.tot[d];
    // a cross-check anyone can redo by hand: the month end if the days left simply repeat a pace already seen
    const dn = P.b - m.s + 1; let best = 0; for (let d = 6; d <= P.b; d++) { let w = 0; for (let i = d - 6; i <= d; i++) w += L.tot[i]; best = Math.max(best, w / 7); }
    const plain = [h('p', {class: 'px-sub'}, 'Month end if the days left run like'), h('div', {class: 'px-list'}, [[`the last ${nd} days`, all.now], ['this month so far', fc.mtd / dn], [`the best 7 days since ${dLab(0)}`, best]].map(([t, v]) => { const mu = fc.mtd + v * left;
      return h('div', {class: 'px-row plain'}, h('b', {}, Rp(mu)), h('span', {}, t, h('small', {}, `${Rp(v)} a day${all.tg > 0 ? ` · ${Math.round(mu / all.tg * 100)}% of target` : ''}`))); }))];
    out.push(h('div', {class: 'grid g2 mt'}, card('How far off this forecast has been', ['The same method, run from past days and checked against what happened.', `${bt ? N(bt.n) : 'No'} past forecasts of the next ${left} days. Data starts ${dLab(0)}, so the test is short.`],
      bt ? [h('div', {class: 'px-acc'}, mini('Typical miss', p1(bt.typ), 'half were closer'), mini('8 in 10 within', '±' + p1(bt.p80), 'sets the range'), mini('Leaning', Math.abs(bt.bias) < 0.02 ? 'Even' : bt.bias > 0 ? 'Runs low' : 'Runs high', `${p1(Math.abs(bt.bias))} on average`)),
        then ? h('p', {class: 'px-say'}, `On day ${k + 1} of ${pm.label} it said `, h('b', {}, Rp(then.mu)), `. The month ended at `, h('b', {}, Rp(pact)), `, ${p1(Math.abs(then.mu / pact - 1))} ${then.mu < pact ? 'higher' : 'lower'}.`) : null,
        note(bt.wider ? 'The range on this page is widened to cover 8 in 10 of these misses.' : 'The model’s own range already covers 8 in 10 of these misses.'), plain]
        : [h('p', {class: 'muted small'}, 'Needs 4 weeks of history before a day and the days after it. There are not enough yet for this distance, so the range is the model’s own.'), plain]),
      whatIf(fc, all.tg, rest, left, P, fc.mtd + best * left)));
    return out;
  }
  // what closes the gap, and a what-if on the days left. Each lever lifts the remaining GMV in proportion, which is an assumption.
  function whatIf(fc, tg, rest, left, P, bestEnd) {
    const S = stats(P.a, P.b).filter(F), t = tot(S), act = cnt(S, s => s.vAct || s.lAct), gap = tg > 0 ? tg - fc.mu : null, lift = gap > 0 && rest > 0 ? gap / rest : 0;
    const opa = share(t.od + t.lod, act), aov = share(t.gr + t.lgr, t.ro + t.lro), up1 = 1 + lift;
    const L = [['a', 'Active creators', N(act), N(act * up1)], ['c', 'Orders per active creator', xn1(opa), xn1(opa * up1)], ['v', 'Value per redeemed order', Rp(aov), Rp(aov * up1)]], st = ui.tab.wi || (ui.tab.wi = {a: 0, c: 0, v: 0});
    const outEl = h('div', {class: 'px-wi-o', 'aria-live': 'polite'}), calc = () => { const mu = fc.mtd + rest * L.reduce((x, [k2]) => x * (1 + st[k2] / 100), 1);
      put(outEl, h('span', {}, 'Month end with these lifts'), h('b', {}, Rp(mu)), h('small', {}, tg > 0 ? `${Math.round(mu / tg * 100)}% of target · ${mu >= tg ? 'reaches it' : Rp(tg - mu) + ' short'}` : `${sgn(mu - fc.mu)} on the forecast`)); };
    calc();
    return card('What it takes', gap == null ? 'No target is set for this filter. Move a lever to see the month end.' : gap <= 0 ? ['The forecast is above the target.', `Forecast ${Rp(fc.mu)} against a target of ${Rp(tg)}.`]
        : [`${Rp(gap)} short of the target.`, `The ${left} days left need to make ${Math.round(lift * 100)}% more than forecast. One lever alone would need that lift.`],
      [gap > 0 ? [h('p', {class: 'px-say'}, `The ${left} days left must make `, h('b', {}, Rp(rest + gap)), `. At the forecast pace they make ${Rp(rest)}, so they need `, h('b', {}, '+' + Math.round(lift * 100) + '%'), '.',
          bestEnd < tg ? ` Even the best 7 days in the data, kept up to month end, reach ${Math.round(bestEnd / tg * 100)}% of the target.` : ''),
        h('p', {class: 'px-sub'}, 'With one lever alone'), h('div', {class: 'px-list'}, L.map(([k2, name, now, need]) => h('div', {class: 'px-row plain'}, h('b', {}, need), h('span', {}, name, h('small', {}, `${now} now`)))))] : null,
        h('p', {class: 'px-sub'}, 'Try a mix'),
        h('div', {class: 'px-wi'}, L.map(([k2, name]) => { const val = h('b', {}, '+' + st[k2] + '%'); return h('label', {}, h('span', {}, name, val), h('input', {type: 'range', min: 0, max: 100, step: 5, value: st[k2], 'data-k': 'wi-' + k2, 'aria-label': name + ', lift in percent', oninput: e => { st[k2] = +e.target.value; val.textContent = '+' + st[k2] + '%'; calc(); }})); })), outEl,
        note('A lift applies to the days left only, and each lever is taken to move GMV in proportion.')]);
  }
  if (CREATOR) { const mf = PAGES['Month-end forecast']; PAGES['Month-end forecast'] = () => { const body = [mf()].flat(), P = period(), at = body.findIndex(n => n && n.textContent && n.textContent.includes('Chance to reach the level benchmark')); // right under the pace card
    body.splice(at < 0 ? body.length : at + 1, 0, ...fcCards(P).map((n, i) => i ? n : row(n))); return body; };
    window.OPS_TOT = b => lineSeries(b).tot; } // the page's own total reads this, so its forecast is the one Summary and Team home show

  // ================= 5. the record: who this is, at a glance =================
  // The top of a record is a name line and a few tiles, each one figure with a small picture. A fact is shown once: what a tile shows is not
  // said again as a chip, a sentence or a row, and the top bar names the record only after the name block has scrolled away.
  // The roster's other fields sit in one row that opens (About); everything by date is further down, under the record's own dates.
  const WDN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], PST = ['Hit benchmark', 'Sold', 'Posted, no sale', 'LIVE, no sale', 'Dormant 14+ days', 'No LIVE 14+ days', 'Quiet'];
  const since = d => d ? dLab(d) : `before ${dLab(0)}`, listOf = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0] || '';
  const tone = p => p >= 1 ? '--growth' : p >= 0.7 ? '--base' : '--ops';
  // a tile: label, figure, an optional tag, a picture, one short line
  const tile = (l, v, pic, cap, dot) => h('div', {class: 'bx-s'}, h('span', {class: 'l'}, dot ? h('i', {class: 'bx-dot', style: `background:var(${dot})`}) : null, l), v == null ? null : h('b', {class: 'v'}, v), pic || null, cap ? h('small', {}, cap) : null);
  const unit = (n, one) => [N(n), h('small', {}, ` ${n === 1 ? one : one + 's'}`)];
  const bar1 = (p, c) => h('i', {class: 'bx-m', style: `--c:var(${c})`}, h('u', {style: `width:${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`}));
  // one whole on one bar: [name, value, colour]; and the same names as a legend line
  const parts = ps => { const t = sum(ps, p => p[1]) || 1; return h('span', {class: 'bx-pt', role: 'img', 'aria-label': ps.map(p => `${p[0]} ${pct(p[1], t)}%`).join(', ')}, ps.filter(p => p[1] > 0).map(([n, v, c]) => h('i', {title: `${n}: ${pct(v, t)}%`, style: `flex:${v / t} 1 0;background:${c}`}))); };
  const dots = ps => h('span', {class: 'bx-lg'}, ps.map(([n, c]) => h('span', {}, h('i', {style: `background:${c}`}), n)));
  // how much the biggest three take: darkest first, everything else as one grey part
  const RAMP = ['var(--s1)', 'color-mix(in srgb,var(--s1) 62%,var(--panel2))', 'color-mix(in srgb,var(--s1) 36%,var(--panel2))', 'var(--line2)'];
  const conc = L => { const t = L.slice(0, 3).map(([n, v], j) => [n, v, RAMP[j]]), rest = sum(L.slice(3), x => x[1]); return rest > 0 ? [...t, [`${N(L.length - 3)} others`, rest, RAMP[3]]] : t; };
  // GMV by week over the last full weeks, one column a week; layers = [[GMV of a day, colour]] from the bottom up
  const WKS = Math.min(16, Math.ceil((LAST + 1) / 7)), byWeek = WKS * 7 >= LAST + 1 ? `By week since ${dLab(0)}` : `By week, last ${WKS} weeks`;
  const weekCols = layers => { const wk = Array.from({length: WKS}, (_, k) => { const b = LAST - 7 * (WKS - 1 - k), a = Math.max(0, b - 6); return {a, b, v: layers.map(([f]) => { let t = 0; for (let d = a; d <= b; d++) t += f(d) || 0; return t; })}; }), mx = Math.max(1, ...wk.map(x => sum(x.v, v => v)));
    return h('div', {class: 'bx-wk', role: 'img', 'aria-label': `GMV ${byWeek[0].toLowerCase() + byWeek.slice(1)}`}, wk.map(x => h('span', {title: `${rangeLab(x.a, x.b)}: ${Rp(sum(x.v, v => v))}`}, layers.map(([, c], j) => x.v[j] > 0 ? h('i', {style: `height:${Math.max(2, Math.round(x.v[j] / mx * 34))}px;background:${c}`}) : null).reverse()))); };
  // who it is: initials, the name, one line of facts with a sign each, and the chips
  const idBlock = (name, sub, meta, chips) => h('div', {class: 'bx-id'}, h('span', {class: 'bx-av', 'aria-hidden': 'true'}, name.replace('@', '').slice(0, 2).toUpperCase()),
    h('div', {}, h('div', {class: 'bx-n'}, name, sub ? h('small', {}, sub) : null), h('div', {class: 'bx-meta'}, meta.filter(m => m && m[1]).map(([ic, t]) => h('span', {}, shIc(ic, 14), t))), chips || null));
  // the row under the tiles: the roster's other fields, closed until asked for, and the record's actions
  const aboutRow = (rows, acts) => { rows = rows.filter(r => r && r[1]); return rows.length || acts ? h('div', {class: 'bx-ft'}, rows.length ? h('details', {class: 'bx-ab'}, h('summary', {}, 'About'), h('dl', {}, rows.map(([l, v]) => h('div', {}, h('dt', {}, l), h('dd', {}, v))))) : null, acts || null) : null; };
  const bioBox = (id, tiles, foot) => h('div', {class: 'bx'}, id || null, h('div', {class: 'bx-st'}, tiles.filter(Boolean)), foot || null);
  // ---------- seller type and best-for categories ----------
  // The database gives a place its industry and nothing finer, so the category is read from the name: the first rule that fits wins.
  // shortcut: keyword rules, about a third of dining and things-to-do names stay in "Other"; swap for a category column once the roster has one.
  // fit-rules:start (build/check_fit.mjs runs these lines on their own)
  const BR = {}; // chain names are left out of the sample
  const CATS = { // [category, plain words, key of its chain names]. A category can have a second, weaker rule further down: names and plain words that say it first, loose words last
    Dining: [
      ['Ice cream and drinks', 'gelato|eskrim|ice cream|yogurt|yoghurt', 'ice'],
      ['Bakery and cakes', 'bakery|bakeri|bakeshop|patisserie|roti|bread|donat|donut|donuts|cake|cakes|kue|martabak|pastry|croissant|pancake|waffle|cookies|cookie|brownies|bolu|lapis|terang bulan|crepes|churros|cheesecake|toast|soes|baked|butter|lumer|gulung|klepon|loaf|cokelat|coklat|chocolate', 'bake'],
      ['Coffee and tea', 'coffee|coffe|kopi|kofie|cafe|kafe|caffe|warkop|kopitiam|roastery|brew|barista|latte|espresso|tea|teh|esteh|matcha', 'coffee'],
      ['Ice cream and drinks', 'ice|cream|es|sundae|bingsu|boba|bubble|jus|juice|smoothies|smoothie|drink|drinks|minuman|susu|milk|milkshake|dawet|cendol|cincau|durian|buah|fruit|rujak|puding|pudding|dessert|sweet|manis|mochi|sour', 'ice2'],
      ['Noodles and meatballs', 'bakso|baso|mie|mi|bakmi|noodle|noodles|seblak|soto|kwetiau|pangsit|cuanki|siomay|batagor|ramen|udon|pentol|laksa|pho|yamin', 'noodle'],
      ['East Asian food', 'sushi|japanese|jepang|korean|korea|bbq|shabu|yakiniku|gyu|tteokbokki|dimsum|dim sum|chinese|hainan|mala|hotpot|suki|bento|takoyaki|okonomiyaki|teppanyaki|katsu|donburi|izakaya|kimbap|bibimbap|wonton|peking|canton|hong|taiwan|thai|vietnam|chang|cai|chadol|ryokan', 'asian'],
      ['Chicken and fast food', 'ayam|chicken|chick|geprek|geprekin|fried|burger|pizza|kebab|fries|hotdog|sandwich|wings|nugget|crispy|taco|shawarma|kentang|sosis|corndog|pasta|spaghetti', 'fast'],
      ['Grill and seafood', 'steak|seafood|grill|grilled|iga|ribs|kepiting|crab|udang|lobster|ikan|fish|cumi|kerang|bakaran|barbeque|barbecue|wagyu|sirloin|chops', 'grill'],
      ['Snacks and street food', 'cimol|cilok|cireng|basreng|makaroni|snack|snacks|kripik|keripik|jajanan|jajan|gorengan|risol|risoles|lumpia|sempol|cemilan|camilan|popcorn|tahu|tempe|pisang'],
      ['Indonesian food', 'nasi|sego|kebuli|sate|satay|bebek|padang|pempek|warung|waroeng|warteg|sambal|sambel|bakar|goreng|rempah|khas|dapur|penyet|penyetan|rawon|gudeg|pecel|lalapan|sunda|betawi|jawa|manado|minang|aceh|bali|lombok|gado|rendang|sop|sup|tongseng|gulai|lesehan|rumah makan|rm|pawon|kedai|masakan|angkringan|ketoprak|nasgor|liwet|kuliner|nusantara|pondok|saung|pak|bu|mbok|mbah|cak|mas|haji|ibu|bang|kang', 'indo']],
    'Things To Do': [
      ['Beauty and wellness', 'clinic|klinik|reflexology|refleksi|massage|pijat|spa|skin|skincare|salon|barber|barbershop|nail|nails|beauty|kecantikan|gym|fitness|yoga|pilates|aesthetic|estetika|dental|facial|lash|brow|hair|wellness|sauna|derma|laser|slimming|treatment|therapy|terapi|bekam', 'beauty'],
      ['Kids play and arcades', 'playground|playhouse|games|game|kids|kid|kidz|kiddy|kiddie|play|trampoline|trampolin|bounce|arcade|playland|playpark|softplay|bermain|toys|wonderland|circus|carnival|balloon', 'kids'],
      ['Parks and attractions', 'waterpark|water park|waterboom|waterworld|water|zoo|safari|aquarium|oceanarium|museum|snow', 'park'],
      ['Entertainment and sports', 'cinema|bioskop|karaoke|studio|bowling|billiard|biliar|photo|foto|selfie|photobooth|escape|vr|virtual|concert|konser|festival|show|dance|kecak|amphitheater|theater|theatre|club|golf|futsal|badminton|padel|tennis|sport|sports|arena|stadium|soccer|panahan|archery|paintball|lasertag|karting|gokart|kart|drift|workshop|class|kelas|kursus|pottery|art', 'fun'],
      ['Nature and tours', 'beach|pantai|gunung|mount|mountain|waterfall|curug|air terjun|island|pulau|nusa|gili|tour|tours|trip|snorkeling|snorkel|diving|dive|surf|surfing|rafting|camping|camp|hiking|trekking|sunrise|sunset|bromo|danau|lake|telaga|situ|goa|cave|bukit|hill|kawah|crater|hutan|forest|pinus|river|sungai|cruise|boat|yacht|savana|geopark|mangrove|travel|paragliding|paralayang|swing|sawah|tebing|cliff|teluk|bay|lagoon|jetski|watersport|parasailing|uluwatu|kintamani|komodo'],
      ['Parks and attractions', 'park|taman|wisata|adventure|world|land|theme|jungle|kebun|binatang|wahana|rekreasi|agrowisata|farm|garden|floating market|kampung|village|desa|outbound|flying fox|atv|offroad|jeep|skating|aquatic|kolam|renang|swimming|pool|temple|candi|pura|keraton|kraton|palace|istana|monumen|monument|tower|bridge|jembatan|market|pasar|planetarium|gallery|galeri|heritage|kota tua|tugu|benteng|fort|sky|skywalk|gondola|kingdom', 'park2']],
    Accommodation: [ // budget chains go before the plain word "hotel", which many of their names carry
      ['Glamping and cabins', 'glamping|glamp|cabin|cabins|camp|camping|tent|tenda|treehouse|capsule|kapsul|container|dome|lodge', 'glamp'],
      ['Budget stays', 'townhouse|homestay|guest house|guesthouse|kost|kos|hostel|penginapan|wisma|losmen|syariah|backpacker|dormitory|dorm|coliving', 'budget'],
      ['Villas and resorts', 'villa|villas|vila|resort|resorts|cove|cottage|cottages|bungalow|bungalows|retreat|sanctuary|estate|hideaway|beach club'],
      ['Hotels', 'hotel|hotels|inn', 'hotel'],
      ['Apartments', 'apartment|apartments|apartemen|residence|residences|suites|suite|condotel|condo|studio|tower|serviced', 'apart'],
      ['Hotels', 'grand|royal|boutique|convention|plaza|premiere|haven|bed', 'hotel2'],
      ['Budget stays', 'pondok|living|stay|home|house|rumah|casa|kamar|room|rooms|griya|graha|mess|pavilion|paviliun|guest']]};
  for (const L of Object.values(CATS)) for (const r of L) r[1] = new RegExp(` (${[r[1], BR[r[2]]].filter(Boolean).join('|')}) `);
  const catOf = (name, ind) => { const n = ' ' + String(name).toLowerCase().replace(/[^a-z0-9&]+/g, ' ').trim() + ' ', r = (CATS[ind] || []).find(x => x[1].test(n)); return r ? r[0] : 'Other ' + indL(ind).toLowerCase(); };
  const sellerType = (n, top) => !n ? 'none' : n === 1 ? 'one' : top >= 0.8 ? 'mostly' : 'multi'; // n = merchants with redeemed GMV, top = the biggest one's share of it
  // fit-rules:end
  const STYPE = {multi: ['Multi-merchant seller', '--base'], mostly: ['Mostly one merchant', '--ops'], one: ['One-merchant seller', '--ops'], none: ['No sale yet', '--muted']}, sty = t => STYPE[t][0].replace(' seller', '');
  const PSEUDO = /^(Other places \(|No product sold$)/, catName = k => k.cat.startsWith('Other ') ? indL(k.ind) : k.cat; // an "Other" bucket goes by its industry; the two list entries that are not merchants are left out
  const lc = s => /^(East Asian|Indonesian|Things to Do)/.test(s) ? s : s[0].toLowerCase() + s.slice(1);
  // Everything each creator sold, by merchant, on the source days (e.o, rooms0): the filters and the format switch do not change who a creator is.
  // A place's share of a creator's video GMV is the real one (build_core.py sets the link weight from redeemed GMV); a LIVE session's GMV is split by its brands' sales.
  let FIT = null;
  function fitAll() {
    if (FIT) return FIT;
    const all = a => { let t = 0; if (a && a !== Z) for (let d = 0; d <= LAST; d++) t += a[d] || 0; return t; };
    const mcat = D.merchants.map(m => catOf(m.name, m.ind)), bcat = D.brands.map(b => catOf(b.name, 'Dining')), C = D.creators.map(c => ({c, rows: []})), lm = new Map();
    for (const c of D.creators) for (const e of c.E) { const gr = all(e.o.gr); if (!(gr > 0)) continue;
      for (const [mi, w] of e.links0) { const m = D.merchants[mi]; C[c.i].rows.push({live: false, mi, name: m.name, ind: m.ind, cat: mcat[mi], city: m.city, promoted: !!m.promoted, gr: gr * w, n: 0, pseudo: PSEUDO.test(m.name)}); } }
    for (const r of D.rooms0 || D.rooms) for (const [bi, sh] of r.bl) { const k = r.c * 1e5 + bi; let x = lm.get(k);
      if (!x) { const b = D.brands[bi]; lm.set(k, x = {live: true, mi: bi, name: b.name, ind: 'Dining', cat: bcat[bi], city: '', promoted: !!b.promoted, gr: 0, n: 0, pseudo: PSEUDO.test(b.name)}); C[r.c].rows.push(x); }
      x.gr += r.gr * sh; x.n++; }
    const rank = new Map(), byM = new Map(), mrank = new Map(), brank = new Map();
    for (const x of C) { const sold = x.rows.filter(r => !r.pseudo && r.gr > 0).sort((a, b) => b.gr - a.gr), g = sum(sold, r => r.gr), by = new Map();
      for (const r of sold) { let k = by.get(r.cat); if (!k) by.set(r.cat, k = {cat: r.cat, ind: r.ind, gr: 0, lgr: 0, n: 0, top: r}); k.gr += r.gr; k.n++; if (r.live) k.lgr += r.gr; // sold is biggest first, so k.top is the category's biggest merchant
        const mk = (r.live ? 'b' : 'm') + r.mi; let L = byM.get(mk); if (!L) byM.set(mk, L = []); L.push({ci: x.c.i, gr: r.gr}); }
      const cats = [...by.values()].sort((a, b) => b.gr - a.gr), ts = sold.length ? sold[0].gr / g : 0;
      Object.assign(x, {sold, g, n: sold.length, ts, cats, type: sellerType(sold.length, ts), best: cats.filter((k, j) => !j || (j === 1 && k.gr / g >= 0.2))});
      for (const k of cats) { let L = rank.get(k.cat); if (!L) rank.set(k.cat, L = []); L.push({ci: x.c.i, gr: k.gr, n: k.n}); } }
    for (const L of rank.values()) { L.sort((a, b) => b.gr - a.gr); L.forEach((r, j) => { r.rank = j + 1; }); }
    for (const [k, L] of byM) { const live = k[0] === 'b', i = +k.slice(1), M = live ? brank : mrank, cat = live ? bcat[i] : mcat[i]; let R = M.get(cat); if (!R) M.set(cat, R = []); R.push({i, gr: sum(L, r => r.gr)}); }
    for (const M of [mrank, brank]) for (const R of M.values()) R.sort((a, b) => b.gr - a.gr);
    return FIT = {C, rank, byM, mrank, brank, mcat, bcat};
  }
  // the creator's fit in two tiles: how many merchants and how much the biggest take; the categories most of the GMV is in
  const SH = {multi: 'Multi-merchant', mostly: 'Mostly one', one: 'One-merchant'}; // seller type on a tile: short, so the label keeps to one line on a phone
  const fitTiles = x => !x.n ? [] : [tile(SH[x.type], unit(x.n, 'merchant'), parts(conc(x.sold.map(r => [r.name, r.gr]))), x.n > 1 ? `Top: ${x.sold[0].name} ${pct(x.sold[0].gr, x.g)}%` : x.sold[0].name, STYPE[x.type][1]),
    tile('Best for', null, h('div', {class: 'bx-bf'}, x.cats.slice(0, 3).map(k => h('div', {title: `${k.cat}: ${Rp(k.gr)}`}, h('span', {}, catName(k)), h('b', {}, pct(k.gr, x.g) + '%'), bar1(k.gr / x.g, '--s1')))))];
  const fxSec = (title, sub, ...kids) => { const e = sec(title, sub ? h('p', {class: 'rx-sub'}, sub) : null, ...kids); e.dataset.fix = 'Best for'; return e; };
  const wideBars = (items, o) => h('div', {class: 'fx-bars'}, hbars(items, {fmt: Rp, share: true, ...o}));
  // The Best for tab of a creator's record: the categories behind the Best for tile, and where the places are (the page's own record asks for
  // these sections: rxExtra). The merchants themselves are listed once, in the record's Sales tab.
  window.rxExtra = i => { const F = fitAll(), x = F.C[i], c = x.c; if (!x.n) return [];
    const mx = Math.max(1, ...x.cats.map(k => k.gr)), pl = x.sold.filter(r => !r.live), pg = sum(pl, r => r.gr), cm = new Map(); for (const r of pl) { const k = r.city && r.city !== 'Unknown' ? r.city : 'City not on record'; cm.set(k, (cm.get(k) || 0) + r.gr); }
    const cs = [...cm].sort((a, b) => b[1] - a[1]), home = c.city && c.city !== 'Unknown' ? c.city : '';
    const B = fxSec('Best categories', 'Every sale on record; no filter changes it. A category is read from the merchant’s name.', h('div', {class: 'lx fx-t'}, table([
      {k: 'name', label: 'Merchant category', render: r => h('div', {class: 'fx-cat'}, h('b', {}, r.name), h('small', {}, r.ind))}, {k: 'gr', label: 'GMV', num: true, render: r => gCell(r.gr, mx)}, {k: 'sh', label: 'Share', num: true, fmt: v => Math.round(v) + '%'},
      {k: 'n', label: 'Merchants', num: true, fmt: N}, {k: 'top', label: 'Top merchant', cls: 'fx-tm'}, {k: 'rk', label: 'Category rank', num: true, render: r => [`No. ${N(r.rk)}`, h('small', {class: 'lx-sub'}, `of ${N(r.of)}`)]}],
      x.cats.map(k => { const L = F.rank.get(k.cat), me = L.find(r => r.ci === i); return {name: k.cat, ind: indL(k.ind), gr: k.gr, sh: k.gr / x.g * 100, n: k.n, top: k.top.name, rk: me.rank, of: L.length, xgr: toCur(k.gr), xsh: Math.round(k.gr / x.g * 100)}; }),
      {pageSize: 8, search: false, sortKey: 'gr', stack: ['top', 'n'], xcols: [X('name', 'Category'), X('ind', 'Industry'), X('xgr', `GMV (${CUR()})`), X('xsh', 'Share %'), X('n', 'Merchants'), X('top', 'Top merchant'), X('rk', 'Rank'), X('of', 'Creators in category')]})));
    B.classList.add('rx-full');
    const W = pg > 0 ? fxSec('Where the places are', home ? `${pct(cm.get(home) || 0, pg)}% of video GMV is in ${home}, the creator’s own city.` : 'Video GMV by the city of the place.', wideBars([...cs.slice(0, 5).map(([label, value]) => ({label: label + (label === home ? ' · home' : ''), value})), ...(cs.length > 5 ? [{label: `${N(cs.length - 5)} other cities`, value: sum(cs.slice(5), r => r[1]), c: '--muted'}] : [])])) : null;
    return [B, W].filter(Boolean); };
  rxExtra.fit = fitAll; // for the data check and the console
  // A place or a LIVE brand: who sells it by type and where it stands in its category (two tiles), and who else sells that category (a table).
  const placeTiles = (live, i) => { const F = fitAll(), L = (F.byM.get((live ? 'b' : 'm') + i) || []).slice().sort((a, b) => b.gr - a.gr), g = sum(L, r => r.gr), cat = live ? F.bcat[i] : F.mcat[i], R = (live ? F.brank : F.mrank).get(cat) || [], pos = R.findIndex(r => r.i === i); if (!L.length) return [];
    const by = {multi: [0, 0], mostly: [0, 0], one: [0, 0]}; for (const r of L) { const t = by[F.C[r.ci].type]; t[0]++; t[1] += r.gr; }
    const T3 = ['multi', 'mostly', 'one'], lead = T3.reduce((a, b) => by[b][1] > by[a][1] ? b : a);
    return [tile('Sold by', unit(L.length, 'creator'), parts(conc(L.map(r => [D.creators[r.ci].handle, r.gr]))), L.length > 1 ? `Top: ${D.creators[L[0].ci].handle} ${pct(L[0].gr, g)}%` : D.creators[L[0].ci].handle),
      tile('Seller mix', pct(by[lead][1], g) + '%', parts(T3.map((t, j) => [SH[t], by[t][1], RAMP[j]])), `from ${{multi: 'multi-merchant', mostly: 'mostly-one', one: 'one-merchant'}[lead]} sellers`),
      pos >= 0 ? tile('In its category', [`No. ${N(pos + 1)}`, h('small', {}, ` of ${N(R.length)}`)], bar1(R.length > 1 ? 1 - pos / (R.length - 1) : 1, '--s1'), `${(p => p >= 10 ? Math.round(p) : p >= 0.1 ? p.toFixed(1) : 'under 0.1')(share(R[pos].gr, sum(R, r => r.gr)) * 100)}% of category GMV`) : null]; };
  const placeMore = (live, i) => { const F = fitAll(), me = (live ? D.brands : D.merchants)[i], b = $('#drawer .rec-b'); if (!b || PSEUDO.test(me.name)) return;
    const cat = live ? F.bcat[i] : F.mcat[i], have = new Set((F.byM.get((live ? 'b' : 'm') + i) || []).map(r => r.ci)), more = (F.rank.get(cat) || []).filter(r => !have.has(r.ci) && D.creators[r.ci].bound && (!live || D.creators[r.ci].L)).slice(0, 5), mx = Math.max(1, ...more.map(r => r.gr)); if (!more.length) return;
    const card = sec('More creators for this category', h('p', {class: 'rx-sub'}, `The biggest ${lc(cat)} sellers, linked now, who have not sold this ${live ? 'brand. LIVE creators only.' : 'place.'}`), h('div', {class: 'lx fx-t fx-more'}, table([
      {k: 'name', label: 'Creator', render: r => h('div', {class: 'who'}, avatar(r.name), h('div', {}, h('span', {class: 'lx-nm'}, h('span', {class: 'lx-n', title: r.name}, r.name), levelChip(r.lvl)), h('small', {}, r.about)))},
      {k: 'gr', label: 'GMV in category', num: true, render: r => gCell(r.gr, mx)}, {k: 'n', label: 'Merchants in category', num: true, fmt: N}, {k: 'rank', label: 'Category rank', num: true, fmt: v => 'No. ' + N(v)},
      {k: 'st', label: 'Seller type', render: r => chip(r.st, r.sc, false)}],
      more.map(r => { const c = D.creators[r.ci], y = F.C[r.ci]; return {name: c.handle, lvl: c.hist.at(-1)[1], about: [indL(c.ind), c.city && c.city !== 'Unknown' ? c.city : ''].filter(Boolean).join(' · '), gr: r.gr, n: r.n, rank: r.rank, st: SH[y.type], sc: STYPE[y.type][1], _open: () => openCreator(c.i)}; }),
      {pageSize: 5, search: false, sortKey: 'gr', stack: ['n']})));
    const lv = [...b.children].find(e => (e.querySelector(':scope > h4') || {}).textContent === 'By creator level'); if (lv) lv.after(card); else b.append(card); };
  // chips: the pop-up passes its chips and gets the name block on top; a page that already names the record passes nothing
  function creatorBio(i, chips) {
    const c = D.creators[i], P = period(), fx = fitAll().C[i], A = anyLvl(() => stats(0, LAST))[i], R = c.R || {}, lvl = c.hist.at(-1)[1], g = A.gmv, live = !!c.L, type = ui.f.type || '';
    const y = new Float64Array(P.m.s + P.m.n); for (let d = 0; d <= P.b; d++) y[d] = gmvDay(c, d);
    const fc = P.b < P.m.s + P.m.n - 1 ? fcSeries(y, P.b, P.m.s, P.m.n) : null, B0 = BENCH[lvl]; let mg = 0; for (let d = P.m.s; d <= P.b; d++) mg += y[d]; // the month so far, for a month that has ended
    // the month against the level's benchmark: a bar to the forecast, a line over it for the likely range, a tick at the benchmark
    const out = fc ? fc.mu : mg, top = Math.max(out, B0 || 0, 1) * 1.04, at = v => +Math.max(0, Math.min(100, v / top * 100)).toFixed(1), r = B0 > 0 ? out / B0 : 0;
    const bullet = h('div', {class: 'bx-bl', role: 'img', 'aria-label': `${fc ? `Forecast ${Rp(fc.mu)}, likely ${Rp(fc.lo)} to ${Rp(fc.hi)}` : `Month ${Rp(mg)}`}${B0 > 0 ? `. ${lvl} benchmark ${Rp(B0)}` : ''}`},
      h('i', {class: 'm', style: `width:${at(out)}%;background:var(${B0 > 0 ? tone(r) : '--base'})`}),
      B0 > 0 ? h('i', {class: 't', title: `${lvl} benchmark: ${Rp(B0)}`, style: `left:${at(B0)}%`}) : null);
    const wd = new Float64Array(7); for (let d = Math.max(0, c.join); d <= LAST; d++) wd[wday(d)] += gmvDay(c, d);
    const wt = wd.reduce((a, b) => a + b, 0), bw = wt > 0 ? wd.indexOf(Math.max(...wd)) : -1;
    // GMV by weekday: seven bars from Monday, the strongest in full colour
    const days = bw < 0 ? null : h('div', {class: 'bx-wd', role: 'img', 'aria-label': `GMV by weekday. ${WDN[bw]} is the strongest.`}, [1, 2, 3, 4, 5, 6, 0].map(k => h('span', {class: k === bw ? 'on' : '', title: `${WDN[k]}: ${pct(wd[k], wt)}% of GMV`}, h('i', {style: `height:${Math.max(2, Math.round(wd[k] / wd[bw] * 30))}px`}), WDN[k][0])));
    const city = c.city && c.city !== 'Unknown' ? c.city : '', nm = c.name && c.name.toLowerCase() !== c.handle.slice(1).toLowerCase() ? c.name : '', tier = (String(R.tier || '').match(/\(([^)]+)\)/) || [])[1];
    // the chips the pop-up made, less the one a tile now shows (LIVE is in the GMV tile), plus the deal
    const tags = chips === undefined ? null : (box => { const k = [...box.children], lab = k.some(e => CLN.includes(e.textContent.trim())); // the 30-day label (Star, Slipping ...) says more than the period's status, so with a label the status goes
      k.forEach(e => { const t = e.textContent.trim(); if (t === 'Does LIVE' || (lab && PST.includes(t))) e.remove(); }); box.append(...[c.salary && 'Salary', c.boundCash && 'Bound cash'].filter(Boolean).map(t => chip(t, '--muted', false))); return box; })(chips || h('div', {class: 'chips'}));
    return bioBox(chips === undefined ? null : idBlock(c.handle, nm, [['pin', city], c.fol ? ['people', `${N(c.fol)} followers${tier ? ' · ' + tier : ''}`] : null], tags),
      [tile('GMV on record', Rp(g), weekCols([[d => c.V.gr[d], 'var(--fmt-video)'], [d => c.L ? c.L.lgr[d] : 0, 'var(--fmt-live)']]), !(g > 0) ? 'No redeemed sale yet' : live && !type ? dots([[`Video ${pct(A.gr, g)}%`, 'var(--fmt-video)'], [`LIVE ${pct(A.lgr, g)}%`, 'var(--fmt-live)']]) : type ? `${type} only` : 'Video only'),
        tile(fc ? `${P.m.k} forecast` : `${P.m.k} GMV`, Rp(out), bullet, B0 > 0 ? (r >= 2 ? `${r >= 10 ? Math.round(r) : r.toFixed(1)}× ${lvl} benchmark` : `${Math.round(r * 100)}% of ${lvl} benchmark`) : fc ? `likely ${Rp(fc.lo)} to ${Rp(fc.hi)}` : 'The month is complete'),
        bw >= 0 ? tile('Strongest day', [h('span', {class: 'bx-w1'}, WDN[bw]), h('span', {class: 'bx-w3'}, WDN[bw].slice(0, 3))], days, `${pct(wd[bw], wt)}% of GMV`) : null, ...fitTiles(fx)],
      aboutRow([[c.bound ? 'Linked' : 'First linked', since(c.join)], ['Agency', R.ag], ['Gender, age', [R.gender, R.age].filter(Boolean).join(' · ')], ['Style', [R.style, R.persona].filter(Boolean).join(' · ')], ['Sells in', listOf((c.inds || [c.ind]).map(indL))], c.hist.length > 1 ? ['Levels', c.hist.map(x => x[1]).join(' to ')] : null],
        h('button', {type: 'button', class: 'btn sm', onclick: () => goTo('data-hub', 'Creator databank', {bank: c.handle.slice(1)})}, 'Roster record')));
  }
  function merchantBio(i, chips) {
    const m = D.merchants[i], cat = fitAll().mcat[i], A = anyLvl(() => mstats(0, LAST))[i], city = m.city && m.city !== 'Unknown' ? m.city : '', where = [city, REGION[m.city]].filter(v => v && v !== 'Unknown').join(' · '), lk = MLINK[i] || [];
    if (chips) [...chips.children].forEach(e => { if (e.textContent === 'On the 27 list') e.remove(); }); // the pop-up says Top 27 twice
    return bioBox(chips === undefined ? null : idBlock(m.name, '', [['store', indL(m.ind)], cat.startsWith('Other ') ? null : ['tag', cat], ['pin', where]], chips),
      [tile('GMV on record', Rp(A.gr), weekCols([[d => sum(lk, ([c, w]) => (c.E.find(e => e.cls.k === m.cls) || c).V.gr[d] * w), 'var(--fmt-video)']]), byWeek), ...(PSEUDO.test(m.name) ? [] : placeTiles(false, i))]);
  }
  function brandBio(i, chips) {
    const br = D.brands[i], cat = fitAll().bcat[i], A = anyLvl(() => bstats(0, LAST))[i], none = br.name === 'No product sold', day = new Float64Array(LAST + 1); // the last entry is not a brand: build_core.py puts the LIVE sessions without a product row there
    for (const r of D.rooms) { const y = r.d <= LAST && r.bl.find(z => z[0] === i); if (y) day[r.d] += r.gr * y[1]; }
    return bioBox(chips === undefined ? null : idBlock(br.name, '', [['live', none ? 'Not a brand: LIVE sessions with no product on record' : 'Dining LIVE brand'], none || cat.startsWith('Other ') ? null : ['tag', cat]], chips),
      [tile('GMV on record', Rp(A.gr), weekCols([[d => day[d], 'var(--fmt-live)']]), byWeek),
        tile('Valid sessions', [N(A.val), h('small', {}, ` of ${N(A.ses)}`)], bar1(share(A.val, A.ses), '--base'), A.val > 0 ? `${Rp(share(A.gr, A.val))} a valid session` : 'None valid yet'), ...(none ? [] : placeTiles(true, i))]);
  }
  // The pop-up opens with the profile card. The name and the chips move there from the top bar, which keeps Back and the format switch
  // and shows the name again once the card has scrolled away. The foot says where the numbers come from.
  const intoDrawer = (bio, extra) => { const d = $('#drawer'), hd = d && d.querySelector('.rec-h'), b = d && d.querySelector('.rec-b'), f = d && d.querySelector('.rec-f'); if (!b) return;
    try { const card = h('div', {class: 'bx-card rx-full'}, bio(hd.querySelector('.chips'))), id = card.querySelector('.bx-id'); b.prepend(card); hd.querySelectorAll('.ava, .muted.small').forEach(e => e.remove()); hd.classList.add('bx-bar');
      if (d._bx) d._bx.disconnect(); if (id && window.IntersectionObserver) (d._bx = new IntersectionObserver(([e]) => hd.classList.toggle('bx-up', !e.isIntersecting), {root: b})).observe(id); } catch (e) { console.warn('bio', e); }
    if (f) { const t = f.querySelector('span'); if (t) t.textContent = SAMPLE ? 'Sample data' : 'Local copy of the database'; if (extra) f.append(...extra); } };
  const oc = openCreator, om = openMerchant, ob = openBrand;
  // the chart and the level split sit side by side (the split used to end the pop-up alone, beside an empty half)
  const pairUp = () => { const k = [...$('#drawer .rec-b').children], t = x => (x.querySelector(':scope > h4') || {}).textContent || '', day = k.find(x => /^GMV by day/.test(t(x))), lv = k.find(x => t(x) === 'By creator level'); if (day && lv) day.after(lv); };
  // the six numbers of the dates picked get the card and the title they have on a creator's record
  const glance = () => { const g = $('#drawer .rec-b > .grid'), P = period(); if (!g) return; const c = h('div', {class: 'sec rx-full'}, h('h4', {}, 'At a glance'), h('p', {class: 'rx-sub'}, `${P.label}, against ${P.plabel}.`)); g.before(c); c.append(g); };
  // a creator who does LIVE gets the format switch in the pop-up too: the numbers there follow it, so it has to be in sight
  const popFmt = i => { const dts = $('#drawer .rec-h'), c = D.creators[i]; if (!dts || !c.L) return;
    dts.append(h('div', {class: 'lx-fmt rx-fmt'}, seg(FMT(), ui.f.type || '', v => { ui.f.type = v; if (typeof RXK !== 'undefined') RXK = 1; render(); openCreator(i); }, 'Format'))); };
  openCreator = function (i) { oc(i); try { popFmt(i); } catch (e) { console.warn('format', e); } intoDrawer(ch => creatorBio(i, ch || null), CREATOR ? [h('button', {type: 'button', class: 'btn sm', onclick: () => { $('#drawer').close(); goCreator(i); }}, 'Full profile')] : null); const on = $('#drawer .rx-dp .on'); if (on) on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.offsetLeft - 16; };
  openMerchant = function (i) { om(i); try { pairUp(); glance(); placeMore(false, i); } catch (e) { console.warn('pop-up', e); } intoDrawer(ch => merchantBio(i, ch || null)); };
  openBrand = function (i) { ob(i); try { pairUp(); glance(); placeMore(true, i); } catch (e) { console.warn('pop-up', e); } intoDrawer(ch => brandBio(i, ch || null)); };
  const bioCard = (title, body) => row(card(title, 'All dates on record.', body));
  if (CREATOR) { const cc = PAGES['Creator check']; PAGES['Creator check'] = () => { const body = [cc()].flat(), sel = body[0] && body[0].querySelector && body[0].querySelector('select[data-k="cx"]');
    if (sel && body.length > 2) body.splice(2, 0, bioCard('Bio', creatorBio(+sel.value))); return body; }; }
  if (PAGES['Merchant check']) { const mc = PAGES['Merchant check']; PAGES['Merchant check'] = () => { const body = [mc()].flat(), sel = body[0] && body[0].querySelector && body[0].querySelector('select[data-k="mx"]'), k = sel && sel.value;
    if (k && body.length > 2) body.splice(2, 0, bioCard('Bio', k[0] === 'b' ? brandBio(+k.slice(1)) : merchantBio(+k.slice(1)))); return body; }; }

  // ================= 6. lists: creators on one page, merchants and brands on one page, each with a Combined / Video / LIVE switch =================
  // The switch is the Type filter (ui.f.type), the one in the filter bar: one state for the page, the bar and every other page, so no two
  // places disagree on what is counted. With LIVE switched off the LIVE numbers are zero, and the other way round (applyScope), which is
  // why one row builder serves all three: s.gmv, s.od + s.lod and the rest already hold only what the switch lets through.
  const FMT = () => [['', [shIc('layers', 15), 'Combined']], ['Video', [shIc('play', 15), 'Video']], ['LIVE', [shIc('live', 15), 'LIVE']]], liveOff = () => !!ui.f.t27 || (!!ui.f.ind && ui.f.ind !== 'Dining');
  const fmtSay = t => t === 'LIVE' ? (liveOff() ? 'LIVE is Dining only. Clear the Industry and Merchants filters to see it.' : 'LIVE only. LIVE counts as Dining.') : t === 'Video' ? 'Video only.' : liveOff() ? 'Video only: these filters leave LIVE out.' : 'Video and LIVE together.';
  const fmtBar = (...more) => { const t = ui.f.type || ''; return h('div', {class: 'tools lx-top'}, h('div', {class: 'lx-fmt'}, seg(FMT(), t, v => { ui.f.type = v; render(); }, 'Format')), ...more, h('span', {class: 'lx-say'}, fmtSay(t))); };
  // quick filters above a list: one chip per question, with how many rows it holds
  const lxChips = (opts, cur, pick, label) => h('div', {class: 'lx-chips', role: 'group', 'aria-label': label}, opts.map(([k, t, n]) => h('button', {type: 'button', class: k === cur ? 'on' : '', 'aria-pressed': String(k === cur), 'data-k': 'lx-' + k, onclick: () => pick(k)}, t, h('b', {}, N(n)))));
  // the bar under a GMV: its length is the size next to the biggest row; parts ([value, colour]) split it by format
  const gCell = (v, max, parts) => h('div', {class: 'lx-g'}, h('b', {}, Rp(v)), v > 0 ? h('i', {style: `--w:${Math.max(3, v / max * 100)}%`}, (parts || [[v, '--base']]).map(([x, c]) => x > 0 ? h('u', {style: `flex:${x} 0 0;background:var(${c})`}) : null)) : null);
  const fmtLegend = () => h('div', {class: 'legend lx-leg'}, 'GMV bar', h('span', {}, h('i', {style: 'background:var(--fmt-video)'}), 'Video'), h('span', {}, h('i', {style: 'background:var(--fmt-live)'}), 'LIVE'));
  const pc1 = v => v ? v.toFixed(1) + '%' : '-', X = (k, label) => ({k, label});
  const lxState = (key, type) => { const st = ui.tab[key] ||= {}; if (st.fmt !== type) Object.assign(st, {fmt: type, key: undefined, d: undefined, page: 0}); return st; }; // other columns: back to the GMV order
  const lxPick = (key, st) => k => { ui.tab[key] = k; Object.assign(st, {key: k === 'up' || k === 'down' ? 'dg' : 'g', d: k === 'down' ? 1 : -1, page: 0}); render(); };
  const lxCap = (show, P) => `${show === 'up' ? 'Biggest rise first.' : show === 'down' ? 'Biggest drop first.' : 'Ranked by GMV.'} Change is against ${P.plabel}. Click a row for the detail.`;
  // Top 27 against the rest (or the one-line note under TikTok direction): video only, so not on LIVE
  const note27 = () => { try { return typeof t27Split === 'function' ? t27Split() : null; } catch (e) { return null; } };
  const withNote = (parts, at, lineOnly) => { const n = note27(); if (n && (!lineOnly || n.tagName === 'P')) parts.splice(at, 0, n); return parts; }; // lineOnly: the list tab keeps the list near the top
  // a tab of one of the four old pages, without its own tab bar, filter line and number cards (its first three parts)
  const oldTab = (page, key, tab) => { const keep = ui.tab[key]; ui.tab[key] = tab; try { return [page()].flat().slice(3); } finally { if (keep === undefined) delete ui.tab[key]; else ui.tab[key] = keep; } };

  // ---------- creators ----------
  const quietAll = (s, P) => dormant(s, P.b) && (!s.c.L || dormant(s, P.b, true));
  const aStatus = (s, P) => !s.linked ? ['Not linked yet', '--muted'] : !s.c.bound ? ['Not linked now', '--muted'] : hitB(s, P) ? ['Hit benchmark', '--growth'] : s.od || s.lod ? ['Sold', '--base'] : s.np || s.ses ? ['Active, no sale', '--ops']
    : quietAll(s, P) ? ['Dormant 14+ days', '--rev'] : ['Quiet', '--muted'];
  function creatorCards(P, S, Sp, type) {
    const t = tot(S), tp = tot(Sp), on = s => s.vAct || s.lAct, a = cnt(S, on), ap = cnt(Sp, on), g = t.gr + t.lgr, gp = tp.gr + tp.lgr, lk = nB(S), od = t.od + t.lod, odp = tp.od + tp.lod;
    const first = (label, c) => kpi(label, Rp(g), {d: delta(g, gp), sub: `vs ${P.plabel}`, c, spark: trend(S, Sp, gmvDay, P).now}), act = label => kpi(label, N(a), {d: delta(a, ap), sub: `${pct(a, lk)}% of ${N(lk)} linked`});
    const per = kpi('GMV / active creator', Rp(ratio(g, a)), {d: delta(ratio(g, a), ratio(gp, ap))}), ord = kpi('Orders', N(od), {d: delta(od, odp)});
    if (type === 'LIVE') return [first('LIVE GMV', '--fmt-live'), kpi('Sessions', N(t.ses), {d: delta(t.ses, tp.ses), sub: `${pct(t.val, t.ses)}% valid`}), ord, kpi('Viewers', N(t.vwr), {d: delta(t.vwr, tp.vwr)}), act('Active LIVE creators'),
      kpi('GMV / LIVE hour', Rp(ratio(g, t.sec / 3600)), {d: delta(ratio(g, t.sec), ratio(gp, tp.sec)), sub: `${N(t.sec / 3600)} hours`})];
    if (type === 'Video') return [first('Video GMV', '--fmt-video'), ord, kpi('AOV', Rp(ratio(t.gs, t.od)), {d: delta(ratio(t.gs, t.od), ratio(tp.gs, tp.od))}), kpi('New posts', N(t.np), {d: delta(t.np, tp.np)}), act('Active creators'), per];
    return [first('Redeemed GMV', '--base'), kpi('Video GMV', Rp(t.gr), {d: delta(t.gr, tp.gr), sub: `${pct(t.gr, g)}% of GMV`}), kpi('LIVE GMV', Rp(t.lgr), {d: delta(t.lgr, tp.lgr), sub: `${pct(t.lgr, g)}% of GMV`}), ord, act('Active creators'), per];
  }
  function creatorList(P, S, type) {
    const live = type === 'LIVE', video = type === 'Video', SP = stats(P.pa, P.pb), FC = fitAll().C, st = lxState('clS', type), status = live ? lStatus : video ? vStatus : aStatus, maxG = Math.max(1, ...S.map(s => s.gmv)), n = P.b - P.a + 1;
    const rows = S.map(s => { const c = s.c, gp = SP[c.i].gmv, od = s.od + s.lod, la = Math.max(s.last, s.lastL), [sl, sc] = status(s, P), aov = ratio(s.gs + s.lgs, od), hrs = s.sec / 3600, fx = FC[c.i], bf = fx.n ? catName(fx.cats[0]) : '';
      return {s, bf, bfs: fx.n ? pct(fx.cats[0].gr, fx.g) : 0, cats: fx.best.filter(k => !k.cat.startsWith('Other ')).map(k => k.cat), sty: sty(fx.type), styk: fx.type, nm: fx.n, name: c.handle, lvl: s.lvl, city: c.city, ind: indL(c.ind), st: sl, sc, g: s.gmv, gp, dg: s.gmv - gp, chg: ratio(s.gmv, gp), vg: s.gr, lg: s.lgr, od, aov, np: s.np, vw: s.vw, ctr: ratio(s.ck, s.vw) * 100, cvr: ratio(s.od, s.ck) * 100,
        ses: s.ses, val: s.val, hrs, vwr: s.vwr, gph: ratio(s.lgr, hrs), bm: pct(s.gmv, bench(s.lvl, P)), idle: la < 0 ? 999 : P.b - la, xg: toCur(s.gmv), xgp: toCur(gp), xvg: toCur(s.gr), xlg: toCur(s.lgr), xaov: toCur(aov), xvw: Math.round(s.vw), xlast: la < 0 ? '' : dLab(la),
        _q: `${c.handle} ${c.city} ${s.lvl} ${indL(c.ind)} ${sl} ${bf} ${sty(fx.type)}`.toLowerCase(), _open: () => openCreator(c.i)}; });
    const noSale = live ? 'LIVE, no sale' : video ? 'Posted, no sale' : 'Active, no sale', dorm = live ? 'No LIVE 14+ days' : 'Dormant 14+ days';
    const FL = {all: ['All', () => true], sold: ['Selling', r => r.g > 0], up: ['Rising', r => r.g > r.gp], down: ['Falling', r => r.g < r.gp], hit: ['Hit benchmark', r => r.st === 'Hit benchmark'], nosale: [noSale, r => r.st === noSale], dorm: [dorm, r => r.st === dorm]};
    const show = FL[ui.tab.clShow] ? ui.tab.clShow : 'all', lastL = live ? 'Last LIVE' : video ? 'Last post' : 'Last active';
    const C = {who: {k: 'name', label: 'Creator', render: r => h('div', {class: 'who'}, avatar(r.name), h('div', {}, h('span', {class: 'lx-nm'}, h('span', {class: 'lx-n', title: r.name}, r.name), levelChip(r.lvl)), h('small', {}, `${r.ind} · ${r.city}`)))},
      fit: {k: 'bf', label: 'Best for', tip: 'The category most of the creator’s GMV on record is in, and how many merchants they sell for', cls: 'lx-q lx-fit', render: r => r.bf ? [h('span', {class: 'lx-bf', title: `${r.bfs}% of GMV on record`}, r.bf), h('small', {class: 'lx-sub'}, `${r.sty} · ${N(r.nm)}`)] : h('span', {class: 'faint'}, 'No sale yet')},
      st: {k: 'st', label: 'Status', cls: 'lx-st', render: r => chip(r.st, r.sc, false)}, g: {k: 'g', label: live ? 'LIVE GMV' : video ? 'Video GMV' : 'GMV', num: true, render: r => gCell(r.g, maxG, [[r.vg, '--fmt-video'], [r.lg, '--fmt-live']])},
      chg: {k: 'chg', label: 'Change', tip: `Against ${P.plabel}`, num: true, render: r => dd(r.g, r.gp)}, vg: {k: 'vg', label: 'Video GMV', num: true, fmt: Rp}, lg: {k: 'lg', label: 'LIVE GMV', num: true, fmt: Rp},
      od: {k: 'od', label: 'Orders', num: true, fmt: N}, aov: {k: 'aov', label: 'AOV', num: true, fmt: Rp, cls: 'lx-o'}, np: {k: 'np', label: 'New posts', num: true, fmt: N}, vw: {k: 'vw', label: 'Views', num: true, fmt: N},
      ctr: {k: 'ctr', label: 'CTR', num: true, fmt: pc1}, cvr: {k: 'cvr', label: 'CVR', num: true, fmt: pc1}, ses: {k: 'ses', label: 'Sessions', num: true, render: r => r.ses ? [N(r.ses), h('small', {class: 'lx-sub'}, `${N(r.val)} valid`)] : '0'},
      vwr: {k: 'vwr', label: 'Viewers', num: true, fmt: N}, gph: {k: 'gph', label: 'GMV / hour', num: true, fmt: Rp},
      bm: {k: 'bm', label: 'Benchmark', num: true, cls: 'lx-q', render: r => meterRow(Math.min(100, r.bm), r.bm >= 100 ? '--growth' : '--base', r.bm + '%', 44)},
      day: {k: '', label: 'By day', fixed: true, cls: 'lx-o', render: r => r.g > 0 ? h('div', {class: 'lx-sp', html: sparkline(Array.from({length: n}, (_, k) => gmvDay(r.s.c, P.a + k)), '--base', 26)}) : ''},
      idle: {k: 'idle', label: lastL, num: true, render: r => r.idle > 900 ? h('span', {class: 'faint'}, 'None') : r.idle ? `${r.idle} d ago` : 'Today'}};
    const cols = (live ? [C.who, C.st, C.fit, C.g, C.chg, C.od, C.ses, C.vwr, C.gph, C.bm, C.day, C.idle] : video ? [C.who, C.st, C.fit, C.g, C.chg, C.od, C.aov, C.np, C.vw, C.ctr, C.cvr, C.bm, C.day, C.idle] : [C.who, C.st, C.fit, C.g, C.chg, C.vg, C.lg, {...C.od, cls: 'lx-o'}, C.np, C.ses, C.bm, C.day, C.idle]).filter(c => c !== C.day || n > 2);
    const cur = CUR(), xcols = [X('name', 'Creator'), X('lvl', 'Level'), X('ind', 'Industry'), X('city', 'City'), X('st', 'Status'), X('bf', 'Best for'), X('bfs', 'Best-for share of GMV %'), X('sty', 'Seller type'), X('nm', 'Merchants sold'), X('xg', `GMV (${cur})`), X('xgp', `GMV ${P.plabel} (${cur})`), ...(type ? [] : [X('xvg', `Video GMV (${cur})`), X('xlg', `LIVE GMV (${cur})`)]), X('od', 'Orders'), X('xaov', `AOV (${cur})`),
      ...(live ? [] : [X('np', 'New posts'), X('xvw', 'Views'), X('ctr', 'CTR %'), X('cvr', 'CVR %')]), ...(video ? [] : [X('ses', 'LIVE sessions'), X('val', 'Valid sessions'), X('hrs', 'LIVE hours'), X('vwr', 'Viewers')]), X('bm', 'Benchmark %'), X('xlast', lastL)];
    // two more ways to cut the list: what a creator is best for, and how many merchants they sell for (both from every sale on record)
    const catL = [...new Set(rows.flatMap(r => r.cats))].sort(), pc = catL.includes(ui.tab.clCat) ? ui.tab.clCat : '', ps = STYPE[ui.tab.clSty] ? ui.tab.clSty : '', base = rows.filter(r => (!pc || r.cats.includes(pc)) && (!ps || r.styk === ps));
    const pick = (label, cur, opts, key) => h('label', {class: 'lx-sel'}, h('span', {}, label), h('select', {'aria-label': label, onchange: e => { ui.tab[key] = e.target.value; st.page = 0; render(); }}, [['', 'Any'], ...opts].map(([v, t]) => h('option', {value: v, selected: v === cur}, t))));
    return card(`Creators · ${P.label}`, lxCap(show, P), h('div', {class: 'lx'}, lxChips(Object.entries(FL).map(([k, [t, f]]) => [k, t, cnt(base, f)]), show, lxPick('clShow', st), 'Show'),
      table(cols, base.filter(FL[show][1]), {sortKey: 'g', pageSize: 25, state: st, xcols, tools: [pick('Best for', pc, catL.map(c => [c, c]), 'clCat'), pick('Seller type', ps, ['multi', 'mostly', 'one', 'none'].map(t => [t, sty(t)]), 'clSty')], stack: live ? ['gph', 'bm', ''] : video ? ['aov', 'ctr', 'cvr', 'bm', ''] : ['od', 'np', 'ses', '']}), type ? null : fmtLegend()));
  }
  // Combined has its own level and activation views: the old ones are video only or LIVE only
  function levelAll(P, S, Sp) {
    const t = tot(S), R = lvlRows(S, Sp), on = s => s.vAct || s.lAct, g = x => x.gr + x.lgr, L = R.filter(r => !r.total);
    return [row(card(`By level · ${P.label}`, 'Level at the end of the dates. Share is of all GMV.', ltable([{label: 'Linked', v: r => N(r.cur.length)}, {label: 'Active', tip: 'A new valid post or a LIVE session', v: r => N(cnt(r.cur, on))}, {label: 'Active %', v: r => pct(cnt(r.cur, on), r.cur.length) + '%'},
        {label: 'Benchmark', tip: 'Creators who hit their level’s benchmark', v: r => N(cnt(r.cur, s => hitB(s, P)))}, {label: 'Video GMV', v: r => Rp(r.t.gr)}, {label: 'LIVE GMV', v: r => Rp(r.t.lgr)}, {label: 'Orders', v: r => N(r.t.od + r.t.lod)},
        {label: 'GMV', tip: 'Redeemed GMV, video and LIVE', v: r => h('b', {}, Rp(g(r.t)))}, {label: 'Share', v: r => pct(g(r.t), g(t)) + '%'}, {label: 'GMV / active', tip: 'GMV per active creator', v: r => Rp(ratio(g(r.t), cnt(r.cur, on)))}, {label: `vs ${P.plabel}`, v: r => dd(g(r.t), g(r.p))}], R))),
      h('div', {class: 'grid g2 mt'}, card('GMV by level', `Bar = ${P.label}. Line = ${P.plabel}.`, columns(L.map(r => ({label: r.lvl, value: g(r.t), target: g(r.p), c: LVC[r.lvl]})), {fmt: short, height: 220})),
        card('Where GMV comes from', 'Share of GMV per level.', donut(L.filter(r => g(r.t) > 0).map(r => ({label: r.lvl, value: g(r.t), c: LVC[r.lvl]})), {fmt: short, center: short(g(t))}))),
      row(levelMoves(P, F))];
  }
  function actAll(P, S, Sp) {
    const on = s => s.vAct || s.lAct, sold = s => s.od > 0 || s.lod > 0, R = lvlRows(S, Sp), ad = trend(S, Sp, (c, d) => c.V.np[d] > 0 || c.V.od[d] > 0 || (c.L && c.L.ses[d] > 0) ? 1 : 0, P);
    return [h('div', {class: 'grid g2 mt'}, card('Activation funnel', `${P.label} · each step is part of the one before`, actFunnel(S.filter(isB), [['Linked creators', null, 'in these filters'], ['Active', on, 'new post or LIVE'], ['Made a sale', sold, 'at least one order'], ['Hit benchmark', s => hitB(s, P), 'for their level']])),
        card('Active creators by day', 'Posted, sold or went LIVE that day.', area([{name: P.m.k, values: ad.now, c: '--base'}, {name: P.pm.k, values: ad.prev, c: '--muted', dash: true, fill: false}], ad.labels, {height: 200}))),
      row(card('Activation by level', 'Dormant = no new post and no LIVE for 14+ days', ltable([{label: 'Linked', v: r => N(r.cur.length)}, {label: 'Active', v: r => N(cnt(r.cur, on))}, {label: 'Active %', v: r => h('b', {}, pct(cnt(r.cur, on), r.cur.length) + '%')},
        {label: 'vs last month', v: r => dd(pct(cnt(r.cur, on), r.cur.length), pct(cnt(r.prev, on), r.prev.length))}, {label: 'Sold', v: r => N(cnt(r.cur, sold))}, {label: 'Sold %', v: r => pct(cnt(r.cur, sold), r.cur.length) + '%'},
        {label: 'Hit benchmark %', v: r => pct(cnt(r.cur, s => hitB(s, P)), r.cur.length) + '%'}, {label: 'Dormant 14+ days', v: r => N(cnt(r.cur, s => quietAll(s, P)))}], R)))];
  }
  if (CREATOR) { const cv0 = PAGES['Creator · Video'], cl0 = PAGES['Creator · LIVE'], toCl = t => () => { ui.tab.cl = t; ui.page = 'Creator · Video'; render(); }, links = {link: ['By level', toCl('level')], full: ['All creators', toCl('list')]};
    Object.assign(SX.cv, links, {tools: null}); Object.assign(SX.cl, links); SX.sum.full = links.full; // Summary's top table leads to the list as well
    const SXA = {...SX.sum, ...links, key: 'ca', tabs: null, ctx: P => { const S = stats(P.a, P.b).filter(s => F(s) && isB(s)), a = cnt(S, s => s.vAct || s.lAct);
      return [['Linked', N(S.length)], ['Active', `${N(a)} (${pct(a, S.length)}%)`], ['Hit benchmark', N(cnt(S, s => hitB(s, P)))], ['Dormant 14+ days', N(cnt(S, s => quietAll(s, P)))]]; }};
    PAGES['Creator · Video'] = () => { const P = period(), type = ui.f.type || '', live = type === 'LIVE', video = type === 'Video';
      const T = [['list', 'Creators'], ['sx', 'Overview'], ['level', 'By level'], ['act', 'Activation'], ...(live ? [] : [['content', 'Content']]), ...(video ? [] : [['ses', 'LIVE sessions']]), ['where', 'What they sell']];
      if (!T.some(t => t[0] === ui.tab.cl)) ui.tab.cl = 'list';
      const tab = ui.tab.cl, top = [fmtBar(), tabs(T, 'cl', 'list')];
      if (tab === 'sx') return [...top, ...withNote(sxView(live ? SX.cl : video ? SX.cv : SXA), 1)];
      const S = stats(P.a, P.b).filter(F), Sp = stats(P.pa, P.pb).filter(F);
      return [...top, ...withNote([h('div', {class: 'grid lx-k'}, creatorCards(P, S, Sp, type))], 1, tab === 'list'), ...(tab === 'list' ? [row(creatorList(P, S, type))] : tab === 'content' ? oldTab(cv0, 'cvt', 'content') : tab === 'ses' ? oldTab(cl0, 'clt', 'ses')
        : tab === 'where' ? [...(live ? [] : oldTab(cv0, 'cvt', 'where')), ...(video ? [] : oldTab(cl0, 'clt', 'where'))] : type ? oldTab(live ? cl0 : cv0, live ? 'clt' : 'cvt', tab) : tab === 'level' ? levelAll(P, S, Sp) : actAll(P, S, Sp))]; };
    Object.assign(LBL, {'Creator · Video': 'Creators'}); Object.assign(PAGE_SUB, {'Creator · Video': 'Every creator and their numbers: video, LIVE or both.'}); }

  // ---------- merchants (video places) and brands (LIVE) ----------
  const keepM = m => (!ui.tab.mvi || m.ind === ui.tab.mvi) && cityOk(m.city) && t27Ok(m), brandsOn = type => type === 'LIVE' || !ui.tab.mvi || ui.tab.mvi === 'Dining'; // brands are Dining; the industry chips are not shown on LIVE
  function merchantRows(P, type) {
    const FM = fitAll(), rows = [], add = r => { r.dg = r.g - r.gp; r.chg = ratio(r.g, r.gp); r.aov = ratio(r.gs, r.od); r.gpn = ratio(r.g, r.n); Object.assign(r, {xg: toCur(r.g), xgp: toCur(r.gp), xaov: toCur(r.aov), xgpn: toCur(r.gpn), xod: Math.round(r.od), xn: Math.round(r.n), _q: `${r.name} ${r.sub} ${r.ind} ${r.kind} ${r.top}`.toLowerCase()}); rows.push(r); };
    if (type !== 'LIVE') { const Mp = mstats(P.pa, P.pb); for (const x of mstats(P.a, P.b)) { const m = x.m; if (!keepM(m)) continue; const top = x.crs.length ? x.crs.reduce((a, b) => b.gr > a.gr ? b : a) : null;
      add({kind: 'Video', name: m.name, ind: indL(m.ind), cat: FM.mcat[m.i], sub: `${FM.mcat[m.i].startsWith('Other ') ? indL(m.ind) : FM.mcat[m.i]} · ${m.city}`, promoted: m.promoted ? 1 : 0, g: x.gr, gp: Mp[m.i].gr, od: x.od, gs: x.gs, cr: x.act, n: x.np, val: 0, byL: x.byL, top: top && top.gr > 0 ? top.s.c.handle : '', tprod: '', _open: () => openMerchant(m.i)}); } }
    if (type !== 'Video' && brandsOn(type)) { const Bp = bstats(P.pa, P.pb); for (const x of bstats(P.a, P.b)) { const br = x.br, np = br.products.length, tp = [...x.prod].sort((a, b) => b.gr - a.gr)[0]; let top = '', tg = 0; for (const [ci, g] of x.crs) if (g > tg) { tg = g; top = D.creators[ci].handle; }
      add({kind: 'LIVE', name: br.name, ind: 'Dining', cat: FM.bcat[br.i], pseudo: br.name === 'No product sold', sub: br.name === 'No product sold' ? 'LIVE sessions with no product on record' : `${FM.bcat[br.i].startsWith('Other ') ? 'LIVE brand' : FM.bcat[br.i]} · ${np} ${np === 1 ? 'product' : 'products'}`, promoted: br.promoted ? 1 : 0, g: x.gr, gp: Bp[br.i].gr, od: x.od, gs: x.gs, cr: x.crs.size, n: x.ses, val: x.val, byL: x.byL, top, tprod: tp && tp.gr > 0 ? tp.p.name : '', _open: () => openBrand(br.i)}); } }
    return rows;
  }
  function merchantCards(P, R, type) {
    const live = type === 'LIVE', video = type === 'Video', g = sum(R, r => r.g), gp = sum(R, r => r.gp), sold = cnt(R, r => r.g > 0), soldP = cnt(R, r => r.gp > 0), prom = R.filter(r => r.promoted), cov = cnt(prom, r => r.n > 0), od = sum(R, r => r.od), n = sum(R, r => r.n);
    const gv = sum(R, r => r.kind === 'Video' ? r.g : 0), what = live ? 'brands' : video ? 'places' : 'places and brands';
    return [kpi(live ? 'LIVE brand GMV' : video ? 'Merchant video GMV' : 'Merchant GMV', Rp(g), {d: delta(g, gp), sub: `vs ${P.plabel}`}),
      ...(type ? [kpi('Orders', N(od), {sub: `AOV ${Rp(ratio(sum(R, r => r.gs), od))}`})] : [kpi('Video place GMV', Rp(gv), {sub: `${pct(gv, g)}% of GMV`}), kpi('LIVE brand GMV', Rp(g - gv), {sub: `${pct(g - gv, g)}% of GMV`})]),
      kpi(live ? 'Brands with sales' : video ? 'Merchants with sales' : 'With sales', N(sold), {d: delta(sold, soldP), sub: `of ${N(R.length)} ${what}`}),
      kpi(live ? 'Promoted brands LIVE' : 'Promoted covered', pct(cov, prom.length) + '%', {sub: `${N(cov)} of ${N(prom.length)} ${live ? 'went LIVE' : video ? 'have a new post' : 'have a post or a session'}`}),
      live ? (ses => kpi('GMV / session', Rp(ratio(g, ses)), {sub: `${N(ses)} sessions`}))(tot(stats(P.a, P.b).filter(F)).ses) : kpi(video ? 'GMV / selling place' : 'GMV / selling one', Rp(ratio(g, sold)), {d: delta(ratio(g, sold), ratio(gp, soldP))}),
      ...(type ? [live ? kpi('Creators selling', N(new Set(bstats(P.a, P.b).flatMap(x => [...x.crs].filter(c => c[1] > 0).map(c => c[0]))).size), {sub: 'sold a brand on LIVE'}) : kpi('New posts', N(n), {sub: `${Rp(ratio(g, n))} a post`})] : [])];
  }
  function merchantList(P, R, type) {
    const live = type === 'LIVE', video = type === 'Video', st = lxState('mlS', type), maxG = Math.max(1, ...R.map(r => r.g));
    const FL = {all: ['All', () => true], sold: ['Selling', r => r.g > 0], up: ['Rising', r => r.g > r.gp], down: ['Falling', r => r.g < r.gp], prom: ['Promoted', r => r.promoted], gap: ['Promoted, no sale', r => r.promoted && !(r.g > 0)], cand: ['Selling, not promoted', r => !r.promoted && r.g > 0]};
    const show = FL[ui.tab.mlShow] ? ui.tab.mlShow : 'all', nL = live ? 'Sessions' : video ? 'New posts' : 'Posts / LIVE', perL = live ? 'GMV / session' : 'GMV / post';
    const C = {who: {k: 'name', label: live ? 'Brand' : video ? 'Merchant' : 'Merchant or brand', render: r => h('div', {class: 'who lx-w'}, avatar(r.name), h('div', {}, h('span', {class: 'lx-nm'}, h('span', {class: 'lx-n', title: r.name}, r.name), r.promoted ? chip('Promoted', '--base', false) : r.pseudo ? chip('Not a brand', '--muted', false) : null), h('small', {}, r.sub)))}, kind: {k: 'kind', label: 'Format', cls: 'lx-st', render: r => chip(r.kind, r.kind === 'LIVE' ? '--fmt-live' : '--fmt-video', false)},
      g: {k: 'g', label: 'GMV', num: true, render: r => gCell(r.g, maxG, [[r.g, r.kind === 'LIVE' ? '--fmt-live' : '--fmt-video']])}, chg: {k: 'chg', label: 'Change', tip: `Against ${P.plabel}`, num: true, render: r => dd(r.g, r.gp)},
      od: {k: 'od', label: 'Orders', num: true, fmt: N}, aov: {k: 'aov', label: 'AOV', num: true, fmt: Rp, cls: 'lx-m'}, cr: {k: 'cr', label: 'Creators', num: true, fmt: N},
      n: {k: 'n', label: nL, tip: type ? null : 'New posts for a place, LIVE sessions for a brand', num: true, render: r => r.kind === 'LIVE' && r.n ? [N(r.n), h('small', {class: 'lx-sub'}, `${N(r.val)} valid`)] : N(r.n)}, gpn: {k: 'gpn', label: perL, num: true, fmt: Rp, cls: 'lx-m'},
      top: {k: 'top', label: 'Lead creator', render: r => r.top || h('span', {class: 'faint'}, '-')}, tprod: {k: 'tprod', label: 'Top product', cls: 'lx-o', render: r => r.tprod || h('span', {class: 'faint'}, '-')},
      mix: {k: '', label: 'Creator level mix', fixed: true, cls: 'lx-o', render: r => r.g > 0 ? mixBar(r.byL) : ''}};
    const cols = live ? [C.who, C.g, C.chg, C.od, C.aov, C.cr, C.n, C.gpn, C.top, C.tprod, C.mix] : video ? [C.who, C.g, C.chg, C.od, C.aov, C.cr, C.n, C.gpn, C.top, C.mix] : [C.who, C.kind, C.g, C.chg, C.od, C.aov, C.cr, C.n, C.top, C.mix];
    const cur = CUR(), xcols = [X('name', live ? 'Brand' : 'Merchant'), X('cat', 'Category'), X('sub', 'About'), X('kind', 'Format'), X('promoted', 'Promoted (1 = yes)'), X('xg', `GMV (${cur})`), X('xgp', `GMV ${P.plabel} (${cur})`), X('xod', 'Orders'), X('xaov', `AOV (${cur})`), X('cr', 'Creators'), X('xn', type ? nL : 'Posts or LIVE sessions'),
      ...(video ? [] : [X('val', 'Valid sessions')]), X('xgpn', `${type ? perL : 'GMV / post or session'} (${cur})`), X('top', 'Lead creator'), ...(video ? [] : [X('tprod', 'Top product')])];
    return card(`${live ? 'Brands' : video ? 'Merchants' : 'Merchants and brands'} · ${P.label}`, lxCap(show, P), h('div', {class: 'lx'}, lxChips(Object.entries(FL).map(([k, [t, f]]) => [k, t, cnt(R, f)]), show, lxPick('mlShow', st), 'Show'),
      table(cols, R.filter(FL[show][1]), {sortKey: 'g', pageSize: 25, state: st, xcols, stack: ['gpn', 'top', 'tprod', '']}), h('div', {class: 'lx-legs'}, type ? null : fmtLegend(), mixLegend())));
  }
  if (PAGES['Merchant check']) { const mv0 = PAGES['Merchant · Video'], ml0 = PAGES['Merchant · LIVE'], toMl = t => () => { ui.tab.ml = t; ui.page = 'Merchant · Video'; render(); }, act = ['To act on', toMl('act')];
    Object.assign(SX.mv, {tools: null, link: act, full: ['All merchants', toMl('list')]}); Object.assign(SX.ml, {link: act, full: ['All brands', toMl('list')]});
    const SXB = {key: 'ma', what: 'merchants', ents: (a, b) => [...merchantEnts(a, b, keepM), ...(brandsOn('') ? brandEnts(a, b) : [])], mets: [sxm('gmv', 'Merchant GMV'), sxm('od'), sxm('aov'), sxm('np'), sxm('ses'), sxm('act', 'Creators selling'), sxm('vw'), sxm('val')],
      dims: [['vert'], ['promo'], ['lvl'], ['region']], drv: 'sum', who: 'Creators selling', link: act, full: ['All merchants and brands', toMl('list')],
      ctx: P => { const R = merchantRows(P, ''), pr = R.filter(r => r.promoted); return [['Places', N(cnt(R, r => r.kind === 'Video'))], ['Brands', N(cnt(R, r => r.kind === 'LIVE'))], ['With sales', N(cnt(R, r => r.g > 0))], ['Promoted covered', `${N(cnt(pr, r => r.n > 0))} of ${N(pr.length)}`]]; }};
    PAGES['Merchant · Video'] = () => { const P = period(), type = ui.f.type || '', live = type === 'LIVE', video = type === 'Video';
      const T = [['list', live ? 'Brands' : video ? 'Merchants' : 'Merchants and brands'], ['sx', 'Overview'], ['ov', 'Detail'], ['who', 'Who sells here'], ['act', 'To act on']];
      if (!T.some(t => t[0] === ui.tab.ml)) ui.tab.ml = 'list';
      const tab = ui.tab.ml, top = [fmtBar(live ? null : seg([['', 'All industries'], ...IND_D.map(i => [i, i === 'Dining' ? 'Dining (SV)' : indL(i)])], ui.tab.mvi || '', v => { ui.tab.mvi = v; render(); }, 'Industry')), tabs(T, 'ml', 'list')];
      if (tab === 'sx') return [...top, ...withNote(sxView(live ? SX.ml : video ? SX.mv : SXB), 1)];
      const R = merchantRows(P, type), v = t => live ? [] : oldTab(mv0, 'mvt', t), l = t => video || !brandsOn(type) ? [] : oldTab(ml0, 'mlt', t);
      return [...top, ...withNote([h('div', {class: 'grid lx-k'}, merchantCards(P, R, type))], 1, tab === 'list'), ...(tab === 'list' ? [row(merchantList(P, R, type))] : [...v(tab), ...l(tab)])]; };
    const pr0 = PAGES['Products']; PAGES['Products'] = () => { if (ui.f.type) ui.tab.pk = ui.f.type; return pr0(); }; // Products sold follows the format picked (it has no combined view)
    Object.assign(LBL, {'Merchant · Video': 'Merchants and brands'}); Object.assign(PAGE_SUB, {'Merchant · Video': 'Every place and LIVE brand, and what sold.'}); }
  // the old page names and their tabs still work: a link, a pin or a saved page opens the merged page in the right format and tab
  const LEG = {'Creator · Video': ['cl', 'cvt'], 'Creator · LIVE': ['cl', 'clt', 'Creator · Video'], 'Merchant · Video': ['ml', 'mvt'], 'Merchant · LIVE': ['ml', 'mlt', 'Merchant · Video']}, render0 = render;
  render = function () { const g = LEG[ui.page], t = g && ui.tab[g[1]];
    if (g && PAGES_ALL.includes(g[2] || ui.page)) { if (t) { ui.tab[g[0]] = t === 'brands' || t === 'products' ? 'list' : t; delete ui.tab[g[1]]; } if (g[2]) { ui.page = g[2]; ui.f.type = 'LIVE'; } }
    return render0.apply(this, arguments); };

  // ================= wiring: the new pages, the team, deep links =================
  if (CREATOR) { PAGES_ALL.push('Home', 'Whole funnel'); Object.assign(LBL, {Home: 'Team home', 'Whole funnel': 'Whole funnel'});
    Object.assign(PAGE_SUB, {Home: 'Your team’s numbers, what needs a look, and where to go.', 'Whole funnel': 'From creator to redeemed GMV: where it grows and where it leaks.'}); }
  try { ui.team = localStorage.getItem('ago-team-page') || 'all'; } catch { ui.team = 'all'; }
  addEventListener('message', e => { const d = e.data || {};
    if (d.ttlsNav) for (const [a, an, p, l, ds, smp] of d.ttlsNav) NAV[a + '|' + p] = [l, ds, smp, an];
    if (d.ttlsTeam && TEAM[d.ttlsTeam] && (d.ttlsTeam !== ui.team || d.ttlsNav)) { ui.team = d.ttlsTeam; if (ui.page === 'Home') render(); }
    // a page picked in the menu while a record is open: the record closes, or it would stay on top of the new page
    if (d.ttlsPage) { const rec = document.getElementById('drawer'); if (rec && rec.open) rec.close(); }
    const o = d.ttlsOpen; if (o && o.type != null && (ui.f.type || '') !== o.type) { ui.f.type = o.type; render(); }
    if (o && o.creator && CREATOR) { const h2 = '@' + String(o.creator).replace(/^@/, '').toLowerCase(), c = D.creators.find(x => x.handle.toLowerCase() === h2); if (c) goCreator(c.i); else toast('This creator has no numbers in these dates.'); } });
})();
