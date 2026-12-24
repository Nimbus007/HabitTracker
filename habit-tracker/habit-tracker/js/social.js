/* Social layer: leaderboard profiles, live activity feed, kudos, quests.

   What gets shared is opt-in and small: your display name, level, XP, streak, badges and a few
   activity posts. Your habits, ticks, notes and mood never leave your own account.

   Firestore layout (see firestore.rules):
     profiles/{uid}                 public stats card, written only by its owner
     feed/{eventId}                 activity posts ("Bea reached Level 23"), kudos live inside
     quests/{questId}               player-posted quests; joined / claimed / confirmed maps
     users/{uid}/awards/{awardId}   your own XP awards (private)                                */
(function () {
  'use strict';
  var HT = window.HT, S = HT.store, X = HT.xp;

  var st = { uid: null, subs: [], profiles: {}, feed: {}, quests: {}, ready: { p: false, f: false, q: false }, joined: false, me: null, errors: {} };
  var started = Date.now(), lastHash = '', pubT = null, lastLevel = null, lastTier = null, posted = {}, notifyAt = {}, prevQ = null, flags = { podium: 0, champ: 0 };
  var seenTs = 0, kudosGiven = 0, lastSum = null, emitT = null;

  function api() { return HT.demo ? HT.fakeApi : (HT.cloud && HT.cloud.api ? HT.cloud.api() : null); }
  function nm() { return (st.me && st.me.name) || 'Player'; }
  function emit() { clearTimeout(emitT); emitT = setTimeout(function () { if (HT.social.onUpdate) HT.social.onUpdate(); }, 40); }
  function err(name) { return function (e) { if (window.console) console.warn('[social:' + name + ']', e); st.errors[name] = (e && e.code) || 'error'; emit(); }; }
  function store(k, v) {
    if (HT.demo) return v === undefined ? null : undefined;
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* ignore */ }
  }
  function ref(a, path) { return a.fs.doc.apply(null, [a.db].concat(path)); }
  function addDays(ds, n) { var d = S.parse(ds); d.setDate(d.getDate() + n); return S.ymd(d.getFullYear(), d.getMonth(), d.getDate()); }

  /* ---------- connect / disconnect ---------- */
  function teardown() {
    st.subs.forEach(function (u) { try { u(); } catch (e) { /* ignore */ } });
    st.subs = []; st.profiles = {}; st.feed = {}; st.quests = {}; st.ready = { p: false, f: false, q: false };
    st.joined = false; st.me = null; st.errors = {}; prevQ = null; lastHash = ''; lastLevel = null; lastTier = null; posted = {};
  }

  function setUser(u) {
    teardown();
    st.uid = u ? u.uid : null;
    if (!u) { HT.awards.setScope('local'); emit(); return; }
    HT.awards.setScope(u.uid, { cloud: true });
    seenTs = Number(store('ht:social:seen:' + u.uid)) || 0;
    try { flags = JSON.parse(store('ht:social:flags:' + u.uid)) || flags; } catch (e) { /* ignore */ }
    var a = api();
    if (!a) { emit(); return; }
    var fs = a.fs;
    st.subs.push(fs.onSnapshot(fs.collection(a.db, 'profiles'), function (snap) {
      var m = {}; snap.forEach(function (d) { m[d.id] = d.data(); }); onProfiles(m);
    }, err('profiles')));
    st.subs.push(fs.onSnapshot(fs.query(fs.collection(a.db, 'feed'), fs.orderBy('ts', 'desc'), fs.limit(60)), function (snap) {
      onFeed(snap.docChanges().map(function (c) { return { type: c.type, id: c.doc.id, data: c.doc.data() }; }));
    }, err('feed')));
    st.subs.push(fs.onSnapshot(fs.query(fs.collection(a.db, 'quests'), fs.orderBy('when', 'desc'), fs.limit(60)), function (snap) {
      var m = {}; snap.forEach(function (d) { m[d.id] = d.data(); }); onQuests(m);
    }, err('quests')));
    st.subs.push(fs.onSnapshot(fs.collection(a.db, 'users', u.uid, 'awards'), function (snap) {
      var l = []; snap.forEach(function (d) { var x = d.data(); x.id = d.id; l.push(x); }); HT.awards.mergeRemote(l);
    }, err('awards')));
    emit();
  }

  /* ---------- incoming data ---------- */
  function onProfiles(m) {
    st.profiles = m; st.ready.p = true;
    st.me = m[st.uid] || null; st.joined = !!st.me;
    if (st.me && lastLevel == null) { lastLevel = st.me.level; lastTier = st.me.tier; kudosGiven = st.me.kg || 0; }
    evalPodium(); emit();
  }

  function newKeys(a, b) { var out = []; Object.keys(b || {}).forEach(function (k) { if (!a || a[k] !== b[k]) out.push(k); }); return out; }

  function onFeed(changes) {
    var first = !st.ready.f; st.ready.f = true;
    changes.forEach(function (c) {
      var prev = st.feed[c.id];
      if (c.type === 'removed') { delete st.feed[c.id]; return; }
      var e = c.data; st.feed[c.id] = e;
      if (first) return;
      if (e.uid === st.uid) { /* someone reacted to my post */
        if (prev) newKeys(prev.kudos, e.kudos).forEach(function (k) {
          if (k !== st.uid) notify({ kind: 'kudos', from: k, emoji: e.kudos[k], e: e, id: c.id });
        });
        return;
      }
      if (e.ts < started - 120000) return;
      if (c.type === 'added') { if (e.type === 'xp') notifyAt[e.uid] = Date.now(); notify({ kind: 'event', e: e, id: c.id }); }
      else if (c.type === 'modified' && e.type === 'xp' && prev && (e.xp - (prev.xp || 0)) >= 10 && Date.now() - (notifyAt[e.uid] || 0) > 45000) {
        notifyAt[e.uid] = Date.now(); notify({ kind: 'event', e: e, id: c.id });
      }
    });
    emit();
  }

  function onQuests(m) {
    var first = prevQ === null, prev = prevQ || {};
    Object.keys(m).forEach(function (id) {
      var q = m[id], p = prev[id];
      if (!first && p) {
        if (q.host === st.uid) {
          newKeys(p.joined, q.joined).forEach(function (u) { if (u !== st.uid && !(p.joined && p.joined[u])) notify({ kind: 'qjoin', who: q.joined[u], q: q, id: id }); });
          newKeys(p.claimed, q.claimed).forEach(function (u) { if (u !== st.uid && !(p.claimed && p.claimed[u])) notify({ kind: 'qclaim', who: (q.joined || {})[u] || 'Someone', q: q, id: id }); });
        }
        if ((q.confirmed || {})[st.uid] && !((p.confirmed || {})[st.uid])) notify({ kind: 'qconfirm', q: q, id: id });
      }
    });
    st.quests = m; st.ready.q = true; prevQ = m;
    settle(); evalStats(); emit();
  }

  /* Turn confirmed quests into XP awards (only your own client can write your awards). */
  function settle() {
    if (!HT.awards.ready() || !st.ready.q) return;
    Object.keys(st.quests).forEach(function (id) {
      var q = st.quests[id], conf = q.confirmed || {}, n = Object.keys(conf).length, mine = !!conf[st.uid], host = q.host === st.uid;
      function grant(pre, kind, xp) {
        var a = { id: pre + '_' + id, kind: kind, ref: id, xp: xp, ds: S.today(), label: q.title, ts: Date.now() };
        if (!HT.awards.has(a.id) && HT.awards.add(a)) {
          if (HT.board && HT.board.questPaid) HT.board.questPaid(q, kind, xp);
          if (kind === 'quest') post('qd_' + id + '_' + st.uid, { type: 'qdone', text: q.title, xp: xp, ref: id });
        }
      }
      if (mine) grant('q', 'quest', q.xp);
      if (host && n >= 1) grant('h', 'host', q.xp + 3);
      if (n >= 3 && (mine || host)) grant('s', 'squad', 2);
    });
  }

  /* ---------- notifications ---------- */
  function notify(n) { if (HT.board && HT.board.toast) HT.board.toast(n); }

  function unread() {
    var n = 0;
    Object.keys(st.feed).forEach(function (id) { var e = st.feed[id]; if (e.uid !== st.uid && e.ts > seenTs) n++; });
    return n;
  }
  function markSeen() { seenTs = Date.now(); if (st.uid) store('ht:social:seen:' + st.uid, String(seenTs)); }

  /* ---------- leaderboard ---------- */
  function mineLive() {
    if (!st.me || !lastSum) return st.me;
    return Object.assign({}, st.me, payload(lastSum));
  }
  function val(p, metric) {
    var t = S.today(), wk = X.weekKey(t), mk = t.slice(0, 7);
    if (metric === 'today') return p.today && p.today.ds === t ? p.today.xp : 0;
    if (metric === 'week') return p.week && p.week.wk === wk ? p.week.xp : 0;
    if (metric === 'streak') return p.streak || 0;
    if (metric === 'move') return p.mv && p.mv.m === mk ? p.mv.n : 0;
    if (metric === 'protein') return p.pr && p.pr.m === mk ? p.pr.n : 0;
    return p.xp || 0;
  }
  function rows(metric) {
    var out = [];
    Object.keys(st.profiles).forEach(function (uid) {
      var p = uid === st.uid ? mineLive() : st.profiles[uid];
      out.push({ uid: uid, p: p, v: val(p, metric), me: uid === st.uid });
    });
    out.sort(function (a, b) { return b.v - a.v || (b.p.xp || 0) - (a.p.xp || 0) || String(a.p.name).localeCompare(String(b.p.name)); });
    out.forEach(function (r, i) { r.rank = i + 1; });
    return out;
  }
  function lastWeekChamp() {
    var pw = X.weekKey(addDays(X.weekKey(S.today()), -7)), best = null;
    Object.keys(st.profiles).forEach(function (uid) {
      var p = st.profiles[uid];
      if (p.pw && p.pw.wk === pw && p.pw.xp > 0 && (!best || p.pw.xp > best.xp)) best = { name: p.name, av: p.av, uid: uid, xp: p.pw.xp };
    });
    return best;
  }
  function evalPodium() {
    if (!st.joined) return;
    var r = rows('today'), me = r.filter(function (x) { return x.me; })[0], changed = false;
    if (r.length >= 3 && me && me.v >= 30 && me.rank <= 3 && !flags.podium) { flags.podium = 1; changed = true; }
    if (r.length >= 3 && me && me.v >= 50 && me.rank === 1 && !flags.champ) { flags.champ = 1; changed = true; }
    if (changed) { store('ht:social:flags:' + st.uid, JSON.stringify(flags)); if (lastSum && HT.ach) setTimeout(function () { HT.ach.sync(lastSum); }, 0); }
  }
  function evalStats() { if (lastSum && HT.ach) HT.ach.sync(lastSum); }

  function stats() {
    var aw = HT.awards.all(), n = { quest: 0, host: 0 };
    Object.keys(aw).forEach(function (id) { if (n[aw[id].kind] != null) n[aw[id].kind]++; });
    var mine = Object.keys(st.quests).filter(function (id) { return st.quests[id].host === st.uid; });
    return { joined: st.joined ? 1 : 0, hosted: Math.max(mine.length, n.host), done: n.quest, kudosGiven: kudosGiven,
             squad: mine.filter(function (id) { return Object.keys(st.quests[id].confirmed || {}).length >= 3; }).length,
             podium: flags.podium, champ: flags.champ };
  }

  /* ---------- outgoing: profile + feed ---------- */
  function payload(sum, over) {
    var c = HT.ach.ctx() || {}, me = st.me || {}, t = S.today();
    return {
      name: (over && over.name) || me.name || 'Player', av: over && over.av != null ? over.av : (me.av || 0),
      level: sum.level, xp: Math.round(sum.total), tier: sum.tier.id, streak: sum.streak || 0,
      today: { ds: t, xp: Math.round(sum.todayXp || 0) }, week: { wk: sum.wk, xp: Math.round(sum.weekXp || 0) }, pw: { wk: sum.pwk, xp: Math.round(sum.prevWeekXp || 0) },
      mv: { m: t.slice(0, 7), n: c.gymMonth || 0 }, pr: { m: t.slice(0, 7), n: c.proteinMonth || 0 },
      ach: HT.ach.unlockedMap(), kg: kudosGiven, joined: me.joined || Date.now()
    };
  }

  function post(id, f) {
    var a = api(); if (!a || !st.uid || !st.me) return;
    var data = Object.assign({ uid: st.uid, name: nm(), av: st.me.av || 0, ts: Date.now(), ds: S.today() }, f);
    a.fs.setDoc(ref(a, ['feed', id]), data, { merge: true }).catch(err('feed'));
  }

  function doPublish(sum) {
    var a = api(); if (!a || !st.joined) return;
    var d = payload(sum), h = JSON.stringify(d);
    if (h !== lastHash) { lastHash = h; d.updated = Date.now(); a.fs.setDoc(ref(a, ['profiles', st.uid]), d).catch(err('publish')); }
    if (lastLevel != null && sum.level > lastLevel) {
      var rank = lastTier && lastTier !== sum.tier.id;
      post('lv_' + st.uid + '_' + sum.level, { type: rank ? 'rank' : 'lv', level: sum.level, tier: sum.tier.id });
    }
    lastLevel = sum.level; lastTier = sum.tier.id;
    if (d.today.xp >= 1 && posted[d.today.ds] !== d.today.xp) {
      posted[d.today.ds] = d.today.xp;
      post('xp_' + st.uid + '_' + d.today.ds, { type: 'xp', xp: d.today.xp, level: sum.level });
    }
  }

  function publish(sum) {
    lastSum = sum;
    if (!st.joined) return;
    clearTimeout(pubT); pubT = setTimeout(function () { doPublish(lastSum); }, HT.demo ? 300 : 2500);
  }

  function join(name, av) {
    var a = api(); if (!a || !st.uid || !lastSum) return Promise.reject(new Error('not ready'));
    var over = { name: String(name).trim().slice(0, 20) || 'Player', av: av | 0 };
    var d = payload(lastSum, over); d.updated = Date.now();
    var firstTime = !st.joined;
    return a.fs.setDoc(ref(a, ['profiles', st.uid]), d).then(function () {
      lastLevel = lastSum.level; lastTier = lastSum.tier.id; lastHash = '';
      st.me = Object.assign({}, d); st.joined = true; st.profiles[st.uid] = st.me;
      if (firstTime) post('join_' + st.uid, { type: 'join' });
      emit(); evalStats();
    });
  }

  function leave() {
    var a = api(); if (!a || !st.uid) return Promise.resolve();
    return a.fs.deleteDoc(ref(a, ['profiles', st.uid])).then(function () { st.joined = false; st.me = null; delete st.profiles[st.uid]; emit(); });
  }

  function give(eid, emoji) {
    var a = api(), e = st.feed[eid]; if (!a || !e || !st.joined || e.uid === st.uid) return;
    var cur = (e.kudos || {})[st.uid], o = {};
    o['kudos.' + st.uid] = cur === emoji ? a.fs.deleteField() : emoji;
    if (!cur) { kudosGiven++; lastHash = ''; publish(lastSum); }
    a.fs.updateDoc(ref(a, ['feed', eid]), o).catch(err('kudos'));
  }

  function announceAch(list) {
    if (!st.joined) return;
    list.forEach(function (d) { post('ach_' + st.uid + '_' + d.id, { type: 'ach', text: d.name, ref: d.id, xp: HT.ach.RAR[d.rar].xp }); });
  }

  function pushAward(aw) {
    var a = api(); if (!a || !st.uid) return;
    a.fs.setDoc(ref(a, ['users', st.uid, 'awards', aw.id]), { xp: aw.xp, kind: aw.kind, ref: aw.ref, ds: aw.ds, label: aw.label, ts: aw.ts }).catch(err('awards'));
  }

  /* ---------- quests ---------- */
  function postQuest(q) {
    var a = api(); if (!a || !st.joined) return Promise.reject(new Error('join first'));
    var r = a.fs.doc(a.fs.collection(a.db, 'quests'));
    var data = { host: st.uid, hostName: nm(), hostAv: st.me.av || 0, title: q.title, note: q.note || '', place: q.place || '', cat: q.cat, when: q.when,
                 xp: q.xp, created: Date.now(), joined: {}, claimed: {}, confirmed: {} };
    return a.fs.setDoc(r, data).then(function () {
      post('quest_' + r.id, { type: 'quest', text: q.title, xp: q.xp, ref: r.id });
      evalStats(); return r.id;
    });
  }
  function qUpdate(id, o) { var a = api(); return a.fs.updateDoc(ref(a, ['quests', id]), o).catch(err('quests')); }
  function questJoin(id, on) {
    var a = api(), o = {};
    o['joined.' + st.uid] = on ? nm() : a.fs.deleteField();
    if (!on) o['claimed.' + st.uid] = a.fs.deleteField();
    return qUpdate(id, o);
  }
  function questClaim(id, on) { var a = api(), o = {}; o['claimed.' + st.uid] = on ? Date.now() : a.fs.deleteField(); return qUpdate(id, o); }
  function questConfirm(id, uid, on) { var a = api(), o = {}; o['confirmed.' + uid] = on ? Date.now() : a.fs.deleteField(); return qUpdate(id, o); }
  function questCancel(id) { var a = api(); return a.fs.deleteDoc(ref(a, ['quests', id])).catch(err('quests')); }

  HT.social = {
    setUser: setUser, state: function () { return st; }, enabled: function () { return !!(st.uid && api()); },
    publish: publish, join: join, leave: leave, give: give, rows: rows, lastWeekChamp: lastWeekChamp,
    unread: unread, markSeen: markSeen, stats: stats, settle: settle, announceAch: announceAch, pushAward: pushAward,
    postQuest: postQuest, questJoin: questJoin, questClaim: questClaim, questConfirm: questConfirm, questCancel: questCancel,
    feedList: function () { return Object.keys(st.feed).map(function (id) { var e = st.feed[id]; e._id = id; return e; }).sort(function (a, b) { return b.ts - a.ts; }); },
    questList: function () { return Object.keys(st.quests).map(function (id) { var q = st.quests[id]; q._id = id; return q; }); },
    onUpdate: null
  };
})();
