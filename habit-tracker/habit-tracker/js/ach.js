/* Achievements and the awards ledger.

   An achievement is a rule over your tick history ("hit your protein goal 7 days straight").
   When a rule is met for the first time you get an award: a small one-off XP bonus that the
   level engine adds on the day you earned it. Quest XP (see social.js) lands in the same
   ledger. Awards are saved on this device and, when signed in, in your Firebase account. */
(function () {
  'use strict';
  var HT = window.HT, S = HT.store, CFG = HT.config;

  var RAR = {
    bronze: { xp: 10, label: 'Bronze' }, silver: { xp: 25, label: 'Silver' },
    gold: { xp: 60, label: 'Gold' }, legend: { xp: 120, label: 'Legend' }
  };
  var CATS = { streak: 'Consistency', perfect: 'Perfection', habit: 'Signature habits', protein: 'Protein', move: 'Movement',
               mind: 'Mindset', volume: 'Volume', level: 'Levels', social: 'Social', season: 'Seasonal' };

  /* Habits are matched by name, so renaming "Cold shower" to something else stops it counting. */
  var TAGS = { early: /early|wake|sunrise/i, cold: /cold|ice bath/i, journal: /journal|diary|gratitude/i, deep: /deep|focus/i,
               sober: /alcohol|sober|no drink/i, learn: /learn|read|study|book/i, money: /money|budget|spend/i };

  /* ---------- context: everything the rules need, computed in one pass ---------- */
  function run(rows, pred) {
    var best = 0, cur = 0, i;
    rows.forEach(function (r) { if (pred(r)) { cur++; if (cur > best) best = cur; } else cur = 0; });
    var c = 0; i = rows.length - 1;
    if (i >= 0 && rows[i].isToday && !pred(rows[i])) i--; /* today is not over yet, it cannot break a run */
    for (; i >= 0 && pred(rows[i]); i--) c++;
    return { best: best, cur: c };
  }
  function count(rows, pred) { return rows.filter(pred).length; }
  function addDays(ds, n) { var d = S.parse(ds); d.setDate(d.getDate() + n); return S.ymd(d.getFullYear(), d.getMonth(), d.getDate()); }

  function build(sum) {
    var t = S.today(), last = t > CFG.endDate ? CFG.endDate : t, rows = [], tagKeys = Object.keys(TAGS);
    if (last >= CFG.startDate) S.months.forEach(function (mi) {
      if (mi.key > last.slice(0, 7)) return;
      var habits = S.habitsOf(mi.key), m = S.raw(mi.key) || {}, ck = m.checks || {};
      for (var d = mi.first; d <= mi.last; d++) {
        var ds = S.ymd(mi.y, mi.m, d);
        if (ds > last) break;
        var active = habits.filter(function (h) { return !h.added || ds >= h.added; });
        var r = { ds: ds, key: mi.key, d: d, dow: new Date(mi.y, mi.m, d).getDay(), n: active.length, done: 0, pro: false, gym: false, tag: {},
                  mood: (m.mood && m.mood[d]) || 0, mot: (m.motivation && m.motivation[d]) || 0, isToday: ds === t };
        active.forEach(function (h) {
          var a = ck[h.id];
          if (!(a && a.indexOf(d) >= 0)) return;
          r.done++;
          if (h.kind === 'protein') r.pro = true;
          else if (h.kind === 'gym') r.gym = true;
          else tagKeys.forEach(function (k) { if (TAGS[k].test(h.name)) r.tag[k] = true; });
        });
        r.pct = r.n ? r.done / r.n : 0; r.perfect = r.n > 0 && r.done === r.n; r.logged = !!(r.mood && r.mot);
        rows.push(r);
      }
    });

    var c = { rows: rows, level: sum ? sum.level : 1 };
    c.ticks = rows.reduce(function (a, r) { return a + r.done; }, 0);
    var qual = run(rows, function (r) { return r.pct >= HT.xp.cfg.qualify; });
    c.streakBest = qual.best;
    c.perfect = count(rows, function (r) { return r.perfect; });
    c.perfectRun = run(rows, function (r) { return r.perfect; }).best;
    c.fullStack = count(rows, function (r) { return r.perfect && r.n >= 10; });
    c.weekend = rows.filter(function (r, i) { return r.dow === 6 && r.perfect && rows[i + 1] && rows[i + 1].perfect; }).length;
    c.comeback = rows.filter(function (r, i) { return i > 0 && rows[i - 1].n > 0 && rows[i - 1].done === 0 && r.pct >= 0.8; }).length;
    c.holiday = count(rows, function (r) { return (r.ds === '2026-12-25' || r.ds === '2027-01-01') && r.pct >= 0.5; });

    c.tag = {};
    tagKeys.forEach(function (k) { c.tag[k] = { run: run(rows, function (r) { return !!r.tag[k]; }).best, total: count(rows, function (r) { return !!r.tag[k]; }) }; });

    c.protein = { run: run(rows, function (r) { return r.pro; }).best, total: count(rows, function (r) { return r.pro; }) };
    var gymRows = rows.filter(function (r) { return r.gym; }), wk = {}, mo = {};
    gymRows.forEach(function (r) { var k = HT.xp.weekKey(r.ds); wk[k] = (wk[k] || 0) + 1; mo[r.key] = (mo[r.key] || 0) + 1; });
    c.gym = { total: gymRows.length, run: run(rows, function (r) { return r.gym; }).best,
              weekMax: Math.max.apply(null, [0].concat(Object.keys(wk).map(function (k) { return wk[k]; }))),
              monthMax: Math.max.apply(null, [0].concat(Object.keys(mo).map(function (k) { return mo[k]; }))), weeksRun: 0 };
    if (rows.length) {
      var w = HT.xp.weekKey(rows[0].ds), end = HT.xp.weekKey(last), cur = 0;
      for (var guard = 0; w <= end && guard < 80; guard++) {
        if ((wk[w] || 0) >= 3) { cur++; if (cur > c.gym.weeksRun) c.gym.weeksRun = cur; } else cur = 0;
        w = addDays(w, 7);
      }
    }
    var curMonth = last.slice(0, 7);
    c.gymMonth = mo[curMonth] || 0;
    c.proteinMonth = count(rows, function (r) { return r.pro && r.key === curMonth; });

    c.checkin = { run: run(rows, function (r) { return r.logged; }).best, total: count(rows, function (r) { return r.logged; }) };
    c.vibes = 0;
    for (var i = 6; i < rows.length; i++) {
      var win = rows.slice(i - 6, i + 1);
      if (win.every(function (r) { return r.logged; }) && win.reduce(function (a, r) { return a + r.mood; }, 0) / 7 >= 8) { c.vibes = 1; break; }
    }
    var byM = {};
    rows.forEach(function (r) { var o = byM[r.key] || (byM[r.key] = { d: 0, n: 0, days: 0 }); if (r.n) { o.d += r.done; o.n += r.n; o.days++; } });
    c.month80 = Object.keys(byM).filter(function (k) { return byM[k].days >= 20 && byM[k].d / byM[k].n >= 0.8; }).length;

    c.s = (HT.social && HT.social.stats) ? HT.social.stats() : {};
    return c;
  }

  /* ---------- the achievements ---------- */
  var DEFS = [];
  function A(id, cat, icon, rar, name, desc, goal, val) { DEFS.push({ id: id, cat: cat, icon: icon, rar: rar, name: name, desc: desc, goal: goal, val: val }); }

  A('first_tick', 'streak', '🌱', 'bronze', 'Rookie', 'Tick your very first habit', 1, function (c) { return c.ticks; });
  A('streak3', 'streak', '🔥', 'bronze', 'Warming Up', 'Keep a 3 day streak (50%+ of habits each day)', 3, function (c) { return c.streakBest; });
  A('streak7', 'streak', '🗓️', 'silver', 'Week Warrior', 'Keep a 7 day streak', 7, function (c) { return c.streakBest; });
  A('streak14', 'streak', '⚡', 'silver', 'Two Week Titan', 'Keep a 14 day streak', 14, function (c) { return c.streakBest; });
  A('streak30', 'streak', '🏔️', 'gold', 'Monthly Machine', 'Keep a 30 day streak', 30, function (c) { return c.streakBest; });
  A('streak60', 'streak', '🛡️', 'gold', 'Unbreakable', 'Keep a 60 day streak', 60, function (c) { return c.streakBest; });
  A('streak100', 'streak', '🏛️', 'legend', 'Centurion', 'Keep a 100 day streak', 100, function (c) { return c.streakBest; });

  A('perfect1', 'perfect', '⭐', 'bronze', 'Flawless', 'Finish every habit in a day', 1, function (c) { return c.perfect; });
  A('perfect7', 'perfect', '🌟', 'silver', 'Perfectionist', 'Have 7 perfect days', 7, function (c) { return c.perfect; });
  A('perfect30', 'perfect', '💎', 'gold', 'Flawless Legend', 'Have 30 perfect days', 30, function (c) { return c.perfect; });
  A('perfect_run7', 'perfect', '🧹', 'gold', 'Clean Sweep', '7 perfect days in a row', 7, function (c) { return c.perfectRun; });
  A('fullstack', 'perfect', '🥞', 'silver', 'Full Stack', 'A perfect day with 10 or more habits', 1, function (c) { return c.fullStack; });
  A('weekend', 'perfect', '🎒', 'silver', 'Weekend Warrior', 'A perfect Saturday and Sunday back to back', 1, function (c) { return c.weekend; });
  A('comeback', 'streak', '🧟', 'bronze', 'Back From the Dead', 'Finish 80%+ the day after a 0% day', 1, function (c) { return c.comeback; });

  A('early7', 'habit', '🌅', 'silver', 'Dawn Patrol', 'Tick an "early" habit 7 days in a row', 7, function (c) { return c.tag.early.run; });
  A('cold7', 'habit', '🧊', 'silver', 'Ice Veins', 'Tick a "cold shower" habit 7 days in a row', 7, function (c) { return c.tag.cold.run; });
  A('journal7', 'habit', '📓', 'silver', 'Dear Diary', 'Tick a "journal" habit 7 days in a row', 7, function (c) { return c.tag.journal.run; });
  A('deep10', 'habit', '🎧', 'silver', 'Flow State', 'Tick a "deep work" habit on 10 days', 10, function (c) { return c.tag.deep.total; });
  A('sober14', 'habit', '🧠', 'gold', 'Clear Head', 'Tick an "alcohol free" habit 14 days in a row', 14, function (c) { return c.tag.sober.run; });
  A('learn20', 'habit', '📚', 'silver', 'Lifelong Learner', 'Tick a "learn" habit on 20 days', 20, function (c) { return c.tag.learn.total; });
  A('money14', 'habit', '🪙', 'silver', 'Penny Pincher', 'Tick a "track money" habit 14 days in a row', 14, function (c) { return c.tag.money.run; });

  A('protein3', 'protein', '🥚', 'bronze', 'Protein Pal', 'Hit your protein goal 3 days in a row', 3, function (c) { return c.protein.run; });
  A('protein7', 'protein', '💪', 'silver', 'Buff Me Up', 'Hit your daily protein goal 7 days straight', 7, function (c) { return c.protein.run; });
  A('protein14', 'protein', '🦍', 'gold', 'Mass Monster', 'Hit your protein goal 14 days in a row', 14, function (c) { return c.protein.run; });
  A('protein50', 'protein', '🥩', 'gold', 'Macro Master', 'Hit your protein goal on 50 days', 50, function (c) { return c.protein.total; });

  A('gym1', 'move', '👟', 'bronze', 'Off the Couch', 'Log your first workout', 1, function (c) { return c.gym.total; });
  A('gym3w', 'move', '🔁', 'bronze', 'Three-Peat', '3 workouts in one week', 3, function (c) { return c.gym.weekMax; });
  A('gym5w', 'move', '🐀', 'silver', 'Gym Rat', '5 workouts in one week', 5, function (c) { return c.gym.weekMax; });
  A('gym_run7', 'move', '🏃', 'gold', 'Never Stop Moving', 'Work out 7 days in a row', 7, function (c) { return c.gym.run; });
  A('gym_month20', 'move', '🏋️', 'gold', 'Iron Month', '20 workouts in one month', 20, function (c) { return c.gym.monthMax; });
  A('gym50', 'move', '🎯', 'silver', 'Half Century', '50 workouts in total', 50, function (c) { return c.gym.total; });
  A('gym100', 'move', '🚴', 'gold', 'Century Club', '100 workouts in total', 100, function (c) { return c.gym.total; });
  A('gym_weeks4', 'move', '🔥', 'gold', 'Four Week Fire', '3+ workouts a week for 4 weeks in a row', 4, function (c) { return c.gym.weeksRun; });

  A('log7', 'mind', '🪞', 'silver', 'Self-Aware', 'Log mood and motivation 7 days in a row', 7, function (c) { return c.checkin.run; });
  A('log30', 'mind', '🗺️', 'gold', 'Mind Mapper', 'Log mood and motivation on 30 days', 30, function (c) { return c.checkin.total; });
  A('vibes', 'mind', '😎', 'silver', 'Good Vibes Only', 'Average mood 8+ over 7 logged days', 1, function (c) { return c.vibes; });

  A('ticks100', 'volume', '💯', 'bronze', 'Hundred Club', 'Tick 100 habits in total', 100, function (c) { return c.ticks; });
  A('ticks500', 'volume', '⚙️', 'silver', 'Tick Machine', 'Tick 500 habits in total', 500, function (c) { return c.ticks; });
  A('ticks1000', 'volume', '🚀', 'gold', 'Thousand Ticks', 'Tick 1,000 habits in total', 1000, function (c) { return c.ticks; });
  A('month80', 'volume', '🏅', 'gold', 'Monthly MVP', 'Finish a month at 80%+ of all habits', 1, function (c) { return c.month80; });

  A('lv10', 'level', '🥉', 'bronze', 'Level 10', 'Reach level 10', 10, function (c) { return c.level; });
  A('lv25', 'level', '🥈', 'silver', 'Level 25', 'Reach level 25', 25, function (c) { return c.level; });
  A('lv50', 'level', '🥇', 'gold', 'Halfway There', 'Reach level 50', 50, function (c) { return c.level; });
  A('lv75', 'level', '👑', 'gold', 'Level 75', 'Reach level 75', 75, function (c) { return c.level; });
  A('lv100', 'level', '🌌', 'legend', 'Immortal', 'Reach level 100', 100, function (c) { return c.level; });

  A('join', 'social', '🎮', 'bronze', 'Player Two', 'Join the leaderboard', 1, function (c) { return c.s.joined || 0; });
  A('quest_host', 'social', '📣', 'bronze', 'Quest Giver', 'Post your first quest', 1, function (c) { return c.s.hosted || 0; });
  A('quest_done', 'social', '🗡️', 'bronze', 'Adventurer', 'Complete your first quest', 1, function (c) { return c.s.done || 0; });
  A('quest5', 'social', '🎉', 'silver', 'Party Animal', 'Complete 5 quests', 5, function (c) { return c.s.done || 0; });
  A('squad', 'social', '🤝', 'gold', 'Squad Goals', 'Host a quest that 3+ people complete', 1, function (c) { return c.s.squad || 0; });
  A('kudos10', 'social', '📢', 'silver', 'Hype Man', 'Give kudos 10 times', 10, function (c) { return c.s.kudosGiven || 0; });
  A('podium', 'social', '🏆', 'silver', 'Podium Finish', 'Be top 3 on today\'s board (3+ players, 30+ XP)', 1, function (c) { return c.s.podium || 0; });
  A('champ', 'social', '🥇', 'gold', 'Daily Champion', 'Be #1 on today\'s board (3+ players, 50+ XP)', 1, function (c) { return c.s.champ || 0; });

  A('holiday', 'season', '🎄', 'silver', 'Holiday Hero', 'Finish 50%+ on Dec 25 or Jan 1', 1, function (c) { return c.holiday; });

  var BY = {}; DEFS.forEach(function (d) { BY[d.id] = d; });

  /* ---------- awards store ---------- */
  var scope = 'local', awards = {}, ready = true, cloud = false, quiet = false, changeT = null;
  function skey(sc) { return 'ht:v1:awards:' + sc; }
  function readLocal(sc) {
    if (HT.demo) return {};
    try { return JSON.parse(localStorage.getItem(skey(sc))) || {}; } catch (e) { return {}; }
  }
  function saveLocal() {
    if (HT.demo) return;
    try { localStorage.setItem(skey(scope), JSON.stringify(awards)); } catch (e) { /* storage full or blocked */ }
  }
  function changed() {
    if (HT.onChange) HT.onChange('awards');
    clearTimeout(changeT);
    changeT = setTimeout(function () { if (HT.rerender) HT.rerender(); }, 30);
  }
  function tidy(a) { return { id: String(a.id), kind: a.kind, ref: String(a.ref), xp: Math.round(Number(a.xp) || 0), ds: String(a.ds), label: String(a.label || ''), ts: Number(a.ts) || 0 }; }

  HT.awards = {
    RAR: RAR,
    /* Switch accounts. With cloud:true, awards are not trusted until the first sync arrives. */
    setScope: function (sc, opts) {
      scope = sc; cloud = !!(opts && opts.cloud); awards = readLocal(sc); ready = !cloud && !(opts && opts.hold);
      if (sc !== 'local' && !HT.demo) {
        var loc = readLocal('local');
        Object.keys(loc).forEach(function (id) { if (!awards[id]) awards[id] = loc[id]; });
        try { localStorage.removeItem(skey('local')); } catch (e) { /* ignore */ }
        saveLocal();
      }
    },
    ready: function () { return ready; },
    has: function (id) { return !!awards[id]; },
    get: function (id) { return awards[id]; },
    all: function () { return awards; },
    add: function (a) {
      if (!a || !a.id || awards[a.id]) return false;
      awards[a.id] = tidy(a); saveLocal();
      if (cloud && HT.social) HT.social.pushAward(awards[a.id]);
      changed(); return true;
    },
    /* first sync from the cloud: remote wins, then upload anything that only exists here */
    mergeRemote: function (list) {
      var first = !ready, remote = {};
      list.forEach(function (r) { remote[r.id] = 1; awards[r.id] = tidy(r); });
      if (first) Object.keys(awards).forEach(function (id) { if (!remote[id] && awards[id].kind === 'ach' && HT.social) HT.social.pushAward(awards[id]); });
      ready = true; saveLocal(); changed();
      if (HT.social && HT.social.settle) HT.social.settle();
    },
    /* XP by date. Quest XP is capped per day so nobody farms the board. */
    byDate: function (only) {
      var by = {}, qd = {}, cap = (HT.xp && HT.xp.cfg.questDayCap) || (CFG.xp && CFG.xp.questDayCap) || 20;
      Object.keys(awards).forEach(function (id) {
        var a = awards[id], isAch = a.kind === 'ach';
        if (only === 'ach' && !isAch) return;
        if (only === 'quest' && isAch) return;
        var tgt = isAch ? by : qd;
        tgt[a.ds] = (tgt[a.ds] || 0) + a.xp;
      });
      Object.keys(qd).forEach(function (ds) { by[ds] = (by[ds] || 0) + Math.min(qd[ds], cap); });
      return by;
    },
    totalXp: function (kind) { return Object.keys(awards).reduce(function (a, id) { return a + (!kind || awards[id].kind === kind ? awards[id].xp : 0); }, 0); }
  };

  /* ---------- evaluate + unlock ---------- */
  var lastCtx = null, firstDone = false;

  function items() {
    var c = lastCtx || build(null);
    return DEFS.map(function (d) {
      var cur = d.val(c), a = awards['a_' + d.id];
      return { def: d, cur: Math.min(cur, d.goal), goal: d.goal, done: !!a || cur >= d.goal, ds: a ? a.ds : null, xp: RAR[d.rar].xp };
    });
  }

  function sync(sum) {
    lastCtx = build(sum);
    if (!ready) return;
    var fresh = DEFS.filter(function (d) { return d.val(lastCtx) >= d.goal && !awards['a_' + d.id]; });
    var silent = HT.demo && !firstDone;
    firstDone = true;
    if (!fresh.length) return;
    var order = { legend: 0, gold: 1, silver: 2, bronze: 3 };
    fresh.sort(function (a, b) { return order[a.rar] - order[b.rar]; });
    var xp = 0;
    fresh.forEach(function (d) {
      var a = { id: 'a_' + d.id, kind: 'ach', ref: d.id, xp: RAR[d.rar].xp, ds: S.today(), label: d.name, ts: Date.now() };
      if (HT.awards.add(a)) xp += a.xp;
    });
    if (silent) return;
    if (HT.board && HT.board.achToast) HT.board.achToast(fresh, xp);
    if (HT.social && HT.social.announceAch) HT.social.announceAch(fresh.slice(0, 3));
  }

  HT.ach = {
    DEFS: DEFS, BY: BY, CATS: CATS, RAR: RAR, build: build, sync: sync, items: items,
    ctx: function () { return lastCtx; },
    unlockedMap: function () { var m = {}; Object.keys(awards).forEach(function (id) { if (awards[id].kind === 'ach') m[awards[id].ref] = awards[id].ds; }); return m; }
  };
})();
