/* UI: routing, rendering and event handling. */
(function () {
  'use strict';
  var HT = window.HT, S = HT.store, CFG = HT.config, CH = HT.charts;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pct(p) { return p == null ? '–' : Math.round(p * 100) + '%'; }
  function num1(v) { return v == null ? '–' : (Math.round(v * 10) / 10).toString(); }
  function yy(mi) { return '’' + String(mi.y).slice(2); }
  function fmtDay(ds, opt) { var p = S.parse(ds); return p.toLocaleDateString('en-US', opt); }
  var CV = ['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)'];

  var I = {
    check: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3"/></svg>',
    more: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
    sun: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/></svg>',
    cloud: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18a4.5 4.5 0 01-.5-8.97A6 6 0 0118 10.5 3.75 3.75 0 0117.25 18z"/></svg>',
    caret: '<svg class="caret" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    home: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z"/></svg>',
    cal: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16M8 14h2M14 14h2M8 17h2"/></svg>',
    gym: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h8v5a4 4 0 01-8 0zM8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8.5 20h7"/></svg>',
    grid: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };

  var route = 'dashboard', user = null, syncState = 'local', firstSnap = true, panelOpen = false;
  var dirty = false, pointerDown = false; /* protein edits redraw once you finish typing */

  /* ================= tabs ================= */
  /* Desktop and tablet: one row of tabs, with every month grouped under a single Months tab.
     Phones: a floating dock at the bottom (see renderDock). */
  function navKey() {
    if (S.byKey[route]) return route;
    var t = S.today().slice(0, 7);
    return S.byKey[t] ? t : (S.today() < CFG.startDate ? S.months[0].key : S.months[S.months.length - 1].key);
  }
  function renderTabs() {
    var h = '', onMonth = !!S.byKey[route], mk = navKey(), mi = S.byKey[mk];
    function tab(r, label, extra) {
      return '<a class="tab' + (route === r ? ' on' : '') + '" href="#/' + r + '"' + (route === r ? ' aria-current="page"' : '') + '>' + label + (extra || '') + '</a>';
    }
    h += tab('dashboard', 'Dashboard');
    h += '<button type="button" class="tab tab-months' + (onMonth ? ' on' : '') + (panelOpen ? ' open' : '') + '" data-act="months" aria-haspopup="dialog" aria-expanded="' + panelOpen + '" aria-controls="monthPanel">' +
      '<span>' + (onMonth ? mi.name + ' ' + mi.y : 'Months') + '</span>' + I.caret +
      '<i class="tbar"><b style="width:' + Math.round(S.monthStats(mk).progress * 100) + '%"></b></i></button>';
    h += tab('gym', 'Gym');
    h += tab('board', 'Board', route !== 'board' && HT.board ? HT.board.badge() : '');
    h += tab('quests', 'Quests') + tab('awards', 'Awards') + tab('ranks', 'Ranks') + tab('guide', 'Guide');
    $('#tabs').innerHTML = h;
    renderDock();
    if (panelOpen) renderPanel();
  }

  var MORE = { board: 1, quests: 1, awards: 1, guide: 1 };
  function renderDock() {
    var items = [['dashboard', 'Home', I.home], ['months', 'Months', I.cal], ['gym', 'Gym', I.gym], ['ranks', 'Ranks', I.trophy], ['more', 'More', I.grid]];
    var h = '<div class="dock-in">';
    items.forEach(function (x) {
      var on = x[0] === 'months' ? !!S.byKey[route] : x[0] === 'more' ? !!MORE[route] : route === x[0];
      var badge = x[0] === 'more' && route !== 'board' && HT.board ? HT.board.badge() : '';
      var inner = x[2] + '<span>' + x[1] + '</span>' + badge;
      if (x[0] === 'months' || x[0] === 'more') {
        h += '<button type="button" class="dk' + (on ? ' on' : '') + '" data-act="' + x[0] + '"' + (x[0] === 'months' ? ' aria-expanded="' + panelOpen + '" aria-controls="monthPanel"' : '') + '>' + inner + '</button>';
      } else {
        h += '<a class="dk' + (on ? ' on' : '') + '" href="#/' + x[0] + '"' + (on ? ' aria-current="page"' : '') + '>' + inner + '</a>';
      }
    });
    h += '</div>';
    if (S.today() >= CFG.startDate && S.today() <= CFG.endDate) h += '<button type="button" class="dock-fab" data-act="g-quick" aria-label="Log a workout or sport">' + I.plus + '</button>';
    $('#dock').innerHTML = h;
  }

  /* ---------- the Months group: every month in one panel ---------- */
  function renderPanel() {
    var t = S.today(), years = {}, order = [], p = $('#monthPanel');
    S.months.forEach(function (mi) { if (!years[mi.y]) { years[mi.y] = []; order.push(mi.y); } years[mi.y].push(mi); });
    var h = '<div class="mp-head"><h2>Months</h2><button type="button" class="gbtn" data-act="months-close" aria-label="Close months">' + I.x + '</button></div>';
    order.forEach(function (y) {
      h += '<section class="mp-year"><h3>' + y + '</h3><div class="mp-grid">';
      years[y].forEach(function (mi) {
        var st = S.monthStats(mi.key), fut = !st.tracked, now = t.slice(0, 7) === mi.key;
        h += '<a class="mtile' + (route === mi.key ? ' on' : '') + (now ? ' now' : '') + (fut ? ' fut' : '') + '" href="#/' + mi.key + '"' + (route === mi.key ? ' aria-current="page"' : '') +
          ' aria-label="' + mi.name + ' ' + mi.y + (fut ? ', not started' : ', ' + pct(st.progress) + ' done') + (now ? ', this month' : '') + '">' +
          '<b>' + mi.short + '</b><span>' + (fut ? '–' : pct(st.progress)) + '</span><i class="bar"><i style="width:' + Math.round(st.progress * 100) + '%"></i></i></a>';
      });
      h += '</div></section>';
    });
    p.innerHTML = h;
    placePanel();
  }
  function placePanel() {
    var p = $('#monthPanel'), btn = $('#tabs .tab-months');
    if (!p || p.hidden) return;
    if (window.matchMedia('(max-width: 719px)').matches || !btn) { p.style.top = p.style.left = ''; return; }
    var r = btn.getBoundingClientRect(), bar = $('.tabs').getBoundingClientRect();
    p.style.top = Math.round(bar.bottom + 6) + 'px';
    p.style.left = Math.round(Math.max(12, Math.min(r.left, window.innerWidth - p.offsetWidth - 12))) + 'px';
  }
  function setPanel(open) {
    if (panelOpen === open) return;
    panelOpen = open;
    var p = $('#monthPanel');
    p.hidden = !open;
    document.body.classList.toggle('mp-open', open);
    renderTabs();
    if (open) { var f = p.querySelector('.mtile.on') || p.querySelector('.mtile.now') || p.querySelector('.mtile'); if (f) f.focus({ preventScroll: true }); }
  }
  window.addEventListener('scroll', placePanel, { passive: true });
  window.addEventListener('resize', placePanel);

  function openMore() {
    var light = document.documentElement.dataset.theme === 'light';
    var links = [['board', 'Board', 'Leaderboard and live feed'], ['quests', 'Quests', 'Real-life quests with friends'], ['awards', 'Awards', 'Every achievement and its XP'], ['guide', 'Guide', 'How everything works']];
    openDlg('<h2>More</h2><nav class="more-list" aria-label="More pages">' + links.map(function (l) {
      return '<a href="#/' + l[0] + '" data-close' + (route === l[0] ? ' aria-current="page" class="on"' : '') + '><b>' + l[1] + (l[0] === 'board' && HT.board ? HT.board.badge() : '') + '</b><span>' + l[2] + '</span></a>';
    }).join('') + '</nav><div class="more-row"><button type="button" class="btn ghost" data-act="sync">' + I.cloud + '<span>' + esc($('#syncChip span') ? $('#syncChip span').textContent : 'Sync') + '</span></button>' +
      '<button type="button" class="btn ghost" data-act="theme">' + (light ? I.moon : I.sun) + '<span>' + (light ? 'Dark theme' : 'Light theme') + '</span></button>' +
      '<button type="button" class="btn ghost" data-act="menu">' + I.more + '<span>Backup</span></button></div>' +
      '<div class="dfoot"><span></span><button class="btn ghost" data-close>Close</button></div>');
  }

  /* ================= dashboard ================= */
  function scale(kind, key, d, val) {
    var h = '<div class="scale ' + kind + '" role="group" aria-label="' + (kind === 'mood' ? 'Mood' : 'Motivation') + ', 1 to 10">';
    for (var n = 1; n <= 10; n++) {
      h += '<button type="button" class="sc' + (n === val ? ' on' : n < val ? ' lte' : '') + '" data-act="scale" data-kind="' + kind +
        '" data-key="' + key + '" data-d="' + d + '" data-val="' + n + '" aria-pressed="' + (n === val) + '">' + n + '</button>';
    }
    return h + '</div>';
  }

  function todayCard() {
    var t = S.today();
    if (t < CFG.startDate) {
      return '<section class="card today"><h2>Today</h2><p class="muted">Your tracker starts on ' + fmtDay(CFG.startDate, { month: 'long', day: 'numeric', year: 'numeric' }) + '.</p></section>';
    }
    if (t > CFG.endDate) {
      return '<section class="card today"><h2>The year is complete</h2><p class="muted">Open any month to look back on how it went.</p></section>';
    }
    var key = t.slice(0, 7), d = Number(t.slice(8)), habits = S.habitsOf(key);
    var done = habits.filter(function (hh) { return S.isChecked(key, hh.id, d); }).length;
    var mood = S.getScore(key, 'mood', d), mot = S.getScore(key, 'motivation', d);
    var h = '<section class="card today" aria-labelledby="todayH">' +
      '<div class="today-head">' + CH.ring(habits.length ? done / habits.length : 0, 64, 7, 'var(--done)') +
      '<div><h2 id="todayH">Today</h2><p class="muted">' + fmtDay(t, { weekday: 'long', month: 'long', day: 'numeric' }) + '</p></div>' +
      '<div class="today-count"><b>' + done + '</b> of ' + habits.length + ' done</div></div>';
    if (!habits.length) {
      h += '<p class="empty">No habits yet. Open <a href="#/' + key + '">this month</a> and add your first one.</p>';
    } else {
      h += '<div class="pills">';
      habits.forEach(function (hh, i) {
        var on = S.isChecked(key, hh.id, d);
        if (hh.kind === 'protein') {
          h += '<div class="pill auto c' + (i % 5) + (on ? ' on' : '') + '" title="Ticks itself when your protein reaches the goal">' +
            '<span class="pname">' + esc(hh.name) + '</span><span class="box">' + (on ? I.check : '') + '</span></div>';
          return;
        }
        h += '<button type="button" class="pill c' + (i % 5) + (on ? ' on' : '') + '" data-act="tick" data-key="' + key + '" data-h="' + hh.id + '" data-d="' + d + '" aria-pressed="' + on + '">' +
          '<span class="pname">' + esc(hh.name) + '</span><span class="box">' + (on ? I.check : '') + '</span></button>';
      });
      h += '</div>';
    }
    h += '<div class="mind"><div><span class="lbl">Mood</span>' + scale('mood', key, d, mood) + '</div>' +
      '<div><span class="lbl">Motivation</span>' + scale('motivation', key, d, mot) + '</div></div>' + proteinQuick(key, d) + '</section>';
    return h;
  }

  function proteinQuick(key, d) {
    var goal = S.proteinGoalOf(key), v = S.getProtein(key, d), p = Math.min(1, v / goal);
    return '<div class="pquick"><label class="lbl" for="pq">Protein today</label><div class="pq-row">' +
      '<input id="pq" class="pinput wide' + (v >= goal ? ' hit' : '') + '" type="number" inputmode="numeric" min="0" max="999" step="1" value="' + (v || '') + '" placeholder="0" ' +
      'data-act="protein" data-key="' + key + '" data-d="' + d + '" aria-label="Protein eaten today, in grams">' +
      '<span class="pq-goal">of ' + goal + ' g</span><div class="bar pq-bar"><i style="width:' + Math.round(p * 100) + '%"></i></div></div></div>';
  }

  function yearCard(o) {
    return '<section class="card year" aria-label="Year so far">' +
      '<div class="year-ring">' + CH.ring(o.progress, 120, 11, 'var(--c0)') + '<div class="ring-c"><b>' + pct(o.total ? o.progress : null) + '</b><span>habits done</span></div></div>' +
      '<dl class="stats">' +
      '<div><dt>Day streak</dt><dd>' + o.streak + '<small> best ' + o.best + '</small></dd></div>' +
      '<div><dt>Mindset score</dt><dd>' + pct(o.mindset) + '</dd></div>' +
      '<div><dt>Ticks logged</dt><dd>' + o.completed + '<small> of ' + o.total + '</small></dd></div>' +
      '<div><dt>Days left</dt><dd>' + o.daysLeft + '</dd></div></dl>' +
      '<p class="note">A day counts toward your streak when you finish at least half of your habits.</p></section>';
  }

  function heatCard(stats) {
    var rows = '';
    stats.forEach(function (s) {
      var by = {}; s.days.forEach(function (x) { by[x.d] = x; });
      rows += '<div class="hrow"><a class="hl" href="#/' + s.key + '">' + s.mi.short + ' ' + yy(s.mi) + '</a>';
      for (var d = 1; d <= 31; d++) {
        var x = by[d];
        if (!x) { rows += '<i class="hc na"></i>'; continue; }
        var p = x.future ? 0 : (x.pct > 0 ? 0.28 + 0.72 * x.pct : 0);
        var tip = fmtDay(x.ds, { month: 'short', day: 'numeric' }) + (x.future ? '' : ': ' + x.done + ' of ' + s.habits + ' done');
        rows += '<i class="hc' + (x.future ? ' fut' : '') + (x.isToday ? ' now' : '') + '" style="--p:' + p.toFixed(2) + '" data-go="' + s.key + '" title="' + tip + '"></i>';
      }
      rows += '<span class="hp">' + (s.tracked ? pct(s.progress) : '') + '</span></div>';
    });
    return '<section class="card heat" aria-labelledby="heatH"><div class="card-head"><h2 id="heatH">Every day at a glance</h2>' +
      '<div class="legend" aria-hidden="true"><span>Less</span><i style="--p:0"></i><i style="--p:.4"></i><i style="--p:.65"></i><i style="--p:.85"></i><i style="--p:1"></i><span>More</span></div></div>' +
      '<div class="scroll" id="heatScroll"><div class="heatgrid" role="img" aria-label="Heatmap of the share of habits completed on each day, one row per month">' + rows + '</div></div></section>';
  }

  function monthCards(stats) {
    var h = '<div class="mcards">';
    stats.forEach(function (s) {
      var fut = !s.tracked;
      h += '<a class="mcard' + (fut ? ' is-future' : '') + '" href="#/' + s.key + '">' +
        '<h3>' + s.mi.name + ' ' + s.mi.y + '</h3>' +
        '<div class="mc-pct">' + (fut ? 'Not started' : pct(s.progress)) + '</div>' +
        '<div class="bar"><i style="width:' + Math.round(s.progress * 100) + '%"></i></div>' +
        '<dl><div><dt>Habits</dt><dd>' + s.habits + '</dd></div>' +
        '<div><dt>Completed</dt><dd>' + (fut ? '–' : s.completed) + '</dd></div>' +
        '<div><dt>Mindset</dt><dd>' + pct(s.mindset) + '</dd></div></dl></a>';
    });
    return h + '</div>';
  }

  function dashboardHTML() {
    var stats = S.months.map(function (mi) { return S.monthStats(mi.key); });
    var o = S.overall(stats);
    var labels = S.months.map(function (mi) { return mi.short; });
    var chart = CH.chart({
      id: 'yr', w: 1180, h: 300, label: 'Habit progress and mindset score by month', labels: labels, max: 100, ticks: [0, 25, 50, 75, 100], suffix: '%',
      series: [
        { name: 'Habit progress', type: 'bar', color: 'var(--c0)', values: stats.map(function (s) { return s.tracked ? s.progress * 100 : null; }) },
        { name: 'Mindset score', type: 'line', color: 'var(--c3)', values: stats.map(function (s) { return s.mindset == null ? null : s.mindset * 100; }) }
      ]
    });
    return '<div class="page-head"><h1>Yearly dashboard</h1><p class="sub">Tracking ' +
      fmtDay(CFG.startDate, { month: 'short', day: 'numeric', year: 'numeric' }) + ' to ' + fmtDay(CFG.endDate, { month: 'short', day: 'numeric', year: 'numeric' }) + '</p></div>' +
      '<div class="hero">' + todayCard() + yearCard(o) + '</div>' +
      (HT.gym ? HT.gym.dashCard() : '') +
      heatCard(stats) +
      '<section class="card"><div class="card-head"><h2>Habit progress and mindset by month</h2><div class="legend2"><span><i style="background:var(--c0)"></i>Habit progress</span><span><i style="background:var(--c3)"></i>Mindset score</span></div></div>' + chart + '</section>' +
      '<h2 class="sect">Months</h2>' + monthCards(stats);
  }

  /* ================= month ================= */
  function sel(kind, key, x) {
    var v = kind === 'mood' ? x.mood : x.mot, name = kind === 'mood' ? 'Mood' : 'Motivation';
    var o = '<option value="">–</option>';
    for (var n = 1; n <= 10; n++) o += '<option value="' + n + '"' + (n === v ? ' selected' : '') + '>' + n + '</option>';
    return '<select class="score ' + kind + '" style="--v:' + v + '" data-act="score" data-kind="' + kind + '" data-key="' + key + '" data-d="' + x.d + '"' +
      (x.future ? ' disabled' : '') + ' aria-label="' + name + ' on ' + fmtDay(x.ds, { month: 'long', day: 'numeric' }) + '">' + o + '</select>';
  }

  function proteinChart(st) {
    var P = st.protein, top = Math.max.apply(null, [P.goal].concat(st.days.map(function (x) { return x.prot; })));
    top = Math.ceil(top * 1.15 / 10) * 10;
    var v = st.days.map(function (x) { return x.future || !x.prot ? null : x.prot; });
    return CH.chart({
      id: 'pr', label: 'Protein eaten each day compared with the goal of ' + P.goal + ' grams', labels: st.days.map(function (x) { return String(x.d); }),
      max: top, ticks: [0, P.goal, top], suffix: 'g',
      series: [
        { name: 'Below goal', type: 'bar', color: 'var(--c1)', values: v.map(function (n) { return n != null && n < P.goal ? n : null; }) },
        { name: 'Goal hit', type: 'bar', color: 'var(--c4)', values: v.map(function (n) { return n != null && n >= P.goal ? n : null; }) },
        { name: 'Goal', type: 'line', color: 'var(--c3)', dash: true, dots: false, values: st.days.map(function () { return P.goal; }) }
      ]
    });
  }

  function gymOf(st) { return st.perHabit.filter(function (p) { return p.kind === 'gym'; })[0]; }
  function calSummary(st) {
    var g = gymOf(st);
    return '<span class="muted small">' + g.done + (g.done === 1 ? ' workout' : ' workouts') + (g.streak > 1 ? ' · 🔥 ' + g.streak + ' in a row' : '') + '</span>';
  }
  function calendarHTML(key, st) {
    var mi = st.mi, g = gymOf(st), lead = new Date(mi.y, mi.m, 1).getDay(), by = {};
    st.days.forEach(function (x) { by[x.d] = x; });
    var h = '<div class="cal" role="group" aria-label="Workout calendar for ' + mi.name + '">';
    S.DOW.forEach(function (n) { h += '<span class="cal-dow">' + n + '</span>'; });
    for (var i = 0; i < lead; i++) h += '<i class="cal-pad"></i>';
    for (var d = 1; d <= mi.dim; d++) {
      var x = by[d];
      if (!x) { h += '<span class="cal-day out">' + d + '</span>'; continue; }
      var on = S.isChecked(key, g.id, d);
      h += '<button type="button" class="cal-day c' + g.ci + (on ? ' on' : '') + (x.isToday ? ' now' : '') + '" data-act="tick" data-key="' + key + '" data-h="' + g.id + '" data-d="' + d +
        '" aria-pressed="' + on + '"' + (x.future ? ' disabled' : '') + ' aria-label="Workout on ' + fmtDay(x.ds, { month: 'long', day: 'numeric' }) + '">' + d + '</button>';
    }
    return h + '</div><p class="note left">Tap each day you trained. It also ticks “' + esc(g.name) + '” in your habits.</p>';
  }

  function monthHTML(key) {
    var st = S.monthStats(key, { streaks: true }), mi = st.mi;
    var wkCls = function (x) { return (x.d > 1 && (x.d - 1) % 7 === 0 ? ' ws' : '') + (x.isToday ? ' today' : '') + (x.dow === 0 || x.dow === 6 ? ' we' : ''); };

    /* header rows shared by both tables */
    var groups = [];
    st.days.forEach(function (x) {
      var w = Math.floor((x.d - 1) / 7), g = groups[groups.length - 1];
      if (!g || g.w !== w) { g = { w: w, n: 0 }; groups.push(g); }
      g.n++;
    });
    function thead(first) {
      var h = '<thead><tr><th class="name" rowspan="3" scope="col">' + first + '</th>';
      groups.forEach(function (g, i) { h += '<th class="wk' + (i ? ' ws' : '') + '" colspan="' + g.n + '" scope="colgroup">Week ' + (g.w + 1) + '</th>'; });
      h += '</tr><tr>';
      st.days.forEach(function (x) { h += '<th class="dw' + wkCls(x) + '" scope="col">' + S.DOW[x.dow] + '</th>'; });
      h += '</tr><tr>';
      st.days.forEach(function (x) { h += '<th class="dn' + wkCls(x) + '" scope="col"><span>' + x.d + '</span></th>'; });
      return h + '</tr></thead>';
    }

    /* habits table */
    var body = '';
    st.perHabit.forEach(function (ph) {
      body += '<tr><th class="name" scope="row"><div class="hn"><span class="dot c' + ph.ci + '"></span>' +
        '<input class="habit-name" value="' + esc(ph.name) + '" maxlength="40" data-act="rename" data-key="' + key + '" data-h="' + ph.id + '" aria-label="Habit name">' +
        (ph.kind === 'protein' ? '<span class="tag" title="Ticks itself when your logged protein reaches the goal">auto</span>' : '') +
        (ph.kind ? '' : '<button type="button" class="del" data-act="del" data-key="' + key + '" data-h="' + ph.id + '" aria-label="Delete ' + esc(ph.name) + '">' + I.trash + '</button>') + '</div>' +
        '<div class="hs c' + ph.ci + '"><div class="bar"><i style="width:' + Math.round(ph.pct * 100) + '%"></i></div>' +
        '<span>' + ph.done + '/' + ph.total + '</span>' + (ph.streak > 1 ? '<span class="streak" title="Days in a row">🔥 ' + ph.streak + '</span>' : '') + '</div></th>';
      st.days.forEach(function (x) {
        var on = S.isChecked(key, ph.id, x.d);
        if (ph.kind === 'protein') {
          body += '<td class="d' + wkCls(x) + '"><span class="cell auto c' + ph.ci + (on ? ' on' : '') + (x.future ? ' fut' : '') + '" role="img" aria-label="' +
            esc(ph.name) + ', ' + fmtDay(x.ds, { month: 'long', day: 'numeric' }) + (on ? ', goal reached' : ', goal not reached') + '">' + I.check + '</span></td>';
          return;
        }
        body += '<td class="d' + wkCls(x) + '"><button type="button" class="cell c' + ph.ci + (on ? ' on' : '') + '" data-act="tick" data-key="' + key + '" data-h="' + ph.id + '" data-d="' + x.d + '" aria-pressed="' + on + '"' +
          (x.future ? ' disabled' : '') + ' aria-label="' + esc(ph.name) + ', ' + fmtDay(x.ds, { month: 'long', day: 'numeric' }) + '">' + I.check + '</button></td>';
      });
      body += '</tr>';
    });
    var foot = '<tr class="frow"><th class="name" scope="row">Daily progress</th>';
    st.days.forEach(function (x) {
      foot += '<td class="d' + wkCls(x) + '">' + (x.future ? '' : '<div class="daybar" title="' + Math.round(x.pct * 100) + '%"><i style="height:' + Math.round(x.pct * 100) + '%"></i></div>') + '</td>';
    });
    foot += '</tr><tr class="frow n"><th class="name" scope="row">Done</th>';
    st.days.forEach(function (x) { foot += '<td class="d' + wkCls(x) + '">' + (x.future ? '' : x.done) + '</td>'; });
    foot += '</tr><tr class="frow n"><th class="name" scope="row">Not done</th>';
    st.days.forEach(function (x) { foot += '<td class="d' + wkCls(x) + '">' + (x.future ? '' : x.left) + '</td>'; });
    foot += '</tr>';

    var habitsTable = '<table class="grid">' + thead('My habits') + '<tbody>' + body + '</tbody><tfoot>' + foot + '</tfoot></table>';

    /* mental state table */
    function mrow(kind, label, avg, cls) {
      var h = '<tr><th class="name" scope="row"><div class="mrow-l"><span class="dot ' + cls + '"></span><b>' + label + '</b><span class="muted">avg ' + num1(avg) + '</span></div></th>';
      st.days.forEach(function (x) { h += '<td class="d' + wkCls(x) + '">' + sel(kind, key, x) + '</td>'; });
      return h + '</tr>';
    }
    var mbody = mrow('mood', 'Mood', st.avgMood, 'c3') + mrow('motivation', 'Motivation', st.avgMot, 'c2') +
      '<tr class="frow n"><th class="name" scope="row">Score</th>';
    st.days.forEach(function (x) { mbody += '<td class="d' + wkCls(x) + '">' + (x.score == null ? '' : Math.round(x.score * 100)) + '</td>'; });
    mbody += '</tr>';
    var mentalTable = '<table class="grid">' + thead('Mental state') + '<tbody>' + mbody + '</tbody></table>';

    /* charts */
    var dl = st.days.map(function (x) { return String(x.d); });
    var c1 = CH.chart({
      id: 'dp', label: 'Share of habits completed on each day', labels: dl, max: 100, ticks: [0, 50, 100], suffix: '%',
      series: [{ name: 'Habits done', type: 'area', color: 'var(--c4)', values: st.days.map(function (x) { return x.future ? null : x.pct * 100; }) }]
    });
    var c2 = CH.chart({
      id: 'mm', label: 'Mood and motivation on each day', labels: dl, max: 10, ticks: [0, 5, 10],
      series: [
        { name: 'Mood', type: 'line', color: 'var(--c3)', values: st.days.map(function (x) { return x.mood || null; }) },
        { name: 'Motivation', type: 'line', color: 'var(--c2)', values: st.days.map(function (x) { return x.mot || null; }) }
      ]
    });

    /* weekly table */
    var wk = '<table class="wtable"><thead><tr><th scope="col">Week</th><th scope="col">Mood</th><th scope="col">Motivation</th><th scope="col">Mindset score</th><th scope="col">Protein avg</th><th scope="col">Gym days</th></tr></thead><tbody>';
    st.weeks.forEach(function (g) {
      wk += '<tr><th scope="row">Week ' + g.n + '<small>' + mi.short + ' ' + g.from + (g.to > g.from ? ' to ' + g.to : '') + '</small></th><td>' + num1(g.mood) + '</td><td>' + num1(g.mot) + '</td>' +
        '<td><div class="wbar"><div class="bar pink"><i style="width:' + Math.round((g.score || 0) * 100) + '%"></i></div><span>' + pct(g.score) + '</span></div></td>' +
        '<td>' + (g.prot == null ? '–' : Math.round(g.prot) + ' g') + '</td><td>' + (g.tracked ? g.gym + ' of ' + g.tracked : '–') + '</td></tr>';
    });
    wk += '</tbody></table>';
    wk = '<div class="scroll">' + wk + '</div>';

    /* protein log */
    var P = st.protein;
    function grams(v) { return v == null ? '–' : Math.round(v) + ' g'; }
    var prow = '<tr><th class="name" scope="row"><div class="mrow-l"><span class="dot c1"></span><b>Protein</b><span class="muted">avg ' + grams(P.avg) + '</span></div></th>';
    st.days.forEach(function (x) {
      prow += '<td class="d' + wkCls(x) + '"><input class="pinput' + (x.prot && x.prot >= P.goal ? ' hit' : '') + '" type="number" inputmode="numeric" min="0" max="999" step="1" value="' + (x.prot || '') +
        '" placeholder="–" data-act="protein" data-key="' + key + '" data-d="' + x.d + '"' + (x.future ? ' disabled' : '') + ' aria-label="Protein in grams on ' + fmtDay(x.ds, { month: 'long', day: 'numeric' }) + '"></td>';
    });
    prow += '</tr><tr class="frow n"><th class="name" scope="row">% of goal</th>';
    st.days.forEach(function (x) { prow += '<td class="d' + wkCls(x) + '">' + (x.prot ? Math.round(x.prot / P.goal * 100) : '') + '</td>'; });
    prow += '</tr>';
    var proteinCard = '<section class="card gridcard"><div class="card-head"><h2>Protein</h2><div class="phead"><span class="muted small">' +
      (P.logged ? 'Goal hit on ' + P.hit + ' of ' + P.logged + ' logged days' : 'Type grams for each day') + '</span>' +
      '<label class="goal">Daily goal<input class="gin" type="number" inputmode="numeric" min="1" max="999" step="1" value="' + P.goal + '" data-act="pgoal" data-key="' + key +
      '" aria-label="Daily protein goal in grams for ' + mi.name + '"><span>g</span></label></div></div>' +
      '<div class="scroll" data-sync><table class="grid">' + thead('Protein intake') + '<tbody>' + prow + '</tbody></table></div>' +
      '<p class="note left">The Protein goal habit ticks itself on days you reach the goal. Set a different goal any month; later months start from it.</p></section>';

    var protRow = '<div class="two"><section class="card"><div class="card-head"><h2>Protein intake</h2><div class="legend2"><span><i style="background:var(--c1)"></i>Below goal</span>' +
      '<span><i style="background:var(--c4)"></i>Goal hit</span><span><i class="goalkey"></i>Goal ' + P.goal + ' g</span></div></div>' + proteinChart(st) + '</section>' +
      '<section class="card"><div class="card-head"><h2>Workout calendar</h2>' + calSummary(st) + '</div>' + calendarHTML(key, st) + '</section></div>';

    var empty = st.habits === 0 ? '<p class="empty">No habits yet. Add your first one below.</p>' : '';
    var first = st.mi.first > 1 ? ' from ' + mi.short + ' ' + st.mi.first : '';
    var idx = S.months.indexOf(mi), pm = S.months[idx - 1], nm = S.months[idx + 1];
    function step(m, dir) {
      return m ? '<a class="mstep" href="#/' + m.key + '" aria-label="' + (dir < 0 ? 'Previous' : 'Next') + ' month, ' + m.name + ' ' + m.y + '">' + (dir < 0 ? '‹' : '›') + '<span>' + m.short + '</span></a>'
        : '<span class="mstep off" aria-hidden="true">' + (dir < 0 ? '‹' : '›') + '</span>';
    }
    return '<div class="mhead"><div><div class="mtitle">' + step(pm, -1) + '<h1>' + mi.name + ' ' + mi.y + '</h1>' + step(nm, 1) + '</div><p class="sub">' +
      (st.days.length) + ' days' + first + '. Tap a square to tick a habit off.</p></div>' +
      '<div class="kpis"><div class="kpi"><b>' + st.habits + '</b><span>Habits</span></div>' +
      '<div class="kpi"><b>' + st.completed + '</b><span>Done of ' + st.total + '</span></div>' +
      '<div class="kpi ringk">' + CH.ring(st.progress, 56, 6, 'var(--done)') + '<div><b>' + pct(st.total ? st.progress : null) + '</b><span>Progress</span></div></div></div></div>' +
      '<section class="card gridcard"><div class="card-head"><h2>Habits</h2></div>' + empty +
      '<div class="scroll" data-sync>' + habitsTable + '</div>' +
      '<form class="add" data-key="' + key + '"><input name="n" maxlength="40" autocomplete="off" placeholder="Add a habit, for example Read 20 pages 📚" aria-label="New habit name"><button type="submit" class="btn">Add habit</button></form></section>' +
      '<section class="card gridcard"><div class="card-head"><h2>Mood and motivation</h2><span class="muted small">Rate each day from 1 to 10</span></div><div class="scroll" data-sync>' + mentalTable + '</div></section>' + proteinCard +
      '<div class="two"><section class="card"><div class="card-head"><h2>Daily progress</h2></div>' + c1 + '</section>' +
      '<section class="card"><div class="card-head"><h2>Mood and motivation</h2><div class="legend2"><span><i style="background:var(--c3)"></i>Mood</span><span><i style="background:var(--c2)"></i>Motivation</span></div></div>' + c2 + '</section></div>' + protRow +
      '<section class="card"><div class="card-head"><h2>Weekly analysis</h2><span class="muted small">Mindset score is mood plus motivation as a share of 20. Protein is your average on logged days.</span></div>' + wk + '</section>';
  }

  /* ================= guide ================= */
  function guideHTML() {
    var steps = [
      ['Pick a month', 'Open the Months tab (Months in the bottom bar on a phone) to see every month at once. The bar under each month shows how it is going.'],
      ['List your habits', 'Type a habit and press Add habit. Rename one by clicking its name, or remove it with the bin. A new month starts with last month’s list.'],
      ['Tick them off each day', 'Tap a square. Today’s column is highlighted and future days stay locked. The bar under each habit name shows how consistent you have been, with a flame once you reach a streak.'],
      ['Log mood and motivation', 'Rate both from 1 to 10 under Mood and motivation. The charts below show how your mindset moves through the month and week by week.'],
      ['Log protein and workouts', 'Type your grams for each day under Protein and set the month’s goal. The Protein goal habit ticks itself when you reach it. On the Workout calendar, tap the days you trained and your gym habit is ticked for you.'],
      ['Log the gym', 'Open Gym and add a lift with its weight and reps, or a sport with its minutes, like an hour of basketball or pickleball. The muscles you used light up on the body map, each muscle climbs its own rank from Bronze to Iridescent, and the session adds XP to your level and ticks your gym habit.'],
      ['Check the dashboard', 'The heatmap shows every day of the year. Click any day to jump to its month. Every month is grouped under the Months tab.'],
      ['Play with others', 'Join the Board to climb the leaderboard, see who just levelled up, and cheer with kudos. Post or join a Quest (a pickup game, a group run) and get the host to confirm you for bonus XP. Awards lists every achievement, like Buff Me Up for hitting your protein goal 7 days straight.'],
      ['Earn XP and climb the ranks', 'Every habit you finish pays XP, shown beside each quest in the side panel (or the bar at the bottom on a phone). Stay consistent to build a streak bonus. Skip too much and you lose XP, so your level and medal can drop. The Ranks tab has the full rules.']
    ];
    var h = '<div class="page-head"><h1>Guide</h1><p class="sub">Nine steps, then keep showing up.</p></div><ol class="steps">';
    steps.forEach(function (s, i) { h += '<li><span class="sn">' + (i + 1) + '</span><div><h3>' + s[0] + '</h3><p>' + s[1] + '</p></div></li>'; });
    return h + '</ol><section class="card"><h2>How the scores work</h2><p class="muted">Habit progress is ticks completed divided by habits times days so far. Mindset score is the average of mood and motivation for the days you logged, out of 10. Track honestly, and let quiet progress compound over time.</p></section>';
  }

  /* ================= render + routing ================= */
  function render(keep) {
    dirty = false;
    var view = $('#view'), y = window.scrollY, sl = $$('.scroll', view).map(function (e) { return e.scrollLeft; });
    renderTabs();
    view.innerHTML = route === 'dashboard' ? dashboardHTML() : route === 'gym' ? HT.gym.pageHTML() : route === 'ranks' ? HT.hud.ranksHTML() : SOCIAL[route] ? HT.board.pageHTML(route) : route === 'guide' ? guideHTML() : monthHTML(route);
    if (keep) {
      window.scrollTo(0, y);
      $$('.scroll', view).forEach(function (e, i) { if (sl[i] != null) e.scrollLeft = sl[i]; });
    }
    syncScrollers();
    updateChip();
    HT.hud.render();
    HT.board.after(route);
  }
  var SOCIAL = { board: 1, quests: 1, awards: 1 };
  HT.rerender = function () { render(true); };
  HT.rerenderTabs = function () { renderTabs(); };
  HT.markDirty = function () { dirty = true; };

  function syncScrollers() {
    var list = $$('.scroll[data-sync]'), lock = false;
    list.forEach(function (el) {
      el.addEventListener('scroll', function () {
        if (lock) return; lock = true;
        list.forEach(function (o) { if (o !== el) o.scrollLeft = el.scrollLeft; });
        requestAnimationFrame(function () { lock = false; });
      }, { passive: true });
    });
  }

  function focusToday() {
    $$('#view .scroll').forEach(function (sc) {
      var c = sc.querySelector('.today') || sc.querySelector('.hc.now');
      if (!c) return;
      var nameCol = sc.querySelector('.name'), lock = nameCol ? nameCol.offsetWidth : 0;
      var left = c.offsetLeft, right = left + c.offsetWidth;
      var visL = sc.scrollLeft + lock, visR = sc.scrollLeft + sc.clientWidth;
      if (left < visL || right > visR) sc.scrollLeft = Math.max(0, left - lock - c.offsetWidth * 3);
    });
    var on = $('#tabs .tab.on'), bar = $('#tabs');
    if (on && bar) bar.scrollLeft = Math.max(0, on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2);
  }

  function parseRoute() {
    var h = location.hash.replace(/^#\/?/, '');
    if (h === 'guide' || h === 'dashboard' || h === 'ranks' || h === 'gym' || SOCIAL[h]) return h;
    if (S.byKey[h]) return h;
    return 'dashboard';
  }
  function onRoute() {
    route = parseRoute();
    var t = S.today().slice(0, 7);
    if (panelOpen) setPanel(false);
    var dlg = $('#dlg'); if (dlg.open && dlg.querySelector('.more-list')) dlg.close();
    document.title = (route === 'dashboard' ? 'Dashboard' : route === 'gym' ? 'Gym' : route === 'ranks' ? 'Ranks' : route === 'board' ? 'Leaderboard' : route === 'quests' ? 'Quest board' : route === 'awards' ? 'Achievements' : route === 'guide' ? 'Guide' : S.byKey[route].name + ' ' + S.byKey[route].y) + ' · ' + CFG.title;
    render(false);
    window.scrollTo(0, 0);
    focusToday();
  }

  /* ================= events ================= */
  document.addEventListener('click', function (e) {
    if (panelOpen && !e.target.closest('#monthPanel') && !e.target.closest('[data-act="months"]')) setPanel(false);
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && panelOpen) { setPanel(false); var b = $('#tabs .tab-months'); if (b && b.offsetParent) b.focus(); }
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act],[data-go],[data-close]');
    if (!t) return;
    if (t.dataset.go) { location.hash = '#/' + t.dataset.go; return; }
    if (t.hasAttribute('data-close')) { $('#dlg').close(); if (!t.dataset.act) return; }
    var a = t.dataset.act;
    if (a === 'tick') { S.toggle(t.dataset.key, t.dataset.h, Number(t.dataset.d)); render(true); }
    else if (a === 'scale') {
      var cur = S.getScore(t.dataset.key, t.dataset.kind, Number(t.dataset.d)), v = Number(t.dataset.val);
      S.setScore(t.dataset.key, t.dataset.kind, Number(t.dataset.d), cur === v ? 0 : v); render(true);
    }
    else if (a === 'del') {
      var name = t.closest('th').querySelector('.habit-name').value;
      if (confirm('Delete “' + name + '” from ' + S.byKey[t.dataset.key].name + '? Its ticks for this month will be removed too.')) {
        S.removeHabit(t.dataset.key, t.dataset.h); render(true);
      }
    }
    else if (a === 'months') setPanel(!panelOpen);
    else if (a === 'months-close') setPanel(false);
    else if (a === 'more') openMore();
    else if (a === 'theme') { toggleTheme(); if ($('#dlg').open && $('#dlg').querySelector('.more-list')) openMore(); }
    else if (a === 'sync') openSync();
    else if (a === 'menu') openMenu();
    else if (a === 'export') doExport();
    else if (a === 'import') $('#file').click();
    else if (a === 'google') authGoogle();
    else if (a === 'signout') { HT.cloud.signOut().then(function () { $('#dlg').close(); toast('Signed out'); }); }
    else if (a === 'switch') { authMode = authMode === 'in' ? 'up' : 'in'; openSync(); }
  });

  document.addEventListener('change', function (e) {
    var t = e.target, a = t.dataset && t.dataset.act;
    if (a === 'score') { S.setScore(t.dataset.key, t.dataset.kind, Number(t.dataset.d), Number(t.value)); render(true); }
    else if (a === 'protein') { S.setProtein(t.dataset.key, Number(t.dataset.d), t.value); dirty = true; }
    else if (a === 'pgoal') { if (!S.setProteinGoal(t.dataset.key, t.value)) toast('Pick a goal between 1 and 999 g'); dirty = true; }
    else if (a === 'rename') {
      var v = t.value.trim();
      if (v) S.renameHabit(t.dataset.key, t.dataset.h, v);
      render(true);
    }
    else if (t.id === 'file') doImport(t.files[0]);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.classList && (e.target.classList.contains('habit-name') || e.target.classList.contains('pinput') || e.target.classList.contains('gin'))) e.target.blur();
  });

  /* Protein numbers redraw the page once typing is finished (not on every Tab),
     and never in the middle of a tap so the tap is not lost. */
  function flush() { if (dirty) render(true); }
  document.addEventListener('pointerdown', function () { pointerDown = true; }, true);
  document.addEventListener('pointerup', function () { pointerDown = false; setTimeout(flush, 0); }, true);
  document.addEventListener('pointercancel', function () { pointerDown = false; setTimeout(flush, 0); }, true);
  document.addEventListener('focusout', function (e) {
    if (!dirty || pointerDown) return;
    var r = e.relatedTarget;
    if (r && r.dataset && (r.dataset.act === 'protein' || r.dataset.act === 'gset' || r.dataset.act === 'gmin')) return;
    setTimeout(flush, 0);
  });

  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.classList.contains('add')) {
      e.preventDefault();
      var v = f.n.value.trim();
      if (!v) return;
      if (S.habitsOf(f.dataset.key).length >= 25) { toast('That is plenty. Remove one before adding another.'); return; }
      S.addHabit(f.dataset.key, v); render(true);
      var n = $('.add input'); if (n) n.focus();
    } else if (f.id === 'authForm') {
      e.preventDefault(); authEmail(f);
    }
  });

  function toggleTheme() {
    var next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    setTheme(next); try { localStorage.setItem('ht:theme', next); } catch (e) { /* ignore */ }
  }
  $('#themeBtn').addEventListener('click', toggleTheme);
  function setTheme(t) {
    document.documentElement.dataset.theme = t;
    $('#themeBtn').innerHTML = t === 'light' ? I.moon : I.sun;
    $('#themeBtn').setAttribute('aria-label', t === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
    var m = $('meta[name=theme-color]'); if (m) m.content = t === 'light' ? '#EEF1FA' : '#0B102A';
  }

  /* ================= toast + dialogs ================= */
  var toastT;
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }
  HT.toast = toast;
  function openDlg(html) { var d = $('#dlg'); d.innerHTML = html; if (!d.open) d.showModal(); }

  function openMenu() {
    openDlg('<h2>Your data</h2><p class="muted">Backups are a single file you can keep anywhere.</p>' +
      '<div class="stack"><button class="btn wide" data-act="export">Download backup</button><button class="btn wide ghost" data-act="import">Restore from backup</button>' +
      (HT.demo ? '' : '<a class="btn wide ghost" href="?demo=1">Preview with sample data</a>') +
      '</div><div class="dfoot"><button class="btn ghost" data-close>Close</button></div>');
  }
  function doExport() {
    var blob = new Blob([JSON.stringify(S.exportData(), null, 2)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'habit-tracker-backup-' + S.today() + '.json'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast('Backup downloaded');
  }
  function doImport(file) {
    if (!file) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        if (!confirm('Restore this backup? Months in the file will replace the same months here.')) return;
        var n = S.importData(JSON.parse(r.result));
        $('#dlg').close(); render(true); toast('Restored ' + n + (n === 1 ? ' month' : ' months'));
      } catch (err) { toast(err.message || 'Could not read that file'); }
      $('#file').value = '';
    };
    r.readAsText(file);
  }

  /* ================= sync / auth ================= */
  var authMode = 'in';
  function updateChip() {
    var c = $('#syncChip'), txt;
    if (HT.demo) txt = 'Demo data';
    else if (!HT.cloud.enabled) txt = 'Saved on this device';
    else if (!user) txt = 'Sign in to sync';
    else txt = { saving: 'Saving…', synced: 'Synced', error: 'Sync paused', local: 'Synced' }[syncState] || 'Synced';
    c.className = 'sync' + (user && syncState === 'synced' ? ' ok' : '') + (syncState === 'error' ? ' err' : '');
    c.innerHTML = I.cloud + '<span>' + txt + '</span>'; c.setAttribute('aria-label', txt + '. Open sync settings');
  }
  function openSync() {
    if (HT.demo) { openDlg('<h2>Demo mode</h2><p class="muted">You are looking at sample data. Nothing here is saved.</p><div class="dfoot"><a class="btn" href="' + location.pathname + '">Open my tracker</a><button class="btn ghost" data-close>Close</button></div>'); return; }
    if (!HT.cloud.enabled) {
      openDlg('<h2>Sync across devices</h2><p class="muted">Your progress is saved in this browser. To use the same tracker on your phone and laptop, connect a free Firebase project. The README walks through it in about ten minutes.</p><div class="dfoot"><button class="btn" data-close>Got it</button></div>');
      return;
    }
    if (user) {
      openDlg('<h2>You are signed in</h2><p class="muted">' + esc(user.email || user.name || '') + '</p><p class="muted">Changes sync automatically across every device where you sign in.</p><div class="dfoot"><button class="btn ghost" data-act="signout">Sign out</button><button class="btn" data-close>Close</button></div>');
      return;
    }
    var up = authMode === 'up';
    openDlg('<h2>' + (up ? 'Create your account' : 'Sign in to sync') + '</h2><p class="muted">Your tracker on this device is merged into your account the first time you sign in.</p>' +
      '<button class="btn wide google" data-act="google">Continue with Google</button><div class="or"><span>or use email</span></div>' +
      '<form id="authForm" class="stack"><label>Email<input type="email" name="email" required autocomplete="email"></label>' +
      '<label>Password<input type="password" name="pw" required minlength="6" autocomplete="' + (up ? 'new-password' : 'current-password') + '"></label>' +
      '<p id="authErr" class="err-text" role="alert"></p><button class="btn wide" type="submit">' + (up ? 'Create account' : 'Sign in') + '</button></form>' +
      '<div class="dfoot"><button class="link" data-act="switch">' + (up ? 'I already have an account' : 'Create an account') + '</button><button class="btn ghost" data-close>Close</button></div>');
  }
  function friendly(e) {
    var m = { 'auth/invalid-credential': 'That email and password do not match.', 'auth/wrong-password': 'That email and password do not match.', 'auth/user-not-found': 'No account with that email. Choose Create an account.',
      'auth/email-already-in-use': 'That email already has an account. Choose Sign in.', 'auth/weak-password': 'Use at least 6 characters.', 'auth/invalid-email': 'Check the email address.',
      'auth/popup-closed-by-user': 'The Google window was closed before finishing.', 'auth/unauthorized-domain': 'Add this site’s domain under Firebase > Authentication > Settings > Authorized domains.',
      'auth/operation-not-allowed': 'Turn this sign-in method on in Firebase > Authentication > Sign-in method.', 'auth/network-request-failed': 'No connection. Try again when you are online.' };
    return m[e.code] || e.message || 'Something went wrong.';
  }
  function authEmail(f) {
    var err = $('#authErr'); err.textContent = '';
    HT.cloud.signInEmail(f.email.value.trim(), f.pw.value, authMode === 'up')
      .then(function () { $('#dlg').close(); toast('Signed in'); })
      .catch(function (e) { err.textContent = friendly(e); });
  }
  function authGoogle() {
    HT.cloud.signInGoogle().then(function () { $('#dlg').close(); }).catch(function (e) {
      var d = $('#authErr'); if (d) d.textContent = friendly(e); else toast(friendly(e));
    });
  }

  HT.onSyncStatus = function (s) { syncState = s; updateChip(); };
  HT.onCommit = function (key, data) { if (user) HT.cloud.push(user.uid, key, data); };
  HT.onMergedPush = function (key) { if (user) HT.cloud.push(user.uid, key, S.raw(key)); };

  function onUser(u) {
    HT.user = u; HT.social.setUser(u);
    if (u) {
      user = u; firstSnap = true;
      S.load('ht:v1:' + u.uid);
      S.absorb('ht:v1:local');
      HT.cloud.subscribe(u.uid, onDocs);
      render(true);
    } else if (user) {
      user = null; S.load('ht:v1:local'); render(true);
    }
    updateChip();
  }
  function onDocs(docs) {
    var remote = {}, changed = false;
    docs.forEach(function (d) {
      remote[d.key] = d.data;
      var r = S.mergeRemote(d.key, d.data);
      if (r) changed = true;
      if (r === 'push') HT.onMergedPush(d.key);
    });
    if (firstSnap) {
      firstSnap = false;
      S.keys().forEach(function (k) {
        var l = S.raw(k), r = remote[k];
        if (l && (!r || (l.updated || 0) > (r.updated || 0))) HT.cloud.push(user.uid, k, l);
      });
    }
    if (changed) render(true);
  }

  /* ================= start ================= */
  function boot() {
    var saved = null; try { saved = localStorage.getItem('ht:theme'); } catch (e) { /* ignore */ }
    setTheme(saved || document.documentElement.dataset.theme || 'dark');
    $('#brandTitle').textContent = CFG.title;

    if (HT.demo) { S.load('ht:v1:demo'); S.seedDemo(); HT.gym.seedDemo(); $('#demoBanner').hidden = false; }
    else S.load('ht:v1:local');

    window.addEventListener('hashchange', onRoute);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) render(true); });
    HT.awards.setScope(HT.demo ? 'demo' : 'local', { hold: HT.cloud.enabled && !HT.demo });
    onRoute();
    HT.cloud.init(onUser).then(function (ok) { if (!ok && !HT.demo) HT.awards.setScope('local'); });
    if (HT.demo) {
      HT.user = { name: 'You' }; HT.demoSocial.start(); HT.social.setUser({ uid: HT.demoSocial.ME, name: 'You' });
      if (new URLSearchParams(location.search).get('nojoin') !== '1') setTimeout(function () { HT.social.join('You', 4); }, 500);
    }
  }
  boot();
})();
