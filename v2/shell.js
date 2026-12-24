// The frame's own part: one menu for the whole app, the phone tab bar, the "sample" mark and the data date.
// Runs once, before the first draw (build/patch_pages.py adds the call to the frame script).
window.APP_NAME = 'AdtreeGO One'; // the product name, used by the frame and the install manifest

window.OPS_SHELL = function (TREE) {
  var OLD = {}; TREE.forEach(function (a) { OLD[a.id] = a; });
  var O = 'ops', CA = 'creator-analyst'; // O: pages served by ops.html (real data through the API)
  var HOME_IC = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 7.3L8 2.5l5.5 4.8v6.2H9.9V9.7H6.1v3.8H2.5z"/></svg>';
  // One place per job. Video and LIVE share one list page per app (the Combined / Video / LIVE switch on the page picks the format).
  // A page that used sample data is left out as soon as a real page does the same job:
  // payouts and the program library (now Payout run, VIP payout, Leaderboard admin), links ending soon (now a view of the
  // Creator databank), payments and bound cash (now Bound cash), partner agencies, campaigns, the activity log.
  var NEW = [
    {id: 'home', name: 'Home', short: 'Home', home: 'Home', sub: 'Your team today', icon: HOME_IC, groups: [
      ['Today', [['Home', 'Team home', CA], ['Whole funnel', 'Whole funnel', CA]]]]},
    {id: 'creator-analyst', name: 'Creator Analyst', short: 'Creators', home: 'Summary', sub: 'How creators perform', groups: [
      ['Performance', [['Summary', 'Summary'], ['Overview', 'Where GMV comes from'], ['Trends', 'Trends over time'], ['Target Achievement', 'Target progress']]],
      ['Creator lists', [['Creator · Video', 'Creators'], ['VIP creators', 'VIP creators (L3, L4)'], ['Level log', 'Level changes'], ['Area & Origin', 'By city and region'], ['Explorer', 'Build your own report']]],
      ['What to do today', [['Action board', 'Top priorities'], ['Fix · Push · Guard', 'Fix, grow or keep'], ['Creator check', 'One creator in detail']]],
      ['Find problems', [['Problem finder', 'What holds creators back'], ['Diagnostics', 'Overall health'], ['Level pipeline', 'Level targets'], ['Content QC', 'Content quality (QC)', O]]],
      ['Forecast', [['Early warning', 'At risk of going quiet'], ['Level forecast', 'Who may change level'], ['Month-end forecast', 'Month-end GMV forecast']]],
      ['Smart insights', [['Creator labels', 'Creator status (auto)'], ['Next best actions', 'Who to focus on'], ['What drives GMV', 'What drives sales']]]]},
    {id: 'merchant-analyst', name: 'Merchant Analyst', short: 'Merchants', home: 'Summary', sub: 'How merchants perform', groups: OLD['merchant-analyst'].groups.map(function (g) { return [g[0], g[2].filter(function (p) { return p[0] !== 'Merchant · LIVE'; }).map(function (p) { return p[0] === 'Merchant · Video' ? [p[0], 'Merchants and brands'] : p; })]; })},
    {id: 'finance-hub', name: 'Finance Hub', short: 'Payouts', home: 'Payout run', sub: 'Payouts, programs, revenue', groups: [
      ['Creator payouts', [['Payout run', 'Payout run', O], ['VIP payout', 'VIP payout', O], ['Creator deals', 'Bound cash', O]]],
      ['Programs', [['Leaderboard', 'Leaderboard admin', O]]],
      ['Revenue', [['TikTok Target', 'Revenue vs TikTok target']]]]},
    {id: 'data-hub', name: 'Data Hub', short: 'Data', home: 'Creator databank', sub: 'Records, benchmarks, trends', groups: [
      ['Records', [['Creator databank', 'Creator databank', O], ['Data Pool', 'Pool health'], ['Merchant Operations', 'Merchant health'], ['Merchant Onboarding', 'New merchant pipeline']]],
      ['Benchmark by industry', [['Benchmark · Accommodation', 'Accommodation'], ['Benchmark · Dining', 'Dining'], ['Benchmark · Things to Do', 'Things to Do']]],
      ['Public trends', [['Trending now', 'Trending now'], ['Trends by industry', 'Trends by industry'], ['Fit with our creators', 'Fit with our creators'], ['Scrape sources', 'Scrape sources']]]]},
    {id: 'acquisition-hub', name: 'Acquisition Hub', short: 'Acquisition', home: 'New active rate', sub: 'Find and sign up creators', groups: [
      ['Daily work', [['New active rate', 'New active rate', O], ['Overview', 'Summary'], ['Mining', 'Creator leads (mining)'], ['Daily Tracker', 'Daily activity'], ['My Creators', 'Creators we brought in'], ['Impact Calculator', 'Offer calculator'], ['Weekly Report', 'Weekly report']]],
      ['Partners', [['Partner agencies', 'Partner agencies', O]]]]},
    {id: 'matchmaking-hub', name: 'Matchmaking Hub', short: 'Campaigns', home: 'Campaign results', sub: 'Campaigns, LIVE and studios', groups: [
      ['Campaigns', [['Campaign results', 'Campaign results', O], ['BD pipeline', 'BD pipeline', O], ['Matchmaking', 'Find creators']]],
      ['LIVE schedule', [['LIVE calendar', 'LIVE calendar'], ['Studio availability', 'Studio availability']]]]},
    {id: 'app-settings', name: 'Settings', short: 'Settings', home: 'Main Targets', sub: 'Targets, team, data', groups: [
      ['Targets', [['Main Targets', 'Business targets', 'finance-hub'], ['Creator Targets', 'Creator targets', 'finance-hub'], ['Set Targets', 'Set monthly targets', 'creator-analyst'], ['Targets', 'Acquisition targets', 'acquisition-hub']]],
      ['Team', [['Team boards', 'Task boards', O], ['Team', 'Users and team', 'acquisition-hub'], ['Rules and defaults', 'Rules and defaults', 'acquisition-hub']]],
      ['Data', [['Data map', 'Data map', O], ['Activity log', 'Activity log', O], ['Data uploads', 'Data uploads', 'acquisition-hub'], ['Metric guide', 'Metric guide', 'creator-analyst']]]]}
  ];
  TREE.length = 0;
  NEW.forEach(function (a) {
    var o = OLD[a.id];
    TREE.push({id: a.id, name: a.name, short: a.short, home: a.home, sub: a.sub, icon: a.icon || o.icon, c1: '#111214', c2: '#111214',
      groups: a.groups.map(function (g) { return [g[0], '--muted', g[1]]; })});
  });

  // frame file -> pages still drawn from sample data ('*' = every page of that file)
  var SAMPLE = {'acquisition-hub': '*', 'matchmaking-hub': ['Campaigns', 'LIVE calendar', 'Studio availability'],
    'data-hub': ['Trending now', 'Trends by industry', 'Fit with our creators', 'Scrape sources', 'Merchant Onboarding']};
  function frameOf(a, page) { var e = entry(a, page); return (e && e[2]) || a.id; }
  function sample(appId, page) {
    if (window.OPS_SAMPLE) return true;
    var a = appOf(appId), s = a && SAMPLE[frameOf(a, page)];
    return s === '*' || !!(s && s.indexOf(page) >= 0);
  }
  // a page can sit in the menu of one app and be drawn by the file of another: find the menu entry a frame's page belongs to
  ownerOf = function (frame, page) {
    var hit = TREE.filter(function (a) { return entry(a, page) && frameOf(a, page) === frame; });
    return !hit.length ? frame : hit.some(function (a) { return a.id === cur.app; }) ? cur.app : hit[0].id;
  };

  // One line per page: what it answers. Shown in the phone menu, in search results and as the hover text; the words after
  // the bar are extra search terms. A label used in two apps gets its own line as "app id|label".
  var DESC = {
    'Team home': 'Your team’s numbers and what needs a look|dashboard today scorecard start',
    'Whole funnel': 'Creators to posts to sales, step by step|conversion drop leak stage pipeline',
    'Summary': 'GMV, orders and what moved them|kpi performance', 'merchant-analyst|Summary': 'Merchant GMV and what moved it|kpi',
    'acquisition-hub|Summary': 'Sign-ups against target', 'Where GMV comes from': 'GMV by line, level and region|mix share',
    'Trends over time': 'Any metric, day by day|chart daily', 'Target progress': 'Pace against this month’s targets|achievement run rate',
    'Creators': 'Every creator: video, LIVE or both|list video creators live creators live sessions livestream level activation content',
    'VIP creators (L3, L4)': 'The top-level creators', 'Level changes': 'Who moved up or down a level|log upgrade downgrade',
    'By city and region': 'Where creators are and where they sell|area origin province', 'Build your own report': 'Pick a measure, group it, export|explorer pivot csv',
    'Top priorities': 'Today’s list, biggest GMV first|action board todo', 'Fix, grow or keep': 'One call per creator|push guard',
    'merchant-analyst|Fix, grow or keep': 'One call per merchant|push guard', 'One creator in detail': 'Bio, numbers and forecast for one creator|profile check',
    'One merchant in detail': 'Bio, numbers and creators for one place|profile check', 'What holds creators back': 'Where creators drop off|problem finder',
    'Overall health': 'Concentration, spread and weak spots|diagnostics', 'Level targets': 'How far each level is from its target|pipeline',
    'Content quality (QC)': 'Invalid posts and the reasons|qc violation', 'At risk of going quiet': 'Creators who are slowing down|early warning churn dormant',
    'Who may change level': 'Likely level-ups and drops|forecast', 'Month-end GMV forecast': 'Where the month will land, with its range|prediction projection accuracy',
    'Creator status (auto)': 'A label per creator from the last 30 days|segment', 'Who to focus on': 'Ranked by GMV at stake|next best action',
    'What drives sales': 'Creator traits that go with GMV|drivers', 'Merchants and brands': 'Every place and LIVE brand, and what sold|list video merchants live brands poi location place',
    'Products sold': 'What sells, product by product|sku', 'Missing creators': 'Promoted places with no creator yet|coverage gap',
    'Merchant status (auto)': 'A label per merchant|segment', 'Payout run': 'This month’s payout list|payment pay', 'VIP payout': 'VIP rules and who qualifies|bonus',
    'Bound cash': 'Bound cash and salary deals|contract deal', 'Leaderboard admin': 'Set up programs, ranks and prizes|program reward',
    'Revenue vs TikTok target': 'Our revenue against TikTok’s target|commission', 'Creator databank': 'Every creator on record, with bio|roster link agency profile',
    'Pool health': 'How complete the creator pool is', 'Merchant health': 'Merchant records and coverage', 'New merchant pipeline': 'Merchants being onboarded',
    'Accommodation': 'Benchmark for hotels and stays', 'Dining': 'Benchmark for dining', 'Things to Do': 'Benchmark for attractions',
    'Trending now': 'What is trending in public', 'Trends by industry': 'Public trends per industry', 'Fit with our creators': 'Trends our creators can use',
    'Scrape sources': 'Where the public data comes from', 'New active rate': 'New creators who posted within 7 days|activation onboarding',
    'Creator leads (mining)': 'Leads to contact|prospect', 'Daily activity': 'What each recruiter did today|tracker', 'Creators we brought in': 'How our sign-ups perform',
    'Offer calculator': 'What an offer costs and returns|impact', 'Weekly report': 'The week on one page', 'Partner agencies': 'Agencies and their creators|mcn',
    'Campaign results': 'How each campaign did|brief', 'BD pipeline': 'Deals from prospect to done|business development brand sales', 'Find creators': 'Match creators to a merchant|matchmaking',
    'LIVE calendar': 'Who is LIVE and when|schedule session', 'Studio availability': 'Free studio slots|room booking', 'Business targets': 'Company targets by month',
    'Creator targets': 'Targets per creator level', 'Set monthly targets': 'Enter, copy or upload targets', 'Acquisition targets': 'Sign-up targets per recruiter',
    'Task boards': 'Team tasks by status|kanban todo', 'Users and team': 'Who is on the team', 'Rules and defaults': 'Default rules for offers',
    'Data map': 'Every table and the page that shows it|source lineage', 'Activity log': 'Who changed what, and when|audit', 'Data uploads': 'Upload a file',
    'Metric guide': 'What every number means|definition glossary'};
  function info(a, p) { return (DESC[a.id + '|' + p[1]] || DESC[p[1]] || '').split('|'); }

  // The team picks which three apps sit next to Home on the phone, and what the Team home page shows first.
  var TEAMS = {all: ['Everyone', ['creator-analyst', 'merchant-analyst', 'finance-hub']], ca: ['Creator Acquisition', ['acquisition-hub', 'creator-analyst', 'data-hub']],
    cm: ['Creator Growth', ['creator-analyst', 'merchant-analyst', 'data-hub']], cs: ['Campaign Specialist', ['matchmaking-hub', 'creator-analyst', 'merchant-analyst']],
    live: ['Live Operator', ['creator-analyst', 'matchmaking-hub', 'merchant-analyst']], ae: ['Account Executive', ['merchant-analyst', 'matchmaking-hub', 'creator-analyst']],
    bd: ['Business Development', ['matchmaking-hub', 'merchant-analyst', 'data-hub']], data: ['Data', ['creator-analyst', 'data-hub', 'finance-hub']]};
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function post(f, m) { try { f.contentWindow.postMessage(m, '*'); } catch (e) {} }
  function phone() { return matchMedia('(max-width:900px)').matches; }
  var WAS = {'Creator · LIVE': 'Creator · Video', 'Merchant · LIVE': 'Merchant · Video'}; // the LIVE lists moved into the merged list pages
  function moved(L) { return (Array.isArray(L) ? L : []).filter(function (k) { return typeof k === 'string'; }).map(function (k) { var i = k.indexOf('|'), p = WAS[k.slice(i + 1)]; return p ? k.slice(0, i + 1) + p : k; }).filter(function (k, i, a) { return a.indexOf(k) === i; }); }
  function parts(k) { var i = k.indexOf('|'), a = appOf(k.slice(0, i)), p = a && entry(a, k.slice(i + 1)); return p ? [a, groupOf(a, p[0]), p] : null; }
  var team = load('ago-team', 'all'), pins = moved(load('ago-pins', [])), rec = moved(load('ago-recent', []));
  if (!TEAMS[team]) team = 'all';

  // phone: a tab bar at the bottom, like an installed app: Home, the team's three apps, and the full menu.
  var TABS = [], bar = document.createElement('nav'); bar.className = 'tb'; bar.setAttribute('aria-label', 'Main');
  document.body.appendChild(bar);
  function drawBar() {
    TABS = ['home'].concat(TEAMS[team][1]);
    bar.innerHTML = TABS.map(function (id) { var a = appOf(id); return '<button type="button" data-app="' + id + '">' + a.icon + '<span>' + a.short + '</span></button>'; }).join('') +
      '<button type="button" id="tbm" aria-expanded="false"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"/></svg><span>Menu</span></button>';
    mark();
  }
  function menu(open) {
    document.body.classList.toggle('nav', open); groups(false);
    document.getElementById('mb').setAttribute('aria-expanded', String(open));
    mark();
  }
  function mark() {
    var open = document.body.classList.contains('nav'), m = document.getElementById('tbm'); if (!m) return;
    m.setAttribute('aria-expanded', String(open));
    bar.querySelectorAll('button').forEach(function (b) {
      var on = b.id === 'tbm' ? open || TABS.indexOf(cur.app) < 0 : !open && b.dataset.app === cur.app;
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.id === 'tbm') menu(!document.body.classList.contains('nav')); else go(b.dataset.app);
  });

  // phone: the pages of the group on screen as a strip under the title, so a sibling page is one tap away.
  // The first button lists the other groups of the app.
  var sub = document.createElement('nav'); sub.className = 'sub-nav'; sub.id = 'sub'; sub.setAttribute('aria-label', 'Pages in this group');
  var sgm = document.createElement('div'); sgm.className = 'sgm'; sgm.hidden = true;
  document.body.appendChild(sub); document.body.appendChild(sgm);
  var DOWN = '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3.5l3 3 3-3"/></svg>';
  function drawSub() {
    var a = appOf(cur.app), g = a && groupOf(a, cur.page); if (!g) { sub.textContent = ''; return; }
    sub.innerHTML = '<button type="button" class="sg" id="sg" aria-expanded="' + !sgm.hidden + '" aria-label="' + esc(g[0]) + ', other groups in ' + esc(a.name) + '"><span>' + esc(g[0]) + '</span>' + DOWN + '</button><div class="sp">' +
      g[2].map(function (p, i) { return '<button type="button" data-i="' + i + '"' + (p[0] === cur.page ? ' class="on" aria-current="page"' : '') + '>' + esc(p[1]) + '</button>'; }).join('') + '</div>';
    var sp = sub.querySelector('.sp'), on = sp.querySelector('.on'); if (on) sp.scrollLeft = on.offsetLeft - sp.offsetLeft - (sp.clientWidth - on.offsetWidth) / 2;
  }
  function groups(open) {
    var a = appOf(cur.app), b = document.getElementById('sg'); sgm.hidden = !open || !a; if (b) b.setAttribute('aria-expanded', String(!sgm.hidden));
    if (sgm.hidden) return;
    sgm.innerHTML = '<div class="sgp" role="menu" aria-label="Groups in ' + esc(a.name) + '"><b>' + esc(a.name) + '</b>' + a.groups.map(function (g, i) {
      return '<button type="button" role="menuitem" data-g="' + i + '"' + (g === groupOf(a, cur.page) ? ' class="on"' : '') + '><span>' + esc(g[0]) + '</span><small>' + g[2].map(function (p) { return esc(p[1]); }).join(' · ') + '</small></button>'; }).join('') + '</div>';
  }
  sub.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.id === 'sg') return groups(sgm.hidden);
    var a = appOf(cur.app), g = groupOf(a, cur.page); groups(false); go(a.id, g[2][+b.dataset.i][0]);
  });
  sgm.addEventListener('click', function (e) {
    var b = e.target.closest('button'), a = appOf(cur.app); groups(false); if (!b) return;
    var g = a.groups[+b.dataset.g], was = last[a.id + '|' + g[0]]; go(a.id, was && entry(a, was) ? was : g[2][0][0]);
  });

  // top bar: pin the page on screen. Pinned and recent pages head the menu.
  var pinB = document.createElement('button'); pinB.type = 'button'; pinB.className = 'gb-p'; pinB.id = 'pin';
  pinB.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2l1.8 3.7 4 .6-2.9 2.8.7 4L8 11.2 4.4 13.1l.7-4L2.2 6.3l4-.6z"/></svg>';
  document.querySelector('.gb-r').appendChild(pinB);
  pinB.addEventListener('click', function () { var k = cur.app + '|' + cur.page, i = pins.indexOf(k); if (i >= 0) pins.splice(i, 1); else pins.unshift(k); pins = pins.slice(0, 8); save('ago-pins', pins); draw(); });
  // menu footer: the team
  var foot = document.querySelector('.sn-f');
  foot.insertAdjacentHTML('afterbegin', '<label class="tm"><span>Team</span><select id="team" aria-label="Your team">' + Object.keys(TEAMS).map(function (k) { return '<option value="' + k + '">' + TEAMS[k][0] + '</option>'; }).join('') + '</select></label>');
  var teamSel = document.getElementById('team');
  function setTeam(t) { if (!TEAMS[t]) t = 'all'; team = t; save('ago-team', t); teamSel.value = t; drawBar(); for (var k in frames) post(frames[k], {ttlsTeam: t}); }
  teamSel.addEventListener('change', function () { setTeam(teamSel.value); });
  teamSel.value = team;

  // phone: the page title in the top bar opens the menu; on a computer the path is links
  document.getElementById('crumb').addEventListener('click', function (e) {
    if (phone()) return menu(!document.body.classList.contains('nav'));
    var b = e.target.closest('button[data-c]'), a = appOf(cur.app); if (!b || !a) return;
    if (b.dataset.c === 'a') go(a.id, a.home); else go(a.id, groupOf(a, cur.page)[2][0][0]);
  });
  addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (!sgm.hidden) groups(false); else if (document.body.classList.contains('nav')) menu(false); }
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '');
    if ((e.key === '/' && !typing) || ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K'))) { e.preventDefault(); find(); }
  });
  function find() { if (phone()) menu(true); var i = document.getElementById('q'); i.focus(); i.select(); }
  document.getElementById('q').placeholder = 'Search pages';

  // the menu: pinned, recent, then app > group > page. Search looks at names, groups, descriptions and extra terms.
  function pageBtn(a, g, p, path) {
    var on = a.id === cur.app && p[0] === cur.page, d = info(a, p)[0];
    var b = el('button', 'p3' + (on ? ' on' : ''), ic(p[1]) + '<span class="pl"><b>' + esc(p[1]) + '</b><small>' + esc(path ? a.name + ' · ' + g[0] : d) + '</small></span>' + (!window.OPS_SAMPLE && sample(a.id, p[0]) ? '<em>sample</em>' : ''));
    b.type = 'button'; b.title = p[1] + (d ? ': ' + d : ''); if (path) b.classList.add('two'); if (on) b.setAttribute('aria-current', 'page');
    b.onclick = function () { q = document.getElementById('q').value = ''; go(a.id, p[0]); };
    return b;
  }
  draw = function () {
    var t = document.getElementById('tree'), s = q.trim().toLowerCase(), key = cur.app + '|' + cur.page; t.textContent = '';
    if (cur.app && rec[0] !== key) { rec = [key].concat(rec.filter(function (k) { return k !== key; })).slice(0, 6); save('ago-recent', rec); }
    if (s) { var n = 0; TREE.forEach(function (a) { a.groups.forEach(function (g) { g[2].forEach(function (p) {
        if ((p[1] + ' ' + p[0] + ' ' + g[0] + ' ' + a.name + ' ' + info(a, p).join(' ')).toLowerCase().indexOf(s) < 0) return; n++; t.appendChild(pageBtn(a, g, p, true)); }); }); });
      if (!n) t.appendChild(el('p', 'sn-e', 'No page has “' + esc(q.trim()) + '” in its name. Try a shorter word.')); }
    else {
      // pinned pages lead (the user chose them); recent ones follow the apps, so the app list keeps its place
      var block = function (name, keys) { var rows = keys.map(parts).filter(Boolean); if (!rows.length) return;
        t.appendChild(el('div', 'sn-l', name)); rows.forEach(function (r) { t.appendChild(pageBtn(r[0], r[1], r[2], true)); }); };
      block('Pinned', pins);
      t.appendChild(el('div', 'sn-l', 'Apps'));
      TREE.forEach(function (a) { var on = a.id === cur.app, open = a.id === openApp, w = el('div', 'app' + (open ? ' open' : ''));
        var b = el('button', 'a1' + (on ? ' on' : ''), '<span class="ti">' + a.icon + '</span><span class="nm"><b>' + esc(a.name) + '</b><span>' + esc(a.sub) + '</span></span>' + CHEV); b.type = 'button'; b.setAttribute('aria-expanded', String(open)); b.title = a.name + ': ' + a.sub;
        // a computer opens the app at once; a phone only unfolds it, so its pages can be read before one is picked
        b.onclick = function () { if (open) { openApp = ''; draw(); } else if (on || phone()) { openApp = a.id; draw(); } else go(a.id, last[a.id] || a.home); }; w.appendChild(b);
        if (open) { var gs = el('div', 'gs'); a.groups.forEach(function (g, gi) { var has = on && g[2].some(function (p) { return p[0] === cur.page; }), gk = a.id + '|' + g[0], op = openG[gk] != null ? openG[gk] : has || a.groups.length <= 4 || gi === 0;
            var gw = el('div', 'grp' + (op ? ' open' : '') + (has ? ' on' : '')), gb = el('button', 'g2', '<span class="nm">' + esc(g[0]) + '</span><b>' + g[2].length + '</b>' + CHEV); gb.type = 'button'; gb.title = g[0]; gb.setAttribute('aria-expanded', String(op));
            gb.onclick = function () { openG[gk] = !op; draw(); }; gw.appendChild(gb);
            if (op) { var ps = el('div', 'ps'); g[2].forEach(function (p) { ps.appendChild(pageBtn(a, g, p)); }); gw.appendChild(ps); }
            gs.appendChild(gw); }); w.appendChild(gs); }
        t.appendChild(w); });
      block('Recent', rec.filter(function (k) { return k !== key && pins.indexOf(k) < 0; }).slice(0, 3));
    }
    var a = appOf(cur.app), g = a && groupOf(a, cur.page);
    if (g) last[a.id + '|' + g[0]] = cur.page;
    document.getElementById('crumb').innerHTML = a ? '<button type="button" data-c="a">' + esc(a.name) + '</button><i>/</i>' + (g ? '<button type="button" data-c="g">' + esc(g[0]) + '</button><i>/</i>' : '') + '<b>' + esc(labelOf(a, cur.page)) + '</b>' : '';
    var d = document.getElementById('dstate'), sm = sample(cur.app, cur.page), pinned = pins.indexOf(key) >= 0;
    d.textContent = sm ? 'Sample data' : 'Real data';
    d.title = window.OPS_SAMPLE ? 'Sample build: every number here is made up.' : sm ? 'This screen still shows sample numbers. No real source is connected to it yet.' : 'This screen reads the local copy of the database.';
    d.className = 'gb-d' + (sm ? ' smp' : '');
    pinB.setAttribute('aria-pressed', String(pinned)); pinB.title = pinned ? 'Unpin this page' : 'Pin this page to the top of the menu'; pinB.setAttribute('aria-label', pinB.title);
    document.title = (a && cur.page ? labelOf(a, cur.page) + ' · ' : '') + APP_NAME;
    drawSub(); mark();
  };

  // a frame can ask for another page ({ttlsGo: [app, page, what to open there]}), pick the team, or ask for the search box.
  // Every frame is told the team and the list of pages when it has loaded.
  var go0 = go, pend = {};
  go = function (id, page, open) {
    if (WAS[page]) { page = WAS[page]; open = open || {type: 'LIVE'}; }
    go0(appOf(id) ? id : 'home', page);
    var k = shown, f = frames[k];
    if (f && !f.dataset.plus) { f.dataset.plus = '1'; f.addEventListener('load', function () {
      post(f, {ttlsTeam: team, ttlsNav: TREE.reduce(function (all, a) { a.groups.forEach(function (g) { g[2].forEach(function (p) { all.push([a.id, a.name, p[0], p[1], info(a, p)[0], sample(a.id, p[0]) ? 1 : 0]); }); }); return all; }, [])});
      if (pend[k]) { post(f, {ttlsOpen: pend[k]}); delete pend[k]; } }); }
    if (open) { if (ready[k]) post(f, {ttlsOpen: open}); else pend[k] = open; }
  };
  addEventListener('message', function (e) { var d = e.data || {};
    if (d.ttlsGo && d.ttlsGo.length) go(d.ttlsGo[0], d.ttlsGo[1], d.ttlsGo[2]);
    if (d.ttlsTeam && d.ttlsTeam !== team) setTeam(d.ttlsTeam);
    if (d.ttlsFind) find(); });
  drawBar();
  fetch('data/meta.json').then(function (r) { return r.json(); }).then(function (m) {
    var p = m.last.split('-'), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    document.getElementById('dto').textContent = 'Data to ' + +p[2] + ' ' + M[p[1] - 1] + ' ' + p[0];
  }).catch(function () {});
};
