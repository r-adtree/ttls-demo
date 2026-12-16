// The frame's own part: one menu for the whole app, the phone tab bar, the "sample" mark and the data date.
// Runs once, before the first draw (build/patch_pages.py adds the call to the frame script).
window.APP_NAME = 'AdtreeGO One'; // the product name, used by the frame and the install manifest

window.OPS_SHELL = function (TREE) {
  var OLD = {}; TREE.forEach(function (a) { OLD[a.id] = a; });
  var O = 'ops'; // pages served by ops.html (real data through the API)
  // One place per job. A page that used sample data is left out as soon as a real page does the same job:
  // payouts and the program library (now Payout run, VIP payout, Leaderboard admin), links ending soon (now a view of the
  // Creator databank), payments and bound cash (now Bound cash), partner agencies, campaigns, the activity log.
  var NEW = [
    {id: 'creator-analyst', name: 'Creator Analyst', short: 'Creators', home: 'Summary', sub: 'How creators perform', groups: [
      ['Performance', [['Summary', 'Summary'], ['Overview', 'Where GMV comes from'], ['Trends', 'Trends over time'], ['Target Achievement', 'Target progress']]],
      ['Creator lists', [['Creator · Video', 'Video creators'], ['Creator · LIVE', 'LIVE creators'], ['VIP creators', 'VIP creators (L3, L4)'], ['Level log', 'Level changes'], ['Area & Origin', 'By city and region'], ['Explorer', 'Build your own report']]],
      ['What to do today', [['Action board', 'Top priorities'], ['Fix · Push · Guard', 'Fix, grow or keep'], ['Creator check', 'One creator in detail']]],
      ['Find problems', [['Problem finder', 'What holds creators back'], ['Diagnostics', 'Overall health'], ['Level pipeline', 'Level targets'], ['Content QC', 'Content quality (QC)', O]]],
      ['Forecast', [['Early warning', 'At risk of going quiet'], ['Level forecast', 'Who may change level'], ['Month-end forecast', 'Month-end GMV forecast']]],
      ['Smart insights', [['Creator labels', 'Creator status (auto)'], ['Next best actions', 'Who to focus on'], ['What drives GMV', 'What drives sales']]]]},
    {id: 'merchant-analyst', name: 'Merchant Analyst', short: 'Merchants', home: 'Summary', sub: 'How merchants perform', groups: OLD['merchant-analyst'].groups.map(function (g) { return [g[0], g[2]]; })},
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
      ['Campaigns', [['Campaign results', 'Campaign results', O], ['Matchmaking', 'Find creators']]],
      ['LIVE schedule', [['LIVE calendar', 'LIVE calendar'], ['Studio availability', 'Studio availability']]]]},
    {id: 'app-settings', name: 'Settings', short: 'Settings', home: 'Main Targets', sub: 'Targets, team, data', groups: [
      ['Targets', [['Main Targets', 'Business targets', 'finance-hub'], ['Creator Targets', 'Creator targets', 'finance-hub'], ['Set Targets', 'Set monthly targets', 'creator-analyst'], ['Targets', 'Acquisition targets', 'acquisition-hub']]],
      ['Team', [['Team boards', 'Task boards', O], ['Team', 'Users and team', 'acquisition-hub'], ['Rules and defaults', 'Rules and defaults', 'acquisition-hub']]],
      ['Data', [['Data map', 'Data map', O], ['Activity log', 'Activity log', O], ['Data uploads', 'Data uploads', 'acquisition-hub'], ['Metric guide', 'Metric guide', 'creator-analyst']]]]}
  ];
  TREE.length = 0;
  NEW.forEach(function (a) {
    var o = OLD[a.id];
    TREE.push({id: a.id, name: a.name, short: a.short, home: a.home, sub: a.sub, icon: o.icon, c1: '#111214', c2: '#111214',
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

  // phone: a tab bar at the bottom, like an installed app. The last tab opens the full menu.
  var TABS = ['creator-analyst', 'merchant-analyst', 'finance-hub', 'data-hub'];
  var bar = document.createElement('nav'); bar.className = 'tb'; bar.setAttribute('aria-label', 'Main');
  bar.innerHTML = TABS.map(function (id) { return '<button type="button" data-app="' + id + '">' + OLD[id].icon + '<span>' + appOf(id).short + '</span></button>'; }).join('') +
    '<button type="button" id="tbm" aria-expanded="false"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"/></svg><span>Menu</span></button>';
  document.body.appendChild(bar);
  function menu(open) {
    document.body.classList.toggle('nav', open);
    document.getElementById('tbm').setAttribute('aria-expanded', String(open));
    document.getElementById('mb').setAttribute('aria-expanded', String(open));
    mark();
  }
  function mark() {
    var open = document.body.classList.contains('nav');
    document.getElementById('tbm').setAttribute('aria-expanded', String(open));
    bar.querySelectorAll('button').forEach(function (b) {
      var on = b.id === 'tbm' ? open || TABS.indexOf(cur.app) < 0 : !open && b.dataset.app === cur.app;
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.id === 'tbm') menu(!document.body.classList.contains('nav')); else go(b.dataset.app);
  });
  // phone: the page title in the top bar opens the menu at the page's own group
  document.getElementById('crumb').addEventListener('click', function () { if (matchMedia('(max-width:900px)').matches) menu(!document.body.classList.contains('nav')); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('nav')) menu(false); });

  var draw0 = draw;
  draw = function () {
    draw0();
    var a = appOf(openApp);
    if (a && !q.trim() && !window.OPS_SAMPLE) document.querySelectorAll('#tree .app.open .p3').forEach(function (b) {
      a.groups.forEach(function (g) { g[2].forEach(function (p) {
        if (p[1] === b.title && sample(a.id, p[0]) && !b.querySelector('em')) b.insertAdjacentHTML('beforeend', '<em>sample</em>');
      }); });
    });
    var d = document.getElementById('dstate'), s = sample(cur.app, cur.page);
    d.textContent = s ? 'Sample data' : 'Real data';
    d.title = window.OPS_SAMPLE ? 'Sample build: every number here is made up.' : s ? 'This screen still shows sample numbers. No real source is connected to it yet.' : 'This screen reads the local copy of the database.';
    d.className = 'gb-d' + (s ? ' smp' : '');
    var ca = appOf(cur.app);
    document.title = (ca && cur.page ? labelOf(ca, cur.page) + ' · ' : '') + APP_NAME;
    mark();
  };
  fetch('data/meta.json').then(function (r) { return r.json(); }).then(function (m) {
    var p = m.last.split('-'), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    document.getElementById('dto').textContent = 'Data to ' + +p[2] + ' ' + M[p[1] - 1] + ' ' + p[0];
  }).catch(function () {});
};
