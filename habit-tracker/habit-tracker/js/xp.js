/* The level engine. Nothing here is stored: XP is replayed from your tick history every
   time, day by day, so it syncs through Firebase for free, always matches your data, and
   rescales by itself when you add, rename or remove habits.

   Each finished day pays out XP for how much of the day you finished, and costs XP if you
   mostly skipped it. Total XP is a running balance that never drops below 0. */
(function () {
  'use strict';
  var HT = window.HT, S = HT.store, CFG = HT.config;

  var D = { dayXp: 60, perfectBonus: 20, checkinBonus: 8, qualify: 0.5, streakStep: 0.01, streakCap: 50,
            decayBelow: 0.75, decayMax: 70, maxXp: 26000, curve: 1.8, maxBuffer: 500, questDayCap: 20,
            gymMinPerXp: 3, gymPrBonus: 5, gymDayCap: 30 };
  var C = {}, MAXL = 100;
  Object.keys(D).forEach(function (k) { C[k] = D[k]; });
  Object.keys(CFG.xp || {}).forEach(function (k) { if (k in D && typeof CFG.xp[k] === 'number' && isFinite(CFG.xp[k])) C[k] = CFG.xp[k]; });

  /* XP needed to reach each level. Early levels are quick, later ones slow down. */
  var T = [0, 0];
  for (var L = 2; L <= MAXL; L++) T[L] = Math.round(C.maxXp * Math.pow((L - 1) / (MAXL - 1), C.curve));
  var CAP = T[MAXL] + C.maxBuffer;

  function levelOf(xp) {
    var lv = 1;
    for (var l = MAXL; l >= 1; l--) if (xp >= T[l]) { lv = l; break; }
    var maxed = lv >= MAXL, into = xp - T[lv], need = maxed ? 0 : T[lv + 1] - T[lv];
    return { level: lv, into: into, need: need, pct: maxed ? 1 : need ? into / need : 0, maxed: maxed };
  }

  function dayMath(n, done, logged, streakBefore, finished) {
    var pct = n ? done / n : 0, q = pct >= C.qualify;
    var streak = q ? streakBefore + 1 : 0;
    var mult = 1 + C.streakStep * Math.min(streak, C.streakCap);
    var base = C.dayXp * pct, perfect = n && done === n ? C.perfectBonus : 0, checkin = logged ? C.checkinBonus : 0;
    var gain = Math.round((base + perfect + checkin) * mult);
    var penalty = finished && pct < C.decayBelow ? Math.round(C.decayMax * (C.decayBelow - pct) / C.decayBelow) : 0;
    return { pct: pct, q: q, streak: streak, mult: mult, base: base, perfect: perfect, checkin: checkin, gain: gain, penalty: penalty, net: gain - penalty };
  }

  /* Monday of the week a date falls in (weeks run Monday to Sunday). */
  function weekKey(ds) {
    var d = S.parse(ds), dow = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - dow);
    return S.ymd(d.getFullYear(), d.getMonth(), d.getDate());
  }

  /* Replay every day from the start date to today. */
  function compute() {
    var t = S.today(), last = t > CFG.endDate ? CFG.endDate : t;
    var res = { total: 0, days: [], monthEnd: {}, streakPrev: 0, today: null, tiers: HT.tiers };
    if (last < CFG.startDate) return finish(res, null);

    var total = 0, streak = 0, todayInfo = null;
    /* Bonus XP from achievements and quests (see ach.js), keyed by the date it was earned. */
    var bonus = HT.awards ? HT.awards.byDate() : {}, achBonus = HT.awards ? HT.awards.byDate('ach') : {}, usedBonus = {};
    /* Gym log XP (see gym.js) lands on the day you trained, next to awards. */
    var gymXp = HT.gym ? HT.gym.xpByDate() : {};
    bonus = Object.assign({}, bonus);
    Object.keys(gymXp).forEach(function (ds) { bonus[ds] = (bonus[ds] || 0) + gymXp[ds]; });
    res.gymToday = gymXp[t] || 0;
    S.months.forEach(function (mi) {
      if (mi.key > last.slice(0, 7)) return;
      var habits = S.habitsOf(mi.key), m = S.raw(mi.key) || { checks: {}, mood: {}, motivation: {} };
      for (var d = mi.first; d <= mi.last; d++) {
        var ds = S.ymd(mi.y, mi.m, d);
        if (ds > last) break;
        var active = habits.filter(function (h) { return !h.added || ds >= h.added; });
        if (!active.length) continue;
        var done = active.filter(function (h) { var a = m.checks && m.checks[h.id]; return !!a && a.indexOf(d) >= 0; }).length;
        var logged = !!((m.mood && m.mood[d]) && (m.motivation && m.motivation[d]));
        var isToday = ds === t, math = dayMath(active.length, done, logged, streak, !isToday);
        var prev = total, b = bonus[ds] || 0;
        if (b) usedBonus[ds] = 1;
        total = Math.min(CAP, Math.max(0, total + math.net + b));
        var row = { ds: ds, key: mi.key, d: d, n: active.length, done: done, logged: logged, isToday: isToday,
          pct: math.pct, streak: math.streak, mult: math.mult, base: math.base, perfect: math.perfect, checkin: math.checkin,
          gain: math.gain, penalty: math.penalty, bonus: b, ach: achBonus[ds] || 0, net: total - prev, raw: math.net + b, total: total };
        res.days.push(row);
        if (isToday) { todayInfo = { row: row, active: active, streakPrev: streak, m: m, d: d, mi: mi }; }
        streak = math.streak;
      }
      res.monthEnd[mi.key] = levelOf(total).level;
    });
    /* bonus earned on a date that has no habit row (no habits that day) still counts */
    Object.keys(bonus).forEach(function (ds) { if (!usedBonus[ds] && ds <= last) total = Math.min(CAP, Math.max(0, total + bonus[ds])); });
    res.total = total;
    res.streakEnd = streak;
    return finish(res, todayInfo);
  }

  function finish(res, ti) {
    var lv = levelOf(res.total), tier = HT.tierOf(lv.level);
    res.level = lv.level; res.into = lv.into; res.need = lv.need; res.nextPct = lv.pct; res.maxed = lv.maxed;
    res.tier = tier; res.stars = HT.starsOf(lv.level);
    res.journey = lv.level / MAXL;
    res.toNext = lv.maxed ? 0 : lv.need - lv.into;
    res.nextTier = tier.to < MAXL ? HT.tiers[HT.tiers.indexOf(tier) + 1] : null;
    var finished = res.days.filter(function (x) { return !x.isToday; });
    res.yesterday = finished.length ? finished[finished.length - 1] : null;
    res.recent = finished.slice(-7);
    res.streak = ti ? ti.row.streak : (res.streakEnd || 0);
    /* day / week totals for the leaderboard (decay counts against the week, never below 0) */
    var t0 = S.today(), wk = weekKey(t0), pd = S.parse(wk); pd.setDate(pd.getDate() - 7);
    var pwk = S.ymd(pd.getFullYear(), pd.getMonth(), pd.getDate()), wsum = 0, psum = 0, tsum = 0;
    res.days.forEach(function (r) {
      var k = weekKey(r.ds);
      var lb = r.raw - (r.ach || 0); /* leaderboard XP leaves out achievement bonuses, so a backlog of unlocks cannot win the day */
      if (k === wk) wsum += lb; else if (k === pwk) psum += lb;
      if (r.ds === t0) tsum = lb;
    });
    res.wk = wk; res.pwk = pwk; res.weekXp = Math.max(0, wsum); res.prevWeekXp = Math.max(0, psum); res.todayXp = Math.max(0, tsum);
    res.today = ti ? todayBlock(res, ti) : null;
    return res;
  }

  /* Everything the side panel needs for "today": quests, per-habit XP, hints. */
  function todayBlock(res, ti) {
    var r = ti.row, n = r.n;
    var multIfQualified = 1 + C.streakStep * Math.min(C.streakCap, ti.streakPrev + 1);
    var perHabit = C.dayXp / n * multIfQualified;
    var pctNow = r.pct, needQ = Math.max(0, Math.ceil(C.qualify * n - 1e-9) - r.done);
    var endPenalty = pctNow < C.decayBelow ? Math.round(C.decayMax * (C.decayBelow - pctNow) / C.decayBelow) : 0;
    var checkinOn = r.logged;
    var hint;
    if (r.done === 0 && !checkinOn) hint = { tone: 'warn', text: 'Nothing ticked yet. Ending today at 0% costs you ' + endPenalty + ' XP.' };
    else if (needQ > 0) hint = { tone: 'warn', text: 'Tick ' + needQ + ' more to light up your streak bonus' + (endPenalty ? ' and dodge up to −' + endPenalty + ' XP of decay.' : '.') };
    else if (endPenalty > 0) hint = { tone: 'mid', text: 'Streak is safe. Finish ' + Math.max(1, Math.ceil(C.decayBelow * n - 1e-9) - r.done) + ' more to skip the −' + endPenalty + ' XP decay.' };
    else if (r.done < n) hint = { tone: 'good', text: (n - r.done) + ' away from a perfect day (+' + C.perfectBonus + ' XP bonus).' };
    else if (!checkinOn) hint = { tone: 'good', text: 'Perfect day! Log mood and motivation for +' + C.checkinBonus + ' XP.' };
    else hint = { tone: 'max', text: 'Maxed out today. Everything is claimed.' };
    return {
      ds: r.ds, key: r.key, d: r.d, n: n, done: r.done, pct: pctNow, gain: r.gain, mult: r.mult, nextMult: multIfQualified,
      maxGain: Math.round((C.dayXp + C.perfectBonus + C.checkinBonus) * multIfQualified),
      perHabit: perHabit, endPenalty: endPenalty, qualifies: pctNow >= C.qualify, checkin: checkinOn, hint: hint,
      habits: ti.active.map(function (h, i) {
        var a = ti.m.checks && ti.m.checks[h.id];
        return { id: h.id, name: h.name, kind: h.kind || '', ci: i % S.PALETTE, on: !!a && a.indexOf(ti.d) >= 0, xp: perHabit };
      })
    };
  }

  HT.xp = {
    cfg: C, weekKey: weekKey, thresholds: T, maxLevel: MAXL, levelOf: levelOf, compute: compute, dayMath: dayMath,
    xpFor: function (level) { return T[Math.max(1, Math.min(MAXL, level))]; }
  };
})();
