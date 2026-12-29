/* Data model, persistence and all the maths (progress, streaks, mindset). */
(function () {
  'use strict';
  var HT = window.HT, CFG = HT.config;

  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var DOW = ['Su','Mo','Tu','We','Th','Fr','Sa'];
  var PALETTE = 5;

  function pad(n) { return String(n).padStart(2, '0'); }
  function ymd(y, m, d) { return y + '-' + pad(m + 1) + '-' + pad(d); }
  function parse(s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function today() {
    if (HT.demoToday) return HT.demoToday;
    var n = new Date();
    return ymd(n.getFullYear(), n.getMonth(), n.getDate());
  }

  /* ---------- month list ---------- */
  function buildMonths() {
    var s = parse(CFG.startDate), e = parse(CFG.endDate), out = [];
    var y = s.getFullYear(), m = s.getMonth();
    while (y < e.getFullYear() || (y === e.getFullYear() && m <= e.getMonth())) {
      var dim = new Date(y, m + 1, 0).getDate();
      out.push({
        key: y + '-' + pad(m + 1), y: y, m: m, dim: dim,
        first: (y === s.getFullYear() && m === s.getMonth()) ? s.getDate() : 1,
        last: (y === e.getFullYear() && m === e.getMonth()) ? e.getDate() : dim,
        name: MONTHS[m], short: SHORT[m]
      });
      m++; if (m > 11) { m = 0; y++; }
    }
    return out;
  }
  var months = buildMonths(), byKey = {};
  months.forEach(function (mi) { byKey[mi.key] = mi; });

  function activeDays(mi) {
    var a = []; for (var d = mi.first; d <= mi.last; d++) a.push(d); return a;
  }

  /* ---------- state + persistence ---------- */
  var state = { months: {} }, storeKey = 'ht:v1:local';

  function emptyMonth() { return { checks: {}, mood: {}, motivation: {}, protein: {}, gym: {} }; }

  /* ---------- gym log entries (one list per day, stored inside the month) ----------
     { id, ex, t: 's' (weights and reps) | 'm' (minutes), sets: [[kg, reps], ...], min,
       name and mus: { p: [...], s: [...] } only for exercises you created yourself } */
  var MUSCLE_IDS = ['shoulders', 'chest', 'back', 'biceps', 'triceps', 'forearms', 'core', 'glutes', 'thighs', 'calves'];
  function musList(a) {
    var out = [];
    (Array.isArray(a) ? a : []).forEach(function (x) { x = String(x); if (MUSCLE_IDS.indexOf(x) >= 0 && out.indexOf(x) < 0) out.push(x); });
    return out;
  }
  function numOrNull(v, max, step) {
    if (v === null || v === undefined || v === '') return null;
    v = Number(v); if (!isFinite(v) || v < 0) return null;
    v = Math.round(v / step) * step; return Math.min(max, v);
  }
  function cleanEntry(e) {
    if (!e || !e.id || !e.ex) return null;
    var c = { id: String(e.id).slice(0, 24), ex: String(e.ex).slice(0, 40), t: e.t === 'm' ? 'm' : 's' };
    if (/^c_/.test(c.ex)) {
      c.name = String(e.name || 'My exercise').slice(0, 40);
      var p = musList(e.mus && e.mus.p), s = musList(e.mus && e.mus.s).filter(function (x) { return p.indexOf(x) < 0; });
      if (!p.length) p = ['core'];
      c.mus = { p: p, s: s };
    }
    if (c.t === 's') {
      /* In the app a set is [kg, reps]. Firestore cannot store a list inside a list, so the
         cloud copy uses { w: kg, r: reps } (see toCloud). Both shapes are read here. */
      c.sets = (Array.isArray(e.sets) ? e.sets : []).slice(0, 30).map(function (st) {
        var w = Array.isArray(st) ? st[0] : st && st.w, r = Array.isArray(st) ? st[1] : st && st.r;
        return [numOrNull(w, 999.5, 0.5), numOrNull(r, 999, 1)];
      });
    } else {
      c.min = numOrNull(e.min, 600, 1) || 0;
    }
    var u = Math.round(Number(e.u)); if (u > 0) c.u = u;   /* when this entry was last changed */
    return c;
  }
  function byId(a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; }

  function normalize(data) {
    var m = emptyMonth();
    if (Array.isArray(data.habits)) {
      m.habits = data.habits.filter(function (h) { return h && h.id; })
        .map(function (h) {
          var c = { id: String(h.id), name: String(h.name || '') };
          if (h.kind === 'gym' || h.kind === 'protein') c.kind = h.kind;
          if (/^\d{4}-\d{2}-\d{2}$/.test(String(h.added || ''))) c.added = String(h.added);
          return c;
        });
    }
    Object.keys(data.checks || {}).forEach(function (id) {
      m.checks[id] = (data.checks[id] || []).map(Number).filter(function (n) { return n >= 1 && n <= 31; });
    });
    ['mood', 'motivation'].forEach(function (k) {
      Object.keys(data[k] || {}).forEach(function (d) {
        var v = Number(data[k][d]); if (v >= 1 && v <= 10) m[k][d] = v;
      });
    });
    Object.keys(data.protein || {}).forEach(function (d) {
      var v = Math.round(Number(data.protein[d])); if (v >= 1 && v <= 999) m.protein[d] = v;
    });
    var pg = Math.round(Number(data.proteinGoal)); if (pg >= 1 && pg <= 999) m.proteinGoal = pg;
    Object.keys(data.gym || {}).forEach(function (d) {
      var n = Number(d); if (!(n >= 1 && n <= 31)) return;
      var list = (Array.isArray(data.gym[d]) ? data.gym[d] : []).slice(0, 40).map(cleanEntry).filter(Boolean).sort(byId);
      if (list.length) m.gym[n] = list;
    });
    var del = cleanDel(data.gymDel); if (del) m.gymDel = del;
    m.updated = Number(data.updated) || 0;
    return m;
  }

  function load(key) {
    storeKey = key;
    state = { months: {} };
    if (HT.demo) return;
    try {
      var raw = JSON.parse(localStorage.getItem(key));
      if (raw && raw.months) Object.keys(raw.months).forEach(function (k) {
        if (byKey[k]) state.months[k] = normalize(raw.months[k]);
      });
    } catch (e) { /* start fresh */ }
  }
  function save() {
    if (HT.demo) return;
    try { localStorage.setItem(storeKey, JSON.stringify({ months: state.months })); } catch (e) { /* storage full or blocked */ }
  }
  function commit(key) {
    save();
    if (HT.onChange) HT.onChange(key); /* the level system listens here, demo mode included */
    if (HT.onCommit && !HT.demo) HT.onCommit(key, state.months[key]);
  }

  /* Deleted gym entries are remembered (id: when) so a stale copy cannot bring them back. */
  function cleanDel(d) {
    var ids = Object.keys(d || {}).filter(function (id) { return Number(d[id]) > 0; })
      .sort(function (a, b) { return d[b] - d[a]; }).slice(0, 300);
    if (!ids.length) return null;
    var o = {}; ids.forEach(function (id) { o[String(id).slice(0, 24)] = Math.round(Number(d[id])); }); return o;
  }
  function filled(e) { return (e.sets || []).reduce(function (n, s) { return n + (s[0] != null) + (s[1] != null); }, 0) + (e.min ? 1 : 0); }
  /* Which copy of one entry to keep: the most recent edit, the same answer on every device. */
  function pick(a, b) {
    if ((a.u || 0) !== (b.u || 0)) return (a.u || 0) > (b.u || 0) ? a : b;
    if (filled(a) !== filled(b)) return filled(a) > filled(b) ? a : b;
    return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
  }
  /* Gym logs merge entry by entry, so a device with an old copy of the month cannot wipe
     workouts logged elsewhere. Everything else in a month: the newest edit wins. */
  function mergeGym(a, b) {
    var del = {}, out = {}, days = {};
    [a.gymDel, b.gymDel].forEach(function (d) { Object.keys(d || {}).forEach(function (id) { del[id] = Math.max(del[id] || 0, d[id]); }); });
    [a.gym, b.gym].forEach(function (g) { Object.keys(g || {}).forEach(function (d) { days[d] = 1; }); });
    Object.keys(days).forEach(function (d) {
      var by = {};
      [a, b].forEach(function (m) { ((m.gym || {})[d] || []).forEach(function (e) { by[e.id] = by[e.id] ? pick(by[e.id], e) : e; }); });
      var list = Object.keys(by).map(function (k) { return by[k]; })
        .filter(function (e) { return !(del[e.id] >= (e.u || 0)); }).sort(byId);
      if (list.length) out[d] = list;
    });
    return { gym: out, del: cleanDel(del) };
  }
  function gymSig(m) { return JSON.stringify([m.gym || {}, m.gymDel || null]); }

  /* Merge another copy of a month (cloud, another tab or device). Returns false (nothing new),
     true (taken in), or 'push' (the merged month has workouts the other copy lacks: send it back). */
  function mergeRemote(key, data) {
    if (!byKey[key] || !data) return false;
    var l = state.months[key], r = normalize(data);
    if (!l) { state.months[key] = r; save(); return true; }
    var newer = (data.updated || 0) > (l.updated || 0), g = mergeGym(l, r);
    var merged = { gym: g.gym, gymDel: g.del }, sig = gymSig(merged), back = sig !== gymSig(r);
    if (!newer && sig === gymSig(l)) return false;
    if (newer) state.months[key] = r;
    var m = state.months[key];
    m.gym = g.gym;
    if (g.del) m.gymDel = g.del; else delete m.gymDel;
    if (back) m.updated = Math.max(Date.now(), (data.updated || 0) + 1, (l.updated || 0) + 1);
    save();
    return back ? 'push' : true;
  }
  function absorb(otherKey) {
    var o; try { o = JSON.parse(localStorage.getItem(otherKey)); } catch (e) { return; }
    if (!o || !o.months) return;
    Object.keys(o.months).forEach(function (k) { mergeRemote(k, o.months[k]); });
    localStorage.removeItem(otherKey);
  }

  /* ---------- habits (a new month inherits last month's list until edited) ---------- */
  function prevKey(key) {
    var i = months.findIndex(function (m) { return m.key === key; });
    return i > 0 ? months[i - 1].key : null;
  }
  /* Two habits are linked to features: 'gym' (the workout calendar ticks it) and
     'protein' (it ticks itself when logged protein reaches the goal). Every month
     always has both; a month that does not store them yet gets them added. */
  var GYM_RE = /gym|workout/i;
  function findKind(list, kind) {
    for (var i = 0; i < list.length; i++) if (list[i].kind === kind) return list[i];
    return null;
  }
  function resolve(list) {
    var out = list.map(function (h) { var c = { id: h.id, name: h.name }; if (h.kind) c.kind = h.kind; if (h.added) c.added = h.added; return c; });
    if (!findKind(out, 'gym')) {
      var g = out.filter(function (h) { return !h.kind && GYM_RE.test(h.name); })[0];
      if (g) g.kind = 'gym'; else out.push({ id: 'gym', name: 'Gym or movement 🏋️', kind: 'gym' });
    }
    if (!findKind(out, 'protein')) out.push({ id: 'protein', name: 'Protein goal 🥩', kind: 'protein' });
    return out;
  }
  function baseHabits(key) {
    var m = state.months[key];
    if (m && m.habits) return m.habits;
    var p = prevKey(key);
    if (p) return habitsOf(p);
    return CFG.defaultHabits.map(function (n, i) { return { id: 'h' + (i + 1), name: n }; });
  }
  function habitsOf(key) { return resolve(baseHabits(key)); }
  function touch(key) {
    var m = state.months[key];
    if (!m) m = state.months[key] = emptyMonth();
    if (!m.protein) m.protein = {};
    if (!m.gym) m.gym = {};
    m.habits = resolve(m.habits || baseHabits(key));
    m.updated = Date.now();
    return m;
  }

  function proteinGoalOf(key) {
    var m = state.months[key];
    if (m && m.proteinGoal) return m.proteinGoal;
    var p = prevKey(key);
    if (p) return proteinGoalOf(p);
    var g = Math.round(Number(CFG.proteinGoal));
    return g >= 1 ? g : 120;
  }

  /* ---------- mutations ---------- */
  function has(m, id, d) { var a = m.checks[id]; return !!a && a.indexOf(d) >= 0; }
  function isChecked(key, id, d) { var m = state.months[key]; return !!m && has(m, id, d); }
  function toggle(key, id, d) {
    var hh = habitsOf(key).filter(function (h) { return h.id === id; })[0];
    if (hh && hh.kind === 'protein') return; /* ticks itself from the protein log */
    var m = touch(key), a = m.checks[id] || (m.checks[id] = []), i = a.indexOf(d);
    if (i >= 0) a.splice(i, 1); else a.push(d);
    commit(key);
  }
  function getScore(key, kind, d) { var m = state.months[key]; return (m && m[kind][d]) || 0; }
  function setScore(key, kind, d, v) {
    var m = touch(key);
    if (!v) delete m[kind][d]; else m[kind][d] = v;
    commit(key);
  }
  function addHabit(key, name) {
    var m = touch(key);
    var nh = { id: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name };
    /* A habit added to the current month only counts for XP from today on, so adding one
       on the 20th does not retroactively cost you XP for days 1 to 19. */
    if (key === today().slice(0, 7)) nh.added = today();
    m.habits.push(nh);
    commit(key);
  }
  function renameHabit(key, id, name) {
    var m = touch(key);
    m.habits.forEach(function (h) { if (h.id === id) h.name = name; });
    commit(key);
  }
  function removeHabit(key, id) {
    var hh = habitsOf(key).filter(function (h) { return h.id === id; })[0];
    if (hh && hh.kind) return; /* linked habits stay */
    var m = touch(key);
    m.habits = m.habits.filter(function (h) { return h.id !== id; });
    delete m.checks[id];
    commit(key);
  }

  /* ---------- protein ---------- */
  function getProtein(key, d) { var m = state.months[key]; return (m && m.protein && m.protein[d]) || 0; }
  function syncProtein(m, d) {
    var h = findKind(m.habits, 'protein'); if (!h) return;
    var a = m.checks[h.id] || (m.checks[h.id] = []), i = a.indexOf(d), v = m.protein[d] || 0;
    var hit = v > 0 && v >= m.proteinGoal;
    if (hit && i < 0) a.push(d); else if (!hit && i >= 0) a.splice(i, 1);
  }
  function setProtein(key, d, v) {
    var m = touch(key);
    v = Math.round(Number(v)); if (!(v > 0)) v = 0; if (v > 999) v = 999;
    if (!m.proteinGoal) m.proteinGoal = proteinGoalOf(key);
    if (v) m.protein[d] = v; else delete m.protein[d];
    syncProtein(m, d);
    commit(key);
  }
  function setProteinGoal(key, g) {
    g = Math.round(Number(g));
    if (!(g >= 1 && g <= 999)) return false;
    var m = touch(key);
    m.proteinGoal = g;
    for (var d = 1; d <= 31; d++) syncProtein(m, d);
    commit(key);
    return true;
  }

  /* Another tab on this device saved: take in its changes instead of overwriting them later. */
  window.addEventListener('storage', function (ev) {
    if (ev.key !== storeKey || !ev.newValue || HT.demo) return;
    var o; try { o = JSON.parse(ev.newValue); } catch (e) { return; }
    var changed = false;
    Object.keys((o && o.months) || {}).forEach(function (k) {
      var r = mergeRemote(k, o.months[k]);
      if (r) changed = true;
      if (r === 'push' && HT.onMergedPush) HT.onMergedPush(k);
    });
    if (changed && HT.rerender) HT.rerender();
  });

  /* The copy of a month that goes to Firestore: sets become { w, r } maps. */
  function toCloud(data) {
    var c = JSON.parse(JSON.stringify(data));
    Object.keys(c.gym || {}).forEach(function (d) {
      (c.gym[d] || []).forEach(function (e) {
        if (Array.isArray(e.sets)) e.sets = e.sets.map(function (st) { return Array.isArray(st) ? { w: st[0], r: st[1] } : st; });
      });
    });
    return c;
  }

  /* ---------- gym log ---------- */
  function gymList(key, d) { var m = state.months[key]; return (m && m.gym && m.gym[d]) || []; }
  /* Logging any activity ticks the linked "Gym or movement" habit for that day. */
  function tickGym(m, key, d) {
    if (ymd(byKey[key].y, byKey[key].m, d) > today()) return;
    var h = findKind(m.habits, 'gym'); if (!h) return;
    var a = m.checks[h.id] || (m.checks[h.id] = []);
    if (a.indexOf(d) < 0) a.push(d);
  }
  function gymAdd(key, d, entry) {
    var e = cleanEntry(entry); if (!e) return null;
    e.u = Date.now();
    var m = touch(key), list = m.gym[d] || (m.gym[d] = []);
    if (list.length >= 40) return null;
    list.push(e); tickGym(m, key, d);
    commit(key);
    return e;
  }
  function gymEdit(key, d, id, fn) {
    var m = touch(key), list = m.gym[d] || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) {
      fn(list[i]);
      list[i].u = Date.now();
      var c = cleanEntry(list[i]); if (c) list[i] = c;
      commit(key); return true;
    }
    return false;
  }
  function gymRemove(key, d, id) {
    var m = touch(key), list = m.gym[d] || [];
    var del = m.gymDel || {}; del[id] = Date.now(); m.gymDel = cleanDel(del);
    m.gym[d] = list.filter(function (e) { return e.id !== id; });
    if (!m.gym[d].length) delete m.gym[d];
    commit(key);
  }

  /* ---------- maths ---------- */
  function dayScore(mood, mot) {
    var v = [mood, mot].filter(Boolean);
    return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / (10 * v.length) : null;
  }
  function avg(arr) { return arr.length ? arr.reduce(function (a, b) { return a + b; }, 0) / arr.length : null; }

  function streak(id) {
    var t = today(), end = CFG.endDate;
    var d = parse(t > end ? end : t), s = 0, first = true;
    for (;;) {
      var ds = ymd(d.getFullYear(), d.getMonth(), d.getDate());
      if (ds < CFG.startDate) break;
      if (isChecked(ds.slice(0, 7), id, d.getDate())) s++;
      else if (!first) break;
      first = false;
      d.setDate(d.getDate() - 1);
    }
    return s;
  }

  function monthStats(key, opts) {
    opts = opts || {};
    var mi = byKey[key], habits = habitsOf(key), m = state.months[key] || emptyMonth(), t = today();

    var days = activeDays(mi).map(function (d) {
      var ds = ymd(mi.y, mi.m, d), done = 0;
      habits.forEach(function (h) { if (has(m, h.id, d)) done++; });
      var mood = m.mood[d] || 0, mot = m.motivation[d] || 0;
      return {
        d: d, ds: ds, dow: new Date(mi.y, mi.m, d).getDay(),
        future: ds > t, isToday: ds === t,
        done: done, left: habits.length - done,
        pct: habits.length ? done / habits.length : 0,
        mood: mood, mot: mot, score: dayScore(mood, mot),
        prot: (m.protein && m.protein[d]) || 0
      };
    });
    var tracked = days.filter(function (x) { return !x.future; });
    var completed = tracked.reduce(function (a, x) { return a + x.done; }, 0);
    var total = habits.length * tracked.length;

    var perHabit = habits.map(function (h, i) {
      var done = 0;
      tracked.forEach(function (x) { if (has(m, h.id, x.d)) done++; });
      return {
        id: h.id, name: h.name, kind: h.kind || '', ci: i % PALETTE, done: done, total: tracked.length,
        pct: tracked.length ? done / tracked.length : 0,
        streak: opts.streaks ? streak(h.id) : 0
      };
    });

    var goal = proteinGoalOf(key), logged = tracked.filter(function (x) { return x.prot > 0; });
    var protein = {
      goal: goal, logged: logged.length,
      avg: avg(logged.map(function (x) { return x.prot; })),
      hit: logged.filter(function (x) { return x.prot >= goal; }).length
    };

    var weeks = [];
    days.forEach(function (x) {
      var w = Math.floor((x.d - 1) / 7), g = weeks[weeks.length - 1];
      if (!g || g.w !== w) { g = { n: w + 1, w: w, days: [] }; weeks.push(g); }
      g.days.push(x);
    });
    var gymH = findKind(habits, 'gym');
    weeks.forEach(function (g) {
      var tr = g.days.filter(function (x) { return !x.future; });
      g.tracked = tr.length;
      g.mood = avg(tr.filter(function (x) { return x.mood; }).map(function (x) { return x.mood; }));
      g.mot = avg(tr.filter(function (x) { return x.mot; }).map(function (x) { return x.mot; }));
      g.score = avg(tr.filter(function (x) { return x.score != null; }).map(function (x) { return x.score; }));
      g.prot = avg(tr.filter(function (x) { return x.prot > 0; }).map(function (x) { return x.prot; }));
      g.gym = gymH ? tr.filter(function (x) { return has(m, gymH.id, x.d); }).length : 0;
      g.from = g.days[0].d; g.to = g.days[g.days.length - 1].d;
    });

    var scored = tracked.filter(function (x) { return x.score != null; }).map(function (x) { return x.score; });
    return {
      key: key, mi: mi, habits: habits.length, completed: completed, total: total,
      progress: total ? completed / total : 0, tracked: tracked.length,
      mindset: avg(scored),
      avgMood: avg(tracked.filter(function (x) { return x.mood; }).map(function (x) { return x.mood; })),
      avgMot: avg(tracked.filter(function (x) { return x.mot; }).map(function (x) { return x.mot; })),
      days: days, perHabit: perHabit, weeks: weeks, protein: protein
    };
  }

  function overall(stats) {
    var completed = 0, total = 0, scores = [], flat = [];
    stats.forEach(function (s) {
      completed += s.completed; total += s.total;
      s.days.forEach(function (x) { if (!x.future) { flat.push(x); if (x.score != null) scores.push(x.score); } });
    });
    var best = 0, run = 0;
    flat.forEach(function (x) { if (x.pct >= 0.5) { run++; if (run > best) best = run; } else run = 0; });
    var cur = 0;
    for (var i = flat.length - 1; i >= 0; i--) {
      if (flat[i].pct >= 0.5) cur++;
      else if (!(i === flat.length - 1 && flat[i].isToday)) break;
    }
    var t = parse(today()), e = parse(CFG.endDate), s = parse(CFG.startDate);
    var from = t < s ? s : t;
    var daysLeft = Math.max(0, Math.round((e - from) / 864e5) + (t < s ? 1 : 0));
    return {
      completed: completed, total: total, progress: total ? completed / total : 0,
      mindset: avg(scores), streak: cur, best: best, daysTracked: flat.length, daysLeft: daysLeft
    };
  }

  /* ---------- backup ---------- */
  function exportData() {
    return { app: 'habit-tracker', version: 1, exported: new Date().toISOString(), months: state.months };
  }
  function importData(obj) {
    if (!obj || typeof obj.months !== 'object') throw new Error('This file is not a Habit Tracker backup.');
    var n = 0;
    Object.keys(obj.months).forEach(function (k) {
      if (!byKey[k]) return;
      var m = normalize(obj.months[k]);
      m.updated = Date.now();
      state.months[k] = m; commit(k); n++;
    });
    return n;
  }

  /* ---------- demo data ---------- */
  function seedDemo() {
    var seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    var t = today(), base = habitsOf(months[0].key);
    var probs = [.45, .55, .8, .95, .6, .8, .55, .4, .5, .4], mood = 7, mot = 7;
    months.forEach(function (mi, mIdx) {
      var m = state.months[mi.key] = {
        habits: base.map(function (h) { var c = { id: h.id, name: h.name }; if (h.kind) c.kind = h.kind; return c; }),
        checks: {}, mood: {}, motivation: {}, protein: {}, gym: {}, proteinGoal: 140, updated: 1
      };
      activeDays(mi).forEach(function (d) {
        if (ymd(mi.y, mi.m, d) > t) return;
        m.habits.forEach(function (h, i) {
          if (h.kind === 'protein') return;
          var p = Math.min(.97, probs[i % probs.length] + mIdx * .012);
          if (rnd() < p) (m.checks[h.id] = m.checks[h.id] || []).push(d);
        });
        if (rnd() < .88) { m.protein[d] = Math.round(100 + rnd() * 65); syncProtein(m, d); }
        mood = Math.max(2, Math.min(10, mood + Math.round((7.5 - mood) * .3 + (rnd() - .5) * 4)));
        mot = Math.max(3, Math.min(10, mot + Math.round((7.5 - mot) * .3 + (rnd() - .5) * 3)));
        m.mood[d] = mood; m.motivation[d] = mot;
      });
    });
  }

  HT.store = {
    months: months, byKey: byKey, MONTHS: MONTHS, SHORT: SHORT, DOW: DOW, PALETTE: PALETTE,
    ymd: ymd, parse: parse, today: today,
    load: load, absorb: absorb, mergeRemote: mergeRemote,
    keys: function () { return Object.keys(state.months); },
    raw: function (k) { return state.months[k]; },
    hasData: function () { return Object.keys(state.months).length > 0; },
    habitsOf: habitsOf, isChecked: isChecked, getScore: getScore,
    getProtein: getProtein, setProtein: setProtein, setProteinGoal: setProteinGoal, proteinGoalOf: proteinGoalOf,
    MUSCLE_IDS: MUSCLE_IDS, toCloud: toCloud, gymList: gymList, gymAdd: gymAdd, gymEdit: gymEdit, gymRemove: gymRemove,
    toggle: toggle, setScore: setScore, addHabit: addHabit, renameHabit: renameHabit, removeHabit: removeHabit,
    monthStats: monthStats, overall: overall,
    exportData: exportData, importData: importData, seedDemo: seedDemo
  };
})();
