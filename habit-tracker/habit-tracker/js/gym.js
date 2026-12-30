/* Gym log: lifts and sports, a muscle map that lights up as you train, a radar chart of
   your training balance, a rank for every muscle, and lift-by-lift progress.

   Entries live inside each month (see store.js), so they sync and back up with the rest
   of your tracker. Like the level system, nothing derived is stored: muscle XP, ranks,
   personal bests and the XP your workouts add to your level are replayed from the log. */
(function () {
  'use strict';
  var HT = window.HT, S = HT.store, CFG = HT.config, CH = HT.charts;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function kg(v) { return v == null ? '' : (Math.round(v * 2) / 2).toString(); }
  function addDays(ds, n) { var d = S.parse(ds); d.setDate(d.getDate() + n); return S.ymd(d.getFullYear(), d.getMonth(), d.getDate()); }
  function fmtDay(ds, o) { return S.parse(ds).toLocaleDateString('en-US', o); }
  function uid() { return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* ================= muscles and the exercise library ================= */
  var MUSCLES = [
    { id: 'shoulders', name: 'Shoulders' }, { id: 'chest', name: 'Chest' }, { id: 'back', name: 'Back' },
    { id: 'biceps', name: 'Biceps' }, { id: 'triceps', name: 'Triceps' }, { id: 'forearms', name: 'Forearms' },
    { id: 'core', name: 'Core' }, { id: 'glutes', name: 'Glutes' }, { id: 'thighs', name: 'Thighs' }, { id: 'calves', name: 'Shins and calves' }
  ];
  var MN = {}; MUSCLES.forEach(function (m) { MN[m.id] = m.name; });

  var CATS = [['chest', 'Chest'], ['back', 'Back'], ['shoulders', 'Shoulders'], ['arms', 'Arms'], ['legs', 'Legs'], ['core', 'Core'], ['sport', 'Sports and cardio']];
  var LIB = [], BY = {};
  /* id, name, category, 's' = weight and reps or 'm' = minutes, main muscles, also works, icon, default minutes */
  function E(id, name, cat, t, p, s, ic, min) { var x = { id: id, name: name, cat: cat, t: t, p: p, s: s || [], ic: ic || '🏋️', min: min || 0 }; LIB.push(x); BY[id] = x; }

  E('bench', 'Bench press', 'chest', 's', ['chest'], ['triceps', 'shoulders']);
  E('incline_db', 'Incline dumbbell press', 'chest', 's', ['chest', 'shoulders'], ['triceps']);
  E('db_chest', 'Dumbbell chest press', 'chest', 's', ['chest'], ['triceps', 'shoulders']);
  E('chest_fly', 'Chest fly or pec deck', 'chest', 's', ['chest'], ['shoulders']);
  E('pushup', 'Push-up', 'chest', 's', ['chest'], ['triceps', 'shoulders', 'core']);
  E('dips', 'Dips', 'chest', 's', ['triceps', 'chest'], ['shoulders']);

  E('deadlift', 'Deadlift', 'back', 's', ['back', 'glutes', 'thighs'], ['forearms', 'core']);
  E('lat_pulldown', 'Lat pulldown', 'back', 's', ['back'], ['biceps']);
  E('pullup', 'Pull-up', 'back', 's', ['back'], ['biceps', 'forearms']);
  E('bb_row', 'Barbell row', 'back', 's', ['back'], ['biceps', 'shoulders']);
  E('cable_row', 'Seated cable row', 'back', 's', ['back'], ['biceps']);
  E('shrug', 'Shrug', 'back', 's', ['back'], ['forearms']);
  E('back_ext', 'Back extension', 'back', 's', ['back'], ['glutes']);

  E('ohp', 'Overhead press', 'shoulders', 's', ['shoulders'], ['triceps', 'core']);
  E('db_press', 'Dumbbell shoulder press', 'shoulders', 's', ['shoulders'], ['triceps']);
  E('lat_raise', 'Lateral raise', 'shoulders', 's', ['shoulders'], []);
  E('rear_fly', 'Rear delt fly', 'shoulders', 's', ['shoulders'], ['back']);
  E('upright_row', 'Upright row', 'shoulders', 's', ['shoulders'], ['back', 'biceps']);
  E('face_pull', 'Face pull', 'shoulders', 's', ['shoulders'], ['back']);

  E('bb_curl', 'Barbell curl', 'arms', 's', ['biceps'], ['forearms']);
  E('db_curl', 'Dumbbell curl', 'arms', 's', ['biceps'], ['forearms']);
  E('hammer', 'Hammer curl', 'arms', 's', ['biceps', 'forearms'], []);
  E('preacher', 'Preacher curl', 'arms', 's', ['biceps'], []);
  E('pushdown', 'Triceps pushdown', 'arms', 's', ['triceps'], []);
  E('skull', 'Skull crusher', 'arms', 's', ['triceps'], []);
  E('oh_ext', 'Overhead triceps extension', 'arms', 's', ['triceps'], []);
  E('wrist_curl', 'Wrist curl', 'arms', 's', ['forearms'], []);

  E('squat', 'Squat', 'legs', 's', ['thighs', 'glutes'], ['core', 'back']);
  E('front_squat', 'Front squat', 'legs', 's', ['thighs'], ['glutes', 'core']);
  E('leg_press', 'Leg press', 'legs', 's', ['thighs', 'glutes'], ['calves']);
  E('lunge', 'Lunge', 'legs', 's', ['thighs', 'glutes'], ['calves', 'core']);
  E('split_squat', 'Bulgarian split squat', 'legs', 's', ['thighs', 'glutes'], ['core']);
  E('rdl', 'Romanian deadlift', 'legs', 's', ['thighs', 'glutes'], ['back']);
  E('leg_ext', 'Leg extension', 'legs', 's', ['thighs'], []);
  E('leg_curl', 'Leg curl', 'legs', 's', ['thighs'], ['calves']);
  E('hip_thrust', 'Hip thrust', 'legs', 's', ['glutes'], ['thighs']);
  E('calf_raise', 'Calf raise', 'legs', 's', ['calves'], []);
  E('tib_raise', 'Tibialis raise', 'legs', 's', ['calves'], []);

  E('crunch', 'Crunch', 'core', 's', ['core'], []);
  E('leg_raise', 'Hanging leg raise', 'core', 's', ['core'], ['forearms']);
  E('cable_crunch', 'Cable crunch', 'core', 's', ['core'], []);
  E('russian', 'Russian twist', 'core', 's', ['core'], []);
  E('ab_wheel', 'Ab wheel', 'core', 's', ['core'], ['shoulders']);
  E('plank', 'Plank', 'core', 'm', ['core'], ['shoulders'], '⏱️', 5);

  E('basketball', 'Basketball', 'sport', 'm', ['thighs', 'calves'], ['core', 'shoulders', 'glutes'], '🏀', 60);
  E('pickleball', 'Pickleball', 'sport', 'm', ['thighs', 'calves', 'shoulders'], ['forearms', 'core'], '🏓', 60);
  E('badminton', 'Badminton', 'sport', 'm', ['shoulders', 'calves'], ['thighs', 'forearms', 'core'], '🏸', 60);
  E('tennis', 'Tennis', 'sport', 'm', ['shoulders', 'forearms'], ['thighs', 'calves', 'core'], '🎾', 60);
  E('volleyball', 'Volleyball', 'sport', 'm', ['shoulders', 'thighs'], ['calves', 'core'], '🏐', 60);
  E('football', 'Football (soccer)', 'sport', 'm', ['thighs', 'calves'], ['glutes', 'core'], '⚽', 60);
  E('running', 'Running', 'sport', 'm', ['thighs', 'calves'], ['glutes', 'core'], '🏃', 30);
  E('walking', 'Walking', 'sport', 'm', ['calves'], ['thighs'], '🚶', 30);
  E('hiking', 'Hiking', 'sport', 'm', ['thighs', 'glutes', 'calves'], ['core'], '🥾', 90);
  E('cycling', 'Cycling', 'sport', 'm', ['thighs'], ['calves', 'glutes'], '🚴', 45);
  E('swimming', 'Swimming', 'sport', 'm', ['shoulders', 'back'], ['chest', 'core', 'thighs'], '🏊', 45);
  E('boxing', 'Boxing or Muay Thai', 'sport', 'm', ['shoulders', 'core'], ['chest', 'triceps', 'calves'], '🥊', 60);
  E('jump_rope', 'Jump rope', 'sport', 'm', ['calves'], ['thighs', 'shoulders'], '🪢', 15);
  E('rowing', 'Rowing machine', 'sport', 'm', ['back', 'thighs'], ['biceps', 'core'], '🚣', 20);
  E('stairs', 'Stair climber', 'sport', 'm', ['thighs', 'glutes'], ['calves'], '🪜', 20);
  E('yoga', 'Yoga', 'sport', 'm', ['core'], ['shoulders', 'glutes', 'thighs'], '🧘', 45);
  E('dance', 'Dance', 'sport', 'm', ['thighs', 'calves'], ['core', 'glutes'], '💃', 45);

  /* An entry from the log, with its exercise filled in (yours carry their own muscles). */
  function resolve(e) {
    var b = BY[e.ex];
    if (b) return { ex: b.id, name: b.name, t: b.t, p: b.p, s: b.s, ic: b.ic, cat: b.cat, mine: false };
    var m = e.mus || { p: ['core'], s: [] };
    return { ex: e.ex, name: e.name || 'My exercise', t: e.t, p: m.p, s: m.s, ic: e.t === 'm' ? '⏱️' : '🏋️', cat: 'mine', mine: true };
  }

  /* ================= muscle ranks ================= */
  var TIERS = [
    { id: 'unranked', name: 'Unranked', from: 0 },
    { id: 'bronze', name: 'Bronze', from: 1 }, { id: 'silver', name: 'Silver', from: 250 },
    { id: 'gold', name: 'Gold', from: 700 }, { id: 'platinum', name: 'Platinum', from: 1500 },
    { id: 'diamond', name: 'Diamond', from: 2800 }, { id: 'emerald', name: 'Emerald', from: 4500 },
    { id: 'champion', name: 'Champion', from: 7000 }, { id: 'iridescent', name: 'Iridescent', from: 10000 }
  ];
  var DIV = ['III', 'II', 'I'];
  function tierFill(t) { return t.id === 'iridescent' ? 'url(#gIrid)' : t.id === 'unranked' ? 'var(--mus-off)' : 'var(--t-' + t.id + ')'; }
  function tierCss(t) { return t.id === 'iridescent' ? 'var(--t-irid-css)' : t.id === 'unranked' ? 'var(--mus-off)' : 'var(--t-' + t.id + ')'; }

  /* Every tier except the first and last has three steps: Gold III, Gold II, Gold I. */
  function rankOf(xp) {
    var i = 0, k;
    for (k = TIERS.length - 1; k >= 0; k--) if (xp >= TIERS[k].from) { i = k; break; }
    var t = TIERS[i], nx = TIERS[i + 1], r = { tier: t, i: i, xp: xp, div: '', pct: 1, toNext: 0, next: '' };
    if (i === 0) { r.pct = 0; r.toNext = 1; r.next = 'Bronze III'; }
    else if (nx) {
      var span = nx.from - t.from, step = span / 3, dv = Math.min(2, Math.floor((xp - t.from) / step));
      r.div = DIV[dv];
      r.pct = (xp - t.from - dv * step) / step;
      r.toNext = Math.max(1, Math.ceil(t.from + step * (dv + 1) - xp));
      r.next = dv < 2 ? t.name + ' ' + DIV[dv + 1] : nx.name + (nx.id === 'iridescent' ? '' : ' III');
    }
    r.label = t.name + (r.div ? ' ' + r.div : '');
    return r;
  }

  /* ================= replaying the log ================= */
  var SET_MIN = 3;                 /* one set counts as about three minutes of work */
  var PTS = { set: [10, 4], min: [0.6, 0.25], pr: 10 };  /* muscle XP: [main, also works] */

  function addLoad(load, r, main, also) {
    r.p.forEach(function (m) { load[m] = (load[m] || 0) + main; });
    r.s.forEach(function (m) { load[m] = (load[m] || 0) + also; });
  }

  function compute() {
    var C = HT.xp ? HT.xp.cfg : { gymMinPerXp: 3, gymPrBonus: 5, gymDayCap: 30 };
    var res = { days: [], byDs: {}, mxp: {}, ex: {}, xpByDate: {}, totalXp: 0, sessions: 0 };
    MUSCLES.forEach(function (m) { res.mxp[m.id] = 0; });
    var best = {};
    S.months.forEach(function (mi) {
      var m = S.raw(mi.key);
      if (!m || !m.gym) return;
      Object.keys(m.gym).map(Number).sort(function (a, b) { return a - b; }).forEach(function (d) {
        var list = m.gym[d];
        if (!list || !list.length) return;
        var ds = S.ymd(mi.y, mi.m, d);
        var day = { ds: ds, key: mi.key, d: d, items: [], info: {}, effort: 0, prs: 0, sets: 0, min: 0, load: {} };
        list.forEach(function (e) {
          var r = resolve(e), it = { e: e, r: r, pr: false, best: null, vol: 0, done: 0, e1rm: 0 };
          if (r.t === 's') {
            (e.sets || []).forEach(function (st) {
              if (!(st[1] > 0)) return;
              var w = st[0] || 0;
              it.done++; it.vol += w * st[1];
              if (!it.best || w > it.best[0] || (w === it.best[0] && st[1] > it.best[1])) it.best = [w, st[1]];
              var e1 = w * (1 + st[1] / 30); if (e1 > it.e1rm) it.e1rm = e1;
            });
            var prev = best[r.ex];
            if (it.best && it.best[0] > 0) {
              if (prev != null && it.best[0] > prev) { it.pr = true; day.prs++; }
              best[r.ex] = Math.max(prev || 0, it.best[0]);
            }
            day.sets += it.done; day.effort += it.done * SET_MIN;
            addLoad(day.load, r, it.done * PTS.set[0], it.done * PTS.set[1]);
            if (it.pr) addLoad(day.load, r, PTS.pr, 0);
          } else {
            var mins = e.min || 0;
            it.done = mins > 0 ? 1 : 0;
            day.min += mins; day.effort += mins;
            addLoad(day.load, r, mins * PTS.min[0], mins * PTS.min[1]);
          }
          var X = res.ex[r.ex] || (res.ex[r.ex] = { id: r.ex, name: r.name, t: r.t, r: r, log: [], pr: 0, e1rm: 0, sets: 0, min: 0, vol: 0, last: null });
          X.name = r.name; X.r = r;
          if (it.done) {
            X.last = { ds: ds, e: e };
            if (r.t === 's') {
              X.log.push({ ds: ds, best: it.best, vol: it.vol, e1rm: it.e1rm, sets: it.done });
              X.sets += it.done; X.vol += it.vol;
              if (it.best) X.pr = Math.max(X.pr, it.best[0]);
              X.e1rm = Math.max(X.e1rm, it.e1rm);
            } else { X.log.push({ ds: ds, min: e.min }); X.min += e.min; }
          }
          day.items.push(it); day.info[e.id] = it;
        });
        day.xp = day.effort > 0 ? Math.min(C.gymDayCap, Math.round(day.effort / C.gymMinPerXp + day.prs * C.gymPrBonus)) : 0;
        if (day.effort > 0) { res.sessions++; res.xpByDate[ds] = day.xp; res.totalXp += day.xp; }
        Object.keys(day.load).forEach(function (k) { res.mxp[k] += day.load[k]; });
        res.days.push(day); res.byDs[ds] = day;
      });
    });
    var sum = 0; MUSCLES.forEach(function (m) { res.mxp[m.id] = Math.round(res.mxp[m.id]); sum += res.mxp[m.id]; });
    res.overall = rankOf(Math.round(sum / MUSCLES.length));
    res.ranks = {}; MUSCLES.forEach(function (m) { res.ranks[m.id] = rankOf(res.mxp[m.id]); });
    return res;
  }

  function between(res, from, to) {
    var load = {}, o = { load: load, days: 0, sets: 0, min: 0, xp: 0 };
    MUSCLES.forEach(function (m) { load[m.id] = 0; });
    res.days.forEach(function (d) {
      if (d.ds < from || d.ds > to) return;
      if (d.effort > 0) o.days++;
      o.sets += d.sets; o.min += d.min; o.xp += d.xp;
      Object.keys(d.load).forEach(function (k) { load[k] += d.load[k]; });
    });
    return o;
  }

  /* ================= state ================= */
  var MODES = [['rank', 'Ranks'], ['today', 'Today'], ['7', '7 days'], ['30', '30 days']];
  var G = { day: null, mode: 'rank', ex: null, mus: null, spin: false };

  function lastDay() { var t = S.today(); return t > CFG.endDate ? CFG.endDate : t; }
  function clampDay(ds) {
    var hi = lastDay();
    if (ds > hi) ds = hi;
    if (ds < CFG.startDate) ds = CFG.startDate;
    return ds;
  }
  function open() { return S.today() >= CFG.startDate; }
  function weekStart(ds) { var d = S.parse(ds), dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return S.ymd(d.getFullYear(), d.getMonth(), d.getDate()); }
  function rangeOf(mode) {
    var t = lastDay();
    if (mode === 'today') return [t, t];
    if (mode === '7') return [addDays(t, -6), t];
    if (mode === '30') return [addDays(t, -29), t];
    return ['0000-00-00', '9999-99-99'];
  }
  function keyOf(ds) { return ds.slice(0, 7); }
  function dOf(ds) { return Number(ds.slice(8)); }

  /* ================= drawings ================= */
  var SIL = 'M100,50 L90,50 C90,58 88,63 84,66 C76,70 60,68 50,74 C42,79 38,90 38,104 C37,124 35,148 33,168 C30,190 26,214 24,238 C21,248 20,262 26,272 C30,276 35,274 36,268 C38,258 40,248 42,240 C47,220 53,196 56,172 C58,152 60,134 64,116 C66,140 68,164 70,186 C68,198 64,206 63,216 C60,244 60,276 64,302 C65,318 62,334 63,352 C64,370 70,384 72,396 C70,406 66,414 72,420 L90,420 C92,412 90,404 88,396 C88,372 90,346 88,320 C92,296 96,262 97,240 C98,236 99,234 100,234 Z';
  var FOREARM = 'M38,172 C32,188 28,208 27,230 C28,236 32,238 35,235 C41,216 48,198 54,178 C52,172 47,169 43,169 C40,170 39,171 38,172 Z';
  var FRONT = [
    ['back', 'M88,62 C84,66 78,69 72,71 C80,74 88,76 96,77 L96,64 C93,63 90,62 88,62 Z'],
    ['shoulders', 'M66,72 C56,70 44,76 40,90 C38,100 39,110 42,118 C48,112 54,104 60,98 C64,92 68,84 70,76 C69,74 68,73 66,72 Z'],
    ['chest', 'M98,80 L98,122 C90,126 78,126 68,118 C62,112 60,104 62,98 C66,90 74,84 84,81 C90,80 95,79 98,80 Z'],
    ['biceps', 'M46,122 C42,134 41,148 43,160 C45,166 50,168 54,164 C58,154 60,140 60,126 C58,120 54,117 50,118 C48,119 47,120 46,122 Z'],
    ['forearms', FOREARM],
    ['core', 'M87,128 h11 v16 h-11 Z'], ['core', 'M87,147 h11 v16 h-11 Z'], ['core', 'M87,166 h11 v16 h-11 Z'], ['core', 'M88,185 h10 v26 h-10 Z'],
    ['core', 'M84,128 C76,132 71,144 71,158 C71,172 74,186 80,198 C83,200 85,198 85,194 C84,174 84,150 86,132 C86,129 85,128 84,128 Z'],
    ['thighs', 'M70,222 C64,240 63,266 66,290 C68,300 74,304 80,302 C88,292 93,270 95,250 C96,238 92,228 86,222 C81,218 74,218 70,222 Z'],
    ['thighs', 'M90,232 C95,238 97,248 96,262 C94,268 92,272 90,272 C91,258 90,244 87,236 Z'],
    ['calves', 'M68,318 C64,334 64,352 68,372 C70,380 74,384 77,382 C79,366 80,346 80,326 C79,318 74,314 70,315 Z'],
    ['calves', 'M84,322 C87,338 88,356 86,378 C85,382 83,382 82,378 C82,360 82,340 82,324 C82,320 84,320 84,322 Z']
  ];
  var BACK = [
    ['back', 'M64,104 C63,128 67,156 74,176 C80,184 88,182 93,172 C96,152 95,132 92,118 C84,110 74,106 64,104 Z'],
    ['back', 'M95,150 C94,164 92,176 90,186 C89,196 90,204 92,212 L99,212 L99,144 C97,146 96,148 95,150 Z'],
    ['back', 'M100,54 L100,138 C96,126 91,110 84,98 C78,88 70,80 62,74 C72,70 84,66 90,60 C93,57 96,55 100,54 Z'],
    ['shoulders', 'M58,74 C48,76 41,84 40,96 C39,106 40,112 42,118 C48,110 56,100 63,92 C65,86 64,78 58,74 Z'],
    ['triceps', 'M46,120 C42,132 42,146 44,158 C48,166 54,166 57,160 C60,148 60,132 58,122 C54,116 49,116 46,120 Z'],
    ['forearms', FOREARM],
    ['glutes', 'M99,214 C90,208 76,208 68,216 C62,226 63,242 71,250 C82,256 94,254 99,244 Z'],
    ['thighs', 'M68,258 C64,274 64,290 68,302 C72,308 78,308 82,302 C88,288 92,272 94,258 C86,262 76,262 68,258 Z'],
    ['calves', 'M66,316 C62,330 63,346 69,360 C73,364 78,362 80,356 C84,342 84,326 80,316 C76,312 70,312 66,316 Z'],
    ['calves', 'M83,318 C87,330 88,344 86,358 C84,362 82,360 82,356 C82,342 82,330 83,318 Z']
  ];

  /* One figure. fill(id) gives the colour of a muscle, tip(id) its tooltip. */
  function figure(parts, fill, tip, opts) {
    opts = opts || {};
    var half = '<path class="sil" d="' + SIL + '"/>';
    parts.forEach(function (p) {
      half += '<path class="mus' + (opts.sel === p[0] ? ' sel' : '') + '" d="' + p[1] + '" data-m="' + p[0] + '" style="fill:' + fill(p[0]) + '"' +
        (opts.click ? ' data-act="g-mus"' : '') + '><title>' + esc(tip(p[0])) + '</title></path>';
    });
    return '<svg class="body' + (opts.cls ? ' ' + opts.cls : '') + '" viewBox="18 8 164 416" role="img" aria-label="' + esc(opts.label || '') + '">' +
      '<ellipse class="sil" cx="100" cy="31" rx="15" ry="19"/><g>' + half + '</g><g transform="translate(200,0) scale(-1,1)">' + half + '</g></svg>';
  }

  /* Colours for the map: each muscle in its rank colour, or a heat scale for a date range. */
  function painter(res, mode) {
    if (mode === 'rank') {
      return {
        fill: function (id) { return tierFill(res.ranks[id].tier); },
        tip: function (id) { var r = res.ranks[id]; return MN[id] + ': ' + r.label + ', ' + fmt(r.xp) + ' XP'; },
        vals: res.mxp
      };
    }
    var rg = rangeOf(mode), b = between(res, rg[0], rg[1]), mx = 0;
    MUSCLES.forEach(function (m) { mx = Math.max(mx, b.load[m.id]); });
    return {
      fill: function (id) {
        var v = b.load[id];
        if (!(v > 0)) return 'var(--mus-off)';
        var p = Math.round((0.32 + 0.68 * v / mx) * 100);
        return 'color-mix(in srgb, var(--heat) ' + p + '%, var(--mus-off))';
      },
      tip: function (id) { var v = Math.round(b.load[id]); return MN[id] + ': ' + (v ? v + ' training points' : 'not trained'); },
      vals: b.load, range: b
    };
  }

  function bodies(res, mode, opts) {
    var p = painter(res, mode);
    opts = opts || {};
    return '<div class="bodies' + (opts.mini ? ' mini' : '') + '">' +
      '<figure>' + figure(FRONT, p.fill, p.tip, { sel: opts.sel, click: opts.click, label: 'Front of the body' }) + (opts.mini ? '' : '<figcaption>Front</figcaption>') + '</figure>' +
      '<figure>' + figure(BACK, p.fill, p.tip, { sel: opts.sel, click: opts.click, label: 'Back of the body' }) + (opts.mini ? '' : '<figcaption>Back</figcaption>') + '</figure></div>';
  }

  /* ================= 3D body (Human Atlas) =================
     A real 3D anatomy model you can drag to spin 360 degrees. It is an embedded viewer from
     the Human Atlas project, so it can't be recoloured per muscle. Instead the muscles you
     have trained are the ones selected (lit up) and the rest fade back. Pick a group in the
     chips under the model to light up just that one. Add ?flat=1 to the page address to get
     the old flat drawings back (handy offline).

     Your page rebuilds itself on every tick, which would reload a heavy 3D viewer each time.
     So the viewers live in one persistent layer on top of the page and are simply moved over
     an empty "slot" that the Gym and Dashboard pages leave for them. */
  var FLAT = /[?&]flat=1/.test(location.search);
  var ATLAS = 'https://ctzurcanu.github.io/human-atlas/';
  var ATLAS_HIDE = 'deep-muscles,deepest-muscles';   /* layers kept out of view so you see the surface muscles */
  /* Which Atlas structures make up each of your ten muscle groups (all checked against the Atlas). */
  var ATLAS_IDS = {
    shoulders: ['ZA:collection:Deltoid muscle'],
    chest:     ['ZA:collection:Pectoralis major muscle'],
    back:      ['O3M:Latissimus dorsi.l', 'O3M:Latissimus dorsi.r', 'ZA:collection:Trapezius muscle'],
    biceps:    ['TA98MAJORMUSCLE:A04.6.02.013'],
    triceps:   ['TA98MAJORMUSCLE:A04.6.02.019'],
    forearms:  ['ZA:Brachioradialis muscle.l', 'ZA:Brachioradialis muscle.r', 'ZA:Flexor carpi radialis.l', 'ZA:Flexor carpi radialis.r'],
    core:      ['DMTMGROUP:A04.5.01.001'],
    glutes:    ['ZA:Gluteus maximus muscle.l', 'ZA:Gluteus maximus muscle.r'],
    thighs:    ['TA98MAJORMUSCLE:A04.7.02.017', 'TA98MAJORMUSCLE:A04.7.02.032'],
    calves:    ['TA98MAJORMUSCLE:A04.7.02.044']
  };

  function qp(s) { return encodeURIComponent(s).replace(/%20/g, '+'); }
  function atlasURL(groups, o) {
    var q = ['model=male-ta98', 'view=' + (o.view || 'front')];
    groups.forEach(function (g) { (ATLAS_IDS[g] || []).forEach(function (id) { q.push('select=' + qp(id)); }); });
    q.push('layers=muscular', 'context=' + (groups.length ? '0.3' : '0.18'), 'skin=0', 'region=all', 'depth=' + qp(ATLAS_HIDE));
    if (o.spin) q.push('rotate=1');
    q.push('labels=0', 'embed=1', 'ui=' + (o.ui || ''));
    return ATLAS + '?' + q.join('&');
  }
  /* The groups that have been trained in this view: they are the ones that light up. */
  function lit(p) { return MUSCLES.filter(function (m) { return (p.vals[m.id] || 0) > 0; }).map(function (m) { return m.id; }); }

  function viewerHTML(res, mode, sel) {
    var p = painter(res, mode), groups = sel ? [sel] : lit(p);
    var url = atlasURL(groups, { view: 'front', spin: G.spin, ui: 'camera' });
    var chips = MUSCLES.map(function (m) {
      var dot = mode === 'rank' ? tierCss(res.ranks[m.id].tier) : p.fill(m.id), on = sel === m.id;
      return '<button type="button" class="mgc' + (on ? ' on' : '') + '" data-act="g-mus" data-m="' + m.id + '" aria-pressed="' + on + '">' +
        '<i style="background:' + dot + '"></i>' + m.name + '</button>';
    }).join('');
    return '<div class="atlas-slot" data-atlas="gym" data-src="' + esc(url) + '" role="group" aria-label="3D muscle model. Drag to rotate it."><span class="atlas-load">Loading 3D model…</span></div>' +
      '<div class="atlas-bar"><span class="muted small">Drag to spin it 360°. Scroll or pinch to zoom.' + (groups.length ? '' : ' Nothing trained in this range yet.') + '</span>' +
      '<button type="button" class="gspin' + (G.spin ? ' on' : '') + '" data-act="g-spin" aria-pressed="' + !!G.spin + '">Auto-rotate</button></div>' +
      '<div class="mgs" role="group" aria-label="Muscle groups">' + chips + '</div>';
  }
  function dashViewerHTML(res) {
    var url = atlasURL(lit(painter(res, '7')), { view: 'front', spin: true, ui: '' });
    return '<div class="atlas-slot dash" data-atlas="dash" data-src="' + esc(url) + '" role="group" aria-label="3D muscle model. Drag to rotate it."><span class="atlas-load">Loading…</span></div>';
  }

  /* The persistent layer: one iframe per viewer, moved over its slot after every render. */
  var layer = null, frames = {}, syncSoon = 0;
  function syncAtlas() {
    syncSoon = 0;
    if (!layer) { layer = document.createElement('div'); layer.id = 'atlasLayer'; document.body.appendChild(layer); }
    var seen = {};
    $$('.atlas-slot').forEach(function (sl) {
      var k = sl.dataset.atlas;
      if (seen[k]) return;
      seen[k] = 1;
      var f = frames[k];
      if (!f) {
        f = frames[k] = document.createElement('iframe');
        f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
        f.setAttribute('allow', 'fullscreen');
        f.setAttribute('title', '3D muscle model. Drag to rotate it.');
        layer.appendChild(f);
      }
      if (f.dataset.src !== sl.dataset.src) { f.dataset.src = sl.dataset.src; f.src = sl.dataset.src; }
      var r = sl.getBoundingClientRect();
      f.style.display = 'block';
      f.style.left = Math.round(r.left + window.scrollX) + 'px';
      f.style.top = Math.round(r.top + window.scrollY) + 'px';
      f.style.width = Math.round(r.width) + 'px';
      f.style.height = Math.round(r.height) + 'px';
    });
    Object.keys(frames).forEach(function (k) { if (!seen[k]) frames[k].style.display = 'none'; });
  }
  function queueAtlas() {
    if (syncSoon) return;
    syncSoon = requestAnimationFrame(syncAtlas);
  }
  (function () {
    var v = document.getElementById('view');
    if (v && window.MutationObserver) new MutationObserver(function () { syncAtlas(); queueAtlas(); setTimeout(queueAtlas, 250); setTimeout(queueAtlas, 900); }).observe(v, { childList: true });
    if (window.ResizeObserver) new ResizeObserver(queueAtlas).observe(document.body);
    window.addEventListener('resize', queueAtlas);
    window.addEventListener('orientationchange', queueAtlas);
    window.addEventListener('load', queueAtlas);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueAtlas);
    setInterval(function () { if (!document.hidden) queueAtlas(); }, 1000);   /* catches any layout shift the observers miss */
  })();

  /* The web chart: one spoke per muscle, the shape shows where your training goes. */
  function radar(vals, colorOf) {
    var W = 340, H = 300, cx = 170, cy = 150, R = 104, n = MUSCLES.length, mx = 0;
    MUSCLES.forEach(function (m) { mx = Math.max(mx, vals[m.id] || 0); });
    function pt(i, f) { var a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f]; }
    var s = '<svg class="radar" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Radar chart of training by muscle group">';
    [0.25, 0.5, 0.75, 1].forEach(function (f) {
      s += '<polygon class="rg" points="' + MUSCLES.map(function (m, i) { return pt(i, f).map(function (v) { return v.toFixed(1); }).join(','); }).join(' ') + '"/>';
    });
    MUSCLES.forEach(function (m, i) {
      var e = pt(i, 1), l = pt(i, 1.2), c = Math.cos(-Math.PI / 2 + i * 2 * Math.PI / n);
      s += '<line class="rs" x1="' + cx + '" y1="' + cy + '" x2="' + e[0].toFixed(1) + '" y2="' + e[1].toFixed(1) + '"/>';
      var name = m.id === 'calves' ? 'Calves' : m.name;
      s += '<text class="rl" x="' + l[0].toFixed(1) + '" y="' + (l[1] + 4).toFixed(1) + '" text-anchor="' + (Math.abs(c) < 0.2 ? 'middle' : c > 0 ? 'start' : 'end') + '">' + name + '</text>';
    });
    if (mx > 0) {
      var pts = MUSCLES.map(function (m, i) { return pt(i, Math.max(0.03, (vals[m.id] || 0) / mx)); });
      s += '<polygon class="ra" points="' + pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + '"/>';
      pts.forEach(function (p, i) {
        var id = MUSCLES[i].id;
        s += '<circle class="rd" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="4.5" style="fill:' + colorOf(id) + '"><title>' + esc(MUSCLES[i].name) + ': ' + fmt(vals[id] || 0) + '</title></circle>';
      });
    } else {
      s += '<text class="rl empty" x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle">Log a workout to draw your shape</text>';
    }
    return s + '</svg>';
  }

  /* Rank emblem: a cut gem in the tier colour, with its step pips underneath. */
  function emblem(rk, size) {
    var t = rk.tier, f = tierFill(t), pips = rk.div ? 3 - DIV.indexOf(rk.div) : 0;
    var s = '<svg class="emblem" width="' + size + '" height="' + size + '" viewBox="0 0 100 100" aria-hidden="true">' +
      '<polygon points="50,3 92,26 92,70 50,93 8,70 8,26" class="em-o" style="fill:' + f + '"/>' +
      '<polygon points="50,3 92,26 92,70 50,93 8,70 8,26" class="em-shade"/>' +
      '<polygon points="50,15 81,32 81,64 50,81 19,64 19,32" style="fill:' + f + '"/>' +
      '<polygon points="50,15 81,32 50,48 19,32" class="em-hi"/>' +
      '<polygon points="50,48 81,64 50,81 19,64" class="em-lo"/>' +
      '<polygon points="50,32 62,48 50,64 38,48" class="em-core"/>';
    for (var i = 0; i < 3; i++) s += '<rect x="' + (34 + i * 12) + '" y="96" width="8" height="4" rx="1" class="em-pip' + (i < pips ? ' on' : '') + '"/>';
    return s + '</svg>';
  }

  /* ================= page ================= */
  var IC = {
    trash: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    l: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    r: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
  };

  function musChips(r) {
    return '<div class="mchips">' + r.p.map(function (m) { return '<span class="mchip p">' + MN[m] + '</span>'; }).join('') +
      r.s.map(function (m) { return '<span class="mchip">' + MN[m] + '</span>'; }).join('') + '</div>';
  }

  function heroHTML(res) {
    var o = res.overall, t = o.tier, wk = between(res, weekStart(lastDay()), lastDay());
    var climb = null;
    MUSCLES.forEach(function (m) { var r = res.ranks[m.id]; if (r.tier.id !== 'iridescent' && (!climb || r.toNext < climb.r.toNext)) climb = { m: m, r: r }; });
    var strong = MUSCLES.slice().sort(function (a, b) { return res.mxp[b.id] - res.mxp[a.id]; })[0];
    var note = res.sessions
      ? (o.tier.id === 'iridescent' ? 'Top rank. Every muscle is pulling its weight.' : fmt(o.toNext) + ' XP across your muscles to ' + o.next + '. Your rank is the average of all ten muscles, so a balanced week climbs fastest.')
      : 'Every muscle starts unranked. Log a lift or a game and the muscles you used start to climb.';
    return '<section class="card grank" style="--rk:' + tierCss(t) + '">' +
      '<div class="gr-em">' + emblem(o, 104) + '</div>' +
      '<div class="gr-txt"><span class="gr-k">Overall gym rank</span><div class="px gr-name">' + o.label.toUpperCase() + '</div>' +
      '<div class="gr-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(o.pct * 100) + '"><i style="width:' + (o.pct * 100).toFixed(1) + '%"></i></div>' +
      '<p class="gr-note">' + note + '</p>' +
      (res.sessions && climb ? '<p class="gr-climb">Closest climb: <b>' + climb.m.name + '</b>, ' + fmt(climb.r.toNext) + ' XP to ' + climb.r.next + '. Strongest: <b>' + strong.name + '</b> (' + res.ranks[strong.id].label + ').</p>' : '') + '</div>' +
      '<dl class="gr-stats"><div><dt>This week</dt><dd>' + wk.days + '<small>' + (wk.days === 1 ? ' session' : ' sessions') + '</small></dd></div>' +
      '<div><dt>Minutes</dt><dd>' + fmt(wk.min) + '</dd></div><div><dt>Sets</dt><dd>' + fmt(wk.sets) + '</dd></div>' +
      '<div><dt>Level XP from the gym</dt><dd>+' + fmt(res.totalXp) + '</dd></div></dl></section>';
  }

  function mapHTML(res) {
    var seg = '<div class="seg" role="group" aria-label="Colour the map by">' + MODES.map(function (m) {
      return '<button type="button" data-act="g-mode" data-v="' + m[0] + '" aria-pressed="' + (G.mode === m[0]) + '"' + (G.mode === m[0] ? ' class="on"' : '') + '>' + m[1] + '</button>';
    }).join('') + '</div>';
    var legend;
    if (G.mode === 'rank') {
      legend = '<ul class="tlegend">' + TIERS.map(function (t) { return '<li><i style="background:' + tierCss(t) + '"></i>' + t.name + '</li>'; }).join('') + '</ul>';
    } else {
      legend = '<div class="hlegend"><span>Not trained</span><i></i><span>Trained most</span></div>';
    }
    var p = painter(res, G.mode), read;
    if (G.mus) {
      var r = res.ranks[G.mus], top = Object.keys(res.ex).map(function (k) { return res.ex[k]; })
        .filter(function (x) { return x.r.p.indexOf(G.mus) >= 0 || x.r.s.indexOf(G.mus) >= 0; })
        .sort(function (a, b) { return (b.sets * SET_MIN + b.min) - (a.sets * SET_MIN + a.min); }).slice(0, 3);
      read = '<div class="mread on"><div><b>' + MN[G.mus] + '</b><span class="tk" style="--c:' + tierCss(r.tier) + '">' + r.label + '</span></div>' +
        '<p>' + fmt(r.xp) + ' XP' + (r.tier.id === 'iridescent' ? '' : ', ' + fmt(r.toNext) + ' to ' + r.next) +
        (G.mode !== 'rank' ? '. ' + Math.round(p.vals[G.mus] || 0) + ' points in this range' : '') + '.' +
        (top.length ? ' Trained most by ' + top.map(function (x) { return x.name; }).join(', ') + '.' : '') + '</p>' +
        '<button type="button" class="link" data-act="g-mus" data-m="' + G.mus + '">Clear</button></div>';
    } else {
      read = '<p class="mread">' + (FLAT ? 'Tap a muscle' : 'Pick a muscle group') + ' to see its rank and what trains it.</p>';
    }
    return '<section class="card gmap"><div class="card-head"><h2>Muscle map</h2>' + seg + '</div>' +
      (FLAT ? bodies(res, G.mode, { sel: G.mus, click: true }) : viewerHTML(res, G.mode, G.mus)) + legend + read + '</section>';
  }

  function radarHTML(res) {
    var p = painter(res, G.mode), lbl = { rank: 'All time', today: 'Today', '7': 'Last 7 days', '30': 'Last 30 days' }[G.mode];
    var vals = p.vals, mx = 0;
    MUSCLES.forEach(function (m) { mx = Math.max(mx, vals[m.id] || 0); });
    var rows = MUSCLES.slice().sort(function (a, b) { return (vals[b.id] || 0) - (vals[a.id] || 0); }).map(function (m) {
      var r = res.ranks[m.id], v = vals[m.id] || 0;
      return '<li><button type="button" data-act="g-mus" data-m="' + m.id + '"' + (G.mus === m.id ? ' class="on"' : '') + '>' +
        '<span class="ml-n"><i style="background:' + tierCss(r.tier) + '"></i>' + m.name + '</span>' +
        '<span class="ml-r">' + r.label + '</span><span class="ml-b"><b style="width:' + (mx ? v / mx * 100 : 0).toFixed(1) + '%"></b></span>' +
        '<span class="ml-v">' + fmt(v) + '</span></button></li>';
    }).join('');
    return '<section class="card gradar"><div class="card-head"><h2>Training balance</h2><span class="muted small">' + lbl + (G.mode === 'rank' ? ', muscle XP' : ', training points') + '</span></div>' +
      '<div class="radar-wrap">' + radar(vals, function (id) { return tierFill(res.ranks[id].tier); }) + '</div><ul class="mlist">' + rows + '</ul></section>';
  }

  function entryHTML(e, it, ds) {
    var r = it ? it.r : resolve(e), key = keyOf(ds), d = dOf(ds), X = cur && cur.ex[r.ex];
    var data = ' data-key="' + key + '" data-d="' + d + '" data-id="' + esc(e.id) + '"';
    var h = '<article class="gent" id="ge-' + esc(e.id) + '"><header class="gent-h"><span class="gent-ic" aria-hidden="true">' + r.ic + '</span>' +
      '<div class="gent-t"><h4>' + esc(r.name) + '</h4>' + musChips(r) + '</div>' +
      (it && it.pr ? '<span class="pr-badge" title="Heaviest weight you have logged for this">New best</span>' : '') +
      '<button type="button" class="gbtn" data-act="g-del"' + data + ' aria-label="Remove ' + esc(r.name) + '">' + IC.trash + '</button></header>';
    if (r.t === 's') {
      h += '<div class="sets" role="group" aria-label="Sets for ' + esc(r.name) + '"><div class="set-h"><span>Set</span><span>kg</span><span>Reps</span><span></span></div>';
      (e.sets || []).forEach(function (st, i) {
        h += '<div class="set-r"><span class="sn">' + (i + 1) + '</span>' +
          '<input class="gnum" type="number" inputmode="decimal" min="0" max="999.5" step="0.5" value="' + kg(st[0]) + '" placeholder="0" data-act="gset" data-f="0" data-i="' + i + '"' + data + ' aria-label="Set ' + (i + 1) + ' weight in kg">' +
          '<input class="gnum" type="number" inputmode="numeric" min="0" max="999" step="1" value="' + (st[1] == null ? '' : st[1]) + '" placeholder="0" data-act="gset" data-f="1" data-i="' + i + '"' + data + ' aria-label="Set ' + (i + 1) + ' reps">' +
          '<button type="button" class="gbtn" data-act="g-set-del" data-i="' + i + '"' + data + ' aria-label="Remove set ' + (i + 1) + '">' + IC.x + '</button></div>';
      });
      var prev = X && X.pr ? 'Best so far ' + kg(X.pr) + ' kg' : 'Enter weight and reps for each set';
      h += '</div><div class="gent-f"><button type="button" class="link" data-act="g-set-add"' + data + '>Add set</button><span class="muted small">' + prev + '</span></div>';
    } else {
      h += '<div class="tmin"><label>Minutes<input class="gnum wide" type="number" inputmode="numeric" min="0" max="600" step="1" value="' + (e.min || '') + '" placeholder="0" data-act="gmin"' + data + '></label>' +
        '<div class="qmin" role="group" aria-label="Quick minutes">' + [15, 30, 45, 60, 90].map(function (v) {
          return '<button type="button" data-act="g-min-set" data-v="' + v + '"' + data + (e.min === v ? ' class="on"' : '') + '>' + v + '</button>';
        }).join('') + '</div></div>';
    }
    return h + '</article>';
  }

  function logHTML(res) {
    if (!open()) return '<section class="card glog"><h2>Log</h2><p class="empty">Logging opens on ' + fmtDay(CFG.startDate, { month: 'long', day: 'numeric', year: 'numeric' }) + '.</p></section>';
    var ds = G.day, ws = weekStart(ds), t = lastDay();
    var strip = '';
    for (var i = 0; i < 7; i++) {
      var x = addDays(ws, i), dis = x > t || x < CFG.startDate, day = res.byDs[x], n = day ? day.items.length : 0;
      strip += '<button type="button" class="wd' + (x === ds ? ' on' : '') + (x === S.today() ? ' now' : '') + (n ? ' has' : '') + '" data-act="g-day" data-ds="' + x + '"' + (dis ? ' disabled' : '') +
        ' aria-pressed="' + (x === ds) + '" aria-label="' + fmtDay(x, { weekday: 'long', month: 'long', day: 'numeric' }) + (n ? ', ' + n + ' logged' : '') + '">' +
        '<span>' + fmtDay(x, { weekday: 'short' }).slice(0, 2) + '</span><b>' + dOf(x) + '</b><i></i></button>';
    }
    var we = addDays(ws, 6), canPrev = addDays(ws, -1) >= CFG.startDate, canNext = addDays(we, 1) <= t;
    var day = res.byDs[ds], list = S.gymList(keyOf(ds), dOf(ds));
    var sum = day && day.effort ? '<div class="gsum">' + (day.sets ? '<span><b>' + day.sets + '</b> sets</span>' : '') + (day.min ? '<span><b>' + day.min + '</b> min</span>' : '') +
      '<span class="xp">+' + day.xp + ' XP</span></div>' : '';
    var h = '<section class="card glog" id="gLog"><div class="card-head"><h2>Log</h2><div class="wknav">' +
      '<button type="button" class="gbtn" data-act="g-wk" data-v="-1" aria-label="Previous week"' + (canPrev ? '' : ' disabled') + '>' + IC.l + '</button>' +
      '<span>' + fmtDay(ws, { month: 'short', day: 'numeric' }) + ' to ' + fmtDay(we, { month: 'short', day: 'numeric' }) + '</span>' +
      '<button type="button" class="gbtn" data-act="g-wk" data-v="1" aria-label="Next week"' + (canNext ? '' : ' disabled') + '>' + IC.r + '</button></div></div>' +
      '<div class="wstrip">' + strip + '</div>' +
      '<div class="gday-h"><h3>' + (ds === S.today() ? 'Today, ' : '') + fmtDay(ds, { weekday: ds === S.today() ? undefined : 'long', month: 'long', day: 'numeric' }) + '</h3>' + sum + '</div>';
    if (!list.length) h += '<p class="gempty">Nothing logged for this day. Add a lift or a sport and the muscles you used light up on the map.</p>';
    else h += '<div class="gents">' + list.map(function (e) { return entryHTML(e, day && day.info[e.id], ds); }).join('') + '</div>';
    h += '<button type="button" class="btn wide gadd" data-act="g-add">' + IC.plus + '<span>Add exercise or sport</span></button>';
    return h + '</section>';
  }

  function progressHTML(res) {
    var lifts = Object.keys(res.ex).map(function (k) { return res.ex[k]; }).filter(function (x) { return x.t === 's' && x.log.length; })
      .sort(function (a, b) { return b.log.length - a.log.length; });
    var h = '<section class="card gprog"><div class="card-head"><h2>Lift progress</h2>';
    if (!lifts.length) return h + '</div><p class="empty">Log a lift with weight and reps to see your best sets, estimated one-rep max and how the weight climbs.</p></section>';
    if (!G.ex || !res.ex[G.ex] || res.ex[G.ex].t !== 's' || !res.ex[G.ex].log.length) G.ex = lifts[0].id;
    var X = res.ex[G.ex];
    h += '<label class="gsel"><span class="sr">Exercise</span><select data-act="g-ex">' + lifts.map(function (x) {
      return '<option value="' + esc(x.id) + '"' + (x.id === G.ex ? ' selected' : '') + '>' + esc(x.name) + '</option>';
    }).join('') + '</select></label></div>';
    h += '<dl class="pstats"><div><dt>Heaviest</dt><dd>' + kg(X.pr) + '<small> kg</small></dd></div>' +
      '<div><dt>Best one-rep max (est.)</dt><dd>' + kg(Math.round(X.e1rm * 2) / 2) + '<small> kg</small></dd></div>' +
      '<div><dt>Sessions</dt><dd>' + X.log.length + '</dd></div><div><dt>Total lifted</dt><dd>' + fmt(X.vol) + '<small> kg</small></dd></div></dl>';
    var lg = X.log.slice(-20);
    if (lg.length > 1) {
      var top = Math.max.apply(null, lg.map(function (r) { return r.best ? r.best[0] : 0; }).concat([X.e1rm]));
      top = Math.max(10, Math.ceil(top * 1.1 / 10) * 10);
      h += CH.chart({
        id: 'gx', w: 560, h: 220, label: 'Heaviest set and estimated one-rep max for ' + X.name + ' each session',
        labels: lg.map(function (r) { return fmtDay(r.ds, { month: 'short', day: 'numeric' }); }), max: top, ticks: [0, Math.round(top / 2), top], suffix: '',
        series: [
          { name: 'Estimated one-rep max', type: 'area', color: 'var(--c1)', values: lg.map(function (r) { return Math.round(r.e1rm); }) },
          { name: 'Heaviest set', type: 'line', color: 'var(--heat)', values: lg.map(function (r) { return r.best ? r.best[0] : null; }) }
        ]
      }) + '<div class="legend2"><span><i style="background:var(--heat)"></i>Heaviest set, kg</span><span><i style="background:var(--c1)"></i>Estimated one-rep max</span></div>';
    } else {
      h += '<p class="muted small">Log this lift again to start the chart.</p>';
    }
    h += '<div class="scroll"><table class="wtable ptable"><thead><tr><th scope="col">Day</th><th scope="col">Best set</th><th scope="col">Sets</th><th scope="col">Volume</th></tr></thead><tbody>' +
      X.log.slice(-6).reverse().map(function (r) {
        return '<tr><th scope="row"><button type="button" class="link" data-act="g-day" data-ds="' + r.ds + '">' + fmtDay(r.ds, { month: 'short', day: 'numeric' }) + '</button></th>' +
          '<td>' + (r.best ? kg(r.best[0]) + ' kg × ' + r.best[1] : '–') + '</td><td>' + r.sets + '</td><td>' + fmt(r.vol) + ' kg</td></tr>';
      }).join('') + '</tbody></table></div>';
    return h + '</section>';
  }

  function historyHTML(res) {
    var days = res.days.filter(function (d) { return d.effort > 0; }).slice(-10).reverse();
    var h = '<section class="card ghist"><div class="card-head"><h2>Recent activity</h2><span class="muted small">Tap a day to open it in the log</span></div>';
    if (!days.length) return h + '<p class="empty">Your sessions show up here.</p></section>';
    h += '<ul class="hlist">';
    days.forEach(function (d) {
      h += '<li><button type="button" data-act="g-day" data-ds="' + d.ds + '"><span class="hd"><b>' + fmtDay(d.ds, { day: 'numeric' }) + '</b>' + fmtDay(d.ds, { month: 'short' }) + '</span>' +
        '<span class="hx">' + d.items.map(function (it) { return '<span>' + it.r.ic + ' ' + esc(it.r.name) + (it.pr ? ' <em>best</em>' : '') + '</span>'; }).join('') + '</span>' +
        '<span class="hv">+' + d.xp + ' XP</span></button></li>';
    });
    return h + '</ul></section>';
  }

  var cur = null;
  function pageHTML() {
    if (!G.day) G.day = clampDay(S.today());
    G.day = clampDay(G.day);
    cur = compute();
    return '<div class="page-head gym-head"><div><h1>Gym</h1><p class="sub">Log lifts and sports. Each muscle earns its own rank, and every session adds XP to your level.</p></div>' +
      (open() ? '<button type="button" class="btn" data-act="g-add">' + IC.plus + '<span>Log activity</span></button>' : '') + '</div>' +
      heroHTML(cur) +
      '<div class="gym-cols"><div class="gcol">' + mapHTML(cur) + radarHTML(cur) + '</div>' +
      '<div class="gcol">' + logHTML(cur) + progressHTML(cur) + historyHTML(cur) + '</div></div>';
  }

  /* Small card for the dashboard. */
  function dashCard() {
    var res = compute(), t = lastDay(), b = between(res, weekStart(t), t);
    var top = MUSCLES.slice().sort(function (a, c) { return b.load[c.id] - b.load[a.id]; })[0];
    var line = b.days
      ? b.days + (b.days === 1 ? ' session' : ' sessions') + ' this week' + (b.min ? ', ' + fmt(b.min) + ' minutes' : '') + (b.sets ? ', ' + b.sets + ' sets' : '') + '. Most trained: ' + top.name.toLowerCase() + '.'
      : 'Nothing logged this week yet. Log a lift or a game and the muscles you used light up.';
    return '<section class="card gdash">' + (FLAT ? '<a class="gd-map" href="#/gym" aria-label="Open the gym page">' + bodies(res, '7', { mini: true }) + '</a>' : '<div class="gd-map">' + dashViewerHTML(res) + '</div>') +
      '<div class="gd-txt"><h2>This week at the gym</h2><p class="muted">' + line + '</p>' +
      '<p class="gd-rank"><span class="tk" style="--c:' + tierCss(res.overall.tier) + '">' + res.overall.label + '</span>overall gym rank</p>' +
      '<div class="gd-btns">' + (open() ? '<button type="button" class="btn" data-act="g-quick">' + IC.plus + '<span>Log activity</span></button>' : '') +
      '<a class="btn ghost" href="#/gym">Open gym</a></div></div></section>';
  }

  /* ================= add dialog ================= */
  function addDialog() {
    if (!open()) return;
    var ds = G.day || clampDay(S.today()), res = cur || compute();
    var mine = Object.keys(res.ex).map(function (k) { return res.ex[k]; }).filter(function (x) { return x.r.mine; });
    var recent = [];
    for (var i = res.days.length - 1; i >= 0 && recent.length < 6; i--) res.days[i].items.forEach(function (it) { if (recent.indexOf(it.r.ex) < 0 && recent.length < 6) recent.push(it.r.ex); });
    function item(x, r) {
      var q = (r.name + ' ' + r.p.concat(r.s).map(function (m) { return MN[m]; }).join(' ')).toLowerCase();
      return '<li data-cat="' + r.cat + '" data-q="' + esc(q) + '"><button type="button" class="glib-i" data-act="g-pick" data-ex="' + esc(x) + '">' +
        '<span class="gl-ic" aria-hidden="true">' + r.ic + '</span><span class="gl-t"><b>' + esc(r.name) + '</b><small>' +
        r.p.concat(r.s).map(function (m) { return MN[m]; }).join(', ') + '</small></span><span class="gl-k">' + (r.t === 's' ? 'kg × reps' : 'minutes') + '</span></button></li>';
    }
    var cats = '<div class="gcats" role="group" aria-label="Filter">' + [['all', 'All']].concat(recent.length ? [['recent', 'Recent']] : [], CATS, mine.length ? [['mine', 'Mine']] : []).map(function (c, i) {
      return '<button type="button" class="chip gcat' + (i === 0 ? ' on' : '') + '" data-act="g-cat" data-v="' + c[0] + '">' + c[1] + '</button>';
    }).join('') + '</div>';
    var list = '<ul class="glib" id="gLib">' +
      recent.map(function (x) { var X = res.ex[x]; return item(x, X ? X.r : resolve({ ex: x })).replace('data-cat="', 'data-recent="1" data-cat="'); }).join('') +
      LIB.map(function (x) { return recent.indexOf(x.id) >= 0 ? '' : item(x.id, resolve({ ex: x.id })); }).join('') +
      mine.map(function (x) { return recent.indexOf(x.id) >= 0 ? '' : item(x.id, x.r); }).join('') + '</ul>';
    function boxes(name) {
      return MUSCLES.map(function (m) { return '<label class="gchk"><input type="checkbox" name="' + name + '" value="' + m.id + '"><span>' + m.name + '</span></label>'; }).join('');
    }
    var custom = '<details class="gcust"><summary>Create your own exercise or sport</summary><form id="gCustom" class="stack">' +
      '<label>Name<input name="name" maxlength="40" required placeholder="Sled push, Arnis, Frisbee"></label>' +
      '<fieldset class="gfs"><legend>Track it by</legend><div class="gtype"><label class="gchk"><input type="radio" name="t" value="s" checked><span>Weight and reps</span></label>' +
      '<label class="gchk"><input type="radio" name="t" value="m"><span>Minutes</span></label></div></fieldset>' +
      '<fieldset class="gfs"><legend>Main muscles</legend><div class="gboxes">' + boxes('p') + '</div></fieldset>' +
      '<fieldset class="gfs"><legend>Also works (optional)</legend><div class="gboxes">' + boxes('s') + '</div></fieldset>' +
      '<p id="gErr" class="err-text" role="alert"></p><button class="btn wide" type="submit">Add to ' + fmtDay(ds, { month: 'short', day: 'numeric' }) + '</button></form></details>';
    var dlg = $('#dlg');
    delete dlg.dataset.hud;
    dlg.innerHTML = '<div class="gdlg"><h2>Add to ' + (ds === S.today() ? 'today' : fmtDay(ds, { weekday: 'long', month: 'long', day: 'numeric' })) + '</h2>' +
      '<input type="search" class="gq" id="gQ" placeholder="Search, for example squat or basketball" data-act="g-search" aria-label="Search exercises and sports" autocomplete="off">' +
      cats + list + '<p class="gnone" id="gNone" hidden>No match. Create it below.</p>' + custom +
      '<div class="dfoot"><span class="muted small">Weights are in kg</span><button class="btn ghost" data-close>Close</button></div></div>';
    dlg.classList.add('wide');
    if (!dlg.open) dlg.showModal();
    dlg.addEventListener('close', function once() { dlg.classList.remove('wide'); dlg.removeEventListener('close', once); });
    setTimeout(function () { var q = $('#gQ'); if (q && window.matchMedia('(pointer: fine)').matches) q.focus(); }, 30);
  }

  function filterLib() {
    var q = ($('#gQ') || {}).value || '', on = $('.gcat.on'), cat = on ? on.dataset.v : 'all', n = 0;
    q = q.trim().toLowerCase();
    $$('#gLib li').forEach(function (li) {
      var ok = (cat === 'all' || (cat === 'recent' ? li.dataset.recent === '1' : li.dataset.cat === cat)) && (!q || li.dataset.q.indexOf(q) >= 0);
      li.hidden = !ok; if (ok) n++;
    });
    var none = $('#gNone'); if (none) none.hidden = n > 0;
  }

  function startEntry(ex, r) {
    var X = cur && cur.ex[ex], e = { id: uid(), ex: ex, t: r.t };
    if (r.mine) { e.name = r.name; e.mus = { p: r.p, s: r.s }; }
    if (r.t === 's') {
      var last = X && X.last && X.last.e.sets ? X.last.e.sets.filter(function (s) { return s[1] > 0; }).slice(0, 8) : [];
      e.sets = last.length ? last.map(function (s) { return [s[0], s[1]]; }) : [[null, null]];
    } else {
      e.min = (X && X.last && X.last.e.min) || (BY[ex] && BY[ex].min) || 30;
    }
    return e;
  }

  function addEntry(e) {
    var ds = G.day, made = S.gymAdd(keyOf(ds), dOf(ds), e);
    var dlg = $('#dlg'); if (dlg.open) dlg.close();
    if (!made) { HT.toast && HT.toast('That day is full. Remove an entry first.'); return; }
    HT.rerender();
    setTimeout(function () {
      var el = document.getElementById('ge-' + made.id);
      if (!el) return;
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      el.classList.add('fresh');
      var inp = el.querySelector('input');
      if (inp && window.matchMedia('(pointer: fine)').matches) inp.focus({ preventScroll: true });
    }, 30);
  }

  /* ================= events ================= */
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest('[data-act]');
    if (!t || t.dataset.act.slice(0, 2) !== 'g-') return;
    var a = t.dataset.act, key = t.dataset.key, d = Number(t.dataset.d), id = t.dataset.id;
    if (a === 'g-mode') { G.mode = t.dataset.v; HT.rerender(); }
    else if (a === 'g-day') {
      G.day = clampDay(t.dataset.ds);
      if (!location.hash.match(/gym/)) { location.hash = '#/gym'; return; }
      HT.rerender();
      var lg = $('#gLog'); if (lg && t.closest('.wstrip') == null) lg.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    else if (a === 'g-wk') { G.day = clampDay(addDays(weekStart(G.day), Number(t.dataset.v) * 7 + (Number(t.dataset.v) > 0 ? 0 : 6))); HT.rerender(); }
    else if (a === 'g-add') addDialog();
    else if (a === 'g-quick') {
      G.day = clampDay(S.today());
      if (!/gym/.test(location.hash)) { location.hash = '#/gym'; setTimeout(addDialog, 60); } else addDialog();
    }
    else if (a === 'g-cat') { $$('.gcat').forEach(function (b) { b.classList.toggle('on', b === t); }); filterLib(); }
    else if (a === 'g-pick') {
      var ex = t.dataset.ex, X = cur && cur.ex[ex], r = BY[ex] ? resolve({ ex: ex }) : X ? X.r : null;
      if (r) addEntry(startEntry(ex, r));
    }
    else if (a === 'g-del') {
      var e0 = S.gymList(key, d).filter(function (x) { return x.id === id; })[0];
      if (e0 && confirm('Remove ' + resolve(e0).name + ' from this day?')) { S.gymRemove(key, d, id); HT.rerender(); }
    }
    else if (a === 'g-set-add') {
      S.gymEdit(key, d, id, function (e) { var l = e.sets[e.sets.length - 1] || [null, null]; e.sets.push([l[0], l[1]]); });
      HT.rerender();
      var box = document.getElementById('ge-' + id), ins = box ? box.querySelectorAll('.set-r') : [];
      if (ins.length) { var inp = ins[ins.length - 1].querySelector('input'); if (inp) inp.focus({ preventScroll: true }); }
    }
    else if (a === 'g-set-del') {
      S.gymEdit(key, d, id, function (e) { e.sets.splice(Number(t.dataset.i), 1); if (!e.sets.length) e.sets.push([null, null]); });
      HT.rerender();
    }
    else if (a === 'g-min-set') { S.gymEdit(key, d, id, function (e) { e.min = Number(t.dataset.v); }); HT.rerender(); }
    else if (a === 'g-mus') { G.mus = G.mus === t.dataset.m ? null : t.dataset.m; HT.rerender(); }
    else if (a === 'g-spin') { G.spin = !G.spin; HT.rerender(); }
  });

  /* Weights, reps and minutes save while you type (0.4 s after the last key), again when
     you leave the box, and right away if the page is closed or hidden. */
  var typing = { el: null, timer: 0 };
  function saveInput(t) {
    if (typing.el === t) { clearTimeout(typing.timer); typing.el = null; }
    var a = t.dataset.act, key = t.dataset.key, d = Number(t.dataset.d), id = t.dataset.id;
    if (!S.gymList(key, d).some(function (e) { return e.id === id; })) return;
    if (a === 'gset') {
      var i = Number(t.dataset.i), f = Number(t.dataset.f), v = t.value === '' ? null : Number(t.value);
      var cur = S.gymList(key, d).filter(function (e) { return e.id === id; })[0];
      if (cur && cur.sets[i] && cur.sets[i][f] === v) return;
      S.gymEdit(key, d, id, function (e) { if (e.sets[i]) e.sets[i][f] = v; });
    } else {
      var mins = t.value === '' ? 0 : Number(t.value);
      S.gymEdit(key, d, id, function (e) { e.min = mins; });
    }
    if (HT.markDirty) HT.markDirty();
  }
  function flushInput() { if (typing.el) saveInput(typing.el); }
  HT.beforeFlush = flushInput;
  window.addEventListener('pagehide', flushInput);

  document.addEventListener('change', function (ev) {
    var t = ev.target, a = t.dataset && t.dataset.act;
    if (a === 'gset' || a === 'gmin') saveInput(t);
    else if (a === 'g-ex') { G.ex = t.value; HT.rerender(); }
  });

  document.addEventListener('input', function (ev) {
    var t = ev.target, a = t.dataset && t.dataset.act;
    if (t.id === 'gQ') filterLib();
    else if (a === 'gset' || a === 'gmin') {
      if (typing.el && typing.el !== t) saveInput(typing.el);
      clearTimeout(typing.timer);
      typing.el = t;
      typing.timer = setTimeout(function () { saveInput(t); }, 400);
    }
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && ev.target.classList && ev.target.classList.contains('gnum')) ev.target.blur();
    if (ev.key === 'Enter' && ev.target.id === 'gQ') {
      ev.preventDefault();
      var first = $$('#gLib li').filter(function (li) { return !li.hidden; })[0];
      if (first) first.querySelector('button').click();
    }
  });

  document.addEventListener('submit', function (ev) {
    if (ev.target.id !== 'gCustom') return;
    ev.preventDefault();
    var f = ev.target, name = f.name.value.trim(), err = $('#gErr');
    var p = $$('input[name=p]:checked', f).map(function (x) { return x.value; });
    var s = $$('input[name=s]:checked', f).map(function (x) { return x.value; }).filter(function (x) { return p.indexOf(x) < 0; });
    if (!name) { err.textContent = 'Give it a name.'; return; }
    if (!p.length) { err.textContent = 'Pick at least one main muscle.'; return; }
    var tt = f.querySelector('input[name=t]:checked').value;
    var slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'x';
    var ex = 'c_' + slug;
    var r = { ex: ex, name: name, t: tt, p: p, s: s, mine: true };
    addEntry(startEntry(ex, r));
  });

  /* Shared gradient for the top rank, kept in a tiny always-rendered SVG. */
  (function () {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.setAttribute('aria-hidden', 'true');
    s.style.position = 'absolute';
    s.innerHTML = '<defs><linearGradient id="gIrid" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9BE7FF"/><stop offset=".35" stop-color="#F4B8FF"/><stop offset=".7" stop-color="#FFF1A8"/><stop offset="1" stop-color="#A8FFD9"/></linearGradient></defs>';
    document.body.appendChild(s);
  })();

  /* ================= demo data (index.html?demo=1) ================= */
  function seedDemo() {
    var seed = 11;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    var PLANS = [
      [['bench', 60, 4, 8], ['incline_db', 22, 3, 10], ['ohp', 37.5, 3, 6], ['lat_raise', 9, 3, 12], ['pushdown', 25, 3, 12]],
      [['lat_pulldown', 55, 4, 10], ['bb_row', 50, 3, 8], ['face_pull', 20, 3, 15], ['db_curl', 12, 3, 10], ['hammer', 14, 3, 10]],
      [['squat', 80, 4, 6], ['rdl', 70, 3, 8], ['leg_press', 140, 3, 10], ['leg_curl', 40, 3, 12], ['calf_raise', 60, 3, 15], ['crunch', 0, 3, 15]],
      [['basketball', 60]], [['pickleball', 90]], [['running', 30], ['plank', 5]]
    ];
    var t = S.today(), n = 0, total = 0;
    S.months.forEach(function (mi) { total += mi.last - mi.first + 1; });
    S.months.forEach(function (mi) {
      var m = S.raw(mi.key); if (!m) return;
      m.gym = m.gym || {};
      var gymH = (m.habits || []).filter(function (h) { return h.kind === 'gym'; })[0];
      if (!gymH) return;
      (m.checks[gymH.id] || []).slice().sort(function (a, b) { return a - b; }).forEach(function (d) {
        if (S.ymd(mi.y, mi.m, d) > t) return;
        var grow = 1 + 0.22 * (n / Math.max(1, total * 0.55));
        var plan = PLANS[n % 3 === 2 && rnd() < 0.55 ? 3 + Math.floor(rnd() * 3) : n % 3];
        n++;
        m.gym[d] = plan.map(function (p, j) {
          var e = { id: 'd' + mi.key.replace('-', '') + d + 'x' + j, ex: p[0], t: BY[p[0]].t };
          if (e.t === 'm') { e.min = p[1] + Math.round((rnd() - 0.5) * 20); if (p[0] === 'plank') e.min = 5; return e; }
          var w = p[1] ? Math.round(p[1] * grow * (0.97 + rnd() * 0.06) / 2.5) * 2.5 : 0;
          e.sets = [];
          for (var k = 0; k < p[2]; k++) e.sets.push([w, Math.max(4, p[3] - (k === p[2] - 1 && rnd() < 0.5 ? 2 : 0))]);
          return e;
        });
      });
    });
  }

  HT.gym = {
    MUSCLES: MUSCLES, LIB: LIB, TIERS: TIERS, rankOf: rankOf, compute: compute,
    xpByDate: function () { return compute().xpByDate; },
    pageHTML: pageHTML, dashCard: dashCard, seedDemo: seedDemo,
    state: G
  };
})();
