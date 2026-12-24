/* Demo mode only (index.html?demo=1). A tiny in-memory stand-in for Firestore plus a few bot
   players, so you can try the leaderboard, feed, kudos and quests without any setup.
   It exposes the same functions the real Firestore SDK does, so social.js runs unchanged. */
(function () {
  'use strict';
  var HT = window.HT;
  if (!HT.demo) return;

  var docs = {}, subs = [], seq = 1;
  function clone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
  var DEL = { __del: true };
  function setIn(obj, path, v) {
    var k = path.split('.'), o = obj;
    for (var i = 0; i < k.length - 1; i++) { if (typeof o[k[i]] !== 'object' || o[k[i]] === null) o[k[i]] = {}; o = o[k[i]]; }
    if (v === DEL) delete o[k[k.length - 1]]; else o[k[k.length - 1]] = v;
  }
  function merge(a, b) {
    Object.keys(b).forEach(function (k) {
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]); else a[k] = clone(b[k]);
    });
    return a;
  }
  function parent(path) { return path.split('/').slice(0, -1).join('/'); }

  function run(sub) {
    var list = Object.keys(docs).filter(function (p) { return parent(p) === sub.col; }).map(function (p) { return { id: p.split('/').pop(), data: docs[p] }; });
    if (sub.order) list.sort(function (a, b) { var x = a.data[sub.order[0]], y = b.data[sub.order[0]]; return (x < y ? -1 : x > y ? 1 : 0) * (sub.order[1] === 'desc' ? -1 : 1); });
    if (sub.lim) list = list.slice(0, sub.lim);
    var changes = [], now = {};
    list.forEach(function (d) {
      now[d.id] = JSON.stringify(d.data);
      if (!(d.id in sub.prev)) changes.push({ type: 'added', doc: d });
      else if (sub.prev[d.id] !== now[d.id]) changes.push({ type: 'modified', doc: d });
    });
    Object.keys(sub.prev).forEach(function (id) { if (!(id in now)) changes.push({ type: 'removed', doc: { id: id, data: {} } }); });
    sub.prev = now;
    var wrap = function (d) { return { id: d.id, data: function () { return clone(d.data); } }; };
    sub.cb({
      forEach: function (fn) { list.forEach(function (d) { fn(wrap(d)); }); },
      docChanges: function () { return changes.map(function (c) { return { type: c.type, doc: wrap(c.doc) }; }); }
    });
  }
  function touch(col) { subs.forEach(function (s) { if (s.col === col) setTimeout(function () { run(s); }, 0); }); }

  var fs = {
    collection: function (db) { return { _t: 'col', path: [].slice.call(arguments, 1).join('/') }; },
    doc: function (base) {
      var rest = [].slice.call(arguments, 1);
      if (base && base._t === 'col') { var id = rest[0] || ('auto' + (seq++).toString(36) + Math.random().toString(36).slice(2, 6)); return { _t: 'doc', path: base.path + '/' + id, id: id }; }
      return { _t: 'doc', path: rest.join('/'), id: rest[rest.length - 1] };
    },
    query: function (col) { var q = { _t: 'q', path: col.path }; [].slice.call(arguments, 1).forEach(function (c) { if (c._o) q.order = c._o; if (c._l) q.lim = c._l; }); return q; },
    orderBy: function (f, d) { return { _o: [f, d || 'asc'] }; },
    limit: function (n) { return { _l: n }; },
    deleteField: function () { return DEL; },
    setDoc: function (ref, data, opts) {
      docs[ref.path] = opts && opts.merge && docs[ref.path] ? merge(docs[ref.path], data) : clone(data);
      touch(parent(ref.path)); return Promise.resolve();
    },
    updateDoc: function (ref, o) {
      if (!docs[ref.path]) return Promise.reject(new Error('missing doc'));
      Object.keys(o).forEach(function (k) { setIn(docs[ref.path], k, o[k]); });
      touch(parent(ref.path)); return Promise.resolve();
    },
    deleteDoc: function (ref) { delete docs[ref.path]; touch(parent(ref.path)); return Promise.resolve(); },
    onSnapshot: function (target, cb) {
      var s = { col: target.path, order: target.order, lim: target.lim, prev: {}, cb: cb };
      subs.push(s); setTimeout(function () { run(s); }, 0);
      return function () { subs = subs.filter(function (x) { return x !== s; }); };
    }
  };
  HT.fakeApi = { fs: fs, db: {} };

  /* ---------- bot players ---------- */
  var ME = 'demo-me', timers = [];
  var BOTS = [
    { uid: 'bot-migs', name: 'Migs', av: 3, lvl: 58 }, { uid: 'bot-bea', name: 'Bea', av: 11, lvl: 44 }, { uid: 'bot-carlo', name: 'Carlo', av: 7, lvl: 36 },
    { uid: 'bot-trish', name: 'Trish', av: 19, lvl: 29 }, { uid: 'bot-jm', name: 'JM', av: 5, lvl: 21 }, { uid: 'bot-kath', name: 'Kath', av: 23, lvl: 13 }
  ];
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(l) { return l[Math.floor(Math.random() * l.length)]; }
  function addDays(ds, n) { var d = HT.store.parse(ds); d.setDate(d.getDate() + n); return HT.store.ymd(d.getFullYear(), d.getMonth(), d.getDate()); }
  function bot(uid) { return BOTS.filter(function (b) { return b.uid === uid; })[0]; }
  function lvlFor(xp) { return HT.xp.levelOf(xp).level; }

  function seed() {
    var S = HT.store, X = HT.xp, t = S.today(), wk = X.weekKey(t), pw = X.weekKey(addDays(wk, -7)), ids = HT.ach.DEFS.map(function (d) { return d.id; });
    BOTS.forEach(function (b, i) {
      b.xp = X.xpFor(b.lvl) + rnd(5, 60); b.today = [95, 48, 0, 72, 20, 33][i]; b.week = b.today + rnd(60, 320); b.pw = rnd(120, 520);
      b.streak = rnd(2, 40); b.mv = rnd(3, 16); b.pr = rnd(2, 15);
      var ach = {}; ids.slice(0, Math.round(b.lvl / 3)).forEach(function (id, k) { ach[id] = addDays(t, -(k + 2)); });
      docs['profiles/' + b.uid] = { name: b.name, av: b.av, level: b.lvl, xp: b.xp, tier: HT.tierOf(b.lvl).id, streak: b.streak, today: { ds: t, xp: b.today }, week: { wk: wk, xp: b.week },
        pw: { wk: pw, xp: b.pw }, mv: { m: t.slice(0, 7), n: b.mv }, pr: { m: t.slice(0, 7), n: b.pr }, ach: ach, kg: rnd(0, 12), joined: Date.now() - 864e5 * 20, updated: Date.now() };
    });
    var now = Date.now();
    function ev(id, b, type, minsAgo, extra) { docs['feed/' + id] = Object.assign({ uid: b.uid, name: b.name, av: b.av, type: type, ts: now - minsAgo * 6e4, ds: t, kudos: {} }, extra); }
    ev('s1', BOTS[0], 'xp', 25, { xp: 95, level: 58 }); ev('s2', BOTS[1], 'ach', 70, { text: 'Buff Me Up', ref: 'protein7', xp: 25 });
    ev('s3', BOTS[3], 'lv', 130, { level: 29, tier: 'guardian' }); ev('s4', BOTS[2], 'quest', 200, { text: 'Group hike 🥾', xp: 10, ref: 'q4' });
    ev('s5', BOTS[4], 'xp', 300, { xp: 20, level: 21 }); ev('s6', BOTS[5], 'rank', 420, { level: 13, tier: 'herald' });
    docs['feed/s1'].kudos = { 'bot-bea': '🔥' };
    function quest(id, b, title, cat, when, xp, place, note, joined, claimed, confirmed) {
      var j = {}, c = {}, f = {};
      joined.forEach(function (u) { j[u] = bot(u).name; }); claimed.forEach(function (u) { c[u] = now - 36e5; }); confirmed.forEach(function (u) { f[u] = now - 18e5; });
      docs['quests/' + id] = { host: b.uid, hostName: b.name, hostAv: b.av, title: title, note: note, place: place, cat: cat, when: when, xp: xp, created: now - 864e5, joined: j, claimed: c, confirmed: f };
    }
    quest('q1', BOTS[0], 'Pickup basketball 🏀', 'sport', t, 8, 'Barangay court, 6pm', 'Bring water. 3v3 half court, all levels welcome.', ['bot-bea', 'bot-carlo'], [], []);
    quest('q2', BOTS[1], 'Sunrise run 🏃', 'cardio', addDays(t, 1), 5, 'Park loop, 5:30am', '5k easy pace, we wait for everyone.', ['bot-trish'], [], []);
    quest('q3', BOTS[3], 'Meal prep Sunday 🥗', 'food', addDays(t, 3), 5, 'My place', 'Cook high protein lunches for the week together.', ['bot-kath', 'bot-jm'], [], []);
    quest('q4', BOTS[2], 'Group hike 🥾', 'cardio', addDays(t, -1), 10, 'Mt. Daraitan', 'Done and dusted!', ['bot-migs', 'bot-kath', 'bot-jm'], ['bot-migs', 'bot-kath'], ['bot-migs']);
  }

  /* what the bots do while you watch */
  function postEv(b, id, type, extra) {
    fs.setDoc({ path: 'feed/' + id }, Object.assign({ uid: b.uid, name: b.name, av: b.av, type: type, ts: Date.now(), ds: HT.store.today() }, extra), { merge: true });
  }
  function patchProfile(b) {
    var t = HT.store.today(), p = docs['profiles/' + b.uid]; if (!p) return;
    Object.assign(p, { level: b.lvl, xp: b.xp, tier: HT.tierOf(b.lvl).id, streak: b.streak, updated: Date.now() });
    p.today = { ds: t, xp: b.today }; p.week.xp = b.week; touch('profiles');
  }
  function tick() {
    var b = pick(BOTS), r = Math.random(), t = HT.store.today();
    if (r < 0.62) {
      var g = rnd(7, 24); b.today += g; b.week += g; b.xp += g;
      var nl = lvlFor(b.xp), up = nl > b.lvl; b.lvl = nl; patchProfile(b);
      if (up) postEv(b, 'lv_' + b.uid + '_' + b.lvl, HT.tierOf(b.lvl).id !== docs['profiles/' + b.uid].tier ? 'rank' : 'lv', { level: b.lvl, tier: HT.tierOf(b.lvl).id });
      postEv(b, 'xp_' + b.uid + '_' + t, 'xp', { xp: b.today, level: b.lvl });
    } else if (r < 0.78) {
      var locked = HT.ach.DEFS.filter(function (d) { return !docs['profiles/' + b.uid].ach[d.id]; });
      if (locked.length) { var d = pick(locked); docs['profiles/' + b.uid].ach[d.id] = t; touch('profiles'); postEv(b, 'ach_' + b.uid + '_' + d.id, 'ach', { text: d.name, ref: d.id, xp: HT.ach.RAR[d.rar].xp }); }
    } else if (r < 0.9) {
      var mine = Object.keys(docs).filter(function (p) { return p.indexOf('feed/') === 0 && docs[p].uid === ME; });
      if (mine.length) { var k = pick(mine); docs[k].kudos = docs[k].kudos || {}; docs[k].kudos[b.uid] = pick(['🔥', '👏', '💪']); touch('feed'); }
    } else {
      var open = Object.keys(docs).filter(function (p) { return p.indexOf('quests/') === 0 && docs[p].when >= t && docs[p].host !== b.uid && !docs[p].joined[b.uid]; });
      if (open.length) { var qk = pick(open); docs[qk].joined[b.uid] = b.name; touch('quests'); }
    }
  }
  /* bots react to quests you host: they join, show up, and claim */
  function questBots() {
    var t = HT.store.today();
    Object.keys(docs).filter(function (p) { return p.indexOf('quests/') === 0 && docs[p].host === ME; }).forEach(function (p) {
      var q = docs[p], n = Object.keys(q.joined).length, done = false;
      if (n < 3) { var b = pick(BOTS); if (!q.joined[b.uid]) { q.joined[b.uid] = b.name; done = true; } }
      else if (q.when <= t) { Object.keys(q.joined).forEach(function (u) { if (!q.claimed[u] && !done && Math.random() < 0.6) { q.claimed[u] = Date.now(); done = true; } }); }
      if (done) touch('quests');
    });
  }

  HT.demoSocial = {
    start: function () {
      if (HT.demoSocial.on) return; HT.demoSocial.on = true; seed();
      timers.push(setInterval(tick, 16000), setInterval(questBots, 4500));
    },
    tick: tick, questBots: questBots, ME: ME
  };
})();
